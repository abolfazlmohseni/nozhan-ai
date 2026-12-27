import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { BillingService } from './billing.service.js';

describe('BillingService milestone configuration', () => {
  it('rejects schedules that do not total 100 percent before opening a transaction', async () => {
    const access = { requireSystemPermission: vi.fn().mockResolvedValue(undefined) };
    const db = { servicePlan: { findFirst: vi.fn().mockResolvedValue({ id: 'plan-1' }) }, $transaction: vi.fn() };
    const service = new BillingService(db as never, access as never, {} as never);
    await expect(service.replaceMilestones('staff-1', 'plan-1', [
      { code: 'start', title: 'شروع', percentage: 60 },
      { code: 'delivery', title: 'تحویل', percentage: 30 },
    ])).rejects.toBeInstanceOf(BadRequestException);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("does not request money before the customer's contract is signed", async () => {
    const db = { customerContract: { findFirst: vi.fn().mockResolvedValue({ id: 'contract-1', status: 'AWAITING_SIGNATURE' }) } };
    const zibal = { requestPayment: vi.fn() };
    const service = new BillingService(db as never, {} as never, zibal as never);
    await expect(service.requestInstallmentPayment('user-1', 'contract-1', 'start')).rejects.toThrow('CONTRACT_MUST_BE_SIGNED');
    expect(zibal.requestPayment).not.toHaveBeenCalled();
  });

  it('requests a fresh trackId when retrying a FAILED payment that still has an old trackId', async () => {
    const db = {
      customerContract: {
        findFirst: vi.fn().mockResolvedValue({
          id: 'contract-1',
          status: 'SIGNED',
          customerPhone: '+989123456789',
          currency: 'IRR',
          paymentSchedule: [{ code: 'start', title: 'پیش‌پرداخت', amount: 50_000_000 }],
        }),
      },
      customerContractPayment: {
        upsert: vi.fn().mockResolvedValue({
          id: 'payment-1',
          title: 'پیش‌پرداخت',
          amount: 50_000_000,
          status: 'FAILED',
          trackId: 111111n,
        }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        update: vi.fn().mockResolvedValue({ id: 'payment-1', status: 'PENDING', trackId: 222222n }),
      },
    };
    const zibal = {
      requestPayment: vi.fn().mockResolvedValue({ trackId: 222222, paymentUrl: 'https://gateway.zibal.ir/start/222222' }),
    };
    const service = new BillingService(db as never, {} as never, zibal as never);

    const result = await service.requestInstallmentPayment('user-1', 'contract-1', 'start');
    expect(db.customerContractPayment.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: { status: 'REQUESTING', trackId: null },
    }));
    expect(zibal.requestPayment).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      paymentId: 'payment-1',
      trackId: 222222,
      paymentUrl: 'https://gateway.zibal.ir/start/222222',
    });
  });

  it('serializes BigInt refNumber and amount values to JSON-safe values in listProjectInstallments', async () => {
    const access = { requireProjectPermission: vi.fn().mockResolvedValue(undefined) };
    const db = {
      customerContractPayment: {
        findMany: vi.fn().mockResolvedValue([
          { id: 'pay-1', contractId: 'c-1', milestoneCode: 'start', title: 'قسط اول', amount: 3_500_000_000n, currency: 'IRR', status: 'PAID', gateway: 'ZIBAL', refNumber: 9876543210123456789n, createdAt: new Date(), paidAt: new Date() },
        ]),
      },
    };
    const service = new BillingService(db as never, access as never, {} as never);

    const installments = await service.listProjectInstallments('user-1', 'project-1');
    expect(installments[0]?.amount).toBe(3_500_000_000);
    expect(installments[0]?.refNumber).toBe('9876543210123456789');
    expect(() => JSON.stringify(installments)).not.toThrow();
  });

  it('verifies Zibal callback atomically with AuditLog + OutboxEvent and is idempotent on duplicate callback', async () => {
    const updateMany = vi.fn().mockResolvedValue({ count: 1 });
    const auditCreate = vi.fn().mockResolvedValue({});
    const outboxUpsert = vi.fn().mockResolvedValue({});
    const tx = {
      customerContractPayment: { updateMany },
      auditLog: { create: auditCreate },
      outboxEvent: { upsert: outboxUpsert },
    };
    const findUnique = vi.fn()
      .mockResolvedValueOnce({
        id: 'pay-1',
        contractId: 'contract-1',
        milestoneCode: 'start',
        amount: 3_000_000_000n,
        currency: 'IRR',
        status: 'PENDING',
        refNumber: null,
        contract: { id: 'contract-1', totalAmount: 6_000_000_000n, currency: 'IRR', projectId: 'proj-1' },
      })
      .mockResolvedValueOnce({
        id: 'pay-1',
        contractId: 'contract-1',
        milestoneCode: 'start',
        amount: 3_000_000_000n,
        currency: 'IRR',
        status: 'PAID',
        refNumber: 55555n,
        contract: { id: 'contract-1', totalAmount: 6_000_000_000n, currency: 'IRR', projectId: 'proj-1' },
      });
    const db = {
      customerContractPayment: { findUnique },
      $transaction: vi.fn(async (cb: (t: typeof tx) => unknown) => cb(tx)),
    };
    const zibal = {
      verifyPayment: vi.fn().mockResolvedValue({ verified: true, amountRial: 3_000_000_000, refNumber: 55555, orderId: 'pay-1' }),
    };

    const service = new BillingService(db as never, {} as never, zibal as never);
    const first = await service.handleZibalCallback(123456, '1', 'pay-1');
    const second = await service.handleZibalCallback(123456, '1', 'pay-1');

    expect(first).toEqual({ paymentId: 'pay-1', status: 'PAID' });
    expect(second).toEqual({ paymentId: 'pay-1', status: 'PAID' });
    expect(zibal.verifyPayment).toHaveBeenCalledTimes(1);
    expect(auditCreate).toHaveBeenCalledTimes(1);
    expect(outboxUpsert).toHaveBeenCalledWith(expect.objectContaining({
      where: { dedupeKey: 'billing.payment.verified:pay-1' },
    }));
  });
});
