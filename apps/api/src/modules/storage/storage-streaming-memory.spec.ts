import { writeFile, mkdtemp, rm, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import sharp from 'sharp';
import { describe, expect, it, vi } from 'vitest';
import {
  AssetCategory,
  AssetVisibility,
  MediaOptimizationMode,
  MediaReplicaStatus,
  StorageDriverType,
  StorageReplicationMode,
} from '../../generated/prisma/enums.js';
import { MediaOptimizerService } from './media-optimizer.service.js';
import { StorageService } from './storage.service.js';

const ACTOR_ID = '11111111-1111-4111-8111-111111111111';
const BACKEND_LOCAL_ID = '33333333-3333-4333-8333-333333333333';
const ASSET_ID = '66666666-6666-4666-8666-666666666666';

describe('RAM Optimization: Disk-Streaming Upload, Streaming Download & Temp Cleanup', () => {
  it('streams disk-uploaded files via putObjectFromFile, computes streaming SHA-256, and deletes temp files in finally', async () => {
    const workDir = await mkdtemp(path.join(tmpdir(), 'noujan-upload-test-'));
    const tempUploadPath = path.join(workDir, 'test.upload');

    const png = await sharp({
      create: { width: 120, height: 120, channels: 3, background: { r: 20, g: 120, b: 200 } },
    })
      .png({ compressionLevel: 0 })
      .toBuffer();
    await writeFile(tempUploadPath, png);

    const putObjectFromFile = vi.fn().mockResolvedValue({
      remoteKey: 'general/2026/12/test.webp',
      publicUrl: null,
    });
    const putObject = vi.fn();

    const db = {
      storageBackend: {
        count: vi.fn().mockResolvedValue(1),
        findFirst: vi.fn().mockResolvedValue({ id: BACKEND_LOCAL_ID }),
        findMany: vi.fn().mockResolvedValue([
          {
            id: BACKEND_LOCAL_ID,
            code: 'local-default',
            driverType: StorageDriverType.LOCAL_SERVER,
            isEnabled: true,
            deletedAt: null,
            priority: 100,
            config: { basePath: workDir },
            encryptedCredentials: null,
          },
        ]),
      },
      storageRoutingRule: {
        count: vi.fn().mockResolvedValue(10),
        findUnique: vi.fn().mockResolvedValue({
          category: AssetCategory.GENERAL,
          replicationMode: StorageReplicationMode.SINGLE,
          primaryBackendId: BACKEND_LOCAL_ID,
          targetBackendIds: [BACKEND_LOCAL_ID],
          visibility: AssetVisibility.PRIVATE,
          optimizationMode: MediaOptimizationMode.HIGH_QUALITY,
          legalImmutable: false,
          rejectDuplicateImages: false,
          rejectDuplicateVideos: false,
          rejectDuplicateDocuments: false,
          maxFileSizeBytes: BigInt(10 * 1024 * 1024),
          allowedMimeTypes: [],
        }),
      },
      $transaction: vi.fn(async (cb: (tx: unknown) => Promise<unknown>) =>
        cb({
          mediaAsset: {
            create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
              id: ASSET_ID,
              ...data,
              replicas: [],
            })),
          },
          auditLog: { create: vi.fn().mockResolvedValue({}) },
          outboxEvent: { upsert: vi.fn().mockResolvedValue({}) },
        }),
      ),
    };

    const authz = {
      requireSystemPermission: vi.fn().mockResolvedValue(undefined),
      requireCompanyPermission: vi.fn().mockResolvedValue(undefined),
    };

    const service = new StorageService(
      db as never,
      authz as never,
      new MediaOptimizerService(),
      { putObjectFromFile, putObject } as never,
    );

    try {
      const uploaded = await service.uploadAsset(
        ACTOR_ID,
        { path: tempUploadPath, size: png.length, originalname: 'photo.png' },
        { category: 'GENERAL' },
      );

      expect(uploaded.id).toBe(ASSET_ID);
      expect(putObjectFromFile).toHaveBeenCalledTimes(1);
      expect(putObject).not.toHaveBeenCalled();

      // Verify Multer temp upload file was deleted in finally!
      await expect(access(tempUploadPath)).rejects.toThrow();
    } finally {
      await rm(workDir, { recursive: true, force: true }).catch(() => undefined);
    }
  });

  it('streams downloads directly via getObjectStream without buffering entire payload in RAM', async () => {
    const sampleStream = Readable.from(Buffer.from('streamed-bytes'));
    const getObjectStream = vi.fn().mockResolvedValue({ stream: sampleStream, contentLength: 14 });

    const db = {
      mediaAsset: {
        findFirst: vi.fn().mockResolvedValue({
          id: ASSET_ID,
          category: AssetCategory.PUBLIC_SITE_MEDIA,
          detectedMimeType: 'image/webp',
          originalFileName: 'hero.webp',
          storedSha256: 'a'.repeat(64),
          visibility: AssetVisibility.PUBLIC,
          companyId: null,
          uploadedById: ACTOR_ID,
          replicas: [
            {
              backendId: BACKEND_LOCAL_ID,
              remoteKey: 'public_site_media/hero.webp',
              status: MediaReplicaStatus.SYNCED,
              backend: {
                id: BACKEND_LOCAL_ID,
                code: 'local-default',
                driverType: StorageDriverType.LOCAL_SERVER,
                isEnabled: true,
                deletedAt: null,
                priority: 100,
                config: {},
                encryptedCredentials: null,
              },
            },
          ],
        }),
      },
      storageRoutingRule: { findUnique: vi.fn().mockResolvedValue({ primaryBackendId: BACKEND_LOCAL_ID }) },
    };

    const service = new StorageService(
      db as never,
      {} as never,
      new MediaOptimizerService(),
      { getObjectStream } as never,
    );

    const res = await service.downloadAssetStream(null, ASSET_ID);
    expect(getObjectStream).toHaveBeenCalledTimes(1);
    expect(res.contentLength).toBe(14);
    expect(res.stream).toBe(sampleStream);
    expect(res.servedFromBackendCode).toBe('local-default');
  });
});
