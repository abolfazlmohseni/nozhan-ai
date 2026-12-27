import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import type { Prisma } from '../../generated/prisma/client.js';
import {
  AuditSource,
  AuditStatus,
  OtpPurpose,
  PhoneChangeRequestStatus,
} from '../../generated/prisma/enums.js';
import { toJsonAmount } from '../../common/utils/money.util.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuthorizationService } from '../authorization/authorization.service.js';
import { SmsService } from '../sms/sms.service.js';
import { isCriticalAuditAction, normalizeClientIp } from './audit-sanitizer.util.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const AUDIT_STATUSES = ['SUCCESS', 'FAILURE', 'DENIED'] as const;
const AUDIT_SOURCES = ['WEB', 'API', 'WORKER', 'BOT', 'SYSTEM'] as const;
const PHONE_REQ_STATUSES = ['PENDING_APPROVAL', 'APPROVED_UNLOCKED', 'COMPLETED', 'REJECTED', 'EXPIRED', 'CANCELLED'] as const;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new BadRequestException('INVALID_REQUEST_BODY');
  }
  return value as Record<string, unknown>;
}

function normalizeIranPhone(raw: unknown): string {
  if (typeof raw !== 'string') throw new BadRequestException('INVALID_PHONE_NUMBER');
  const trimmed = raw.trim();
  if (/^09\d{9}$/.test(trimmed)) return `+98${trimmed.slice(1)}`;
  if (/^\+989\d{9}$/.test(trimmed)) return trimmed;
  if (/^989\d{9}$/.test(trimmed)) return `+${trimmed}`;
  throw new BadRequestException('INVALID_PHONE_NUMBER');
}

@Injectable()
export class AuditService {
  private readonly archiveDir: string;

  constructor(
    private readonly db: PrismaService,
    private readonly authorization: AuthorizationService,
    @Optional() private readonly sms?: SmsService,
    @Optional() private readonly config?: ConfigService,
  ) {
    const configured = process.env.PRIVATE_STORAGE_DIR?.trim();
    const root = configured ? path.resolve(configured) : path.resolve(process.cwd(), 'storage', 'private');
    this.archiveDir = path.join(root, 'audit-archives');
  }

  // =========================================================================
  // 1. Admin Filterable Audit Log Explorer & Health Stats
  // =========================================================================

  async listAuditLogs(
    actorId: string,
    query: {
      actorId?: string;
      action?: string;
      resourceType?: string;
      resourceId?: string;
      ipAddress?: string;
      status?: string;
      source?: string;
      requestId?: string;
      from?: string;
      to?: string;
      q?: string;
      page?: string;
      limit?: string;
    },
  ) {
    await this.authorization.requireSystemPermission(actorId, 'audit.read');

    const page = query.page === undefined ? 1 : Number(query.page);
    const limit = query.limit === undefined ? 30 : Number(query.limit);
    if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
      throw new BadRequestException('INVALID_PAGINATION');
    }

    if (query.actorId !== undefined && !UUID_RE.test(query.actorId)) {
      throw new BadRequestException('INVALID_ACTOR_ID');
    }
    if (query.status !== undefined && !(AUDIT_STATUSES as readonly string[]).includes(query.status)) {
      throw new BadRequestException('INVALID_AUDIT_STATUS');
    }
    if (query.source !== undefined && !(AUDIT_SOURCES as readonly string[]).includes(query.source)) {
      throw new BadRequestException('INVALID_AUDIT_SOURCE');
    }

    let fromDate: Date | undefined;
    let toDate: Date | undefined;
    if (query.from) {
      if (Number.isNaN(Date.parse(query.from))) throw new BadRequestException('INVALID_FROM_DATE');
      fromDate = new Date(query.from);
    }
    if (query.to) {
      if (Number.isNaN(Date.parse(query.to))) throw new BadRequestException('INVALID_TO_DATE');
      toDate = new Date(query.to);
    }

    let ipFilter: string | undefined;
    if (query.ipAddress) {
      const normalized = normalizeClientIp(query.ipAddress);
      if (!normalized) throw new BadRequestException('INVALID_IP_ADDRESS');
      ipFilter = normalized;
    }

