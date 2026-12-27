import { ConflictException } from '@nestjs/common';
import { createHmac } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { OtpPurpose, PhoneChangeRequestStatus } from '../../generated/prisma/enums.js';
import { lastValueFrom, of } from 'rxjs';
import { AuditHttpInterceptor } from './audit-http.interceptor.js';
import { isCriticalAuditAction, sanitizeAuditPayload } from './audit-sanitizer.util.js';
import { AuditService } from './audit.service.js';

const ACTOR_ID = '11111111-1111-4111-8111-111111111111';
const REQ_ID = '22222222-2222-4222-8222-222222222222';
const CHALLENGE_ID = '33333333-3333-4333-8333-333333333333';

function createAuthzMock() {
  return {
    requireSystemPermission: vi.fn().mockResolvedValue(undefined),
  };
}

describe('Audit Log Engine, Cold Archiving & Controlled One-Time Phone Change', () => {
  it('redacts sensitive secrets/OTPs/tokens in audit payloads and classifies critical actions', () => {
    const cleaned = sanitizeAuditPayload({
      firstName: 'Ali',
      code: '123456',
      password: 'top-secret-password',
      nested: { secretAccessKey: 'AK-SECRET', domain: 'example.ir' },
    }) as Record<string, unknown>;

    expect(cleaned.firstName).toBe('Ali');
    expect(cleaned.code).toBe('[REDACTED]');
    expect(cleaned.password).toBe('[REDACTED]');
    expect((cleaned.nested as Record<string, unknown>).secretAccessKey).toBe('[REDACTED]');
    expect((cleaned.nested as Record<string, unknown>).domain).toBe('example.ir');

    expect(isCriticalAuditAction('user.phone.changed')).toBe(true);
    expect(isCriticalAuditAction('contract.signed')).toBe(true);
    expect(isCriticalAuditAction('http.post./api/v1/public/quotes')).toBe(false);
  });

  it('archives aged non-critical logs to gzip NDJSON with SHA-256 and preserves recent critical logs', async () => {
    const tmp = await mkdtemp(path.join(tmpdir(), 'noujan-audit-test-'));
    const prevDir = process.env.PRIVATE_STORAGE_DIR;
    process.env.PRIVATE_STORAGE_DIR = tmp;

    try {
      const oldNormalDate = new Date(Date.now() - 120 * 24 * 60 * 60 * 1000); // 120 days old (> 90d hot)
      const recentCriticalDate = new Date(Date.now() - 120 * 24 * 60 * 60 * 1000); // 120 days old (< 365d critical)

      const db = {
        auditRetentionPolicy: {
          findUnique: vi.fn().mockResolvedValue({
            key: 'default',
            hotRetentionDays: 90,
            criticalRetentionDays: 365,
            archiveBeforePurge: true,
            maxBatchSize: 5000,
          }),
        },
        auditLog: {
          findMany: vi.fn().mockResolvedValue([
            { id: 'log-normal-1', action: 'http.patch./api/v1/auth/me', createdAt: oldNormalDate, ipAddress: '1.2.3.4' },
            { id: 'log-critical-1', action: 'user.phone.changed', createdAt: recentCriticalDate, ipAddress: '1.2.3.4' },
          ]),
          deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
          create: vi.fn().mockResolvedValue({}),
        },
        auditLogArchive: {
          create: vi.fn().mockImplementation(({ data }: { data: Record<string, unknown> }) => ({
            id: 'arch-1',
            ...data,
          })),
        },
      };

      const service = new AuditService(db as never, createAuthzMock() as never);
      const res = await service.archiveAndPruneOldLogs(ACTOR_ID, { dryRun: false }, 'req-maint');

      expect(res.eligibleCount).toBe(1);
      expect(res.archivedCount).toBe(1);
      expect(res.purgedCount).toBe(1);
      expect(res.archive?.sha256).toHaveLength(64);
      expect(db.auditLog.deleteMany).toHaveBeenCalledWith({ where: { id: { in: ['log-normal-1'] } } });
    } finally {
      process.env.PRIVATE_STORAGE_DIR = prevDir;
      await rm(tmp, { recursive: true, force: true });
    }
  });

  it('enforces company unlock for one-time phone change, verifies OTP, revokes other sessions, and logs old/new phone + IP', async () => {
    const otpSecret = 'a'.repeat(64);
    const configMock = { get: vi.fn((key: string) => (key === 'OTP_SECRET' ? otpSecret : undefined)) };
    const newPhone = '+989120000001';
    const otpCode = '654321';
    const codeHash = createHmac('sha256', otpSecret)
      .update(`phone-change:${ACTOR_ID}:${newPhone}:${otpCode}`)
      .digest('hex');

    // 1) Blocked if company has not unlocked
    const txLocked = {
      phoneChangeRequest: { findFirst: vi.fn().mockResolvedValue(null) },
    };
    const lockedService = new AuditService(
      { $transaction: vi.fn((fn: (t: typeof txLocked) => unknown) => fn(txLocked)) } as never,
      createAuthzMock() as never,
      undefined,
      configMock as never,
    );
    await expect(
      lockedService.confirmPhoneChange(ACTOR_ID, 'sess-1', { challengeId: CHALLENGE_ID, code: otpCode }, '5.6.7.8'),
    ).rejects.toThrow(ConflictException);

    // 2) Succeeds once company unlocked & OTP valid
    const txUnlocked = {
      phoneChangeRequest: {
        findFirst: vi.fn().mockResolvedValue({
          id: REQ_ID,
          userId: ACTOR_ID,
          oldPhone: '+989123456789',
          status: PhoneChangeRequestStatus.APPROVED_UNLOCKED,
          unlockExpiresAt: new Date(Date.now() + 3600 * 1000),
        }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      otpChallenge: {
        findFirst: vi.fn().mockResolvedValue({
          id: CHALLENGE_ID,
          userId: ACTOR_ID,
          phone: newPhone,
          purpose: OtpPurpose.CHANGE_PHONE,
          codeHash,
          attempts: 0,
          maxAttempts: 5,
        }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      user: {
        findUnique: vi.fn().mockResolvedValue(null),
        update: vi.fn().mockResolvedValue({}),
      },
      userSession: { updateMany: vi.fn().mockResolvedValue({ count: 2 }) },
      auditLog: { create: vi.fn().mockResolvedValue({}) },
      outboxEvent: { create: vi.fn().mockResolvedValue({}) },
    };
    const unlockedService = new AuditService(
      { $transaction: vi.fn((fn: (t: typeof txUnlocked) => unknown) => fn(txUnlocked)) } as never,
      createAuthzMock() as never,
      undefined,
      configMock as never,
    );

    const res = await unlockedService.confirmPhoneChange(
      ACTOR_ID,
      'sess-1',
      { challengeId: CHALLENGE_ID, code: otpCode },
      '185.10.20.30',
      'Chrome/130',
      'req-phone',
    );
    expect(res.oldPhone).toBe('+989123456789');
    expect(res.newPhone).toBe(newPhone);
    expect(txUnlocked.phoneChangeRequest.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: PhoneChangeRequestStatus.COMPLETED, finalNewPhone: newPhone }),
      }),
    );
    expect(txUnlocked.userSession.updateMany).toHaveBeenCalledTimes(1);
    expect(txUnlocked.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'user.phone.changed',
          ipAddress: '185.10.20.30',
          oldValues: { phone: '+989123456789' },
        }),
      }),
    );
  });

  it('automatically logs every HTTP mutation (forms, admin actions) and sensitive downloads while ignoring public GETs', async () => {
    const db = { auditLog: { create: vi.fn().mockResolvedValue({}) } };
    const interceptor = new AuditHttpInterceptor(db as never);

    const run = async (method: string, url: string, body?: unknown) => {
      const ctx = {
        getType: () => 'http',
        switchToHttp: () => ({
          getRequest: () => ({
            method,
            originalUrl: url,
            route: { path: url },
            ip: '::ffff:185.10.20.30',
            requestId: 'req-http-1',
            authUser: { id: ACTOR_ID },
            authSessionId: 'sess-1',
            body,
            get: () => 'Mozilla/5.0',
          }),
          getResponse: () => ({ statusCode: 201 }),
        }),
      };
      await lastValueFrom(interceptor.intercept(ctx as never, { handle: () => of({ ok: true }) }));
    };

    await run('POST', '/api/v1/projects/p1/forms/submit', { values: { target_domain: 'example.ir', password: 'hide' } });
    await run('POST', '/api/v1/admin/forms', { code: 'custom-form', title: 'New Form' });
    await run('GET', '/api/v1/contracts/c1/pdf');
    await run('GET', '/api/v1/public/site');

    expect(db.auditLog.create).toHaveBeenCalledTimes(3);
    expect(db.auditLog.create).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        data: expect.objectContaining({
          actorId: ACTOR_ID,
          ipAddress: '185.10.20.30',
          action: 'http.post./api/v1/projects/p1/forms/submit',
        }),
      }),
    );
    expect(db.auditLog.create).toHaveBeenNthCalledWith(
      3,
      expect.objectContaining({
        data: expect.objectContaining({
          resourceType: 'SensitiveDownload',
          action: 'http.get./api/v1/contracts/c1/pdf',
        }),
      }),
    );
  });
});
