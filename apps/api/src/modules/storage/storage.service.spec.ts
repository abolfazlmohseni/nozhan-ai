import { BadRequestException, ConflictException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { describe, expect, it, vi } from 'vitest';
import {
  AssetCategory,
  AssetVisibility,
  MediaKind,
  MediaOptimizationMode,
  MediaReplicaStatus,
  StorageDriverType,
  StorageReplicationMode,
} from '../../generated/prisma/enums.js';
import { detectFileSignature, sanitizeOriginalFileName } from './file-magic.util.js';
import { MediaOptimizerService } from './media-optimizer.service.js';
import { decryptStorageCredentials, encryptStorageCredentials } from './storage-crypto.util.js';
import { StorageService } from './storage.service.js';

const ACTOR_ID = '11111111-1111-4111-8111-111111111111';
const COMPANY_ID = '22222222-2222-4222-8222-222222222222';
const BACKEND_LOCAL_ID = '33333333-3333-4333-8333-333333333333';
const BACKEND_S3_ID = '44444444-4444-4444-8444-444444444444';
const BACKEND_DL_ID = '55555555-5555-4555-8555-555555555555';
const ASSET_ID = '66666666-6666-4666-8666-666666666666';

function createAuthzMock() {
  return {
    requireSystemPermission: vi.fn().mockResolvedValue(undefined),
    requireCompanyPermission: vi.fn().mockResolvedValue(undefined),
  };
}

async function makeLargeSamplePng(): Promise<Buffer> {
  // Generate a smooth 320x320 gradient PNG that compresses very well to WebP
  const width = 320;
  const height = 320;
  const raw = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 3;
      raw[idx] = (x * 255) / width;
      raw[idx + 1] = (y * 255) / height;
      raw[idx + 2] = ((x + y) * 127) / (width + height);
    }
  }
  return sharp(raw, { raw: { width, height, channels: 3 } }).png({ compressionLevel: 0 }).toBuffer();
}

function makeFakeMp4Buffer(tag = 'A'): Buffer {
  // Minimal ISO BMFF header with ftyp=isom + distinct payload
  const header = Buffer.from([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d]);
  return Buffer.concat([header, Buffer.from(`noujan-video-${tag}-payload`)]);
}

