import { describe, expect, it, vi } from 'vitest';
import { BillingPeriod, BudgetProposalCategory, BudgetProposalStatus, InvoiceStatus } from '../../generated/prisma/enums.js';
import { addBillingPeriod } from './subscriptions.service.js';
import { BudgetProposalsService, computeProposalTotals } from './budget-proposals.service.js';

describe('Flexible Billing Periods (addBillingPeriod)', () => {
  it('supports WEEKLY, BI_MONTHLY, CUSTOM_DAYS, and CUSTOM_MONTHS', () => {
    const start = new Date('2026-01-15T00:00:00.000Z');

    expect(addBillingPeriod(start, BillingPeriod.WEEKLY).toISOString()).toBe('2026-01-22T00:00:00.000Z');
    expect(addBillingPeriod(start, BillingPeriod.BI_MONTHLY).toISOString()).toBe('2026-03-15T00:00:00.000Z');
    expect(addBillingPeriod(start, BillingPeriod.CUSTOM_DAYS, 45).toISOString()).toBe('2026-03-01T00:00:00.000Z');
    expect(addBillingPeriod(start, BillingPeriod.CUSTOM_MONTHS, 4).toISOString()).toBe('2026-05-15T00:00:00.000Z');
  });

  it('clamps month-end dates safely for BI_MONTHLY', () => {
    const dec31 = new Date('2025-12-31T00:00:00.000Z');
    expect(addBillingPeriod(dec31, BillingPeriod.BI_MONTHLY).toISOString()).toBe('2026-02-28T00:00:00.000Z');
  });
});

describe('BudgetProposalsService', () => {
  it('computes itemized subtotal, VAT, and total amount accurately', () => {
    const result = computeProposalTotals(
      [
        { title: 'رپورتاژ زومیت', targetSite: 'Zoomit', qty: 1, unitPrice: 120_000_000 },
        { title: 'رپورتاژ دیجیاتو', targetSite: 'Digiato', qty: 2, unitPrice: 80_000_000 },
      ],
      1000, // 10% VAT
    );

    expect(result.subtotalAmount).toBe(280_000_000n);
    expect(result.taxAmount).toBe(28_000_000n);
    expect(result.totalAmount).toBe(308_000_000n);
    expect(result.items[1].lineTotal).toBe(160_000_000);
  });

  it('approves a proposal and auto-issues a separate official invoice', async () => {
    const proposalId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    const projectId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
    const companyId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
    const customerId = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
    const invoiceId = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';

    const tx = {
      projectBudgetProposal: {
        findFirst: vi.fn().mockResolvedValue({
          id: proposalId,
          proposalNo: 'PRP-20261228-AAA111',
          projectId,
          companyId,
          createdById: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
          category: BudgetProposalCategory.REPORTAGE,
          title: 'پکیج رپورتاژ فروردین',
          items: [
            { title: 'رپورتاژ زومیت', targetSite: 'Zoomit', description: null, qty: 1, unitPrice: 120_000_000, lineTotal: 120_000_000 },
          ],
          subtotalAmount: 120_000_000n,
          taxRateBps: 1000,
          taxAmount: 12_000_000n,
          totalAmount: 132_000_000n,
          currency: 'IRR',
          status: BudgetProposalStatus.AWAITING_CLIENT_APPROVAL,
          invoiceId: null,
        }),
        update: vi.fn().mockImplementation(async ({ data }) => ({
          id: proposalId,
          proposalNo: 'PRP-20261228-AAA111',
          projectId,
          companyId,
          category: BudgetProposalCategory.REPORTAGE,
          title: 'پکیج رپورتاژ فروردین',
          subtotalAmount: 120_000_000n,
          taxRateBps: 1000,
          taxAmount: 12_000_000n,
          totalAmount: 132_000_000n,
          currency: 'IRR',
          status: data.status,
          invoiceId: data.invoiceId,
          clientNote: data.clientNote,
          invoice: {
            id: invoiceId,
            invoiceNo: 'INV-20261228-ABC123',
            status: InvoiceStatus.ISSUED,
            totalAmount: 132_000_000n,
            paidAmount: 0n,
            currency: 'IRR',
          },
        })),
      },
      companyBillingProfile: {
        findFirst: vi.fn().mockResolvedValue(null),
      },
      invoice: {
        create: vi.fn().mockResolvedValue({
          id: invoiceId,
          invoiceNo: 'INV-20261228-ABC123',
          status: InvoiceStatus.ISSUED,
          subtotal: 120_000_000n,
          discount: 0n,
          taxAmount: 12_000_000n,
          totalAmount: 132_000_000n,
          paidAmount: 0n,
          currency: 'IRR',
        }),
      },
      auditLog: {
        create: vi.fn().mockResolvedValue({}),
      },
    };

    const db = {
      $transaction: vi.fn().mockImplementation(async (fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
    };
    const authorization = {
      requireProjectPermission: vi.fn().mockResolvedValue(undefined),
    };
    const notifications = {
      sendToUser: vi.fn().mockResolvedValue(undefined),
    };

    const service = new BudgetProposalsService(db as never, authorization as never, notifications as never);
    const result = await service.approveProposalByCustomer(customerId, projectId, proposalId, { note: 'تایید شد' }, '5.22.0.1', 'req-1');

    expect(tx.invoice.create).toHaveBeenCalledTimes(1);
    expect(result.status).toBe(BudgetProposalStatus.APPROVED_AWAITING_PAYMENT);
    expect(result.invoiceId).toBe(invoiceId);
    expect(result.totalAmount).toBe(132_000_000);
    expect(result.invoice?.status).toBe(InvoiceStatus.ISSUED);
  });
});
