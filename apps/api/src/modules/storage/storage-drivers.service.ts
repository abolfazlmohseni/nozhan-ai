import { Injectable } from '@nestjs/common';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { Client as FtpClient } from 'basic-ftp';
import { createReadStream } from 'node:fs';
import { access, constants as fsConstants, copyFile, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Readable, Writable } from 'node:stream';
import type { ReadableStream as WebReadableStream } from 'node:stream/web';
import SftpClient from 'ssh2-sftp-client';
import { StorageDriverType } from '../../generated/prisma/enums.js';
import { decryptStorageCredentials } from './storage-crypto.util.js';

export interface BackendRuntimeDescriptor {
  id: string;
  code: string;
  driverType: StorageDriverType;
  config: Record<string, unknown>;
  encryptedCredentials: string | null;
}

export interface StoragePutResult {
  remoteKey: string;
  publicUrl: string | null;
}

export interface StorageStreamResult {
  stream: Readable;
  contentLength: number | null;
}

export interface StorageHealthResult {
  healthy: boolean;
  latencyMs: number;
  message: string;
}

function asConfigRecord(config: unknown): Record<string, unknown> {
  if (!config || typeof config !== 'object' || Array.isArray(config)) return {};
  return config as Record<string, unknown>;
}

function readConfigString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function normalizeRemoteKey(key: string): string {
  const cleaned = key.replace(/\\/g, '/').replace(/^\/+/, '');
  if (!cleaned || cleaned.includes('..') || cleaned.includes('\0')) {
    throw new Error('INVALID_STORAGE_KEY');
  }
  return cleaned;
}

function joinPublicUrl(publicBaseUrl: unknown, remoteKey: string): string | null {
  if (typeof publicBaseUrl !== 'string' || !publicBaseUrl.trim()) return null;
  return `${publicBaseUrl.trim().replace(/\/+$/, '')}/${normalizeRemoteKey(remoteKey)}`;
}

@Injectable()
export class StorageDriversService {
  async putObject(
    backend: BackendRuntimeDescriptor,
    storageKey: string,
    buffer: Buffer,
    mimeType: string,
  ): Promise<StoragePutResult> {
    const key = normalizeRemoteKey(storageKey);
    const config = asConfigRecord(backend.config);
    const creds = decryptStorageCredentials(backend.encryptedCredentials);

    switch (backend.driverType) {
      case StorageDriverType.LOCAL_SERVER:
        return this.putLocal(config, key, buffer);
      case StorageDriverType.S3_COMPATIBLE:
        return this.putS3(config, creds, key, buffer, mimeType);
      case StorageDriverType.DOWNLOAD_HOST_HTTP:
        return this.putHttp(config, creds, key, buffer, mimeType);
      case StorageDriverType.DOWNLOAD_HOST_FTP:
        return this.putFtp(config, creds, key, buffer);
      case StorageDriverType.DOWNLOAD_HOST_SFTP:
        return this.putSftp(config, creds, key, buffer);
    }
  }

