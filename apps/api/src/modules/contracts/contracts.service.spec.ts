import { ConflictException } from '@nestjs/common';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { ContractPdfService } from './contract-pdf.service.js';
import { ContractTemplatesService } from './contracts.service.js';

function makeService() {
  const access = { requireSystemPermission: vi.fn().mockResolvedValue(undefined) };
  const version = {
    findFirst: vi.fn().mockResolvedValue({ version: 1 }),
    create: vi.fn().mockResolvedValue({ id: 'v2', version: 2 }),
    findUniqueOrThrow: vi.fn(),
    updateMany: vi.fn().mockResolvedValue({ count: 0 }),
    update: vi.fn().mockResolvedValue({ id: 'v1', version: 1, title: 'Terms', body: 'Agreement', placeholders: [], publishedAt: new Date(), contentHash: 'a'.repeat(64) }),
  };
  const plan = { findFirst: vi.fn().mockResolvedValue({ id: 'plan-1' }), update: vi.fn().mockResolvedValue({ id: 'plan-1' }) };
  const tx = { servicePlanContractVersion: version, servicePlan: plan };
  const db = { servicePlanContractVersion: version, servicePlan: plan, $transaction: vi.fn(async (callback: (transaction: typeof tx) => unknown) => callback(tx)) };
  return { service: new ContractTemplatesService(db as never, access as never), version, plan };
}

