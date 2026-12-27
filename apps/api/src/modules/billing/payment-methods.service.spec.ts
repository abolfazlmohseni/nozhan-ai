import { BadRequestException, ConflictException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import {
  CustomerType,
  InvoiceStatus,
  OfflinePaymentStatus,
  PaymentMethodType,
} from '../../generated/prisma/enums.js';
import {
  isPaymentMethodAllowedForCustomer,
  PaymentMethodsService,
} from './payment-methods.service.js';

const ACTOR_ID = '11111111-1111-4111-8111-111111111111';
const COMPANY_ID = '22222222-2222-4222-8222-222222222222';
const METHOD_CARD_ID = '33333333-3333-4333-8333-333333333333';
const METHOD_ORG_BANK_ID = '44444444-4444-4444-8444-444444444444';
const INVOICE_ID = '55555555-5555-4555-8555-555555555555';
const RECEIPT_ASSET_ID = '66666666-6666-4666-8666-666666666666';
const OFFLINE_REQ_ID = '77777777-7777-4777-8777-777777777777';

function createAuthzMock() {
  return {
    requireSystemPermission: vi.fn().mockResolvedValue(undefined),
    requireCompanyPermission: vi.fn().mockResolvedValue(undefined),
  };
}

describe('Configurable Payment Methods & Offline Receipts', () => {
  it('filters payment methods strictly by INDIVIDUAL / ORGANIZATION customerType and min/max amount', () => {
    const cardToCard = {
      isEnabled: true,
      allowedCustomerTypes: [CustomerType.INDIVIDUAL],
      minAmount: 100_000n,
      maxAmount: 100_000_000n,
    };
    const orgBankTransfer = {
      isEnabled: true,
      allowedCustomerTypes: [CustomerType.ORGANIZATION],
      minAmount: 10_000_000n,
      maxAmount: null,
    };

    expect(isPaymentMethodAllowedForCustomer(cardToCard, CustomerType.INDIVIDUAL, 50_000_000n)).toBe(true);
    expect(isPaymentMethodAllowedForCustomer(cardToCard, CustomerType.INDIVIDUAL, 200_000_000n)).toBe(false);
    expect(isPaymentMethodAllowedForCustomer(cardToCard, CustomerType.ORGANIZATION, 50_000_000n)).toBe(false);
    expect(isPaymentMethodAllowedForCustomer(orgBankTransfer, CustomerType.ORGANIZATION, 500_000_000n)).toBe(true);
    expect(isPaymentMethodAllowedForCustomer(orgBankTransfer, CustomerType.INDIVIDUAL, 500_000_000n)).toBe(false);
  });

  it('returns only ORGANIZATION-eligible methods when company billing profile is ORGANIZATION', async () => {
    const db = {
      company: { findFirst: vi.fn().mockResolvedValue({ id: COMPANY_ID, customerType: CustomerType.INDIVIDUAL }) },
      companyBillingProfile: { findFirst: vi.fn().mockResolvedValue({ customerType: CustomerType.ORGANIZATION }) },
      paymentMethodConfig: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: METHOD_CARD_ID,
            code: 'card-to-card',
            title: 'Card to Card',
            type: PaymentMethodType.CARD_TO_CARD,
            isEnabled: true,
            allowedCustomerTypes: [CustomerType.INDIVIDUAL],
            minAmount: 100_000n,
            maxAmount: 100_000_000n,
          },
          {
            id: METHOD_ORG_BANK_ID,
            code: 'corporate-bank-transfer',
            title: 'Corporate IBAN Transfer',
            type: PaymentMethodType.BANK_TRANSFER,
            isEnabled: true,
            allowedCustomerTypes: [CustomerType.ORGANIZATION],
            minAmount: 1_000_000n,
            maxAmount: null,
          },
        ]),
      },
    };
    const service = new PaymentMethodsService(db as never, createAuthzMock() as never);
    const res = await service.listCompanyPaymentMethods(ACTOR_ID, COMPANY_ID, '250000000');

    expect(res.customerType).toBe(CustomerType.ORGANIZATION);
    expect(res.methods).toHaveLength(1);
    expect(res.methods[0].code).toBe('corporate-bank-transfer');
  });

  it('blocks an ORGANIZATION from submitting an INDIVIDUAL-only card-to-card payment and requires receipt upload when configured', async () => {
    const tx = {
      offlinePaymentRequest: { findUnique: vi.fn().mockResolvedValue(null) },
      paymentMethodConfig: {
        findFirst: vi
          .fn()
          .mockResolvedValueOnce({
            id: METHOD_CARD_ID,
            code: 'card-to-card',
            type: PaymentMethodType.CARD_TO_CARD,
            isEnabled: true,
            allowedCustomerTypes: [CustomerType.INDIVIDUAL],
            minAmount: null,
            maxAmount: null,
            requiresReceiptUpload: true,
          })
          .mockResolvedValueOnce({
            id: METHOD_ORG_BANK_ID,
            code: 'corporate-bank-transfer',
            type: PaymentMethodType.BANK_TRANSFER,
            isEnabled: true,
            allowedCustomerTypes: [CustomerType.ORGANIZATION],
            minAmount: null,
            maxAmount: null,
            requiresReceiptUpload: true,
          }),
      },
    };
    const db = {
      company: { findFirst: vi.fn().mockResolvedValue({ id: COMPANY_ID, customerType: CustomerType.ORGANIZATION }) },
      companyBillingProfile: { findFirst: vi.fn().mockResolvedValue(null) },
      $transaction: vi.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    const service = new PaymentMethodsService(db as never, createAuthzMock() as never);

    await expect(
      service.submitOfflinePayment(ACTOR_ID, COMPANY_ID, {
        paymentMethodId: METHOD_CARD_ID,
        invoiceId: INVOICE_ID,
        amount: 50_000_000,
        trackingCode: 'REF-111',
        receiptAssetId: RECEIPT_ASSET_ID,
        idempotencyKey: 'off-1',
      }),
    ).rejects.toThrow(ConflictException);

    await expect(
      service.submitOfflinePayment(ACTOR_ID, COMPANY_ID, {
        paymentMethodId: METHOD_ORG_BANK_ID,
        invoiceId: INVOICE_ID,
        amount: 50_000_000,
        trackingCode: 'SATNA-222',
        idempotencyKey: 'off-2',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('atomically marks linked invoice PAID when finance approves an offline bank transfer request', async () => {
    const tx = {
      offlinePaymentRequest: {
        findUnique: vi.fn().mockResolvedValue({
          id: OFFLINE_REQ_ID,
          companyId: COMPANY_ID,
          projectId: null,
          invoiceId: INVOICE_ID,
          contractPaymentId: null,
          amount: 120_000_000n,
          receiptAssetId: RECEIPT_ASSET_ID,
          status: OfflinePaymentStatus.PENDING_REVIEW,
          paymentMethod: { type: PaymentMethodType.BANK_TRANSFER, code: 'corporate-bank-transfer' },
        }),
        update: vi.fn().mockResolvedValue({
          id: OFFLINE_REQ_ID,
          amount: 120_000_000n,
          status: OfflinePaymentStatus.APPROVED,
        }),
      },
      invoice: {
        findUnique: vi.fn().mockResolvedValue({
          id: INVOICE_ID,
          status: InvoiceStatus.ISSUED,
          totalAmount: 120_000_000n,
          paidAmount: 0n,
        }),
        update: vi.fn().mockResolvedValue({}),
      },
      auditLog: { create: vi.fn().mockResolvedValue({}) },
      outboxEvent: { upsert: vi.fn().mockResolvedValue({}) },
    };
    const db = { $transaction: vi.fn((fn: (t: typeof tx) => unknown) => fn(tx)) };
    const service = new PaymentMethodsService(db as never, createAuthzMock() as never);

    const res = await service.reviewOfflinePayment(ACTOR_ID, OFFLINE_REQ_ID, {
      decision: 'APPROVED',
      note: 'Verified in bank statement',
    });

    expect(res.status).toBe(OfflinePaymentStatus.APPROVED);
    expect(tx.invoice.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          paidAmount: 120_000_000n,
          status: InvoiceStatus.PAID,
          receiptAssetRef: RECEIPT_ASSET_ID,
        }),
      }),
    );
    expect(tx.auditLog.create).toHaveBeenCalledTimes(1);
    expect(tx.outboxEvent.upsert).toHaveBeenCalledTimes(1);
  });
});