describe('Custom Multi-Backend Storage & Media Engine', () => {
  describe('Credential Encryption & Magic Bytes', () => {
    it('encrypts and decrypts backend credentials with AES-256-GCM and rejects tampering', () => {
      const secret = 'a'.repeat(64);
      const encrypted = encryptStorageCredentials({ accessKeyId: 'AK123', secretAccessKey: 'TOP_SECRET' }, secret);
      expect(encrypted).not.toContain('TOP_SECRET');

      const decrypted = decryptStorageCredentials(encrypted, secret);
      expect(decrypted).toEqual({ accessKeyId: 'AK123', secretAccessKey: 'TOP_SECRET' });

      const tampered = encrypted.slice(0, -4) + 'AAAA';
      expect(() => decryptStorageCredentials(tampered, secret)).toThrow();
    });

    it('detects real binary signatures and rejects spoofed executable bytes', async () => {
      const png = await makeLargeSamplePng();
      expect(detectFileSignature(png)).toEqual({
        mimeType: 'image/png',
        extension: 'png',
        mediaKind: MediaKind.IMAGE,
      });

      const mp4 = makeFakeMp4Buffer();
      expect(detectFileSignature(mp4)).toEqual({
        mimeType: 'video/mp4',
        extension: 'mp4',
        mediaKind: MediaKind.VIDEO,
      });

      const spoofedExe = Buffer.from('MZ\x90\x00\x03\x00\x00\x00this-is-not-a-jpg');
      expect(detectFileSignature(spoofedExe)).toBeNull();
      expect(sanitizeOriginalFileName('../../etc/passwd<script>.png')).toBe('passwd_script_.png');
    });
  });

  describe('MediaOptimizerService (Legal-Safe Smart Compression)', () => {
    it('reduces non-legal image size with sharp WebP while preserving exact bytes for legal documents', async () => {
      const optimizer = new MediaOptimizerService();
      const png = await makeLargeSamplePng();

      const legalResult = await optimizer.optimize({
        buffer: png,
        mimeType: 'image/png',
        extension: 'png',
        mediaKind: MediaKind.IMAGE,
        mode: MediaOptimizationMode.HIGH_QUALITY,
        legalImmutable: true,
      });
      expect(legalResult.optimizationApplied).toBe(false);
      expect(legalResult.buffer.equals(png)).toBe(true);

      const publicResult = await optimizer.optimize({
        buffer: png,
        mimeType: 'image/png',
        extension: 'png',
        mediaKind: MediaKind.IMAGE,
        mode: MediaOptimizationMode.HIGH_QUALITY,
        legalImmutable: false,
      });
      expect(publicResult.optimizationApplied).toBe(true);
      expect(publicResult.mimeType).toBe('image/webp');
      expect(publicResult.buffer.length).toBeLessThan(png.length);
      expect(publicResult.width).toBe(320);
      expect(publicResult.height).toBe(320);
    });
  });

  describe('StorageService (Routing, Deduplication, Replication & Failover)', () => {
    it('blocks lossy compression or PUBLIC visibility on legal categories (KYC_IDENTITY)', async () => {
      const db = {};
      const service = new StorageService(
        db as never,
        createAuthzMock() as never,
        new MediaOptimizerService(),
        {} as never,
      );

      await expect(
        service.upsertRoutingRule(ACTOR_ID, AssetCategory.KYC_IDENTITY, {
          replicationMode: StorageReplicationMode.SINGLE,
          primaryBackendId: BACKEND_LOCAL_ID,
          optimizationMode: MediaOptimizationMode.HIGH_QUALITY,
        }),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.upsertRoutingRule(ACTOR_ID, AssetCategory.KYC_IDENTITY, {
          replicationMode: StorageReplicationMode.SINGLE,
          primaryBackendId: BACKEND_LOCAL_ID,
          optimizationMode: MediaOptimizationMode.NONE,
          visibility: AssetVisibility.PUBLIC,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects duplicate image and duplicate video uploads via SHA-256', async () => {
      const mp4 = makeFakeMp4Buffer('dup');
      const db = {
        storageBackend: {
          count: vi.fn().mockResolvedValue(1),
          findFirst: vi.fn().mockResolvedValue({ id: BACKEND_LOCAL_ID }),
        },
        storageRoutingRule: {
          count: vi.fn().mockResolvedValue(10),
          findUnique: vi.fn().mockResolvedValue({
            category: AssetCategory.ARTICLE_MEDIA,
            replicationMode: StorageReplicationMode.SINGLE,
            primaryBackendId: BACKEND_LOCAL_ID,
            targetBackendIds: [BACKEND_LOCAL_ID],
            visibility: AssetVisibility.PUBLIC,
            optimizationMode: MediaOptimizationMode.HIGH_QUALITY,
            legalImmutable: false,
            rejectDuplicateImages: true,
            rejectDuplicateVideos: true,
            rejectDuplicateDocuments: false,
            maxFileSizeBytes: 50_000_000n,
            allowedMimeTypes: ['video/mp4', 'image/png'],
          }),
        },
        mediaAsset: {
          findFirst: vi.fn().mockResolvedValue({
            id: ASSET_ID,
            originalFileName: 'existing-promo.mp4',
            category: AssetCategory.ARTICLE_MEDIA,
          }),
        },
      };

      const service = new StorageService(
        db as never,
        createAuthzMock() as never,
        new MediaOptimizerService(),
        {} as never,
      );

      await expect(
        service.uploadAsset(
          ACTOR_ID,
          { originalname: 'renamed-copy.mp4', mimetype: 'video/mp4', size: mp4.length, buffer: mp4 },
          { category: AssetCategory.ARTICLE_MEDIA },
        ),
      ).rejects.toThrow(ConflictException);
    });

    it('replicates simultaneously to ALL_ACTIVE backends and records partial replica failures safely', async () => {
      const png = await makeLargeSamplePng();
      const backends = [
        { id: BACKEND_LOCAL_ID, code: 'local-main', driverType: StorageDriverType.LOCAL_SERVER, config: {}, encryptedCredentials: null, priority: 10 },
        { id: BACKEND_S3_ID, code: 'arvan-s3', driverType: StorageDriverType.S3_COMPATIBLE, config: {}, encryptedCredentials: null, priority: 20 },
        { id: BACKEND_DL_ID, code: 'dl-host-1', driverType: StorageDriverType.DOWNLOAD_HOST_FTP, config: {}, encryptedCredentials: null, priority: 30 },
      ];

      const driversMock = {
        putObject: vi.fn().mockImplementation(async (backend: { id: string }, key: string) => {
          if (backend.id === BACKEND_DL_ID) throw new Error('FTP_TIMEOUT');
          return { remoteKey: key, publicUrl: `https://${backend.id}.cdn.test/${key}` };
        }),
      };

      const tx = {
        mediaAsset: {
          create: vi.fn().mockImplementation(({ data }: { data: Record<string, unknown> }) => ({
            id: ASSET_ID,
            ...data,
            replicas: (data.replicas as { create: Array<Record<string, unknown>> }).create.map((r, i) => ({
              id: `rep-${i}`,
              ...r,
            })),
          })),
        },
        auditLog: { create: vi.fn().mockResolvedValue({}) },
        outboxEvent: { upsert: vi.fn().mockResolvedValue({}) },
      };

      const db = {
        storageBackend: {
          count: vi.fn().mockResolvedValue(3),
          findFirst: vi.fn().mockResolvedValue(backends[0]),
          findMany: vi.fn().mockResolvedValue(backends),
        },
        storageRoutingRule: {
          count: vi.fn().mockResolvedValue(10),
          findUnique: vi.fn().mockResolvedValue({
            category: AssetCategory.ARTICLE_MEDIA,
            replicationMode: StorageReplicationMode.ALL_ACTIVE,
            primaryBackendId: BACKEND_LOCAL_ID,
            targetBackendIds: [],
            visibility: AssetVisibility.PUBLIC,
            optimizationMode: MediaOptimizationMode.HIGH_QUALITY,
            legalImmutable: false,
            rejectDuplicateImages: true,
            rejectDuplicateVideos: true,
            rejectDuplicateDocuments: false,
            maxFileSizeBytes: 50_000_000n,
            allowedMimeTypes: ['image/png', 'image/jpeg', 'image/webp'],
          }),
        },
        mediaAsset: {
          findFirst: vi.fn().mockResolvedValue(null),
        },
        $transaction: vi.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
      };

      const service = new StorageService(
        db as never,
        createAuthzMock() as never,
        new MediaOptimizerService(),
        driversMock as never,
      );

      const uploaded = await service.uploadAsset(
        ACTOR_ID,
        { originalname: 'blog-cover.png', mimetype: 'image/png', size: png.length, buffer: png },
        { category: AssetCategory.ARTICLE_MEDIA },
      );

      expect(driversMock.putObject).toHaveBeenCalledTimes(3);
      expect(uploaded.optimizationApplied).toBe(true);
      expect(uploaded.detectedMimeType).toBe('image/webp');
      expect(Number(uploaded.savedBytes)).toBeGreaterThan(0);
      expect(uploaded.replicas).toHaveLength(3);
      expect(uploaded.replicas.filter(r => r.status === MediaReplicaStatus.SYNCED)).toHaveLength(2);
      expect(uploaded.replicas.filter(r => r.status === MediaReplicaStatus.FAILED)).toHaveLength(1);
    });

    it('fails over automatically to a healthy replica during download and verifies SHA-256', async () => {
      const content = Buffer.from('%PDF-1.4\nverified-legal-document');
      const sha256 = createHash('sha256').update(content).digest('hex');

      const driversMock = {
        getObject: vi.fn().mockImplementation(async (backend: { code: string }) => {
          if (backend.code === 'dl-host-primary') throw new Error('PRIMARY_OFFLINE');
          return content;
        }),
      };

      const db = {
        mediaAsset: {
          findFirst: vi.fn().mockResolvedValue({
            id: ASSET_ID,
            category: AssetCategory.KYC_IDENTITY,
            visibility: AssetVisibility.PRIVATE,
            originalFileName: 'national-card.pdf',
            detectedMimeType: 'application/pdf',
            storedSha256: sha256,
            companyId: COMPANY_ID,
            uploadedById: 'other-user',
            replicas: [
              {
                backendId: BACKEND_DL_ID,
                remoteKey: 'kyc/doc.pdf',
                status: MediaReplicaStatus.SYNCED,
                backend: { id: BACKEND_DL_ID, code: 'dl-host-primary', driverType: StorageDriverType.DOWNLOAD_HOST_HTTP, isEnabled: true, deletedAt: null, priority: 10, config: {}, encryptedCredentials: null },
              },
              {
                backendId: BACKEND_S3_ID,
                remoteKey: 'kyc/doc.pdf',
                status: MediaReplicaStatus.SYNCED,
                backend: { id: BACKEND_S3_ID, code: 'arvan-s3-backup', driverType: StorageDriverType.S3_COMPATIBLE, isEnabled: true, deletedAt: null, priority: 20, config: {}, encryptedCredentials: null },
              },
            ],
          }),
        },
        storageRoutingRule: {
          findUnique: vi.fn().mockResolvedValue({ primaryBackendId: BACKEND_DL_ID }),
        },
      };

      const service = new StorageService(
        db as never,
        createAuthzMock() as never,
        new MediaOptimizerService(),
        driversMock as never,
      );

      const file = await service.downloadAsset(ACTOR_ID, ASSET_ID);
      expect(file.servedFromBackendCode).toBe('arvan-s3-backup');
      expect(file.buffer.equals(content)).toBe(true);
      expect(driversMock.getObject).toHaveBeenCalledTimes(2);
    });

    it('refuses archiving/deleting legal or legalHold assets', async () => {
      const db = {
        mediaAsset: {
          findFirst: vi.fn().mockResolvedValue({
            id: ASSET_ID,
            category: AssetCategory.KYC_IDENTITY,
            legalHold: true,
            replicas: [],
          }),
        },
      };
      const service = new StorageService(
        db as never,
        createAuthzMock() as never,
        new MediaOptimizerService(),
        {} as never,
      );

      await expect(service.archiveAsset(ACTOR_ID, ASSET_ID)).rejects.toThrow(ConflictException);
    });
  });
});