    const search = query.q?.trim();
    const where: Prisma.AuditLogWhereInput = {
      ...(query.actorId ? { actorId: query.actorId } : {}),
      ...(query.action ? { action: { contains: query.action.trim(), mode: 'insensitive' } } : {}),
      ...(query.resourceType ? { resourceType: query.resourceType.trim() } : {}),
      ...(query.resourceId ? { resourceId: query.resourceId.trim() } : {}),
      ...(ipFilter ? { ipAddress: ipFilter } : {}),
      ...(query.status ? { status: query.status as AuditStatus } : {}),
      ...(query.source ? { source: query.source as AuditSource } : {}),
      ...(query.requestId ? { requestId: query.requestId.trim() } : {}),
      ...(fromDate || toDate
        ? {
            createdAt: {
              ...(fromDate ? { gte: fromDate } : {}),
              ...(toDate ? { lte: toDate } : {}),
            },
          }
        : {}),
      ...(search
        ? {
            OR: [
              { action: { contains: search, mode: 'insensitive' } },
              { resourceType: { contains: search, mode: 'insensitive' } },
              { resourceId: { contains: search, mode: 'insensitive' } },
              { errorCode: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [total, items] = await Promise.all([
      this.db.auditLog.count({ where }),
      this.db.auditLog.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
        include: {
          actor: { select: { id: true, firstName: true, lastName: true, phone: true } },
        },
      }),
    ]);

    return {
      items,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    };
  }

  async getAuditStats(actorId: string) {
    await this.authorization.requireSystemPermission(actorId, 'audit.read');
    const policy = await this.getOrCreatePolicy();
    const now = Date.now();
    const hotCutoff = new Date(now - policy.hotRetentionDays * MS_PER_DAY);
    const criticalCutoff = new Date(now - policy.criticalRetentionDays * MS_PER_DAY);

    const [totalHotRows, oldest, newest, eligibleHotCount, eligibleCriticalCount, archiveAgg] = await Promise.all([
      this.db.auditLog.count(),
      this.db.auditLog.findFirst({ orderBy: { createdAt: 'asc' }, select: { createdAt: true } }),
      this.db.auditLog.findFirst({ orderBy: { createdAt: 'desc' }, select: { createdAt: true } }),
      this.db.auditLog.count({ where: { createdAt: { lt: hotCutoff } } }),
      this.db.auditLog.count({ where: { createdAt: { lt: criticalCutoff } } }),
      this.db.auditLogArchive.aggregate({
        _count: { id: true },
        _sum: { recordCount: true, compressedSizeBytes: true },
      }),
    ]);

    return {
      totalHotRows,
      oldestLogAt: oldest?.createdAt ?? null,
      newestLogAt: newest?.createdAt ?? null,
      hotCutoffDate: hotCutoff,
      criticalCutoffDate: criticalCutoff,
      rowsOlderThanHotRetention: eligibleHotCount,
      rowsOlderThanCriticalRetention: eligibleCriticalCount,
      archiveCount: archiveAgg._count.id,
      totalArchivedRecords: archiveAgg._sum.recordCount ?? 0,
      totalArchiveCompressedBytes: toJsonAmount(archiveAgg._sum.compressedSizeBytes ?? 0n),
      policy,
    };
  }

  // =========================================================================
  // 2. Audit Retention Policy & Cold Gzip Archiving (Prevents DB Bloat)
  // =========================================================================

  async getRetentionPolicy(actorId: string) {
    await this.authorization.requireSystemPermission(actorId, 'audit.read');
    return this.getOrCreatePolicy();
  }

  async updateRetentionPolicy(actorId: string, raw: unknown, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'audit.manage');
    const body = asRecord(raw);

    const hotRetentionDays = this.validateInt(body.hotRetentionDays, 90, 7, 3650, 'INVALID_HOT_RETENTION_DAYS');
    const criticalRetentionDays = this.validateInt(body.criticalRetentionDays, 365, 30, 3650, 'INVALID_CRITICAL_RETENTION_DAYS');
    if (criticalRetentionDays < hotRetentionDays) {
      throw new BadRequestException('CRITICAL_RETENTION_MUST_BE_GTE_HOT_RETENTION');
    }
    const maxBatchSize = this.validateInt(body.maxBatchSize, 5000, 100, 50_000, 'INVALID_MAX_BATCH_SIZE');
    const archiveBeforePurge = body.archiveBeforePurge === undefined ? true : body.archiveBeforePurge === true;
    const captureHttpMutations = body.captureHttpMutations === undefined ? true : body.captureHttpMutations === true;

    return this.db.$transaction(async tx => {
      const saved = await tx.auditRetentionPolicy.upsert({
        where: { key: 'default' },
        create: {
          key: 'default',
          hotRetentionDays,
          criticalRetentionDays,
          archiveBeforePurge,
          maxBatchSize,
          captureHttpMutations,
          updatedById: actorId,
        },
        update: {
          hotRetentionDays,
          criticalRetentionDays,
          archiveBeforePurge,
          maxBatchSize,
          captureHttpMutations,
          updatedById: actorId,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'audit.retention_policy.updated',
          resourceType: 'AuditRetentionPolicy',
          resourceId: saved.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { hotRetentionDays, criticalRetentionDays, archiveBeforePurge, maxBatchSize },
        },
      });

      return saved;
    });
  }

  async listArchives(actorId: string) {
    await this.authorization.requireSystemPermission(actorId, 'audit.read');
    const items = await this.db.auditLogArchive.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return items.map(item => ({
      ...item,
      compressedSizeBytes: toJsonAmount(item.compressedSizeBytes),
      downloadUrl: `/api/v1/admin/audit/archives/${item.id}/download`,
    }));
  }

  async downloadArchive(actorId: string, archiveId: string) {
    await this.authorization.requireSystemPermission(actorId, 'audit.read');
    const archive = await this.db.auditLogArchive.findUnique({ where: { id: archiveId } });
    if (!archive) throw new NotFoundException('AUDIT_ARCHIVE_NOT_FOUND');

    const filePath = this.resolveSafeArchivePath(archive.storagePath);
    let buffer: Buffer;
    try {
      buffer = await readFile(filePath);
    } catch {
      throw new NotFoundException('AUDIT_ARCHIVE_FILE_NOT_FOUND');
    }
    const actualSha = createHash('sha256').update(buffer).digest('hex');
    if (actualSha !== archive.sha256) {
      throw new ConflictException('AUDIT_ARCHIVE_INTEGRITY_MISMATCH');
    }
    return {
      buffer,
      fileName: path.basename(filePath),
      sha256: archive.sha256,
    };
  }

  /**
   * Batched cold archiving (gzipped NDJSON + SHA-256) and pruning of aged hot audit logs
   * so PostgreSQL remains fast and lean indefinitely while preserving full historical auditability.
   */
  async archiveAndPruneOldLogs(actorId: string, raw: unknown = {}, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'audit.manage');
    const body = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
    const dryRun = body.dryRun === true;

    const policy = await this.getOrCreatePolicy();
    const now = new Date();
    const hotCutoff = new Date(now.getTime() - policy.hotRetentionDays * MS_PER_DAY);
    const criticalCutoff = new Date(now.getTime() - policy.criticalRetentionDays * MS_PER_DAY);

    const candidates = await this.db.auditLog.findMany({
      where: { createdAt: { lt: hotCutoff } },
      orderBy: { createdAt: 'asc' },
      take: policy.maxBatchSize,
    });

    // Keep critical legal/security logs until criticalCutoff
    const eligible = candidates.filter(row => {
      if (isCriticalAuditAction(row.action)) {
        return row.createdAt < criticalCutoff;
      }
      return true;
    });

    if (eligible.length === 0 || dryRun) {
      return {
        dryRun,
        eligibleCount: eligible.length,
        archivedCount: 0,
        purgedCount: 0,
        archive: null,
      };
    }

    let archiveRecord: { id: string; compressedSizeBytes: number | string | null; sha256: string; storagePath: string } | null = null;

    if (policy.archiveBeforePurge) {
      const ndjson = eligible.map(row => JSON.stringify(row)).join('\n') + '\n';
      const gzipped = gzipSync(Buffer.from(ndjson, 'utf8'), { level: 9 });
      const sha256 = createHash('sha256').update(gzipped).digest('hex');
      const fromDate = eligible[0].createdAt;
      const toDate = eligible[eligible.length - 1].createdAt;
      const fileName = `audit-${fromDate.toISOString().slice(0, 10)}-to-${toDate.toISOString().slice(0, 10)}-${sha256.slice(0, 12)}.ndjson.gz`;
      const filePath = this.resolveSafeArchivePath(fileName);

      await mkdir(this.archiveDir, { recursive: true });
      await writeFile(filePath, gzipped);

      const createdArchive = await this.db.auditLogArchive.create({
        data: {
          fromDate,
          toDate,
          recordCount: eligible.length,
          compressedSizeBytes: BigInt(gzipped.length),
          sha256,
          storagePath: fileName,
          createdById: actorId,
          purgedFromHotDbAt: now,
        },
      });
      archiveRecord = {
        id: createdArchive.id,
        compressedSizeBytes: toJsonAmount(createdArchive.compressedSizeBytes),
        sha256: createdArchive.sha256,
        storagePath: createdArchive.storagePath,
      };
    }

    const idsToDelete = eligible.map(r => r.id);
    const deleted = await this.db.auditLog.deleteMany({
      where: { id: { in: idsToDelete } },
    });

    await this.db.auditLog.create({
      data: {
        actorId,
        requestId: requestId ?? null,
        action: 'audit.maintenance.archived_and_pruned',
        resourceType: 'AuditLogArchive',
        resourceId: archiveRecord?.id ?? 'direct-prune',
        source: AuditSource.API,
        status: AuditStatus.SUCCESS,
        newValues: {
          archivedCount: eligible.length,
          purgedCount: deleted.count,
          archiveId: archiveRecord?.id ?? null,
        },
      },
    });

    return {
      dryRun: false,
      eligibleCount: eligible.length,
      archivedCount: policy.archiveBeforePurge ? eligible.length : 0,
      purgedCount: deleted.count,
      archive: archiveRecord,
    };
  }

