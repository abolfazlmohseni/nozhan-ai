import { BadRequestException, ConflictException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import {
  ContractParameterInputType,
  ContractParameterStage,
  CustomerType,
  MediaKind,
} from '../../generated/prisma/enums.js';
import {
  calculateContractTax,
  ContractSettingsService,
  normalizeAndValidateCustomParamValue,
} from './contract-settings.service.js';
import { ContractPdfService, toPersianDigits } from './contract-pdf.service.js';
import { ContractTemplatesService } from './contracts.service.js';

const ACTOR_ID = '11111111-1111-4111-8111-111111111111';
const SIGN_ASSET_ID = '22222222-2222-4222-8222-222222222222';
const STAMP_ASSET_ID = '33333333-3333-4333-8333-333333333333';

function createAuthzMock() {
  return {
    requireSystemPermission: vi.fn().mockResolvedValue(undefined),
  };
}

describe('Contract Settings & Official Tax Calculation', () => {
  it('computes 0% tax for INDIVIDUAL non-tax and exact BigInt VAT for ORGANIZATION or official tax invoice requests', () => {
    const individualNoTax = calculateContractTax(
      250_000_000n,
      CustomerType.INDIVIDUAL,
      undefined,
      { officialTaxInvoiceEnabled: false, defaultTaxRateBps: 0 },
    );
    expect(individualNoTax.requiresOfficialTaxInvoice).toBe(false);
    expect(individualNoTax.sellerProfileType).toBe(CustomerType.INDIVIDUAL);
    expect(individualNoTax.taxAmount).toBe(0n);
    expect(individualNoTax.totalAmount).toBe(250_000_000n);

    const individualWantsOfficialTax = calculateContractTax(
      250_000_000n,
      CustomerType.INDIVIDUAL,
      true,
      { officialTaxInvoiceEnabled: true, defaultTaxRateBps: 1000 },
    );
    expect(individualWantsOfficialTax.requiresOfficialTaxInvoice).toBe(true);
    expect(individualWantsOfficialTax.sellerProfileType).toBe(CustomerType.ORGANIZATION);
    expect(individualWantsOfficialTax.taxAmount).toBe(25_000_000n);
    expect(individualWantsOfficialTax.totalAmount).toBe(275_000_000n);

    const orgDefaultTax = calculateContractTax(
      333_333_333n,
      CustomerType.ORGANIZATION,
      undefined,
      { officialTaxInvoiceEnabled: true, defaultTaxRateBps: 1000 },
    );
    expect(orgDefaultTax.requiresOfficialTaxInvoice).toBe(true);
    expect(orgDefaultTax.taxAmount).toBe(33_333_333n);
    expect(orgDefaultTax.totalAmount).toBe(366_666_666n);
  });

  it('rejects non-image assets for signature/stamp and saves valid image assets with audit log', async () => {
    const txBad = {
      mediaAsset: {
        findFirst: vi.fn().mockResolvedValue({ id: SIGN_ASSET_ID, mediaKind: MediaKind.DOCUMENT }),
      },
    };
    const badService = new ContractSettingsService(
      { $transaction: vi.fn((fn: (t: typeof txBad) => unknown) => fn(txBad)) } as never,
      createAuthzMock() as never,
    );

    await expect(
      badService.upsertAdminProfile(ACTOR_ID, CustomerType.ORGANIZATION, {
        sellerName: 'Noujan Tech Co.',
        signatureAssetId: SIGN_ASSET_ID,
      }),
    ).rejects.toThrow(BadRequestException);

    const txOk = {
      mediaAsset: {
        findFirst: vi.fn().mockResolvedValue({ id: SIGN_ASSET_ID, mediaKind: MediaKind.IMAGE }),
      },
      contractSettingsProfile: {
        upsert: vi.fn().mockResolvedValue({
          id: 'cfg-1',
          profileType: CustomerType.ORGANIZATION,
          sellerName: 'شرکت نوژان تک',
          signatureAssetId: SIGN_ASSET_ID,
          stampAssetId: STAMP_ASSET_ID,
          logoAssetId: null,
          officialTaxInvoiceEnabled: true,
          defaultTaxRateBps: 1000,
        }),
      },
      auditLog: { create: vi.fn().mockResolvedValue({}) },
    };
    const okService = new ContractSettingsService(
      { $transaction: vi.fn((fn: (t: typeof txOk) => unknown) => fn(txOk)) } as never,
      createAuthzMock() as never,
    );

    const saved = await okService.upsertAdminProfile(ACTOR_ID, CustomerType.ORGANIZATION, {
      sellerName: 'شرکت نوژان تک',
      sellerNationalId: '14009988776',
      sellerEconomicCode: '411655443322',
      signatureAssetId: SIGN_ASSET_ID,
      stampAssetId: STAMP_ASSET_ID,
      officialTaxInvoiceEnabled: true,
      defaultTaxRateBps: 1000,
    });
    expect(saved.defaultTaxRatePercent).toBe(10);
    expect(saved.signatureDownloadUrl).toBe(`/api/v1/storage/assets/${SIGN_ASSET_ID}/download`);
    expect(saved.stampDownloadUrl).toBe(`/api/v1/storage/assets/${STAMP_ASSET_ID}/download`);
    expect(txOk.auditLog.create).toHaveBeenCalledTimes(1);
  });

  it('validates and normalizes DOMAIN custom parameter values', () => {
    const domainParam = { key: 'domain', inputType: ContractParameterInputType.DOMAIN, options: null };
    expect(normalizeAndValidateCustomParamValue(domainParam, 'https://www.NoujanTech.ir/shop')).toBe('noujantech.ir');
    expect(() => normalizeAndValidateCustomParamValue(domainParam, 'not a domain')).toThrow(BadRequestException);
  });

  it('blocks signed contract PDF download until payment is made and blocking domain parameter is submitted', async () => {
    const contractId = '44444444-4444-4444-8444-444444444444';
    const settingsMock = {
      listActiveCustomParameters: vi.fn().mockResolvedValue([
        {
          key: 'domain',
          label: 'نام دامنه سایت',
          inputType: ContractParameterInputType.DOMAIN,
          collectionStage: ContractParameterStage.AFTER_PAYMENT,
          required: true,
          blocksPdfDownload: true,
        },
      ]),
    };

    const dbUnpaid = {
      customerContract: {
        findUnique: vi.fn().mockResolvedValue({
          id: contractId,
          contractNo: 'CNT-1',
          customerUserId: ACTOR_ID,
          projectId: null,
          status: 'SIGNED',
          sellerProfileSnapshot: { requirePaymentForPdfDownload: true },
          customParameterValues: {},
          pdfStorageKey: null,
          pdfHash: null,
          payments: [{ status: 'PENDING' }],
          invoices: [],
        }),
      },
    };
    const unpaidService = new ContractTemplatesService(
      dbUnpaid as never,
      createAuthzMock() as never,
      undefined,
      undefined,
      { readAndVerify: vi.fn() } as never,
      settingsMock as never,
    );
    await expect(unpaidService.getContractPdf(ACTOR_ID, contractId)).rejects.toThrow(ConflictException);

    const dbPaidMissingDomain = {
      customerContract: {
        findUnique: vi.fn().mockResolvedValue({
          id: contractId,
          contractNo: 'CNT-1',
          customerUserId: ACTOR_ID,
          projectId: null,
          status: 'SIGNED',
          sellerProfileSnapshot: { requirePaymentForPdfDownload: true },
          customParameterValues: {},
          pdfStorageKey: null,
          pdfHash: null,
          payments: [{ status: 'PAID' }],
          invoices: [],
        }),
      },
    };
    const missingDomainService = new ContractTemplatesService(
      dbPaidMissingDomain as never,
      createAuthzMock() as never,
      undefined,
      undefined,
      { readAndVerify: vi.fn() } as never,
      settingsMock as never,
    );
    await expect(missingDomainService.getContractPdf(ACTOR_ID, contractId)).rejects.toThrow(ConflictException);
  });

  it('formats locale-specific contract/invoice numbers and generates a real multi-page PDFKit document with tables and page numbers', async () => {
    const settingsService = new ContractSettingsService({} as never, createAuthzMock() as never);
    const cntNo = settingsService.formatDocumentNumber('CONTRACT', {
      contractNoPrefix: 'NJT-FA',
      invoiceNoPrefix: 'FAC-FA',
      numberSeparator: '-',
      includeDateInNumber: true,
    });
    expect(cntNo).toMatch(/^NJT-FA-\d{8}-[A-F0-9]{6}$/);
    expect(toPersianDigits('صفحه 1 از 3')).toBe('صفحه ۱ از ۳');

    const pdfService = new ContractPdfService();
    const pdfBuffer = await pdfService.buildPdfDocument({
      id: '55555555-5555-4555-8555-555555555555',
      contractNo: cntNo,
      title: 'Enterprise E-Commerce Agreement',
      customerName: 'Ali Rezaei',
      customerPhone: '+989123456789',
      customerEmail: 'ali@example.ir',
      sellerName: 'Noujan Tech Co.',
      sellerNationalId: '14009988776',
      sellerEconomicCode: '411655443322',
      signatoryName: 'Reza Mohseni',
      signatoryTitle: 'CEO',
      customParameters: { domain: 'noujanshop.ir' },
      planFeatures: [
        'Custom Responsive UI/UX Design',
        'WooCommerce + Payment Gateway Integration',
        'Technical SEO & Speed Optimization',
        'Managed Cloud Hosting & Daily Backup',
      ],
      subtotalAmount: '250000000',
      taxRateBps: 1000,
      taxAmount: '25000000',
      requiresOfficialTaxInvoice: true,
      totalAmount: '275000000',
      currency: 'IRR',
      signedAt: new Date('2026-12-26T09:00:00.000Z'),
      signatureName: 'Ali Rezaei',
      signatureIp: '185.10.20.30',
      bodySnapshot: Array.from({ length: 28 }, (_, i) => `Article ${i + 1}: Standard service scope, SLA delivery, and intellectual property terms for noujanshop.ir.`).join('\n'),
      paymentSchedule: [
        { code: 'deposit', title: 'Initial Deposit', percentage: 50, amount: 137500000 },
        { code: 'delivery', title: 'Final Delivery', percentage: 50, amount: 137500000 },
      ],
      layout: {
        locale: 'en',
        direction: 'LTR',
        pageSize: 'A4',
        marginTopMm: 22,
        marginRightMm: 20,
        marginBottomMm: 24,
        marginLeftMm: 20,
        showPageNumbers: true,
        pageNumberFormat: 'Page {page} of {total}',
        showFeaturesTable: true,
        showPaymentScheduleTable: true,
        showSignatureStampBox: true,
      },
    });

    expect(pdfBuffer.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    expect(pdfBuffer.length).toBeGreaterThan(2000);
  });
});