  /**
   * Streams a file directly from disk into the target storage backend (zero full-file RAM buffer).
   */
  async putObjectFromFile(
    backend: BackendRuntimeDescriptor,
    storageKey: string,
    sourceFilePath: string,
    sizeBytes: number,
    mimeType: string,
  ): Promise<StoragePutResult> {
    const key = normalizeRemoteKey(storageKey);
    const config = asConfigRecord(backend.config);
    const creds = decryptStorageCredentials(backend.encryptedCredentials);

    switch (backend.driverType) {
      case StorageDriverType.LOCAL_SERVER: {
        const filePath = this.resolveSafeLocalFile(config, key);
        await mkdir(path.dirname(filePath), { recursive: true });
        await copyFile(sourceFilePath, filePath);
        return { remoteKey: key, publicUrl: joinPublicUrl(config.publicBaseUrl, key) };
      }
      case StorageDriverType.S3_COMPATIBLE: {
        const { client, bucket } = this.createS3Client(config, creds);
        const remoteKey = this.buildS3RemoteKey(config, key);
        await client.send(
          new PutObjectCommand({
            Bucket: bucket,
            Key: remoteKey,
            Body: createReadStream(sourceFilePath),
            ContentLength: sizeBytes,
            ContentType: mimeType,
          }),
        );
        return { remoteKey, publicUrl: joinPublicUrl(config.publicBaseUrl, remoteKey) };
      }
      case StorageDriverType.DOWNLOAD_HOST_HTTP: {
        const url = this.resolveHttpUrl(config, key);
        const headers = this.buildHttpHeaders(config, creds, mimeType);
        headers['Content-Length'] = String(sizeBytes);
        const webStream = Readable.toWeb(createReadStream(sourceFilePath)) as unknown as BodyInit;
        const res = await fetch(url, {
          method: 'PUT',
          headers,
          body: webStream,
          // @ts-expect-error Node fetch requires duplex: 'half' for streaming request bodies
          duplex: 'half',
          signal: AbortSignal.timeout(120_000),
        });
        if (!res.ok) throw new Error(`HTTP_UPLOAD_FAILED_${res.status}`);
        return { remoteKey: key, publicUrl: joinPublicUrl(config.publicBaseUrl, key) };
      }
      case StorageDriverType.DOWNLOAD_HOST_FTP: {
        const client = new FtpClient(60_000);
        const remotePath = this.buildRemotePosixPath(config, key);
        const remoteDir = path.posix.dirname(remotePath);
        try {
          await client.access({
            host: readConfigString(config.host),
            port: typeof config.port === 'number' ? config.port : 21,
            user: readConfigString(config.username, creds.username ?? ''),
            password: creds.password ?? '',
            secure: config.secure === true,
          });
          await client.ensureDir(remoteDir);
          await client.uploadFrom(createReadStream(sourceFilePath), path.posix.basename(remotePath));
        } finally {
          client.close();
        }
        return { remoteKey: key, publicUrl: joinPublicUrl(config.publicBaseUrl, key) };
      }
      case StorageDriverType.DOWNLOAD_HOST_SFTP: {
        const sftp = new SftpClient();
        const remotePath = this.buildRemotePosixPath(config, key);
        try {
          await sftp.connect(this.buildSftpConnectConfig(config, creds));
          await sftp.mkdir(path.posix.dirname(remotePath), true);
          await sftp.fastPut(sourceFilePath, remotePath);
        } finally {
          await sftp.end().catch(() => undefined);
        }
        return { remoteKey: key, publicUrl: joinPublicUrl(config.publicBaseUrl, key) };
      }
    }
  }

  /**
   * Opens a true Readable stream from the storage backend so large downloads consume ~64KB RAM.
   */
  async getObjectStream(backend: BackendRuntimeDescriptor, remoteKey: string): Promise<StorageStreamResult> {
    const key = normalizeRemoteKey(remoteKey);
    const config = asConfigRecord(backend.config);
    const creds = decryptStorageCredentials(backend.encryptedCredentials);

    switch (backend.driverType) {
      case StorageDriverType.LOCAL_SERVER: {
        const filePath = this.resolveSafeLocalFile(config, key);
        const info = await stat(filePath);
        return { stream: createReadStream(filePath), contentLength: info.size };
      }
      case StorageDriverType.S3_COMPATIBLE: {
        const { client, bucket } = this.createS3Client(config, creds);
        const res = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
        if (!res.Body) throw new Error('S3_EMPTY_BODY');
        const body = res.Body as unknown;
        const stream =
          body instanceof Readable
            ? body
            : Readable.fromWeb(res.Body.transformToWebStream() as unknown as WebReadableStream);
        return {
          stream,
          contentLength: typeof res.ContentLength === 'number' ? res.ContentLength : null,
        };
      }
      case StorageDriverType.DOWNLOAD_HOST_HTTP: {
        const url = this.resolveHttpUrl(config, key);
        const res = await fetch(url, {
          method: 'GET',
          headers: this.buildHttpHeaders(config, creds),
          signal: AbortSignal.timeout(60_000),
        });
        if (!res.ok || !res.body) throw new Error(`HTTP_DOWNLOAD_FAILED_${res.status}`);
        const cl = res.headers.get('content-length');
        return {
          stream: Readable.fromWeb(res.body as unknown as WebReadableStream),
          contentLength: cl && /^\d+$/.test(cl) ? Number(cl) : null,
        };
      }
      default: {
        const buffer = await this.getObject(backend, remoteKey);
        return { stream: Readable.from(buffer), contentLength: buffer.length };
      }
    }
  }