  // =========================================================================
  // 3. Controlled One-Time Customer Phone Number Change Workflow
  // =========================================================================

  async requestPhoneChange(
    actorId: string,
    raw: unknown,
    ipAddress?: string,
    userAgent?: string,
    requestId?: string,
  ) {
    const body = asRecord(raw);
    if (typeof body.reason !== 'string' || body.reason.trim().length < 5 || body.reason.length > 1000) {
      throw new BadRequestException('PHONE_CHANGE_REASON_REQUIRED');
    }
    const reason = body.reason.trim();
    const proposedNewPhone =
      body.proposedNewPhone !== undefined && body.proposedNewPhone !== null && body.proposedNewPhone !== ''
        ? normalizeIranPhone(body.proposedNewPhone)
        : null;

    const cleanIp = normalizeClientIp(ipAddress);

    return this.db.$transaction(async tx => {
      const user = await tx.user.findUnique({ where: { id: actorId }, select: { id: true, phone: true, isActive: true } });
      if (!user || !user.isActive) throw new NotFoundException('USER_NOT_FOUND');

      if (proposedNewPhone && proposedNewPhone === user.phone) {
        throw new BadRequestException('NEW_PHONE_SAME_AS_CURRENT');
      }

      const open = await tx.phoneChangeRequest.findFirst({
        where: {
          userId: actorId,
          status: { in: [PhoneChangeRequestStatus.PENDING_APPROVAL, PhoneChangeRequestStatus.APPROVED_UNLOCKED] },
        },
        select: { id: true, status: true },
      });
      if (open) throw new ConflictException('PHONE_CHANGE_REQUEST_ALREADY_OPEN');

      const created = await tx.phoneChangeRequest.create({
        data: {
          userId: actorId,
          oldPhone: user.phone,
          proposedNewPhone,
          reason,
          status: PhoneChangeRequestStatus.PENDING_APPROVAL,
          requestedIp: cleanIp,
          requestedUserAgent: userAgent?.slice(0, 500) ?? null,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'user.phone_change.requested',
          resourceType: 'PhoneChangeRequest',
          resourceId: created.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          ipAddress: cleanIp,
          userAgent: userAgent?.slice(0, 500) ?? null,
          newValues: { oldPhone: user.phone, proposedNewPhone, reason },
        },
      });

      await tx.outboxEvent.create({
        data: {
          aggregateType: 'PhoneChangeRequest',
          aggregateId: created.id,
          eventType: 'user.phone_change.requested',
          dedupeKey: `user.phone_change.requested:${created.id}`,
          payload: { requestId: created.id, userId: actorId, oldPhone: user.phone, proposedNewPhone },
        },
      });

      return created;
    });
  }