describe('ContractTemplatesService', () => {
  it('creates a new version while retaining previous versions', async () => {
    const { service, version } = makeService();
    await service.create('staff-1', 'plan-1', { title: 'Terms', body: 'Agreement v2', placeholders: [] });
    expect(version.create).toHaveBeenCalledWith({ data: expect.objectContaining({ servicePlanId: 'plan-1', version: 2, createdById: 'staff-1' }) });
  });

  it('publishes the selected version and points the plan at it', async () => {
    const { service, version, plan } = makeService();
    version.findFirst.mockResolvedValueOnce({ id: 'v1', servicePlanId: 'plan-1', version: 1, title: 'Terms', body: 'Agreement', placeholders: [], publishedAt: null, contentHash: null });
    await service.publish('staff-1', 'plan-1', 'v1');
    expect(version.update).toHaveBeenCalledWith({ where: { id: 'v1' }, data: expect.objectContaining({ contentHash: expect.any(String) }) });
    expect(plan.update).toHaveBeenCalledWith({ where: { id: 'plan-1' }, data: { currentContractVersion: 1 } });
  });

  it('serializes BigInt payment identifiers and amounts to JSON-safe values when reading a customer contract', async () => {
    const contractId = '123e4567-e89b-42d3-a456-426614174000';
    const db = {
      customerContract: {
        findUnique: vi.fn().mockResolvedValue({
          id: contractId,
          customerUserId: 'user-1',
          projectId: null,
          totalAmount: 5_000_000_000n,
          payments: [
            { id: 'pay-1', amount: 2_500_000_000n, trackId: 4000123456n, refNumber: 900719925474099312n },
            { id: 'pay-2', amount: 2_500_000_000n, trackId: null, refNumber: null },
          ],
        }),
      },
    };
    const service = new ContractTemplatesService(db as never, {} as never);

    const contract = await service.getCustomerContract('user-1', contractId);
    expect(contract.totalAmount).toBe(5_000_000_000);
    expect(contract.payments[0]).toEqual({ id: 'pay-1', amount: 2_500_000_000, trackId: '4000123456', refNumber: '900719925474099312' });
    expect(contract.payments[1]).toEqual({ id: 'pay-2', amount: 2_500_000_000, trackId: null, refNumber: null });
    expect(() => JSON.stringify(contract)).not.toThrow();
  });

  it('signs a contract via purpose-bound Step-Up OTP with atomic StepUpGrant, AuditLog and OutboxEvent', async () => {
    const contractId = '123e4567-e89b-42d3-a456-426614174000';
    const challengeId = '223e4567-e89b-42d3-a456-426614174000';
    const secret = 'b'.repeat(64);
    const configValues: Record<string, unknown> = {
      'auth.otp.length': 6,
      'auth.otp.expirySeconds': 120,
      'auth.otp.maxAttempts': 5,
      'auth.otp.resendSeconds': 60,
      'auth.stepUp.expirySeconds': 600,
      'auth.otp.secret': secret,
    };
    const config = { getOrThrow: (key: string) => configValues[key] };

    let sentCode = '';
    const sms = {
      sendEvent: vi.fn().mockImplementation(async (input: { values: { code: string } }) => {
        sentCode = input.values.code;
        return { logId: 'log-1', status: 'SIMULATED' };
      }),
    };

    let storedCodeHash = '';
    const otpChallenge = {
      findFirst: vi.fn()
        .mockResolvedValueOnce(null)
        .mockImplementationOnce(async () => ({
          id: challengeId,
          phone: '+989123456789',
          codeHash: storedCodeHash,
          attempts: 0,
          maxAttempts: 5,
        })),
      create: vi.fn().mockImplementation(async ({ data }: { data: { codeHash: string; expiresAt: Date } }) => {
        storedCodeHash = data.codeHash;
        return { id: challengeId, expiresAt: data.expiresAt };
      }),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    };
    const stepUpGrant = { create: vi.fn().mockResolvedValue({ id: 'grant-1' }) };
    const customerContract = {
      findFirst: vi.fn().mockResolvedValue({ id: contractId, customerPhone: '+989123456789' }),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      findUnique: vi.fn().mockResolvedValue({
        id: contractId,
        customerUserId: 'user-1',
        projectId: null,
        status: 'SIGNED',
        totalAmount: 5_000_000_000n,
        payments: [],
      }),
    };
    const auditLog = { create: vi.fn().mockResolvedValue({}) };
    const outboxEvent = { upsert: vi.fn().mockResolvedValue({}) };
    const tx = { otpChallenge, stepUpGrant, customerContract, auditLog, outboxEvent };
    const db = {
      otpChallenge,
      customerContract,
      auditLog,
      $transaction: vi.fn(async (cb: (t: typeof tx) => unknown) => cb(tx)),
    };

    const service = new ContractTemplatesService(db as never, {} as never, sms as never, config as never);
    const challenge = await service.requestContractSignChallenge('user-1', 'session-1', contractId, '127.0.0.1', 'test-agent', 'req-12345678');
    expect(challenge.challengeId).toBe(challengeId);
    expect(sentCode).toMatch(/^\d{6}$/);

    const signed = await service.confirmContractSign('user-1', 'session-1', contractId, {
      challengeId,
      code: sentCode,
      accept: true,
      name: 'Ali Rezaei',
    }, '127.0.0.1', 'req-12345678');

    expect(signed.status).toBe('SIGNED');
    expect(stepUpGrant.create).toHaveBeenCalledTimes(1);
    expect(auditLog.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ action: 'contract.signed', requestId: 'req-12345678' }),
    }));
    expect(outboxEvent.upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: { dedupeKey: `contract.signed:${contractId}` },
    }));
  });

  it('generates an immutable private PDF with SHA-256 verification and detects tampering', async () => {
    const tmpDir = await mkdtemp(path.join(os.tmpdir(), 'noujan-pdf-test-'));
    const prevDir = process.env.PRIVATE_STORAGE_DIR;
    process.env.PRIVATE_STORAGE_DIR = tmpDir;
    try {
      const pdfService = new ContractPdfService();
      const contractId = '123e4567-e89b-42d3-a456-426614174000';
      const first = await pdfService.createImmutablePdf({
        id: contractId,
        contractNo: 'CNT-20261225-ABC123',
        title: 'Web Design Agreement',
        customerName: 'Ali Rezaei',
        customerPhone: '+989123456789',
        customerEmail: 'ali@example.com',
        totalAmount: '5000000000',
        currency: 'IRR',
        signedAt: new Date('2026-12-25T12:00:00.000Z'),
        signatureName: 'Ali Rezaei',
        signatureIp: '127.0.0.1',
        bodySnapshot: 'Sample signed contract body.',
        paymentSchedule: [{ code: 'deposit', percentage: 50, amount: 2500000000 }],
      });

      expect(first.storageKey).toBe(`contracts/${contractId}.pdf`);
      expect(first.hash).toMatch(/^[a-f0-9]{64}$/);

      const bytes = await pdfService.readAndVerify(first.storageKey, first.hash);
      expect(bytes.subarray(0, 8).toString('utf8')).toMatch(/^%PDF-1\.\d$/);

      // Re-creating must not overwrite the existing immutable file
      const second = await pdfService.createImmutablePdf({
        id: contractId,
        contractNo: 'CHANGED',
        title: 'Tampered',
        customerName: 'Other',
        customerPhone: '+989120000000',
        customerEmail: null,
        totalAmount: '1000',
        currency: 'IRR',
        signedAt: new Date(),
        signatureName: 'Other',
        signatureIp: null,
        bodySnapshot: 'Tampered body',
        paymentSchedule: [],
      });
      expect(second.hash).toBe(first.hash);

      // Modifying file on disk must trigger integrity mismatch
      await writeFile(path.join(tmpDir, first.storageKey), Buffer.from('corrupted'));
      await expect(pdfService.readAndVerify(first.storageKey, first.hash)).rejects.toBeInstanceOf(ConflictException);
    } finally {
      if (prevDir === undefined) delete process.env.PRIVATE_STORAGE_DIR;
      else process.env.PRIVATE_STORAGE_DIR = prevDir;
      await rm(tmpDir, { recursive: true, force: true });
    }
  });

  it('terminates a contract as admin with AuditLog + OutboxEvent and rejects double termination', async () => {
    const contractId = '123e4567-e89b-42d3-a456-426614174000';
    const access = { requireSystemPermission: vi.fn().mockResolvedValue(undefined) };
    const customerContract = {
      findUnique: vi.fn()
        .mockResolvedValueOnce({ id: contractId, status: 'SIGNED', customerUserId: 'cust-1', projectId: 'proj-1' })
        .mockResolvedValueOnce({ id: contractId, status: 'TERMINATED', totalAmount: 5_000_000_000n, payments: [], terminationReason: 'Mutual agreement' })
        .mockResolvedValueOnce({ id: contractId, status: 'TERMINATED', customerUserId: 'cust-1', projectId: 'proj-1' }),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    };
    const auditLog = { create: vi.fn().mockResolvedValue({}) };
    const outboxEvent = { upsert: vi.fn().mockResolvedValue({}) };
    const tx = { customerContract, auditLog, outboxEvent };
    const db = {
      customerContract,
      $transaction: vi.fn(async (cb: (t: typeof tx) => unknown) => cb(tx)),
    };

    const service = new ContractTemplatesService(db as never, access as never);
    const terminated = await service.terminateContract('admin-1', contractId, { reason: 'Mutual agreement' }, '127.0.0.1', 'sess-1', 'req-12345678');
    expect(terminated.status).toBe('TERMINATED');
    expect(auditLog.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ action: 'contract.terminated', requestId: 'req-12345678' }),
    }));
    expect(outboxEvent.upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: { dedupeKey: `contract.terminated:${contractId}` },
    }));

    await expect(
      service.terminateContract('admin-1', contractId, { reason: 'Duplicate attempt' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
