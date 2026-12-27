import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { open, readdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import type { Readable } from 'node:stream';
import type { Prisma } from '../../generated/prisma/client.js';
import {
  AssetCategory,
  AssetVisibility,
  AuditSource,
  AuditStatus,
  MediaKind,
  MediaOptimizationMode,
  MediaReplicaStatus,
  StorageDriverType,
  StorageReplicationMode,
} from '../../generated/prisma/enums.js';
import { toBigIntAmount, toJsonAmount } from '../../common/utils/money.util.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuthorizationService } from '../authorization/authorization.service.js';
import { detectFileSignature, sanitizeOriginalFileName } from './file-magic.util.js';
import { MediaOptimizerService } from './media-optimizer.service.js';
import { encryptStorageCredentials } from './storage-crypto.util.js';
import {
  DEFAULT_LOCAL_BACKEND_SEED,
  DEFAULT_STORAGE_ROUTING_RULES,
  LEGAL_IMMUTABLE_CATEGORIES,
} from './storage-defaults.catalog.js';
import { BackendRuntimeDescriptor, StorageDriversService } from './storage-drivers.service.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CODE_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DRIVER_TYPES = [
  'LOCAL_SERVER',
  'S3_COMPATIBLE',
  'DOWNLOAD_HOST_HTTP',
  'DOWNLOAD_HOST_FTP',
  'DOWNLOAD_HOST_SFTP',
] as const;
const ASSET_CATEGORIES = [
  'KYC_IDENTITY',
  'CONTRACT_DOCUMENT',
  'FINANCIAL_RECEIPT',
  'ARTICLE_MEDIA',
  'PUBLIC_SITE_MEDIA',
  'TRAINING_MEDIA',
  'PROJECT_ONBOARDING',
  'TICKET_ATTACHMENT',
  'SOFTWARE_ARTIFACT',
  'GENERAL',
] as const;
const REPLICATION_MODES = ['SINGLE', 'MULTI_SELECTED', 'ALL_ACTIVE'] as const;
const OPTIMIZATION_MODES = ['NONE', 'LOSSLESS', 'HIGH_QUALITY'] as const;
const VISIBILITIES = ['PRIVATE', 'PUBLIC'] as const;
const MEDIA_KINDS = ['IMAGE', 'VIDEO', 'DOCUMENT', 'AUDIO', 'ARCHIVE', 'OTHER'] as const;

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new BadRequestException('INVALID_REQUEST_BODY');
  }
  return value as Record<string, unknown>;
}

export interface UploadedFilePayload {
  originalname?: string;
  mimetype?: string;
  size: number;
  buffer?: Buffer;
  path?: string;
}

const UPLOAD_TEMP_DIR = path.resolve(process.cwd(), 'storage', 'tmp', 'uploads');
const ORPHAN_TEMP_MAX_AGE_MS = 60 * 60 * 1000; // 1 hour

async function readFileHeaderBytes(filePath: string, maxBytes = 8192): Promise<Buffer> {
  const handle = await open(filePath, 'r');
  try {
    const buf = Buffer.alloc(maxBytes);
    const { bytesRead } = await handle.read(buf, 0, maxBytes, 0);
    return buf.subarray(0, bytesRead);
  } finally {
    await handle.close();
  }
}