  async getObject(backend: BackendRuntimeDescriptor, remoteKey: string): Promise<Buffer> {
    const key = normalizeRemoteKey(remoteKey);
    const config = asConfigRecord(backend.config);
    const creds = decryptStorageCredentials(backend.encryptedCredentials);

    switch (backend.driverType) {
      case StorageDriverType.LOCAL_SERVER:
        return this.getLocal(config, key);
      case StorageDriverType.S3_COMPATIBLE:
        return this.getS3(config, creds, key);
      case StorageDriverType.DOWNLOAD_HOST_HTTP:
        return this.getHttp(config, creds, key);
      case StorageDriverType.DOWNLOAD_HOST_FTP:
        return this.getFtp(config, creds, key);
      case StorageDriverType.DOWNLOAD_HOST_SFTP:
        return this.getSftp(config, creds, key);
    }
  }

  async deleteObject(backend: BackendRuntimeDescriptor, remoteKey: string): Promise<void> {
    const key = normalizeRemoteKey(remoteKey);
    const config = asConfigRecord(backend.config);
    const creds = decryptStorageCredentials(backend.encryptedCredentials);

    switch (backend.driverType) {
      case StorageDriverType.LOCAL_SERVER:
        return this.deleteLocal(config, key);
      case StorageDriverType.S3_COMPATIBLE:
        return this.deleteS3(config, creds, key);
      case StorageDriverType.DOWNLOAD_HOST_HTTP:
        return this.deleteHttp(config, creds, key);
      case StorageDriverType.DOWNLOAD_HOST_FTP:
        return this.deleteFtp(config, creds, key);
      case StorageDriverType.DOWNLOAD_HOST_SFTP:
        return this.deleteSftp(config, creds, key);
    }
  }

  async testConnection(backend: BackendRuntimeDescriptor): Promise<StorageHealthResult> {
    const start = Date.now();
    const config = asConfigRecord(backend.config);
    const creds = decryptStorageCredentials(backend.encryptedCredentials);

    try {
      switch (backend.driverType) {
        case StorageDriverType.LOCAL_SERVER: {
          const root = this.resolveLocalRoot(config);
          await mkdir(root, { recursive: true });
          await access(root, fsConstants.R_OK | fsConstants.W_OK);
          break;
        }
        case StorageDriverType.S3_COMPATIBLE: {
          const { client, bucket } = this.createS3Client(config, creds);
          await client.send(new HeadBucketCommand({ Bucket: bucket }));
          break;
        }
        case StorageDriverType.DOWNLOAD_HOST_HTTP: {
          const url = this.resolveHttpUrl(config, '');
          const res = await fetch(url, {
            method: 'HEAD',
            headers: this.buildHttpHeaders(config, creds),
            signal: AbortSignal.timeout(8000),
          });
          if (res.status >= 500 || res.status === 401 || res.status === 403) {
            throw new Error(`HTTP_${res.status}`);
          }
          break;
        }
        case StorageDriverType.DOWNLOAD_HOST_FTP: {
          const client = new FtpClient(8000);
          try {
            await client.access({
              host: readConfigString(config.host),
              port: typeof config.port === 'number' ? config.port : 21,
              user: readConfigString(config.username, creds.username ?? ''),
              password: creds.password ?? '',
              secure: config.secure === true,
            });
            await client.pwd();
          } finally {
            client.close();
          }
          break;
        }
        case StorageDriverType.DOWNLOAD_HOST_SFTP: {
          const sftp = new SftpClient();
          try {
            await sftp.connect(this.buildSftpConnectConfig(config, creds));
            await sftp.cwd();
          } finally {
            await sftp.end().catch(() => undefined);
          }
          break;
        }
      }
      return { healthy: true, latencyMs: Date.now() - start, message: 'OK' };
    } catch (error) {
      const message = error instanceof Error ? error.message.slice(0, 450) : 'CONNECTION_FAILED';
      return { healthy: false, latencyMs: Date.now() - start, message };
    }
  }