  async getMyPhoneChangeStatus(actorId: string) {
    const latest = await this.db.phoneChangeRequest.findFirst({
      where: { userId: actorId },
      orderBy: { createdAt: 'desc' },
    });
    if (!latest) return { hasRequest: false, canChangePhoneNow: false, latestRequest: null };

    const now = new Date();
    const isUnlocked =
      latest.status === PhoneChangeRequestStatus.APPROVED_UNLOCKED &&
      latest.unlockExpiresAt !== null &&
      latest.unlockExpiresAt > now;

    return {
      hasRequest: true,
      canChangePhoneNow: isUnlocked,
      latestRequest: latest,
    };
  }

  async listAdminPhoneChangeRequests(actorId: string, query: { status?: string }) {
    await this.authorization.requireSystemPermission(actorId, 'audit.manage');
    if (query.status !== undefined && !(PHONE_REQ_STATUSES as readonly string[]).includes(query.status)) {
      throw new BadRequestException('INVALID_PHONE_CHANGE_STATUS');
    }

    return this.db.phoneChangeRequest.findMany({
      where: query.status ? { status: query.status as PhoneChangeRequestStatus } : undefined,
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        user: { select: { id: true, firstName: true, lastName: true, phone: true } },
      },
    });
  }

  async reviewPhoneChangeRequest(actorId: string, phoneRequestId: string, raw: unknown, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'audit.manage');
    const body = asRecord(raw);
    if (body.decision !== 'APPROVE_UNLOCK' && body.decision !== 'REJECT') {
      throw new BadRequestException('INVALID_PHONE_CHANGE_DECISION');
    }
    const decision: 'APPROVE_UNLOCK' | 'REJECT' = body.decision;

    const note = typeof body.note === 'string' && body.note.trim() ? body.note.trim().slice(0, 1000) : null;
    if (decision === 'REJECT' && !note) {
      throw new BadRequestException('REJECTION_NOTE_REQUIRED');
    }

    const unlockHours = this.validateInt(body.unlockHours, 24, 1, 168, 'INVALID_UNLOCK_HOURS');
    const now = new Date();

    return this.db.$transaction(async tx => {
      const current = await tx.phoneChangeRequest.findUnique({ where: { id: phoneRequestId } });
      if (!current) throw new NotFoundException('PHONE_CHANGE_REQUEST_NOT_FOUND');
      if (current.status !== PhoneChangeRequestStatus.PENDING_APPROVAL) {
        throw new ConflictException('PHONE_CHANGE_REQUEST_ALREADY_REVIEWED');
      }

      const isApprove = decision === 'APPROVE_UNLOCK';
      const unlockExpiresAt = isApprove ? new Date(now.getTime() + unlockHours * 60 * 60 * 1000) : null;

      const updated = await tx.phoneChangeRequest.update({
        where: { id: phoneRequestId },
        data: {
          status: isApprove ? PhoneChangeRequestStatus.APPROVED_UNLOCKED : PhoneChangeRequestStatus.REJECTED,
          reviewedById: actorId,
          reviewedAt: now,
          reviewNote: note,
          unlockExpiresAt,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: isApprove ? 'user.phone_change.unlocked' : 'user.phone_change.rejected',
          resourceType: 'PhoneChangeRequest',
          resourceId: phoneRequestId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: {
            targetUserId: current.userId,
            decision,
            unlockExpiresAt: unlockExpiresAt?.toISOString() ?? null,
            note,
          },
        },
      });

      await tx.outboxEvent.create({
        data: {
          aggregateType: 'PhoneChangeRequest',
          aggregateId: phoneRequestId,
          eventType: isApprove ? 'user.phone_change.unlocked' : 'user.phone_change.rejected',
          dedupeKey: `user.phone_change.reviewed:${phoneRequestId}`,
          payload: {
            requestId: phoneRequestId,
            userId: current.userId,
            decision,
            unlockExpiresAt: unlockExpiresAt?.toISOString() ?? null,
          },
        },
      });

      return updated;
    });
  }

  async requestPhoneChangeOtp(
    actorId: string,
    raw: unknown,
    ipAddress?: string,
    userAgent?: string,
    requestId?: string,
  ) {
    if (!this.sms || !this.config) throw new ServiceUnavailableException('PHONE_CHANGE_OTP_UNAVAILABLE');
    const body = asRecord(raw);
    const newPhone = normalizeIranPhone(body.newPhone);
    const now = new Date();

    const unlock = await this.db.phoneChangeRequest.findFirst({
      where: {
        userId: actorId,
        status: PhoneChangeRequestStatus.APPROVED_UNLOCKED,
        unlockExpiresAt: { gt: now },
      },
    });
    if (!unlock) throw new ConflictException('PHONE_CHANGE_NOT_UNLOCKED_BY_COMPANY');

    if (newPhone === unlock.oldPhone) throw new BadRequestException('NEW_PHONE_SAME_AS_CURRENT');
    const collision = await this.db.user.findUnique({ where: { phone: newPhone }, select: { id: true } });
    if (collision) throw new ConflictException('PHONE_NUMBER_ALREADY_IN_USE');

    const otpLength = this.config.get<number>('OTP_LENGTH') ?? 6;
    const otpExpirySeconds = this.config.get<number>('OTP_EXPIRY_SECONDS') ?? 120;
    const otpMaxAttempts = this.config.get<number>('OTP_MAX_ATTEMPTS') ?? 5;
    const otpSecret = this.config.get<string>('OTP_SECRET') ?? '';
    const code = String(randomInt(0, 10 ** otpLength)).padStart(otpLength, '0');
    const codeHash = this.hashPhoneChangeOtp(otpSecret, actorId, newPhone, code);
    const expiresAt = new Date(now.getTime() + otpExpirySeconds * 1000);

    const challenge = await this.db.otpChallenge.create({
      data: {
        userId: actorId,
        phone: newPhone,
        purpose: OtpPurpose.CHANGE_PHONE,
        codeHash,
        expiresAt,
        maxAttempts: otpMaxAttempts,
        ipAddress: normalizeClientIp(ipAddress),
        userAgent: userAgent?.slice(0, 500) ?? null,
      },
      select: { id: true, expiresAt: true },
    });

    await this.sms.sendEvent({
      eventKey: 'AUTH_CHANGE_PHONE',
      recipient: newPhone,
      values: { code },
      requestId,
    });

    return { challengeId: challenge.id, newPhone, expiresAt: challenge.expiresAt };
  }

  async confirmPhoneChange(
    actorId: string,
    currentSessionId: string | undefined,
    raw: unknown,
    ipAddress?: string,
    userAgent?: string,
    requestId?: string,
  ) {
    if (!this.config) throw new ServiceUnavailableException('PHONE_CHANGE_OTP_UNAVAILABLE');
    const body = asRecord(raw);
    if (typeof body.challengeId !== 'string' || !UUID_RE.test(body.challengeId)) {
      throw new BadRequestException('INVALID_CHALLENGE_ID');
    }
    if (typeof body.code !== 'string' || !/^\d{6,8}$/.test(body.code.trim())) {
      throw new BadRequestException('INVALID_OTP_CODE');
    }
    const challengeId = body.challengeId;
    const code = body.code.trim();
    const otpSecret = this.config.get<string>('OTP_SECRET') ?? '';
    const cleanIp = normalizeClientIp(ipAddress);
    const now = new Date();

    return this.db.$transaction(async tx => {
      const unlock = await tx.phoneChangeRequest.findFirst({
        where: {
          userId: actorId,
          status: PhoneChangeRequestStatus.APPROVED_UNLOCKED,
          unlockExpiresAt: { gt: now },
        },
      });
      if (!unlock) throw new ConflictException('PHONE_CHANGE_NOT_UNLOCKED_BY_COMPANY');

      const challenge = await tx.otpChallenge.findFirst({
        where: {
          id: challengeId,
          userId: actorId,
          purpose: OtpPurpose.CHANGE_PHONE,
          consumedAt: null,
          expiresAt: { gt: now },
        },
      });
      if (!challenge) throw new UnauthorizedException('OTP_INVALID_OR_EXPIRED');
      if (challenge.attempts >= challenge.maxAttempts) throw new UnauthorizedException('OTP_ATTEMPTS_EXCEEDED');

      const expectedHash = this.hashPhoneChangeOtp(otpSecret, actorId, challenge.phone, code);
      const valid = timingSafeEqual(Buffer.from(expectedHash, 'hex'), Buffer.from(challenge.codeHash, 'hex'));
      if (!valid) {
        await tx.otpChallenge.update({ where: { id: challenge.id }, data: { attempts: { increment: 1 } } });
        throw new UnauthorizedException('OTP_INVALID_OR_EXPIRED');
      }

      const newPhone = challenge.phone;
      const collision = await tx.user.findUnique({ where: { phone: newPhone }, select: { id: true } });
      if (collision && collision.id !== actorId) throw new ConflictException('PHONE_NUMBER_ALREADY_IN_USE');

      // Atomically consume both OTP challenge AND the one-time PhoneChangeRequest
      const consumedOtp = await tx.otpChallenge.updateMany({
        where: { id: challenge.id, consumedAt: null },
        data: { consumedAt: now },
      });
      if (!consumedOtp.count) throw new UnauthorizedException('OTP_INVALID_OR_EXPIRED');

      const consumedUnlock = await tx.phoneChangeRequest.updateMany({
        where: { id: unlock.id, status: PhoneChangeRequestStatus.APPROVED_UNLOCKED },
        data: {
          status: PhoneChangeRequestStatus.COMPLETED,
          finalNewPhone: newPhone,
          completedAt: now,
          completedIp: cleanIp,
        },
      });
      if (!consumedUnlock.count) throw new ConflictException('PHONE_CHANGE_ALREADY_USED');

      await tx.user.update({
        where: { id: actorId },
        data: { phone: newPhone, phoneVerifiedAt: now },
      });

      // Revoke all other sessions for security
      await tx.userSession.updateMany({
        where: {
          userId: actorId,
          revokedAt: null,
          ...(currentSessionId ? { id: { not: currentSessionId } } : {}),
        },
        data: { revokedAt: now, revokedReason: 'PHONE_CHANGED' },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          sessionId: currentSessionId ?? null,
          requestId: requestId ?? null,
          action: 'user.phone.changed',
          resourceType: 'User',
          resourceId: actorId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          ipAddress: cleanIp,
          userAgent: userAgent?.slice(0, 500) ?? null,
          oldValues: { phone: unlock.oldPhone },
          newValues: { phone: newPhone, phoneChangeRequestId: unlock.id },
        },
      });

      await tx.outboxEvent.create({
        data: {
          aggregateType: 'User',
          aggregateId: actorId,
          eventType: 'user.phone.changed',
          dedupeKey: `user.phone.changed:${unlock.id}`,
          payload: { userId: actorId, oldPhone: unlock.oldPhone, newPhone, changedAt: now.toISOString() },
        },
      });

      return { userId: actorId, oldPhone: unlock.oldPhone, newPhone, completedAt: now };
    });
  }

  private async getOrCreatePolicy() {
    const existing = await this.db.auditRetentionPolicy.findUnique({ where: { key: 'default' } });
    if (existing) return existing;
    return this.db.auditRetentionPolicy.create({
      data: {
        key: 'default',
        hotRetentionDays: 90,
        criticalRetentionDays: 365,
        archiveBeforePurge: true,
        maxBatchSize: 5000,
        captureHttpMutations: true,
      },
    });
  }

  private hashPhoneChangeOtp(secret: string, userId: string, phone: string, code: string): string {
    return createHmac('sha256', secret).update(`phone-change:${userId}:${phone}:${code}`).digest('hex');
  }

  private resolveSafeArchivePath(fileName: string): string {
    if (!/^[a-zA-Z0-9._-]+\.ndjson\.gz$/.test(fileName)) {
      throw new NotFoundException('AUDIT_ARCHIVE_NOT_FOUND');
    }
    const resolved = path.resolve(this.archiveDir, fileName);
    const root = path.resolve(this.archiveDir) + path.sep;
    if (!resolved.startsWith(root)) throw new NotFoundException('AUDIT_ARCHIVE_NOT_FOUND');
    return resolved;
  }

  private validateInt(raw: unknown, fallback: number, min: number, max: number, code: string): number {
    const val = raw === undefined ? fallback : raw;
    if (!Number.isSafeInteger(val) || (val as number) < min || (val as number) > max) {
      throw new BadRequestException(code);
    }
    return val as number;
  }
}