async function computeFileSha256(filePath: string): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const hash = createHash('sha256');
    const stream = createReadStream(filePath);
    stream.on('data', chunk => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

@Injectable()
export class StorageService implements OnModuleInit, OnModuleDestroy {
  private orphanCleanupTimer: NodeJS.Timeout | null = null;

  constructor(
    private readonly db: PrismaService,
    private readonly authorization: AuthorizationService,
    private readonly optimizer: MediaOptimizerService,
    private readonly drivers: StorageDriversService,
  ) {}

  onModuleInit() {
    if (process.env.NODE_ENV === 'test') return;
    void this.cleanupOrphanTempFiles().catch(() => undefined);
    this.orphanCleanupTimer = setInterval(() => {
      void this.cleanupOrphanTempFiles().catch(() => undefined);
    }, 30 * 60 * 1000);
    this.orphanCleanupTimer.unref();
  }

  onModuleDestroy() {
    if (this.orphanCleanupTimer) {
      clearInterval(this.orphanCleanupTimer);
      this.orphanCleanupTimer = null;
    }
  }

  async cleanupOrphanTempFiles(maxAgeMs = ORPHAN_TEMP_MAX_AGE_MS): Promise<number> {
    let removed = 0;
    try {
      const entries = await readdir(UPLOAD_TEMP_DIR);
      const cutoff = Date.now() - maxAgeMs;
      for (const name of entries) {
        if (!name.endsWith('.upload') && !name.includes('.opt')) continue;
        const fullPath = path.join(UPLOAD_TEMP_DIR, name);
        try {
          const info = await stat(fullPath);
          if (info.isFile() && info.mtimeMs < cutoff) {
            await rm(fullPath, { force: true });
            removed++;
          }
        } catch {
          // ignore race condition
        }
      }
    } catch {
      // temp dir may not exist yet
    }
    return removed;
  }

  // =========================================================================
  // 1. Admin Storage Backend Management (Local, S3 Cloud, Download Hosts)
  // =========================================================================

  async getPublicUploadLimits() {
    const rules = await this.db.storageRoutingRule.findMany({
      orderBy: { category: 'asc' },
      select: {
        category: true,
        label: true,
        maxFileSizeBytes: true,
        allowedMimeTypes: true,
        rejectDuplicateImages: true,
        rejectDuplicateVideos: true,
        visibility: true,
      },
    });
    const configuredMaxMb = Math.max(1, Number(process.env.STORAGE_MAX_UPLOAD_MB ?? 200) || 200);
    return {
      globalCeilingBytes: configuredMaxMb * 1024 * 1024,
      globalCeilingMb: configuredMaxMb,
      categories: rules.map(r => {
        const bytes = Number(r.maxFileSizeBytes);
        return {
          category: r.category,
          label: r.label,
          maxFileSizeBytes: bytes,
          maxFileSizeMb: Number((bytes / (1024 * 1024)).toFixed(2)),
          allowedMimeTypes: r.allowedMimeTypes,
          rejectDuplicateImages: r.rejectDuplicateImages,
          rejectDuplicateVideos: r.rejectDuplicateVideos,
          visibility: r.visibility,
        };
      }),
    };
  }

  async listBackends(actorId: string) {
    await this.authorization.requireSystemPermission(actorId, 'storage.manage');
    const backends = await this.db.storageBackend.findMany({
      where: { deletedAt: null },
      orderBy: [{ isDefault: 'desc' }, { priority: 'asc' }, { createdAt: 'asc' }],
      include: {
        _count: {
          select: {
            replicas: { where: { status: MediaReplicaStatus.SYNCED } },
          },
        },
      },
    });

    return backends.map(b => this.serializeBackend(b, b._count.replicas));
  }

  async createBackend(actorId: string, raw: unknown, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'storage.manage');
    const body = asRecord(raw);

    if (typeof body.code !== 'string' || !CODE_RE.test(body.code.trim()) || body.code.length > 80) {
      throw new BadRequestException('INVALID_BACKEND_CODE');
    }
    if (typeof body.name !== 'string' || !body.name.trim() || body.name.length > 150) {
      throw new BadRequestException('INVALID_BACKEND_NAME');
    }
    if (typeof body.driverType !== 'string' || !(DRIVER_TYPES as readonly string[]).includes(body.driverType)) {
      throw new BadRequestException('INVALID_STORAGE_DRIVER_TYPE');
    }

    const code = body.code.trim();
    const name = body.name.trim();
    const driverType = body.driverType as StorageDriverType;
    const isEnabled = body.isEnabled === undefined ? true : body.isEnabled === true;
    const isDefault = body.isDefault === true;
    const priority = body.priority === undefined ? 100 : body.priority;
    if (!Number.isSafeInteger(priority) || (priority as number) < 0 || (priority as number) > 10_000) {
      throw new BadRequestException('INVALID_BACKEND_PRIORITY');
    }

    const config = this.validateDriverConfig(driverType, body.config);
    const credentials = this.validateCredentials(body.credentials);
    const encryptedCredentials =
      Object.keys(credentials).length > 0 ? encryptStorageCredentials(credentials) : null;

    return this.db.$transaction(async tx => {
      const existing = await tx.storageBackend.findUnique({ where: { code }, select: { id: true } });
      if (existing) throw new ConflictException('STORAGE_BACKEND_CODE_EXISTS');

      if (isDefault) {
        await tx.storageBackend.updateMany({ where: { isDefault: true }, data: { isDefault: false } });
      }

      const created = await tx.storageBackend.create({
        data: {
          code,
          name,
          driverType,
          isEnabled,
          isDefault,
          priority: priority as number,
          config: config as Prisma.InputJsonValue,
          encryptedCredentials,
          createdById: actorId,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'storage.backend.created',
          resourceType: 'StorageBackend',
          resourceId: created.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { code, name, driverType, isEnabled, isDefault, priority },
        },
      });

      return this.serializeBackend(created, 0);
    });
  }

  async updateBackend(actorId: string, backendId: string, raw: unknown, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'storage.manage');
    const body = asRecord(raw);

    return this.db.$transaction(async tx => {
      const current = await tx.storageBackend.findFirst({ where: { id: backendId, deletedAt: null } });
      if (!current) throw new NotFoundException('STORAGE_BACKEND_NOT_FOUND');

      const data: Prisma.StorageBackendUpdateInput = {};
      if (body.name !== undefined) {
        if (typeof body.name !== 'string' || !body.name.trim() || body.name.length > 150) {
          throw new BadRequestException('INVALID_BACKEND_NAME');
        }
        data.name = body.name.trim();
      }
      if (body.isEnabled !== undefined) {
        if (typeof body.isEnabled !== 'boolean') throw new BadRequestException('INVALID_IS_ENABLED');
        if (!body.isEnabled) {
          const otherEnabled = await tx.storageBackend.count({
            where: { id: { not: backendId }, isEnabled: true, deletedAt: null },
          });
          if (otherEnabled === 0) throw new ConflictException('CANNOT_DISABLE_LAST_ACTIVE_BACKEND');
        }
        data.isEnabled = body.isEnabled;
      }
      if (body.priority !== undefined) {
        if (!Number.isSafeInteger(body.priority) || (body.priority as number) < 0 || (body.priority as number) > 10_000) {
          throw new BadRequestException('INVALID_BACKEND_PRIORITY');
        }
        data.priority = body.priority as number;
      }
      if (body.isDefault !== undefined) {
        if (typeof body.isDefault !== 'boolean') throw new BadRequestException('INVALID_IS_DEFAULT');
        if (body.isDefault) {
          await tx.storageBackend.updateMany({ where: { id: { not: backendId }, isDefault: true }, data: { isDefault: false } });
        }
        data.isDefault = body.isDefault;
      }
      if (body.config !== undefined) {
        const validated = this.validateDriverConfig(current.driverType, body.config);
        data.config = validated as Prisma.InputJsonValue;
      }
      if (body.credentials !== undefined) {
        if (body.credentials === null) {
          data.encryptedCredentials = null;
        } else {
          const creds = this.validateCredentials(body.credentials);
          data.encryptedCredentials = Object.keys(creds).length > 0 ? encryptStorageCredentials(creds) : null;
        }
      }

      const updated = await tx.storageBackend.update({ where: { id: backendId }, data });
      const syncedReplicas = await tx.mediaAssetReplica.count({
        where: { backendId, status: MediaReplicaStatus.SYNCED },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'storage.backend.updated',
          resourceType: 'StorageBackend',
          resourceId: backendId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          oldValues: { name: current.name, isEnabled: current.isEnabled, isDefault: current.isDefault, priority: current.priority },
          newValues: { name: updated.name, isEnabled: updated.isEnabled, isDefault: updated.isDefault, priority: updated.priority },
        },
      });

      return this.serializeBackend(updated, syncedReplicas);
    });
  }

  async deleteBackend(actorId: string, backendId: string, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'storage.manage');
    const now = new Date();

    return this.db.$transaction(async tx => {
      const current = await tx.storageBackend.findFirst({ where: { id: backendId, deletedAt: null } });
      if (!current) throw new NotFoundException('STORAGE_BACKEND_NOT_FOUND');

      const otherEnabled = await tx.storageBackend.count({
        where: { id: { not: backendId }, isEnabled: true, deletedAt: null },
      });
      if (otherEnabled === 0) throw new ConflictException('CANNOT_DELETE_LAST_ACTIVE_BACKEND');

      const activeReplicas = await tx.mediaAssetReplica.count({
        where: { backendId, status: MediaReplicaStatus.SYNCED, asset: { deletedAt: null } },
      });
      if (activeReplicas > 0) {
        throw new ConflictException('STORAGE_BACKEND_HAS_ACTIVE_REPLICAS');
      }

      const referencingPrimary = await tx.storageRoutingRule.count({ where: { primaryBackendId: backendId } });
      if (referencingPrimary > 0) {
        throw new ConflictException('STORAGE_BACKEND_REFERENCED_BY_ROUTING_RULE');
      }

      await tx.storageBackend.update({
        where: { id: backendId },
        data: { isEnabled: false, isDefault: false, deletedAt: now },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'storage.backend.deleted',
          resourceType: 'StorageBackend',
          resourceId: backendId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          oldValues: { code: current.code, driverType: current.driverType },
        },
      });

      return { id: backendId, code: current.code, deleted: true };
    });
  }

  async testBackendConnection(actorId: string, backendId: string) {
    await this.authorization.requireSystemPermission(actorId, 'storage.manage');
    const backend = await this.db.storageBackend.findFirst({ where: { id: backendId, deletedAt: null } });
    if (!backend) throw new NotFoundException('STORAGE_BACKEND_NOT_FOUND');

    const result = await this.drivers.testConnection(this.toRuntimeDescriptor(backend));
    const checkedAt = new Date();

    await this.db.storageBackend.update({
      where: { id: backendId },
      data: {
        lastHealthStatus: result.healthy ? 'HEALTHY' : 'UNHEALTHY',
        lastHealthCheckedAt: checkedAt,
        lastHealthError: result.healthy ? null : result.message,
      },
    });

    return {
      backendId,
      code: backend.code,
      driverType: backend.driverType,
      ...result,
      checkedAt: checkedAt.toISOString(),
    };
  }

  // =========================================================================
  // 2. Category Routing Rules (Single / Multi-Selected / All Active Backends)
  // =========================================================================

  async listRoutingRules(actorId: string) {
    await this.authorization.requireSystemPermission(actorId, 'storage.manage');
    await this.ensureDefaultStorageBootstrapped();

    const rules = await this.db.storageRoutingRule.findMany({
      orderBy: { category: 'asc' },
      include: {
        primaryBackend: { select: { id: true, code: true, name: true, driverType: true, isEnabled: true } },
      },
    });
    return rules.map(rule => this.serializeRule(rule));
  }

  async upsertRoutingRule(actorId: string, rawCategory: string, raw: unknown, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'storage.manage');
    if (!(ASSET_CATEGORIES as readonly string[]).includes(rawCategory)) {
      throw new BadRequestException('INVALID_ASSET_CATEGORY');
    }
    const category = rawCategory as AssetCategory;
    const body = asRecord(raw);

    if (typeof body.replicationMode !== 'string' || !(REPLICATION_MODES as readonly string[]).includes(body.replicationMode)) {
      throw new BadRequestException('INVALID_REPLICATION_MODE');
    }
    const replicationMode = body.replicationMode as StorageReplicationMode;

    const legalImmutable = LEGAL_IMMUTABLE_CATEGORIES.has(category);
    const defaultRule = DEFAULT_STORAGE_ROUTING_RULES.find(r => r.category === category);
    const optimizationMode =
      body.optimizationMode === undefined
        ? (defaultRule?.optimizationMode ?? MediaOptimizationMode.HIGH_QUALITY)
        : body.optimizationMode;

    if (typeof optimizationMode !== 'string' || !(OPTIMIZATION_MODES as readonly string[]).includes(optimizationMode)) {
      throw new BadRequestException('INVALID_OPTIMIZATION_MODE');
    }
    if (legalImmutable && optimizationMode === MediaOptimizationMode.HIGH_QUALITY) {
      throw new BadRequestException('LEGAL_CATEGORY_CANNOT_USE_LOSSY_COMPRESSION');
    }

    const visibility =
      body.visibility === undefined ? (defaultRule?.visibility ?? AssetVisibility.PRIVATE) : body.visibility;
    if (typeof visibility !== 'string' || !(VISIBILITIES as readonly string[]).includes(visibility)) {
      throw new BadRequestException('INVALID_ASSET_VISIBILITY');
    }
    if (legalImmutable && visibility === AssetVisibility.PUBLIC) {
      throw new BadRequestException('LEGAL_CATEGORY_MUST_BE_PRIVATE');
    }

    const primaryBackendId = this.optionalUuid(body.primaryBackendId, 'INVALID_PRIMARY_BACKEND_ID');
    let targetBackendIds: string[] = [];
    if (body.targetBackendIds !== undefined) {
      if (!Array.isArray(body.targetBackendIds) || !body.targetBackendIds.every(id => typeof id === 'string' && UUID_RE.test(id))) {
        throw new BadRequestException('INVALID_TARGET_BACKEND_IDS');
      }
      targetBackendIds = [...new Set(body.targetBackendIds)];
    }

    if (replicationMode === StorageReplicationMode.SINGLE && !primaryBackendId && targetBackendIds.length === 0) {
      throw new BadRequestException('PRIMARY_BACKEND_REQUIRED_FOR_SINGLE_MODE');
    }
    if (replicationMode === StorageReplicationMode.MULTI_SELECTED && targetBackendIds.length === 0) {
      throw new BadRequestException('TARGET_BACKENDS_REQUIRED_FOR_MULTI_MODE');
    }

    const maxFileSizeBytes =
      body.maxFileSizeBytes === undefined
        ? (defaultRule?.maxFileSizeBytes ?? 52_428_800n)
        : toBigIntAmount(body.maxFileSizeBytes as bigint | number | string);
    if (maxFileSizeBytes === null || maxFileSizeBytes <= 0n || maxFileSizeBytes > 5n * 1024n * 1024n * 1024n) {
      throw new BadRequestException('INVALID_MAX_FILE_SIZE_BYTES');
    }

    const allowedMimeTypes =
      body.allowedMimeTypes === undefined
        ? (defaultRule?.allowedMimeTypes ?? [])
        : body.allowedMimeTypes;
    if (!Array.isArray(allowedMimeTypes) || allowedMimeTypes.length === 0 || !allowedMimeTypes.every(m => typeof m === 'string' && /^[a-z0-9.+-]+\/[a-z0-9.+-]+$/i.test(m))) {
      throw new BadRequestException('INVALID_ALLOWED_MIME_TYPES');
    }

    const label =
      typeof body.label === 'string' && body.label.trim()
        ? body.label.trim().slice(0, 150)
        : (defaultRule?.label ?? category);

    const rejectDuplicateImages =
      body.rejectDuplicateImages === undefined ? true : body.rejectDuplicateImages === true;
    const rejectDuplicateVideos =
      body.rejectDuplicateVideos === undefined ? true : body.rejectDuplicateVideos === true;
    const rejectDuplicateDocuments =
      body.rejectDuplicateDocuments === undefined ? false : body.rejectDuplicateDocuments === true;

    return this.db.$transaction(async tx => {
      const checkIds = [...new Set([...(primaryBackendId ? [primaryBackendId] : []), ...targetBackendIds])];
      if (checkIds.length > 0) {
        const found = await tx.storageBackend.findMany({
          where: { id: { in: checkIds }, deletedAt: null },
          select: { id: true, isEnabled: true },
        });
        if (found.length !== checkIds.length) {
          throw new NotFoundException('STORAGE_BACKEND_NOT_FOUND');
        }
        if (found.some(b => !b.isEnabled)) {
          throw new ConflictException('STORAGE_BACKEND_DISABLED');
        }
      }

      const resolvedPrimary = primaryBackendId ?? targetBackendIds[0] ?? null;
      const normalizedTargets =
        resolvedPrimary && replicationMode !== StorageReplicationMode.ALL_ACTIVE
          ? [...new Set([resolvedPrimary, ...targetBackendIds])]
          : targetBackendIds;

      const saved = await tx.storageRoutingRule.upsert({
        where: { category },
        create: {
          category,
          label,
          replicationMode,
          primaryBackendId: resolvedPrimary,
          targetBackendIds: normalizedTargets,
          visibility: visibility as AssetVisibility,
          optimizationMode: optimizationMode as MediaOptimizationMode,
          legalImmutable,
          rejectDuplicateImages,
          rejectDuplicateVideos,
          rejectDuplicateDocuments,
          maxFileSizeBytes,
          allowedMimeTypes,
          updatedById: actorId,
        },
        update: {
          label,
          replicationMode,
          primaryBackendId: resolvedPrimary,
          targetBackendIds: normalizedTargets,
          visibility: visibility as AssetVisibility,
          optimizationMode: optimizationMode as MediaOptimizationMode,
          legalImmutable,
          rejectDuplicateImages,
          rejectDuplicateVideos,
          rejectDuplicateDocuments,
          maxFileSizeBytes,
          allowedMimeTypes,
          updatedById: actorId,
        },
        include: {
          primaryBackend: { select: { id: true, code: true, name: true, driverType: true, isEnabled: true } },
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'storage.routing_rule.updated',
          resourceType: 'StorageRoutingRule',
          resourceId: saved.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: {
            category,
            replicationMode,
            primaryBackendId: resolvedPrimary,
            targetBackendIds: normalizedTargets,
            optimizationMode,
            rejectDuplicateImages,
            rejectDuplicateVideos,
          },
        },
      });

      return this.serializeRule(saved);
    });
  }

  // =========================================================================
  // 3. Custom Upload Engine (Magic Bytes + Deduplication + Smart Compression + Multi-Target Sync)
  // =========================================================================

  async uploadAsset(
    actorId: string,
    file: UploadedFilePayload | undefined,
    metaRaw: Record<string, unknown>,
    requestId?: string,
  ) {
    const tempFilesToCleanup: string[] = [];
    if (file?.path) tempFilesToCleanup.push(file.path);

    try {
      const hasDiskFile = Boolean(file?.path && typeof file.path === 'string');
      const hasBuffer = Boolean(file && Buffer.isBuffer(file.buffer) && file.buffer.length > 0);
      if (!file || (!hasDiskFile && !hasBuffer)) {
        throw new BadRequestException('FILE_REQUIRED');
      }

      const fileSizeNumber = hasDiskFile ? (await stat(file.path!)).size : file.buffer!.length;
      if (fileSizeNumber <= 0) {
        throw new BadRequestException('FILE_REQUIRED');
      }

      const rawCategory = typeof metaRaw.category === 'string' ? metaRaw.category.trim().toUpperCase() : 'GENERAL';
      if (!(ASSET_CATEGORIES as readonly string[]).includes(rawCategory)) {
        throw new BadRequestException('INVALID_ASSET_CATEGORY');
      }
      const category = rawCategory as AssetCategory;
      const companyId = this.optionalUuid(metaRaw.companyId, 'INVALID_COMPANY_ID');
      const projectId = this.optionalUuid(metaRaw.projectId, 'INVALID_PROJECT_ID');
      if (projectId && !companyId) {
        throw new BadRequestException('COMPANY_ID_REQUIRED_WITH_PROJECT_ID');
      }

      await this.authorizeUpload(actorId, category, companyId);
      await this.ensureDefaultStorageBootstrapped();

      if (companyId) {
        const company = await this.db.company.findFirst({ where: { id: companyId, isActive: true, deletedAt: null }, select: { id: true } });
        if (!company) throw new NotFoundException('COMPANY_NOT_FOUND');
        if (projectId) {
          const project = await this.db.project.findFirst({ where: { id: projectId, companyId, deletedAt: null }, select: { id: true } });
          if (!project) throw new NotFoundException('PROJECT_NOT_FOUND_IN_COMPANY');
        }
      }

      const rule = await this.db.storageRoutingRule.findUnique({ where: { category } });
      if (!rule) throw new ConflictException('STORAGE_ROUTING_RULE_NOT_CONFIGURED');

      // 1) Size check
      const originalSize = BigInt(fileSizeNumber);
      if (originalSize > rule.maxFileSizeBytes) {
        throw new BadRequestException('FILE_TOO_LARGE');
      }

      // 2) Magic-byte inspection (reads ONLY first 8KB header when on disk — zero full-file RAM!)
      const headerBytes = hasDiskFile ? await readFileHeaderBytes(file.path!, 8192) : file.buffer!;
      const signature = detectFileSignature(headerBytes);
      if (!signature) {
        throw new BadRequestException('UNSUPPORTED_OR_SPOOFED_FILE_TYPE');
      }
      const allowedMimes = Array.isArray(rule.allowedMimeTypes)
        ? rule.allowedMimeTypes.filter((m): m is string => typeof m === 'string')
        : [];
      if (allowedMimes.length > 0 && !allowedMimes.includes(signature.mimeType)) {
        throw new BadRequestException('MIME_TYPE_NOT_ALLOWED_FOR_CATEGORY');
      }

      // 3) Original SHA-256 duplicate check (streaming SHA-256 on disk — ~64KB RAM!)
      const originalSha256 = hasDiskFile
        ? await computeFileSha256(file.path!)
        : createHash('sha256').update(file.buffer!).digest('hex');
      const shouldRejectDuplicate =
        (signature.mediaKind === MediaKind.IMAGE && rule.rejectDuplicateImages) ||
        (signature.mediaKind === MediaKind.VIDEO && rule.rejectDuplicateVideos) ||
        (signature.mediaKind === MediaKind.DOCUMENT && rule.rejectDuplicateDocuments);

      if (shouldRejectDuplicate) {
        await this.assertNotDuplicateHash(originalSha256, signature.mediaKind, rule.visibility, companyId);
      }

      // 4) Smart legal-safe optimization (file-path streaming when on disk)
      let finalMimeType = signature.mimeType;
      let finalExtension = signature.extension;
      let finalSizeNumber = fileSizeNumber;
      let optimizationApplied = false;
      let width: number | null = null;
      let height: number | null = null;
      let optimizationSummary: Record<string, unknown> = {};
      let storedSha256 = originalSha256;
      let finalDiskPath: string | null = null;
      let finalBuffer: Buffer | null = null;

      if (hasDiskFile) {
        const opt = await this.optimizer.optimizeFile({
          filePath: file.path!,
          originalSizeBytes: fileSizeNumber,
          mimeType: signature.mimeType,
          extension: signature.extension,
          mediaKind: signature.mediaKind,
          mode: rule.optimizationMode,
          legalImmutable: rule.legalImmutable,
        });
        if (opt.isNewTempFile) tempFilesToCleanup.push(opt.outputPath);
        finalDiskPath = opt.outputPath;
        finalSizeNumber = opt.outputSizeBytes;
        finalMimeType = opt.mimeType;
        finalExtension = opt.extension;
        optimizationApplied = opt.optimizationApplied;
        width = opt.width;
        height = opt.height;
        optimizationSummary = opt.summary;
        storedSha256 = opt.outputPath === file.path ? originalSha256 : await computeFileSha256(opt.outputPath);
      } else {
        const opt = await this.optimizer.optimize({
          buffer: file.buffer!,
          mimeType: signature.mimeType,
          extension: signature.extension,
          mediaKind: signature.mediaKind,
          mode: rule.optimizationMode,
          legalImmutable: rule.legalImmutable,
        });
        finalBuffer = opt.buffer;
        finalSizeNumber = opt.buffer.length;
        finalMimeType = opt.mimeType;
        finalExtension = opt.extension;
        optimizationApplied = opt.optimizationApplied;
        width = opt.width;
        height = opt.height;
        optimizationSummary = opt.summary;
        storedSha256 = opt.buffer === file.buffer ? originalSha256 : createHash('sha256').update(opt.buffer).digest('hex');
      }

      // 5) Post-optimization SHA-256 duplicate check (catches EXIF-altered identical images)
      if (shouldRejectDuplicate && storedSha256 !== originalSha256) {
        await this.assertNotDuplicateHash(storedSha256, signature.mediaKind, rule.visibility, companyId);
      }

      // 6) Resolve target backends (SINGLE / MULTI_SELECTED / ALL_ACTIVE)
      const targetBackends = await this.resolveTargetBackends(rule);
      if (targetBackends.length === 0) {
        throw new ConflictException('NO_ACTIVE_STORAGE_BACKEND_AVAILABLE');
      }

      // 7) Generate randomized storage key (outside webroot, never user filename)
      const now = new Date();
      const yyyy = String(now.getUTCFullYear());
      const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
      const storageKey = `${category.toLowerCase()}/${yyyy}/${mm}/${randomUUID()}.${finalExtension}`;
      const sanitizedName = sanitizeOriginalFileName(file.originalname);

      // 8) Replicate to all resolved target backends (streamed from disk when on disk!)
      const replicaResults = await Promise.all(
        targetBackends.map(async backend => {
          try {
            const putRes = finalDiskPath
              ? await this.drivers.putObjectFromFile(
                  this.toRuntimeDescriptor(backend),
                  storageKey,
                  finalDiskPath,
                  finalSizeNumber,
                  finalMimeType,
                )
              : await this.drivers.putObject(
                  this.toRuntimeDescriptor(backend),
                  storageKey,
                  finalBuffer!,
                  finalMimeType,
                );
            return {
              backendId: backend.id,
              remoteKey: putRes.remoteKey,
              publicUrl: putRes.publicUrl,
              status: MediaReplicaStatus.SYNCED,
              errorMessage: null as string | null,
              syncedAt: new Date(),
            };
          } catch (error) {
            const msg = error instanceof Error ? error.message.slice(0, 450) : 'UPLOAD_ERROR';
            return {
              backendId: backend.id,
              remoteKey: storageKey,
              publicUrl: null as string | null,
              status: MediaReplicaStatus.FAILED,
              errorMessage: msg,
              syncedAt: null as Date | null,
            };
          }
        }),
      );

      const syncedCount = replicaResults.filter(r => r.status === MediaReplicaStatus.SYNCED).length;
      if (syncedCount === 0) {
        throw new BadGatewayException('ALL_STORAGE_BACKENDS_FAILED');
      }

      const storedSize = BigInt(finalSizeNumber);
      const savedBytes = originalSize > storedSize ? originalSize - storedSize : 0n;
      const legalHold = metaRaw.legalHold === true || metaRaw.legalHold === 'true' || rule.legalImmutable;

      const created = await this.db.$transaction(async tx => {
        const asset = await tx.mediaAsset.create({
          data: {
            storageKey,
            category,
            visibility: rule.visibility,
            mediaKind: signature.mediaKind,
            originalFileName: sanitizedName,
            detectedMimeType: finalMimeType,
            originalMimeType: signature.mimeType,
            originalSizeBytes: originalSize,
            storedSizeBytes: storedSize,
            savedBytes,
            originalSha256,
            storedSha256,
            optimizationMode: rule.optimizationMode,
            optimizationApplied,
            optimizationSummary: optimizationSummary as Prisma.InputJsonValue,
            width,
            height,
            companyId,
            projectId,
            uploadedById: actorId,
            legalHold,
            replicas: {
              create: replicaResults.map(r => ({
                backendId: r.backendId,
                remoteKey: r.remoteKey,
                publicUrl: r.publicUrl,
                status: r.status,
                sizeBytes: storedSize,
                checksumSha256: storedSha256,
                errorMessage: r.errorMessage,
                syncedAt: r.syncedAt,
              })),
            },
          },
          include: {
            replicas: {
              include: {
                backend: { select: { id: true, code: true, name: true, driverType: true, priority: true } },
              },
            },
          },
        });

        await tx.auditLog.create({
          data: {
            actorId,
            requestId: requestId ?? null,
            action: 'media.asset.uploaded',
            resourceType: 'MediaAsset',
            resourceId: asset.id,
            source: AuditSource.API,
            status: AuditStatus.SUCCESS,
            newValues: {
              category,
              mediaKind: signature.mediaKind,
              originalSizeBytes: toJsonAmount(originalSize),
              storedSizeBytes: toJsonAmount(storedSize),
              savedBytes: toJsonAmount(savedBytes),
              optimizationApplied,
              syncedReplicas: syncedCount,
              totalTargets: replicaResults.length,
            },
          },
        });

        await tx.outboxEvent.upsert({
          where: { dedupeKey: `media.asset.uploaded:${asset.id}` },
          create: {
            aggregateType: 'MediaAsset',
            aggregateId: asset.id,
            eventType: 'media.asset.uploaded',
            dedupeKey: `media.asset.uploaded:${asset.id}`,
            payload: {
              assetId: asset.id,
              category,
              companyId,
              projectId,
              mediaKind: signature.mediaKind,
              storedSizeBytes: toJsonAmount(storedSize),
              syncedReplicas: syncedCount,
            },
          },
          update: {},
        });

        return asset;
      });

      return this.serializeAsset(created);
    } finally {
      // Guaranteed cleanup of Multer temp file and any optimized temp file
      for (const tmpPath of tempFilesToCleanup) {
        await rm(tmpPath, { force: true }).catch(() => undefined);
      }
    }
  }

  // =========================================================================
  // 4. Listing, Download with Replica Failover, Re-Sync & Safe Archiving
  // =========================================================================

  async listAdminAssets(
    actorId: string,
    query: { category?: string; mediaKind?: string; companyId?: string; page?: string; limit?: string },
  ) {
    try {
      await this.authorization.requireSystemPermission(actorId, 'storage.manage');
    } catch {
      await this.authorization.requireSystemPermission(actorId, 'storage.upload');
    }

    return this.queryAssets(query, null);
  }

  async listCompanyAssets(
    actorId: string,
    companyId: string,
    query: { category?: string; mediaKind?: string; page?: string; limit?: string },
  ) {
    try {
      await this.authorization.requireCompanyPermission(actorId, companyId, 'company.assets.read');
    } catch {
      await this.authorization.requireSystemPermission(actorId, 'storage.manage');
    }

    return this.queryAssets(query, companyId);
  }

  /**
   * True streaming download (zero full-file RAM buffer) with replica failover.
   */
  async downloadAssetStream(actorId: string | null, assetId: string): Promise<{
    stream: Readable;
    contentLength: number | null;
    mimeType: string;
    fileName: string;
    sha256: string;
    visibility: AssetVisibility;
    servedFromBackendCode: string;
  }> {
    const asset = await this.db.mediaAsset.findFirst({
      where: { id: assetId, deletedAt: null },
      include: {
        replicas: {
          where: { status: MediaReplicaStatus.SYNCED },
          include: { backend: true },
        },
      },
    });
    if (!asset) throw new NotFoundException('MEDIA_ASSET_NOT_FOUND');

    if (asset.visibility !== AssetVisibility.PUBLIC) {
      if (!actorId) throw new NotFoundException('MEDIA_ASSET_NOT_FOUND');
      await this.authorizeReadPrivateAsset(actorId, asset);
    }

    const rule = await this.db.storageRoutingRule.findUnique({
      where: { category: asset.category },
      select: { primaryBackendId: true },
    });

    const orderedReplicas = [...asset.replicas]
      .filter(r => r.backend.isEnabled && !r.backend.deletedAt)
      .sort((a, b) => {
        if (rule?.primaryBackendId) {
          if (a.backendId === rule.primaryBackendId) return -1;
          if (b.backendId === rule.primaryBackendId) return 1;
        }
        return a.backend.priority - b.backend.priority;
      });

    for (const replica of orderedReplicas) {
      try {
        const res = await this.drivers.getObjectStream(this.toRuntimeDescriptor(replica.backend), replica.remoteKey);
        return {
          stream: res.stream,
          contentLength: res.contentLength,
          mimeType: asset.detectedMimeType,
          fileName: asset.originalFileName,
          sha256: asset.storedSha256,
          visibility: asset.visibility,
          servedFromBackendCode: replica.backend.code,
        };
      } catch {
        continue;
      }
    }

    throw new BadGatewayException('NO_HEALTHY_REPLICA_AVAILABLE_FOR_ASSET');
  }

  async downloadAsset(actorId: string | null, assetId: string) {
    const asset = await this.db.mediaAsset.findFirst({
      where: { id: assetId, deletedAt: null },
      include: {
        replicas: {
          where: { status: MediaReplicaStatus.SYNCED },
          include: { backend: true },
        },
      },
    });
    if (!asset) throw new NotFoundException('MEDIA_ASSET_NOT_FOUND');

    if (asset.visibility !== AssetVisibility.PUBLIC) {
      if (!actorId) throw new NotFoundException('MEDIA_ASSET_NOT_FOUND');
      await this.authorizeReadPrivateAsset(actorId, asset);
    }

    return this.downloadVerifiedFromReplicas(asset);
  }

  /**
   * Internal helper for trusted modules (such as Academy entitlement-gated video streaming)
   * after the caller has already enforced domain-specific authorization gates.
   */
  async readVerifiedAssetBuffer(assetId: string) {
    const asset = await this.db.mediaAsset.findFirst({
      where: { id: assetId, deletedAt: null },
      include: {
        replicas: {
          where: { status: MediaReplicaStatus.SYNCED },
          include: { backend: true },
        },
      },
    });
    if (!asset) throw new NotFoundException('MEDIA_ASSET_NOT_FOUND');
    return this.downloadVerifiedFromReplicas(asset);
  }

  private async downloadVerifiedFromReplicas(asset: {
    category: AssetCategory;
    detectedMimeType: string;
    originalFileName: string;
    storedSha256: string;
    visibility: AssetVisibility;
    replicas: Array<{
      backendId: string;
      remoteKey: string;
      backend: {
        id: string;
        code: string;
        driverType: StorageDriverType;
        isEnabled: boolean;
        deletedAt: Date | null;
        priority: number;
        config: Prisma.JsonValue;
        encryptedCredentials: string | null;
      };
    }>;
  }) {
    const rule = await this.db.storageRoutingRule.findUnique({
      where: { category: asset.category },
      select: { primaryBackendId: true },
    });

    const orderedReplicas = [...asset.replicas]
      .filter(r => r.backend.isEnabled && !r.backend.deletedAt)
      .sort((a, b) => {
        if (rule?.primaryBackendId) {
          if (a.backendId === rule.primaryBackendId) return -1;
          if (b.backendId === rule.primaryBackendId) return 1;
        }
        return a.backend.priority - b.backend.priority;
      });

    for (const replica of orderedReplicas) {
      try {
        const buffer = await this.drivers.getObject(this.toRuntimeDescriptor(replica.backend), replica.remoteKey);
        const actualHash = createHash('sha256').update(buffer).digest('hex');
        if (actualHash !== asset.storedSha256) {
          continue;
        }
        return {
          buffer,
          mimeType: asset.detectedMimeType,
          fileName: asset.originalFileName,
          sha256: asset.storedSha256,
          visibility: asset.visibility,
          servedFromBackendCode: replica.backend.code,
        };
      } catch {
        // Automatic failover to next healthy synced replica
        continue;
      }
    }

    throw new BadGatewayException('NO_HEALTHY_REPLICA_AVAILABLE_FOR_ASSET');
  }

  async syncAssetReplicas(actorId: string, assetId: string, raw: unknown = {}, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'storage.manage');
    const body = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};

    const asset = await this.db.mediaAsset.findFirst({
      where: { id: assetId, deletedAt: null },
      include: {
        replicas: { include: { backend: true } },
      },
    });
    if (!asset) throw new NotFoundException('MEDIA_ASSET_NOT_FOUND');

    let targetBackends: Array<{
      id: string;
      code: string;
      driverType: StorageDriverType;
      config: Prisma.JsonValue;
      encryptedCredentials: string | null;
      priority: number;
    }>;

    if (Array.isArray(body.targetBackendIds) && body.targetBackendIds.length > 0) {
      if (!body.targetBackendIds.every(id => typeof id === 'string' && UUID_RE.test(id))) {
        throw new BadRequestException('INVALID_TARGET_BACKEND_IDS');
      }
      targetBackends = await this.db.storageBackend.findMany({
        where: { id: { in: body.targetBackendIds as string[] }, isEnabled: true, deletedAt: null },
        orderBy: { priority: 'asc' },
      });
    } else {
      const rule = await this.db.storageRoutingRule.findUnique({ where: { category: asset.category } });
      if (!rule) throw new ConflictException('STORAGE_ROUTING_RULE_NOT_CONFIGURED');
      targetBackends = await this.resolveTargetBackends(rule);
    }

    const syncedMap = new Set(
      asset.replicas.filter(r => r.status === MediaReplicaStatus.SYNCED).map(r => r.backendId),
    );
    const missingTargets = targetBackends.filter(b => !syncedMap.has(b.id));
    if (missingTargets.length === 0) {
      return { assetId, syncedNow: 0, alreadyInSync: true };
    }

    const source = await this.downloadAsset(actorId, assetId);
    let syncedNow = 0;

    for (const backend of missingTargets) {
      try {
        const putRes = await this.drivers.putObject(
          this.toRuntimeDescriptor(backend),
          asset.storageKey,
          source.buffer,
          asset.detectedMimeType,
        );
        await this.db.mediaAssetReplica.upsert({
          where: { assetId_backendId: { assetId, backendId: backend.id } },
          create: {
            assetId,
            backendId: backend.id,
            remoteKey: putRes.remoteKey,
            publicUrl: putRes.publicUrl,
            status: MediaReplicaStatus.SYNCED,
            sizeBytes: asset.storedSizeBytes,
            checksumSha256: asset.storedSha256,
            syncedAt: new Date(),
          },
          update: {
            remoteKey: putRes.remoteKey,
            publicUrl: putRes.publicUrl,
            status: MediaReplicaStatus.SYNCED,
            errorMessage: null,
            syncedAt: new Date(),
          },
        });
        syncedNow++;
      } catch (error) {
        const msg = error instanceof Error ? error.message.slice(0, 450) : 'SYNC_ERROR';
        await this.db.mediaAssetReplica.upsert({
          where: { assetId_backendId: { assetId, backendId: backend.id } },
          create: {
            assetId,
            backendId: backend.id,
            remoteKey: asset.storageKey,
            status: MediaReplicaStatus.FAILED,
            sizeBytes: asset.storedSizeBytes,
            checksumSha256: asset.storedSha256,
            errorMessage: msg,
          },
          update: {
            status: MediaReplicaStatus.FAILED,
            errorMessage: msg,
          },
        });
      }
    }

    await this.db.auditLog.create({
      data: {
        actorId,
        requestId: requestId ?? null,
        action: 'media.asset.replicas_synced',
        resourceType: 'MediaAsset',
        resourceId: assetId,
        source: AuditSource.API,
        status: AuditStatus.SUCCESS,
        newValues: { attempted: missingTargets.length, syncedNow },
      },
    });

    return { assetId, attempted: missingTargets.length, syncedNow, alreadyInSync: false };
  }

  async archiveAsset(actorId: string, assetId: string, raw: unknown = {}, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'storage.manage');
    const body = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
    const purgeReplicas = body.purgeReplicas === true;

    const asset = await this.db.mediaAsset.findFirst({
      where: { id: assetId, deletedAt: null },
      include: { replicas: { include: { backend: true } } },
    });
    if (!asset) throw new NotFoundException('MEDIA_ASSET_NOT_FOUND');
    if (asset.legalHold || LEGAL_IMMUTABLE_CATEGORIES.has(asset.category)) {
      throw new ConflictException('LEGAL_ASSET_CANNOT_BE_DELETED');
    }

    const now = new Date();
    if (purgeReplicas) {
      for (const replica of asset.replicas) {
        if (replica.status === MediaReplicaStatus.SYNCED && !replica.backend.deletedAt) {
          await this.drivers.deleteObject(this.toRuntimeDescriptor(replica.backend), replica.remoteKey).catch(() => undefined);
          await this.db.mediaAssetReplica.update({
            where: { id: replica.id },
            data: { status: MediaReplicaStatus.DELETED },
          });
        }
      }
    }

    await this.db.$transaction(async tx => {
      await tx.mediaAsset.update({ where: { id: assetId }, data: { deletedAt: now } });
      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'media.asset.archived',
          resourceType: 'MediaAsset',
          resourceId: assetId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { purgeReplicas, deletedAt: now.toISOString() },
        },
      });
    });

    return { id: assetId, archived: true, purgeReplicas };
  }

  // =========================================================================
  // Internal Helpers
  // =========================================================================

  private async ensureDefaultStorageBootstrapped() {
    const backendCount = await this.db.storageBackend.count({ where: { deletedAt: null } });
    let localBackendId: string | null = null;

    if (backendCount === 0) {
      const created = await this.db.storageBackend.create({
        data: {
          code: DEFAULT_LOCAL_BACKEND_SEED.code,
          name: DEFAULT_LOCAL_BACKEND_SEED.name,
          driverType: DEFAULT_LOCAL_BACKEND_SEED.driverType,
          isEnabled: true,
          isDefault: true,
          priority: 100,
          config: DEFAULT_LOCAL_BACKEND_SEED.config as Prisma.InputJsonValue,
        },
      });
      localBackendId = created.id;
    } else {
      const def = await this.db.storageBackend.findFirst({
        where: { deletedAt: null, isEnabled: true },
        orderBy: [{ isDefault: 'desc' }, { priority: 'asc' }],
        select: { id: true },
      });
      localBackendId = def?.id ?? null;
    }

    const ruleCount = await this.db.storageRoutingRule.count();
    if (ruleCount < DEFAULT_STORAGE_ROUTING_RULES.length) {
      for (const rule of DEFAULT_STORAGE_ROUTING_RULES) {
        await this.db.storageRoutingRule.upsert({
          where: { category: rule.category },
          create: {
            category: rule.category,
            label: rule.label,
            replicationMode: rule.replicationMode,
            primaryBackendId: localBackendId,
            targetBackendIds: localBackendId ? [localBackendId] : [],
            visibility: rule.visibility,
            optimizationMode: rule.optimizationMode,
            legalImmutable: rule.legalImmutable,
            rejectDuplicateImages: rule.rejectDuplicateImages,
            rejectDuplicateVideos: rule.rejectDuplicateVideos,
            rejectDuplicateDocuments: rule.rejectDuplicateDocuments,
            maxFileSizeBytes: rule.maxFileSizeBytes,
            allowedMimeTypes: rule.allowedMimeTypes,
          },
          update: {},
        });
      }
    }
  }

  private async authorizeUpload(actorId: string, category: AssetCategory, companyId: string | null) {
    const tenantAllowedCategories: ReadonlySet<AssetCategory> = new Set([
      AssetCategory.KYC_IDENTITY,
      AssetCategory.CONTRACT_DOCUMENT,
      AssetCategory.FINANCIAL_RECEIPT,
      AssetCategory.PROJECT_ONBOARDING,
      AssetCategory.TICKET_ATTACHMENT,
      AssetCategory.GENERAL,
    ]);

    if (companyId && tenantAllowedCategories.has(category)) {
      try {
        await this.authorization.requireCompanyPermission(actorId, companyId, 'company.assets.upload');
        return;
      } catch {
        // Fall back to staff storage permissions
      }
    }

    try {
      await this.authorization.requireSystemPermission(actorId, 'storage.upload');
    } catch {
      await this.authorization.requireSystemPermission(actorId, 'storage.manage');
    }
  }

  private async authorizeReadPrivateAsset(
    actorId: string,
    asset: { companyId: string | null; uploadedById: string },
  ) {
    if (asset.uploadedById === actorId) return;
    if (asset.companyId) {
      try {
        await this.authorization.requireCompanyPermission(actorId, asset.companyId, 'company.assets.read');
        return;
      } catch {
        // Fall through to admin check
      }
    }
    try {
      await this.authorization.requireSystemPermission(actorId, 'storage.manage');
    } catch {
      await this.authorization.requireSystemPermission(actorId, 'storage.upload');
    }
  }

  private async assertNotDuplicateHash(
    sha256: string,
    mediaKind: MediaKind,
    visibility: AssetVisibility,
    companyId: string | null,
  ) {
    const scopeFilter: Prisma.MediaAssetWhereInput =
      visibility === AssetVisibility.PRIVATE && companyId
        ? { companyId }
        : { visibility: AssetVisibility.PUBLIC };

    const duplicate = await this.db.mediaAsset.findFirst({
      where: {
        deletedAt: null,
        mediaKind,
        ...scopeFilter,
        OR: [{ originalSha256: sha256 }, { storedSha256: sha256 }],
      },
      select: { id: true, originalFileName: true, category: true },
    });

    if (duplicate) {
      throw new ConflictException({
        code: 'DUPLICATE_MEDIA_FILE',
        message: 'DUPLICATE_MEDIA_FILE',
        existingAssetId: duplicate.id,
        existingFileName: duplicate.originalFileName,
        existingCategory: duplicate.category,
      });
    }
  }

  private async resolveTargetBackends(rule: {
    replicationMode: StorageReplicationMode;
    primaryBackendId: string | null;
    targetBackendIds: Prisma.JsonValue;
  }) {
    if (rule.replicationMode === StorageReplicationMode.ALL_ACTIVE) {
      return this.db.storageBackend.findMany({
        where: { isEnabled: true, deletedAt: null },
        orderBy: [{ isDefault: 'desc' }, { priority: 'asc' }],
      });
    }

    const configuredIds = Array.isArray(rule.targetBackendIds)
      ? rule.targetBackendIds.filter((id): id is string => typeof id === 'string' && UUID_RE.test(id))
      : [];

    if (rule.replicationMode === StorageReplicationMode.SINGLE) {
      const targetId = rule.primaryBackendId ?? configuredIds[0] ?? null;
      if (targetId) {
        const primary = await this.db.storageBackend.findFirst({
          where: { id: targetId, isEnabled: true, deletedAt: null },
        });
        if (primary) return [primary];
      }
      const fallback = await this.db.storageBackend.findFirst({
        where: { isEnabled: true, deletedAt: null },
        orderBy: [{ isDefault: 'desc' }, { priority: 'asc' }],
      });
      return fallback ? [fallback] : [];
    }

    // MULTI_SELECTED
    const ids = [...new Set([...(rule.primaryBackendId ? [rule.primaryBackendId] : []), ...configuredIds])];
    if (ids.length === 0) {
      const fallback = await this.db.storageBackend.findFirst({
        where: { isEnabled: true, deletedAt: null },
        orderBy: [{ isDefault: 'desc' }, { priority: 'asc' }],
      });
      return fallback ? [fallback] : [];
    }
    const found = await this.db.storageBackend.findMany({
      where: { id: { in: ids }, isEnabled: true, deletedAt: null },
      orderBy: { priority: 'asc' },
    });
    return found.sort((a, b) => {
      if (rule.primaryBackendId) {
        if (a.id === rule.primaryBackendId) return -1;
        if (b.id === rule.primaryBackendId) return 1;
      }
      return a.priority - b.priority;
    });
  }

  private async queryAssets(
    query: { category?: string; mediaKind?: string; companyId?: string; page?: string; limit?: string },
    forcedCompanyId: string | null,
  ) {
    const page = query.page === undefined ? 1 : Number(query.page);
    const limit = query.limit === undefined ? 20 : Number(query.limit);
    if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
      throw new BadRequestException('INVALID_PAGINATION');
    }
    if (query.category !== undefined && !(ASSET_CATEGORIES as readonly string[]).includes(query.category)) {
      throw new BadRequestException('INVALID_ASSET_CATEGORY');
    }
    if (query.mediaKind !== undefined && !(MEDIA_KINDS as readonly string[]).includes(query.mediaKind)) {
      throw new BadRequestException('INVALID_MEDIA_KIND');
    }
    const companyId = forcedCompanyId ?? this.optionalUuid(query.companyId, 'INVALID_COMPANY_ID');

    const where: Prisma.MediaAssetWhereInput = {
      deletedAt: null,
      ...(companyId ? { companyId } : {}),
      ...(query.category ? { category: query.category as AssetCategory } : {}),
      ...(query.mediaKind ? { mediaKind: query.mediaKind as MediaKind } : {}),
    };

    const [total, items, agg] = await Promise.all([
      this.db.mediaAsset.count({ where }),
      this.db.mediaAsset.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
        include: {
          replicas: {
            include: {
              backend: { select: { id: true, code: true, name: true, driverType: true, priority: true } },
            },
          },
        },
      }),
      this.db.mediaAsset.aggregate({
        where,
        _sum: { originalSizeBytes: true, storedSizeBytes: true, savedBytes: true },
      }),
    ]);

    return {
      items: items.map(item => this.serializeAsset(item)),
      summary: {
        totalOriginalBytes: toJsonAmount(agg._sum.originalSizeBytes ?? 0n),
        totalStoredBytes: toJsonAmount(agg._sum.storedSizeBytes ?? 0n),
        totalSavedBytes: toJsonAmount(agg._sum.savedBytes ?? 0n),
      },
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    };
  }

  private validateDriverConfig(driverType: StorageDriverType, rawConfig: unknown): Record<string, unknown> {
    const cfg = asRecord(rawConfig ?? {});
    const clean: Record<string, unknown> = {};

    if (typeof cfg.publicBaseUrl === 'string' && cfg.publicBaseUrl.trim()) {
      if (!/^https?:\/\//i.test(cfg.publicBaseUrl.trim())) {
        throw new BadRequestException('INVALID_PUBLIC_BASE_URL');
      }
      clean.publicBaseUrl = cfg.publicBaseUrl.trim().replace(/\/+$/, '');
    } else {
      clean.publicBaseUrl = null;
    }

    switch (driverType) {
      case StorageDriverType.LOCAL_SERVER: {
        const basePath = typeof cfg.basePath === 'string' && cfg.basePath.trim() ? cfg.basePath.trim() : 'storage/media';
        if (basePath.includes('..') || basePath.includes('\0')) throw new BadRequestException('INVALID_LOCAL_BASE_PATH');
        clean.basePath = basePath;
        break;
      }
      case StorageDriverType.S3_COMPATIBLE: {
        if (typeof cfg.bucket !== 'string' || !cfg.bucket.trim()) throw new BadRequestException('S3_BUCKET_REQUIRED');
        clean.bucket = cfg.bucket.trim();
        clean.region = typeof cfg.region === 'string' && cfg.region.trim() ? cfg.region.trim() : 'us-east-1';
        if (typeof cfg.endpoint === 'string' && cfg.endpoint.trim()) {
          if (!/^https?:\/\//i.test(cfg.endpoint.trim())) throw new BadRequestException('INVALID_S3_ENDPOINT');
          clean.endpoint = cfg.endpoint.trim();
        }
        if (typeof cfg.keyPrefix === 'string' && cfg.keyPrefix.trim()) {
          clean.keyPrefix = cfg.keyPrefix.trim().replace(/^\/+|\/+$/g, '');
        }
        clean.forcePathStyle = cfg.forcePathStyle !== false;
        break;
      }
      case StorageDriverType.DOWNLOAD_HOST_HTTP: {
        if (typeof cfg.uploadBaseUrl !== 'string' || !/^https?:\/\//i.test(cfg.uploadBaseUrl.trim())) {
          throw new BadRequestException('INVALID_DOWNLOAD_HOST_HTTP_URL');
        }
        clean.uploadBaseUrl = cfg.uploadBaseUrl.trim().replace(/\/+$/, '');
        const authType = typeof cfg.authType === 'string' ? cfg.authType : 'NONE';
        if (!['NONE', 'BEARER', 'BASIC', 'HEADER'].includes(authType)) {
          throw new BadRequestException('INVALID_HTTP_AUTH_TYPE');
        }
        clean.authType = authType;
        if (typeof cfg.authHeaderName === 'string' && cfg.authHeaderName.trim()) {
          clean.authHeaderName = cfg.authHeaderName.trim();
        }
        break;
      }
      case StorageDriverType.DOWNLOAD_HOST_FTP:
      case StorageDriverType.DOWNLOAD_HOST_SFTP: {
        if (typeof cfg.host !== 'string' || !cfg.host.trim()) throw new BadRequestException('REMOTE_HOST_REQUIRED');
        clean.host = cfg.host.trim();
        const defaultPort = driverType === StorageDriverType.DOWNLOAD_HOST_SFTP ? 22 : 21;
        const port = cfg.port === undefined ? defaultPort : cfg.port;
        if (!Number.isSafeInteger(port) || (port as number) < 1 || (port as number) > 65535) {
          throw new BadRequestException('INVALID_REMOTE_PORT');
        }
        clean.port = port;
        if (typeof cfg.username === 'string' && cfg.username.trim()) clean.username = cfg.username.trim();
        if (typeof cfg.baseDir === 'string' && cfg.baseDir.trim()) clean.baseDir = cfg.baseDir.trim();
        if (driverType === StorageDriverType.DOWNLOAD_HOST_FTP) clean.secure = cfg.secure === true;
        break;
      }
    }

    return clean;
  }

  private validateCredentials(rawCreds: unknown): Record<string, string> {
    if (rawCreds === undefined || rawCreds === null) return {};
    const rec = asRecord(rawCreds);
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(rec)) {
      if (typeof v === 'string' && v.length > 0) {
        out[k] = v;
      }
    }
    return out;
  }

  private toRuntimeDescriptor(backend: {
    id: string;
    code: string;
    driverType: StorageDriverType;
    config: Prisma.JsonValue;
    encryptedCredentials: string | null;
  }): BackendRuntimeDescriptor {
    return {
      id: backend.id,
      code: backend.code,
      driverType: backend.driverType,
      config:
        backend.config && typeof backend.config === 'object' && !Array.isArray(backend.config)
          ? (backend.config as Record<string, unknown>)
          : {},
      encryptedCredentials: backend.encryptedCredentials,
    };
  }

  private serializeBackend(
    backend: {
      id: string;
      code: string;
      name: string;
      driverType: StorageDriverType;
      isEnabled: boolean;
      isDefault: boolean;
      priority: number;
      config: Prisma.JsonValue;
      encryptedCredentials: string | null;
      lastHealthStatus: string | null;
      lastHealthCheckedAt: Date | null;
      lastHealthError: string | null;
      createdAt: Date;
      updatedAt: Date;
    },
    syncedReplicaCount: number,
  ) {
    return {
      id: backend.id,
      code: backend.code,
      name: backend.name,
      driverType: backend.driverType,
      isEnabled: backend.isEnabled,
      isDefault: backend.isDefault,
      priority: backend.priority,
      config: backend.config,
      hasCredentials: Boolean(backend.encryptedCredentials),
      syncedReplicaCount,
      lastHealthStatus: backend.lastHealthStatus,
      lastHealthCheckedAt: backend.lastHealthCheckedAt,
      lastHealthError: backend.lastHealthError,
      createdAt: backend.createdAt,
      updatedAt: backend.updatedAt,
    };
  }

  private serializeRule<T extends { maxFileSizeBytes: bigint }>(rule: T) {
    return {
      ...rule,
      maxFileSizeBytes: toJsonAmount(rule.maxFileSizeBytes),
    };
  }

  private serializeAsset<
    T extends {
      id: string;
      visibility: AssetVisibility;
      originalSizeBytes: bigint;
      storedSizeBytes: bigint;
      savedBytes: bigint;
      replicas?: Array<{ sizeBytes: bigint; publicUrl: string | null; status: MediaReplicaStatus }>;
    },
  >(asset: T) {
    const publicReplicaUrl =
      asset.visibility === AssetVisibility.PUBLIC
        ? (asset.replicas?.find(r => r.status === MediaReplicaStatus.SYNCED && r.publicUrl)?.publicUrl ??
            `/api/v1/public/media/${asset.id}`)
        : null;

    return {
      ...asset,
      originalSizeBytes: toJsonAmount(asset.originalSizeBytes),
      storedSizeBytes: toJsonAmount(asset.storedSizeBytes),
      savedBytes: toJsonAmount(asset.savedBytes),
      downloadUrl: `/api/v1/storage/assets/${asset.id}/download`,
      publicUrl: publicReplicaUrl,
      ...(asset.replicas
        ? {
            replicas: asset.replicas.map(replica => ({
              ...replica,
              sizeBytes: toJsonAmount(replica.sizeBytes),
            })),
          }
        : {}),
    };
  }

  private optionalUuid(value: unknown, code: string): string | null {
    if (value === undefined || value === null || value === '') return null;
    if (typeof value !== 'string' || !UUID_RE.test(value)) throw new BadRequestException(code);
    return value;
  }
}