  // ---------------- LOCAL_SERVER ----------------

  private resolveLocalRoot(config: Record<string, unknown>): string {
    const rawPath = typeof config.basePath === 'string' && config.basePath.trim() ? config.basePath.trim() : 'storage/media';
    return path.isAbsolute(rawPath) ? path.resolve(rawPath) : path.resolve(process.cwd(), rawPath);
  }

  private resolveSafeLocalFile(config: Record<string, unknown>, key: string): string {
    const root = this.resolveLocalRoot(config);
    const resolved = path.resolve(root, key);
    const normalizedRoot = root.endsWith(path.sep) ? root : root + path.sep;
    if (!resolved.startsWith(normalizedRoot)) {
      throw new Error('PATH_TRAVERSAL_BLOCKED');
    }
    return resolved;
  }

  private async putLocal(config: Record<string, unknown>, key: string, buffer: Buffer): Promise<StoragePutResult> {
    const filePath = this.resolveSafeLocalFile(config, key);
    await mkdir(path.dirname(filePath), { recursive: true });
    await writeFile(filePath, buffer);
    return { remoteKey: key, publicUrl: joinPublicUrl(config.publicBaseUrl, key) };
  }

  private async getLocal(config: Record<string, unknown>, key: string): Promise<Buffer> {
    const filePath = this.resolveSafeLocalFile(config, key);
    return readFile(filePath);
  }

  private async deleteLocal(config: Record<string, unknown>, key: string): Promise<void> {
    const filePath = this.resolveSafeLocalFile(config, key);
    await rm(filePath, { force: true });
  }

  // ---------------- S3_COMPATIBLE (ArvanCloud, MinIO, R2, AWS, Liara) ----------------

  private createS3Client(config: Record<string, unknown>, creds: Record<string, string>) {
    const bucket = typeof config.bucket === 'string' && config.bucket.trim() ? config.bucket.trim() : '';
    if (!bucket) throw new Error('S3_BUCKET_REQUIRED');
    const region = typeof config.region === 'string' && config.region.trim() ? config.region.trim() : 'us-east-1';
    const endpoint = typeof config.endpoint === 'string' && config.endpoint.trim() ? config.endpoint.trim() : undefined;
    const forcePathStyle = config.forcePathStyle !== false;

    const client = new S3Client({
      region,
      ...(endpoint ? { endpoint } : {}),
      forcePathStyle,
      credentials: {
        accessKeyId: creds.accessKeyId ?? '',
        secretAccessKey: creds.secretAccessKey ?? '',
      },
    });
    return { client, bucket };
  }

  private buildS3RemoteKey(config: Record<string, unknown>, key: string): string {
    const prefix = typeof config.keyPrefix === 'string' ? config.keyPrefix.replace(/^\/+|\/+$/g, '') : '';
    return prefix ? `${prefix}/${key}` : key;
  }

