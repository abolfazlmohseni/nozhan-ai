import { BadRequestException, ConflictException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { BillingPeriod, ExpenseCategory, InvoiceStatus, LedgerDirection, SubscriptionStatus } from '../../generated/prisma/enums.js';
import { computeInvoiceTotals, InvoicesService } from './invoices.service.js';
import { LedgerService } from './ledger.service.js';
import { addBillingPeriod, SubscriptionsService } from './subscriptions.service.js';

const ACTOR_ID = '11111111-1111-4111-8111-111111111111';
const COMPANY_ID = '22222222-2222-4222-8222-222222222222';
const PROJECT_ID = '33333333-3333-4333-8333-333333333333';
const INVOICE_ID = '44444444-4444-4444-8444-444444444444';
const WALLET_ID = '55555555-5555-4555-8555-555555555555';
const SUBSCRIPTION_ID = '66666666-6666-4666-8666-666666666666';

function createAuthzMock() {
  return {
    requireSystemPermission: vi.fn().mockResolvedValue(undefined),
    requireCompanyPermission: vi.fn().mockResolvedValue(undefined),
    requireProjectPermission: vi.fn().mockResolvedValue(undefined),
  };
}

describe('Financial Core (Chapter 4)', () => {
  describe('computeInvoiceTotals', () => {
    it('computes exact BigInt totals with discount and basis-point VAT without floating-point errors', () => {
      const result = computeInvoiceTotals([
        { description: 'Enterprise Hosting', qty: 2, unitPrice: 125_000_000, discount: 50_000_000, taxRateBps: 1000 },
        { description: 'SSL & CDN Setup', qty: 1, unitPrice: 33_333_333, discount: 0, taxRateBps: 900 },
      ]);

      // Line 1: gross = 250,000,000, net = 200,000,000, tax (10%) = 20,000,000, total = 220,000,000
      // Line 2: gross = 33,333,333, net = 33,333,333, tax (9% integer floor) = 2,999,999, total = 36,333,332
      expect(result.subtotal).toBe(283_333_333n);
      expect(result.discount).toBe(50_000_000n);
      expect(result.taxAmount).toBe(22_999_999n);
      expect(result.totalAmount).toBe(256_333_332n);
      expect(result.lines[0].lineTotal).toBe(220_000_000n);
      expect(result.lines[1].lineTotal).toBe(36_333_332n);
    });

    it('rejects discount exceeding line gross amount', () => {
      expect(() =>
        computeInvoiceTotals([
          { description: 'Item', qty: 1, unitPrice: 10_000, discount: 20_000 },
        ]),
      ).toThrow(BadRequestException);
    });
  });

  describe('InvoicesService', () => {
    it('blocks voiding a paid or partially paid invoice (requires refund instead)', async () => {
      const tx = {
        invoice: {
          findUnique: vi.fn().mockResolvedValue({
            id: INVOICE_ID,
            invoiceNo: 'INV-20261225-ABC123',
            companyId: COMPANY_ID,
            status: InvoiceStatus.PARTIAL,
            paidAmount: 50_000_000n,
          }),
        },
      };
      const db = { $transaction: vi.fn((fn: (t: typeof tx) => unknown) => fn(tx)) };
      const service = new InvoicesService(db as never, createAuthzMock() as never);

      await expect(service.voidInvoice(ACTOR_ID, INVOICE_ID, { reason: 'Customer changed mind' }))
        .rejects.toThrow(ConflictException);
    });

    it('voids an unpaid invoice with AuditLog and OutboxEvent', async () => {
      const tx = {
        invoice: {
          findUnique: vi.fn().mockResolvedValue({
            id: INVOICE_ID,
            invoiceNo: 'INV-20261225-ABC123',
            companyId: COMPANY_ID,
            status: InvoiceStatus.ISSUED,
            paidAmount: 0n,
          }),
          update: vi.fn().mockResolvedValue({
            id: INVOICE_ID,
            invoiceNo: 'INV-20261225-ABC123',
            companyId: COMPANY_ID,
            status: InvoiceStatus.VOID,
            subtotal: 100_000_000n,
            discount: 0n,
            taxAmount: 10_000_000n,
            totalAmount: 110_000_000n,
            paidAmount: 0n,
            lines: [],
          }),
        },
        auditLog: { create: vi.fn().mockResolvedValue({}) },
        outboxEvent: { upsert: vi.fn().mockResolvedValue({}) },
      };
      const db = { $transaction: vi.fn((fn: (t: typeof tx) => unknown) => fn(tx)) };
      const service = new InvoicesService(db as never, createAuthzMock() as never);

      const res = await service.voidInvoice(ACTOR_ID, INVOICE_ID, { reason: 'Duplicate draft issued' }, 'req-1');
      expect(res.status).toBe(InvoiceStatus.VOID);
      expect(res.totalAmount).toBe(110_000_000);
      expect(tx.auditLog.create).toHaveBeenCalledTimes(1);
      expect(tx.outboxEvent.upsert).toHaveBeenCalledTimes(1);
    });
  });

  describe('LedgerService (Wallet, Refunds & Project Profitability)', () => {
    it('acquires FOR UPDATE row lock and rejects payment when ledger-rebuilt balance is insufficient', async () => {
      const tx = {
        ledgerEntry: {
          findUnique: vi.fn().mockResolvedValue(null),
          aggregate: vi
            .fn()
            .mockResolvedValueOnce({ _sum: { amount: 100_000_000n } }) // CREDIT
            .mockResolvedValueOnce({ _sum: { amount: 60_000_000n } }), // DEBIT => balance 40M
        },
        walletAccount: {
          findUnique: vi.fn().mockResolvedValue({ id: WALLET_ID, currency: 'IRR' }),
        },
        $queryRaw: vi.fn().mockResolvedValue([{ id: WALLET_ID }]),
      };
      const db = { $transaction: vi.fn((fn: (t: typeof tx) => unknown) => fn(tx)) };
      const service = new LedgerService(db as never, createAuthzMock() as never);

      await expect(
        service.payInvoiceFromWallet(ACTOR_ID, COMPANY_ID, {
          invoiceId: INVOICE_ID,
          amount: 50_000_000,
          idempotencyKey: 'wallet-pay-001',
        }),
      ).rejects.toThrow(ConflictException);
      expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
    });

    it('books DEBIT ledger entry and marks invoice PAID when wallet balance is sufficient, and stays idempotent on replay', async () => {
      const tx = {
        ledgerEntry: {
          findUnique: vi.fn().mockResolvedValueOnce(null).mockResolvedValueOnce({
            id: 'entry-1',
            invoiceId: INVOICE_ID,
            amount: 110_000_000n,
          }),
          aggregate: vi
            .fn()
            .mockResolvedValueOnce({ _sum: { amount: 200_000_000n } })
            .mockResolvedValueOnce({ _sum: { amount: 50_000_000n } }),
          create: vi.fn().mockResolvedValue({ id: 'entry-1', amount: 110_000_000n }),
        },
        walletAccount: {
          findUnique: vi.fn().mockResolvedValue({ id: WALLET_ID, currency: 'IRR' }),
        },
        $queryRaw: vi.fn().mockResolvedValue([{ id: WALLET_ID }]),
        invoice: {
          findFirst: vi.fn().mockResolvedValue({
            id: INVOICE_ID,
            invoiceNo: 'INV-1',
            companyId: COMPANY_ID,
            projectId: PROJECT_ID,
            status: InvoiceStatus.ISSUED,
            totalAmount: 110_000_000n,
            paidAmount: 0n,
          }),
          update: vi.fn().mockResolvedValue({}),
        },
        auditLog: { create: vi.fn().mockResolvedValue({}) },
        outboxEvent: { upsert: vi.fn().mockResolvedValue({}) },
      };
      const db = { $transaction: vi.fn((fn: (t: typeof tx) => unknown) => fn(tx)) };
      const service = new LedgerService(db as never, createAuthzMock() as never);

      const first = await service.payInvoiceFromWallet(ACTOR_ID, COMPANY_ID, {
        invoiceId: INVOICE_ID,
        amount: 110_000_000,
        idempotencyKey: 'wallet-pay-002',
      });
      expect(first.idempotent).toBe(false);
      expect(first.invoiceStatus).toBe(InvoiceStatus.PAID);
      expect(first.walletBalanceAfter).toBe(40_000_000);
      expect(tx.ledgerEntry.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ direction: LedgerDirection.DEBIT, amount: 110_000_000n }),
        }),
      );

      const replay = await service.payInvoiceFromWallet(ACTOR_ID, COMPANY_ID, {
        invoiceId: INVOICE_ID,
        amount: 110_000_000,
        idempotencyKey: 'wallet-pay-002',
      });
      expect(replay.idempotent).toBe(true);
      expect(tx.ledgerEntry.create).toHaveBeenCalledTimes(1);
    });

    it('rejects refund exceeding paidAmount and books compensating CREDIT entry on valid refund', async () => {
      const tx = {
        ledgerEntry: {
          findUnique: vi.fn().mockResolvedValue(null),
          create: vi.fn().mockResolvedValue({ id: 'refund-entry-1', amount: 30_000_000n }),
        },
        invoice: {
          findUnique: vi.fn().mockResolvedValue({
            id: INVOICE_ID,
            companyId: COMPANY_ID,
            projectId: PROJECT_ID,
            currency: 'IRR',
            status: InvoiceStatus.PAID,
            totalAmount: 100_000_000n,
            paidAmount: 100_000_000n,
          }),
          update: vi.fn().mockResolvedValue({}),
        },
        walletAccount: {
          upsert: vi.fn().mockResolvedValue({ id: WALLET_ID, currency: 'IRR' }),
        },
        auditLog: { create: vi.fn().mockResolvedValue({}) },
        outboxEvent: { upsert: vi.fn().mockResolvedValue({}) },
      };
      const db = { $transaction: vi.fn((fn: (t: typeof tx) => unknown) => fn(tx)) };
      const service = new LedgerService(db as never, createAuthzMock() as never);

      await expect(
        service.refundInvoiceToWallet(ACTOR_ID, INVOICE_ID, {
          amount: 150_000_000,
          idempotencyKey: 'refund-too-big',
          reason: 'Over refund',
        }),
      ).rejects.toThrow(ConflictException);

      const refund = await service.refundInvoiceToWallet(ACTOR_ID, INVOICE_ID, {
        amount: 30_000_000,
        idempotencyKey: 'refund-ok-1',
        reason: 'Partial scope reduction',
      });
      expect(refund.idempotent).toBe(false);
      expect(refund.invoiceStatus).toBe(InvoiceStatus.PARTIAL);
      expect(tx.ledgerEntry.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ direction: LedgerDirection.CREDIT, amount: 30_000_000n }),
        }),
      );
    });

    it('separates cash flow, receivables, categorized expenses, and realized net profit in BigInt', async () => {
      const db = {
        project: {
          findFirst: vi.fn().mockResolvedValue({ id: PROJECT_ID, companyId: COMPANY_ID, name: 'Shop', code: 'shop' }),
        },
        invoice: {
          findMany: vi.fn().mockResolvedValue([
            { totalAmount: 200_000_000n, paidAmount: 120_000_000n },
            { totalAmount: 50_000_000n, paidAmount: 50_000_000n },
          ]),
        },
        customerContractPayment: {
          findMany: vi.fn().mockResolvedValue([{ amount: 100_000_000n }]),
        },
        projectExpense: {
          findMany: vi.fn().mockResolvedValue([
            { category: ExpenseCategory.HOSTING, amount: 40_000_000n },
            { category: ExpenseCategory.STAFF, amount: 80_000_000n },
            { category: ExpenseCategory.HOSTING, amount: 10_000_000n },
          ]),
        },
      };
      const service = new LedgerService(db as never, createAuthzMock() as never);

      const report = await service.getProjectProfitability(ACTOR_ID, PROJECT_ID);
      expect(report.cashFlow.invoiceCashCollected).toBe(170_000_000);
      expect(report.cashFlow.contractCashCollected).toBe(100_000_000);
      expect(report.cashFlow.totalCashCollected).toBe(270_000_000);
      expect(report.receivables.invoicedRevenue).toBe(250_000_000);
      expect(report.receivables.outstandingBalance).toBe(80_000_000);
      expect(report.expenses.total).toBe(130_000_000);
      expect(report.expenses.byCategory).toEqual({ HOSTING: 50_000_000, STAFF: 80_000_000 });
      expect(report.profitability.realizedNetProfit).toBe(140_000_000);
    });
  });

  describe('SubscriptionsService & Period Arithmetic', () => {
    it('clamps month-end dates accurately when adding billing periods', () => {
      const jan31 = new Date('2026-01-31T00:00:00.000Z');
      expect(addBillingPeriod(jan31, BillingPeriod.MONTHLY).toISOString()).toBe('2026-02-28T00:00:00.000Z');
      expect(addBillingPeriod(jan31, BillingPeriod.ANNUAL).toISOString()).toBe('2027-01-31T00:00:00.000Z');
    });

    it('generates exactly one renewal invoice per (subscriptionId, billingPeriodKey) idempotently', async () => {
      const sub = {
        id: SUBSCRIPTION_ID,
        companyId: COMPANY_ID,
        projectId: PROJECT_ID,
        siteId: null,
        title: 'Annual Hosting',
        billingPeriod: BillingPeriod.ANNUAL,
        price: 120_000_000n,
        currency: 'IRR',
        graceDays: 7,
        status: SubscriptionStatus.ACTIVE,
        currentPeriodStart: new Date('2026-01-01T00:00:00.000Z'),
        currentPeriodEnd: new Date('2027-01-01T00:00:00.000Z'),
      };
      const createdInvoice = {
        id: INVOICE_ID,
        invoiceNo: 'REN-20261225-AAA111',
        companyId: COMPANY_ID,
        subscriptionId: SUBSCRIPTION_ID,
        billingPeriodKey: '2027-01-01',
        status: InvoiceStatus.ISSUED,
        subtotal: 120_000_000n,
        discount: 0n,
        taxAmount: 12_000_000n,
        totalAmount: 132_000_000n,
        paidAmount: 0n,
        lines: [{ unitPrice: 120_000_000n, discount: 0n, lineTotal: 132_000_000n }],
      };

      const tx = {
        serviceSubscription: {
          findUnique: vi.fn().mockResolvedValue(sub),
          update: vi.fn().mockResolvedValue({
            ...sub,
            currentPeriodStart: new Date('2027-01-01T00:00:00.000Z'),
            currentPeriodEnd: new Date('2028-01-01T00:00:00.000Z'),
          }),
        },
        invoice: {
          findUnique: vi.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(createdInvoice),
          create: vi.fn().mockResolvedValue(createdInvoice),
        },
        companyBillingProfile: { findFirst: vi.fn().mockResolvedValue(null) },
        auditLog: { create: vi.fn().mockResolvedValue({}) },
        outboxEvent: { upsert: vi.fn().mockResolvedValue({}) },
      };
      const db = { $transaction: vi.fn((fn: (t: typeof tx) => unknown) => fn(tx)) };
      const service = new SubscriptionsService(db as never, createAuthzMock() as never);

      const first = await service.renewSubscription(ACTOR_ID, SUBSCRIPTION_ID, { taxRateBps: 1000 });
      expect(first.idempotent).toBe(false);
      expect(first.invoice.totalAmount).toBe(132_000_000);
      expect(tx.invoice.create).toHaveBeenCalledTimes(1);

      const replay = await service.renewSubscription(ACTOR_ID, SUBSCRIPTION_ID, {
        billingPeriodKey: '2027-01-01',
        taxRateBps: 1000,
      });
      expect(replay.idempotent).toBe(true);
      expect(replay.invoice.id).toBe(INVOICE_ID);
      expect(tx.invoice.create).toHaveBeenCalledTimes(1);
    });

    it('honors autoSuspendExempt during suspend and unsuspends idempotently', async () => {
      const txExempt = {
        serviceSubscription: {
          findUnique: vi.fn().mockResolvedValue({
            id: SUBSCRIPTION_ID,
            companyId: COMPANY_ID,
            status: SubscriptionStatus.ACTIVE,
            autoSuspendExempt: true,
            price: 100_000_000n,
          }),
        },
      };
      const dbExempt = { $transaction: vi.fn((fn: (t: typeof txExempt) => unknown) => fn(txExempt)) };
      const exemptService = new SubscriptionsService(dbExempt as never, createAuthzMock() as never);

      await expect(
        exemptService.suspendSubscription(ACTOR_ID, SUBSCRIPTION_ID, { reason: 'Overdue renewal' }),
      ).rejects.toThrow(ConflictException);

      const txUnsuspend = {
        serviceSubscription: {
          findUnique: vi
            .fn()
            .mockResolvedValueOnce({
              id: SUBSCRIPTION_ID,
              companyId: COMPANY_ID,
              siteId: null,
              status: SubscriptionStatus.SUSPENDED,
              price: 100_000_000n,
            })
            .mockResolvedValueOnce({
              id: SUBSCRIPTION_ID,
              companyId: COMPANY_ID,
              siteId: null,
              status: SubscriptionStatus.ACTIVE,
              price: 100_000_000n,
            }),
          update: vi.fn().mockResolvedValue({
            id: SUBSCRIPTION_ID,
            companyId: COMPANY_ID,
            siteId: null,
            status: SubscriptionStatus.ACTIVE,
            suspendedAt: null,
            price: 100_000_000n,
          }),
        },
        auditLog: { create: vi.fn().mockResolvedValue({}) },
        outboxEvent: { upsert: vi.fn().mockResolvedValue({}) },
      };
      const dbUnsuspend = { $transaction: vi.fn((fn: (t: typeof txUnsuspend) => unknown) => fn(txUnsuspend)) };
      const unsuspendService = new SubscriptionsService(dbUnsuspend as never, createAuthzMock() as never);

      const first = await unsuspendService.unsuspendSubscription(ACTOR_ID, SUBSCRIPTION_ID);
      expect(first.idempotent).toBe(false);
      expect(first.subscription.status).toBe(SubscriptionStatus.ACTIVE);

      const second = await unsuspendService.unsuspendSubscription(ACTOR_ID, SUBSCRIPTION_ID);
      expect(second.idempotent).toBe(true);
      expect(txUnsuspend.serviceSubscription.update).toHaveBeenCalledTimes(1);
    });
  });
});