  private async putS3(
    config: Record<string, unknown>,
    creds: Record<string, string>,
    key: string,
    buffer: Buffer,
    mimeType: string,
  ): Promise<StoragePutResult> {
    const { client, bucket } = this.createS3Client(config, creds);
    const remoteKey = this.buildS3RemoteKey(config, key);
    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: remoteKey,
        Body: buffer,
        ContentType: mimeType,
      }),
    );
    return { remoteKey, publicUrl: joinPublicUrl(config.publicBaseUrl, remoteKey) };
  }

  private async getS3(config: Record<string, unknown>, creds: Record<string, string>, remoteKey: string): Promise<Buffer> {
    const { client, bucket } = this.createS3Client(config, creds);
    const res = await client.send(new GetObjectCommand({ Bucket: bucket, Key: remoteKey }));
    if (!res.Body) throw new Error('S3_EMPTY_BODY');
    const bytes = await res.Body.transformToByteArray();
    return Buffer.from(bytes);
  }

  private async deleteS3(config: Record<string, unknown>, creds: Record<string, string>, remoteKey: string): Promise<void> {
    const { client, bucket } = this.createS3Client(config, creds);
    await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: remoteKey }));
  }

  // ---------------- DOWNLOAD_HOST_HTTP (WebDAV / Upload Endpoint) ----------------

  private resolveHttpUrl(config: Record<string, unknown>, key: string): string {
    const base = typeof config.uploadBaseUrl === 'string' ? config.uploadBaseUrl.trim().replace(/\/+$/, '') : '';
    if (!base) throw new Error('DOWNLOAD_HOST_HTTP_URL_REQUIRED');
    return key ? `${base}/${normalizeRemoteKey(key)}` : base;
  }

  private buildHttpHeaders(config: Record<string, unknown>, creds: Record<string, string>, mimeType?: string): Record<string, string> {
    const headers: Record<string, string> = {};
    if (mimeType) headers['Content-Type'] = mimeType;
    const authType = typeof config.authType === 'string' ? config.authType : 'NONE';
    if (authType === 'BEARER' && creds.token) {
      headers.Authorization = `Bearer ${creds.token}`;
    } else if (authType === 'BASIC' && creds.username) {
      const encoded = Buffer.from(`${creds.username}:${creds.password ?? ''}`, 'utf8').toString('base64');
      headers.Authorization = `Basic ${encoded}`;
    } else if (authType === 'HEADER' && typeof config.authHeaderName === 'string' && creds.token) {
      headers[config.authHeaderName] = creds.token;
    }
    return headers;
  }

  private async putHttp(
    config: Record<string, unknown>,
    creds: Record<string, string>,
    key: string,
    buffer: Buffer,
    mimeType: string,
  ): Promise<StoragePutResult> {
    const url = this.resolveHttpUrl(config, key);
    const res = await fetch(url, {
      method: 'PUT',
      headers: this.buildHttpHeaders(config, creds, mimeType),
      body: new Uint8Array(buffer),
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) throw new Error(`HTTP_UPLOAD_FAILED_${res.status}`);
    return { remoteKey: key, publicUrl: joinPublicUrl(config.publicBaseUrl, key) };
  }

  private async getHttp(config: Record<string, unknown>, creds: Record<string, string>, key: string): Promise<Buffer> {
    const url = this.resolveHttpUrl(config, key);
    const res = await fetch(url, {
      method: 'GET',
      headers: this.buildHttpHeaders(config, creds),
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) throw new Error(`HTTP_DOWNLOAD_FAILED_${res.status}`);
    return Buffer.from(await res.arrayBuffer());
  }

  private async deleteHttp(config: Record<string, unknown>, creds: Record<string, string>, key: string): Promise<void> {
    const url = this.resolveHttpUrl(config, key);
    const res = await fetch(url, {
      method: 'DELETE',
      headers: this.buildHttpHeaders(config, creds),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok && res.status !== 404) throw new Error(`HTTP_DELETE_FAILED_${res.status}`);
  }

  // ---------------- DOWNLOAD_HOST_FTP ----------------

  private buildRemotePosixPath(config: Record<string, unknown>, key: string): string {
    const baseDir = typeof config.baseDir === 'string' ? config.baseDir.trim().replace(/\/+$/, '') : '';
    return baseDir ? `${baseDir}/${normalizeRemoteKey(key)}` : normalizeRemoteKey(key);
  }

  private async putFtp(
    config: Record<string, unknown>,
    creds: Record<string, string>,
    key: string,
    buffer: Buffer,
  ): Promise<StoragePutResult> {
    const client = new FtpClient(20_000);
    const remotePath = this.buildRemotePosixPath(config, key);
    const remoteDir = path.posix.dirname(remotePath);
    try {
      await client.access({
        host: readConfigString(config.host),
        port: typeof config.port === 'number' ? config.port : 21,
        user: readConfigString(config.username, creds.username ?? ''),
        password: creds.password ?? '',
        secure: config.secure === true,
      });
      await client.ensureDir(remoteDir);
      await client.uploadFrom(Readable.from(buffer), path.posix.basename(remotePath));
    } finally {
      client.close();
    }
    return { remoteKey: key, publicUrl: joinPublicUrl(config.publicBaseUrl, key) };
  }

  private async getFtp(config: Record<string, unknown>, creds: Record<string, string>, key: string): Promise<Buffer> {
    const client = new FtpClient(20_000);
    const remotePath = this.buildRemotePosixPath(config, key);
    const chunks: Buffer[] = [];
    const sink = new Writable({
      write(chunk: Buffer | Uint8Array | string, _enc, cb) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        cb();
      },
    });
    try {
      await client.access({
        host: readConfigString(config.host),
        port: typeof config.port === 'number' ? config.port : 21,
        user: readConfigString(config.username, creds.username ?? ''),
        password: creds.password ?? '',
        secure: config.secure === true,
      });
      await client.downloadTo(sink, remotePath);
    } finally {
      client.close();
    }
    return Buffer.concat(chunks);
  }

  private async deleteFtp(config: Record<string, unknown>, creds: Record<string, string>, key: string): Promise<void> {
    const client = new FtpClient(15_000);
    const remotePath = this.buildRemotePosixPath(config, key);
    try {
      await client.access({
        host: readConfigString(config.host),
        port: typeof config.port === 'number' ? config.port : 21,
        user: readConfigString(config.username, creds.username ?? ''),
        password: creds.password ?? '',
        secure: config.secure === true,
      });
      await client.remove(remotePath);
    } finally {
      client.close();
    }
  }

  // ---------------- DOWNLOAD_HOST_SFTP ----------------

  private buildSftpConnectConfig(config: Record<string, unknown>, creds: Record<string, string>) {
    return {
      host: readConfigString(config.host),
      port: typeof config.port === 'number' ? config.port : 22,
      username: readConfigString(config.username, creds.username ?? ''),
      ...(creds.password ? { password: creds.password } : {}),
      ...(creds.privateKey ? { privateKey: creds.privateKey } : {}),
      readyTimeout: 10_000,
    };
  }

  private async putSftp(
    config: Record<string, unknown>,
    creds: Record<string, string>,
    key: string,
    buffer: Buffer,
  ): Promise<StoragePutResult> {
    const sftp = new SftpClient();
    const remotePath = this.buildRemotePosixPath(config, key);
    try {
      await sftp.connect(this.buildSftpConnectConfig(config, creds));
      await sftp.mkdir(path.posix.dirname(remotePath), true);
      await sftp.put(buffer, remotePath);
    } finally {
      await sftp.end().catch(() => undefined);
    }
    return { remoteKey: key, publicUrl: joinPublicUrl(config.publicBaseUrl, key) };
  }

  private async getSftp(config: Record<string, unknown>, creds: Record<string, string>, key: string): Promise<Buffer> {
    const sftp = new SftpClient();
    const remotePath = this.buildRemotePosixPath(config, key);
    try {
      await sftp.connect(this.buildSftpConnectConfig(config, creds));
      const data = await sftp.get(remotePath);
      if (Buffer.isBuffer(data)) return data;
      if (typeof data === 'string') return Buffer.from(data);
      throw new Error('SFTP_UNEXPECTED_STREAM');
    } finally {
      await sftp.end().catch(() => undefined);
    }
  }

  private async deleteSftp(config: Record<string, unknown>, creds: Record<string, string>, key: string): Promise<void> {
    const sftp = new SftpClient();
    const remotePath = this.buildRemotePosixPath(config, key);
    try {
      await sftp.connect(this.buildSftpConnectConfig(config, creds));
      await sftp.delete(remotePath, true);
    } finally {
      await sftp.end().catch(() => undefined);
    }
  }
}
