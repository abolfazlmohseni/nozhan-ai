import { BadRequestException, ConflictException, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import type { Prisma } from '../../generated/prisma/client.js';
import { AuditSource, AuditStatus, CustomerType, InvoiceStatus } from '../../generated/prisma/enums.js';
import { Readable } from 'node:stream';
import { toBigIntAmount, toJsonAmount } from '../../common/utils/money.util.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuthorizationService } from '../authorization/authorization.service.js';
import { StorageService } from '../storage/storage.service.js';
import { InvoicePdfService } from './invoice-pdf.service.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const INVOICE_STATUSES = ['DRAFT', 'ISSUED', 'PARTIAL', 'PAID', 'VOID', 'OVERDUE'] as const;

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new BadRequestException('INVALID_REQUEST_BODY');
  return value as Record<string, unknown>;
}

export interface ComputedInvoiceLine {
  description: string;
  qty: number;
  unitPrice: bigint;
  discount: bigint;
  taxRateBps: number;
  lineTotal: bigint;
  sortOrder: number;
}

export function computeInvoiceTotals(rawLines: unknown): {
  lines: ComputedInvoiceLine[];
  subtotal: bigint;
  discount: bigint;
  taxAmount: bigint;
  totalAmount: bigint;
} {
  if (!Array.isArray(rawLines) || rawLines.length < 1 || rawLines.length > 100) {
    throw new BadRequestException('INVALID_INVOICE_LINES');
  }

  let subtotal = 0n;
  let totalDiscount = 0n;
  let totalTax = 0n;

  const lines: ComputedInvoiceLine[] = rawLines.map((item, idx) => {
    const rec = asRecord(item);
    if (typeof rec.description !== 'string' || !rec.description.trim() || rec.description.length > 300) {
      throw new BadRequestException('INVALID_INVOICE_LINE_DESCRIPTION');
    }
    const qty = rec.qty;
    if (!Number.isSafeInteger(qty) || (qty as number) < 1 || (qty as number) > 100_000) {
      throw new BadRequestException('INVALID_INVOICE_LINE_QTY');
    }
    const unitPrice = toBigIntAmount(rec.unitPrice as bigint | number | string | undefined);
    if (unitPrice === null || unitPrice < 0n) {
      throw new BadRequestException('INVALID_INVOICE_LINE_UNIT_PRICE');
    }
    const lineGross = unitPrice * BigInt(qty as number);
    const discount = rec.discount === undefined ? 0n : (toBigIntAmount(rec.discount as bigint | number | string) ?? 0n);
    if (discount < 0n || discount > lineGross) {
      throw new BadRequestException('INVALID_INVOICE_LINE_DISCOUNT');
    }
    const taxRateBps = rec.taxRateBps === undefined ? 0 : rec.taxRateBps;
    if (!Number.isSafeInteger(taxRateBps) || (taxRateBps as number) < 0 || (taxRateBps as number) > 10_000) {
      throw new BadRequestException('INVALID_INVOICE_LINE_TAX_RATE');
    }

    const netBeforeTax = lineGross - discount;
    const lineTax = (netBeforeTax * BigInt(taxRateBps as number)) / 10_000n;
    const lineTotal = netBeforeTax + lineTax;

    subtotal += lineGross;
    totalDiscount += discount;
    totalTax += lineTax;

    return {
      description: rec.description.trim(),
      qty: qty as number,
      unitPrice,
      discount,
      taxRateBps: taxRateBps as number,
      lineTotal,
      sortOrder: idx,
    };
  });

  const totalAmount = subtotal - totalDiscount + totalTax;
  return { lines, subtotal, discount: totalDiscount, taxAmount: totalTax, totalAmount };
}

@Injectable()
export class InvoicesService {
  constructor(
    private readonly db: PrismaService,
    private readonly authorization: AuthorizationService,
    @Optional() private readonly invoicePdf?: InvoicePdfService,
    @Optional() private readonly storage?: StorageService,
  ) {}

  async createInvoice(actorId: string, raw: unknown, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'billing.manage');
    const body = asRecord(raw);

    if (typeof body.companyId !== 'string' || !UUID_RE.test(body.companyId)) {
      throw new BadRequestException('INVALID_COMPANY_ID');
    }
    const companyId = body.companyId;
    const projectId = this.optionalUuid(body.projectId, 'INVALID_PROJECT_ID');
    const contractId = this.optionalUuid(body.contractId, 'INVALID_CONTRACT_ID');

    const currency = body.currency === undefined ? 'IRR' : body.currency;
    if (typeof currency !== 'string' || !/^[A-Z]{3,10}$/.test(currency)) {
      throw new BadRequestException('INVALID_CURRENCY');
    }

    const issueNow = body.issueNow === true;
    let dueAt: Date | null = null;
    if (body.dueAt !== undefined && body.dueAt !== null) {
      if (typeof body.dueAt !== 'string' || Number.isNaN(Date.parse(body.dueAt))) {
        throw new BadRequestException('INVALID_DUE_AT');
      }
      dueAt = new Date(body.dueAt);
    }

    const computed = computeInvoiceTotals(body.lines);
    const now = new Date();
    const invoiceNo = this.generateInvoiceNo();

    return this.db.$transaction(async tx => {
      const company = await tx.company.findFirst({ where: { id: companyId, isActive: true, deletedAt: null }, select: { id: true } });
      if (!company) throw new NotFoundException('COMPANY_NOT_FOUND');

      if (projectId) {
        const project = await tx.project.findFirst({ where: { id: projectId, companyId, deletedAt: null }, select: { id: true } });
        if (!project) throw new NotFoundException('PROJECT_NOT_FOUND_IN_COMPANY');
      }

      if (contractId) {
        const contract = await tx.customerContract.findUnique({ where: { id: contractId }, select: { id: true } });
        if (!contract) throw new NotFoundException('CUSTOMER_CONTRACT_NOT_FOUND');
      }

      const billingProfile = await tx.companyBillingProfile.findFirst({
        where: { companyId, isCurrent: true },
        select: {
          id: true,
          version: true,
          customerType: true,
          legalFullName: true,
          nationalId: true,
          companyNationalId: true,
          registrationNo: true,
          economicCode: true,
          postalCode: true,
          address: true,
          representativeName: true,
          kycStatus: true,
        },
      });

      const sellerProfileType =
        billingProfile?.customerType === CustomerType.ORGANIZATION || computed.taxAmount > 0n
          ? CustomerType.ORGANIZATION
          : CustomerType.INDIVIDUAL;
      const sellerProfile = await tx.contractSettingsProfile.findUnique({
        where: { profileType: sellerProfileType },
      });
      const sellerProfileSnapshot = sellerProfile
        ? {
            profileType: sellerProfile.profileType,
            sellerName: sellerProfile.sellerName,
            sellerNationalId: sellerProfile.sellerNationalId,
            sellerRegistrationNo: sellerProfile.sellerRegistrationNo,
            sellerEconomicCode: sellerProfile.sellerEconomicCode,
            sellerPhone: sellerProfile.sellerPhone,
            sellerEmail: sellerProfile.sellerEmail,
            sellerPostalCode: sellerProfile.sellerPostalCode,
            sellerAddress: sellerProfile.sellerAddress,
            signatoryName: sellerProfile.signatoryName,
            signatoryTitle: sellerProfile.signatoryTitle,
            signatureAssetId: sellerProfile.signatureAssetId,
            stampAssetId: sellerProfile.stampAssetId,
            logoAssetId: sellerProfile.logoAssetId,
            taxTitle: sellerProfile.taxTitle,
          }
        : null;
      const locale =
        typeof body.locale === 'string' && /^[a-z]{2}(?:-[A-Z]{2})?$/.test(body.locale.trim())
          ? body.locale.trim()
          : 'fa';

      const created = await tx.invoice.create({
        data: {
          invoiceNo,
          companyId,
          projectId,
          contractId,
          locale,
          sellerProfileType,
          sellerProfileSnapshot: sellerProfileSnapshot ? (sellerProfileSnapshot as Prisma.InputJsonValue) : undefined,
          billingProfileSnapshot: billingProfile ? (billingProfile as Prisma.InputJsonValue) : undefined,
          status: issueNow ? InvoiceStatus.ISSUED : InvoiceStatus.DRAFT,
          subtotal: computed.subtotal,
          discount: computed.discount,
          taxAmount: computed.taxAmount,
          totalAmount: computed.totalAmount,
          paidAmount: 0n,
          currency,
          dueAt,
          issuedAt: issueNow ? now : null,
          createdById: actorId,
          lines: { create: computed.lines },
        },
        include: { lines: { orderBy: { sortOrder: 'asc' } } },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: issueNow ? 'invoice.created_and_issued' : 'invoice.created',
          resourceType: 'Invoice',
          resourceId: created.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: {
            invoiceNo: created.invoiceNo,
            companyId,
            projectId,
            status: created.status,
            totalAmount: toJsonAmount(created.totalAmount),
          },
        },
      });

      if (issueNow) {
        await tx.outboxEvent.upsert({
          where: { dedupeKey: `invoice.issued:${created.id}` },
          create: {
            aggregateType: 'Invoice',
            aggregateId: created.id,
            eventType: 'invoice.issued',
            dedupeKey: `invoice.issued:${created.id}`,
            payload: {
              invoiceId: created.id,
              invoiceNo: created.invoiceNo,
              companyId,
              projectId,
              totalAmount: toJsonAmount(created.totalAmount),
              currency,
              issuedAt: now.toISOString(),
            },
          },
          update: {},
        });
      }

      return this.serializeInvoice(created);
    });
  }

  async listAdminInvoices(
    actorId: string,
    query: { companyId?: string; projectId?: string; status?: string; page?: string; limit?: string },
  ) {
    await this.authorization.requireSystemPermission(actorId, 'billing.manage');
    const page = query.page === undefined ? 1 : Number(query.page);
    const limit = query.limit === undefined ? 20 : Number(query.limit);
    if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
      throw new BadRequestException('INVALID_PAGINATION');
    }
    const companyId = this.optionalUuid(query.companyId, 'INVALID_COMPANY_ID');
    const projectId = this.optionalUuid(query.projectId, 'INVALID_PROJECT_ID');
    if (query.status !== undefined && !(INVOICE_STATUSES as readonly string[]).includes(query.status)) {
      throw new BadRequestException('INVALID_INVOICE_STATUS');
    }

    const where: Prisma.InvoiceWhereInput = {
      ...(companyId ? { companyId } : {}),
      ...(projectId ? { projectId } : {}),
      ...(query.status ? { status: query.status as InvoiceStatus } : {}),
    };

    const [total, items] = await Promise.all([
      this.db.invoice.count({ where }),
      this.db.invoice.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
        include: { lines: { orderBy: { sortOrder: 'asc' } } },
      }),
    ]);

    return {
      items: items.map(item => this.serializeInvoice(item)),
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    };
  }

  async listCompanyInvoices(actorId: string, companyId: string) {
    await this.requireCompanyOrAdminBillingRead(actorId, companyId);
    const items = await this.db.invoice.findMany({
      where: { companyId, status: { not: InvoiceStatus.DRAFT } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      include: { lines: { orderBy: { sortOrder: 'asc' } } },
    });
    return items.map(item => this.serializeInvoice(item));
  }

  async getInvoice(actorId: string, invoiceId: string) {
    const invoice = await this.db.invoice.findUnique({
      where: { id: invoiceId },
      include: {
        lines: { orderBy: { sortOrder: 'asc' } },
        ledgerEntries: { orderBy: { bookedAt: 'asc' } },
      },
    });
    if (!invoice) throw new NotFoundException('INVOICE_NOT_FOUND');

    let authorized = false;
    try {
      await this.authorization.requireCompanyPermission(actorId, invoice.companyId, 'company.billing.read');
      authorized = true;
    } catch {
      authorized = false;
    }
    if (!authorized && invoice.projectId) {
      try {
        await this.authorization.requireProjectPermission(actorId, invoice.projectId, 'project.billing.read');
        authorized = true;
      } catch {
        authorized = false;
      }
    }
    if (!authorized) {
      await this.authorization.requireSystemPermission(actorId, 'billing.manage');
    }

    let sellerProfileSnapshot = invoice.sellerProfileSnapshot as Record<string, unknown> | null;
    if (!sellerProfileSnapshot && this.db.contractSettingsProfile) {
      const fallback = await this.db.contractSettingsProfile.findUnique({
        where: { profileType: invoice.sellerProfileType },
      });
      if (fallback) {
        sellerProfileSnapshot = {
          profileType: fallback.profileType,
          sellerName: fallback.sellerName,
          sellerNationalId: fallback.sellerNationalId,
          sellerRegistrationNo: fallback.sellerRegistrationNo,
          sellerEconomicCode: fallback.sellerEconomicCode,
          sellerPhone: fallback.sellerPhone,
          sellerEmail: fallback.sellerEmail,
          sellerPostalCode: fallback.sellerPostalCode,
          sellerAddress: fallback.sellerAddress,
          signatoryName: fallback.signatoryName,
          signatoryTitle: fallback.signatoryTitle,
          taxTitle: fallback.taxTitle,
        };
      }
    }

    const localeConfig = this.db.documentLocaleConfig
      ? await this.db.documentLocaleConfig.findUnique({
          where: { locale: invoice.locale },
          select: {
            locale: true,
            name: true,
            direction: true,
            invoiceNoPrefix: true,
            primaryColorHex: true,
            accentColorHex: true,
            labels: true,
          },
        })
      : null;

    return {
      ...this.serializeInvoice(invoice),
      sellerProfileSnapshot,
      documentLocale: localeConfig,
      pdfDownloadPath: `/api/v1/invoices/${invoice.id}/pdf`,
      ledgerEntries: invoice.ledgerEntries.map(entry => ({
        ...entry,
        amount: toJsonAmount(entry.amount),
      })),
    };
  }

  async downloadInvoicePdf(actorId: string, invoiceId: string) {
    if (!this.invoicePdf) throw new NotFoundException('INVOICE_PDF_ENGINE_UNAVAILABLE');

    const invoice = await this.db.invoice.findUnique({
      where: { id: invoiceId },
      include: { lines: { orderBy: { sortOrder: 'asc' } } },
    });
    if (!invoice) throw new NotFoundException('INVOICE_NOT_FOUND');

    let authorized = false;
    try {
      await this.authorization.requireCompanyPermission(actorId, invoice.companyId, 'company.billing.read');
      authorized = true;
    } catch {
      authorized = false;
    }
    if (!authorized && invoice.projectId) {
      try {
        await this.authorization.requireProjectPermission(actorId, invoice.projectId, 'project.billing.read');
        authorized = true;
      } catch {
        authorized = false;
      }
    }
    if (!authorized) {
      await this.authorization.requireSystemPermission(actorId, 'billing.manage');
    }

    const expectedCacheKey = `${invoice.id}-${invoice.status}-${invoice.paidAmount.toString()}.pdf`;

    // Fast path: serve verified cached PDF directly as a stream from disk (~64KB RAM)
    if (
      invoice.status !== InvoiceStatus.DRAFT &&
      invoice.pdfStorageKey === expectedCacheKey &&
      invoice.pdfHash
    ) {
      try {
        const cached = await this.invoicePdf.readVerifiedCachedStream(invoice.pdfStorageKey, invoice.pdfHash);
        return {
          stream: cached.stream,
          contentLength: cached.contentLength,
          sha256: invoice.pdfHash,
          fileName: `invoice-${invoice.invoiceNo}.pdf`,
        };
      } catch {
        // Cache missing on disk -> regenerate cleanly below
      }
    }

    const sellerSnap = (invoice.sellerProfileSnapshot as Record<string, unknown> | null) ?? null;
    const liveSeller =
      !sellerSnap && this.db.contractSettingsProfile
        ? await this.db.contractSettingsProfile.findUnique({ where: { profileType: invoice.sellerProfileType } })
        : null;
    const buyerSnap = (invoice.billingProfileSnapshot as Record<string, unknown> | null) ?? null;

    const localeCfg = this.db.documentLocaleConfig
      ? await this.db.documentLocaleConfig.findUnique({ where: { locale: invoice.locale } })
      : null;

    const loadAsset = async (assetId: unknown): Promise<Buffer | null> => {
      if (typeof assetId !== 'string' || !this.storage) return null;
      try {
        const res = await this.storage.readVerifiedAssetBuffer(assetId);
        return res.buffer;
      } catch {
        return null;
      }
    };

    const [regularFontBuffer, boldFontBuffer, logoImageBuffer, signatureImageBuffer, stampImageBuffer] =
      await Promise.all([
        loadAsset(localeCfg?.regularFontAssetId),
        loadAsset(localeCfg?.boldFontAssetId),
        loadAsset(sellerSnap?.logoAssetId ?? liveSeller?.logoAssetId),
        loadAsset(sellerSnap?.signatureAssetId ?? liveSeller?.signatureAssetId),
        loadAsset(sellerSnap?.stampAssetId ?? liveSeller?.stampAssetId),
      ]);

    const remaining = invoice.totalAmount > invoice.paidAmount ? invoice.totalAmount - invoice.paidAmount : 0n;
    const pdfInput = {
      id: invoice.id,
      invoiceNo: invoice.invoiceNo,
      status: invoice.status,
      issuedAt: invoice.issuedAt,
      dueAt: invoice.dueAt,
      paidAt: invoice.paidAt,
      taxRegistryId: invoice.taxRegistryId,
      currency: invoice.currency,
      subtotal: invoice.subtotal.toString(),
      discount: invoice.discount.toString(),
      taxAmount: invoice.taxAmount.toString(),
      totalAmount: invoice.totalAmount.toString(),
      paidAmount: invoice.paidAmount.toString(),
      remainingAmount: remaining.toString(),
      sellerName: (sellerSnap?.sellerName as string | undefined) ?? liveSeller?.sellerName ?? null,
      sellerNationalId: (sellerSnap?.sellerNationalId as string | undefined) ?? liveSeller?.sellerNationalId ?? null,
      sellerRegistrationNo: (sellerSnap?.sellerRegistrationNo as string | undefined) ?? liveSeller?.sellerRegistrationNo ?? null,
      sellerEconomicCode: (sellerSnap?.sellerEconomicCode as string | undefined) ?? liveSeller?.sellerEconomicCode ?? null,
      sellerPhone: (sellerSnap?.sellerPhone as string | undefined) ?? liveSeller?.sellerPhone ?? null,
      sellerPostalCode: (sellerSnap?.sellerPostalCode as string | undefined) ?? liveSeller?.sellerPostalCode ?? null,
      sellerAddress: (sellerSnap?.sellerAddress as string | undefined) ?? liveSeller?.sellerAddress ?? null,
      signatoryName: (sellerSnap?.signatoryName as string | undefined) ?? liveSeller?.signatoryName ?? null,
      signatoryTitle: (sellerSnap?.signatoryTitle as string | undefined) ?? liveSeller?.signatoryTitle ?? null,
      buyerName: (buyerSnap?.legalFullName as string | undefined) ?? null,
      buyerNationalId: (buyerSnap?.companyNationalId as string | undefined) ?? (buyerSnap?.nationalId as string | undefined) ?? null,
      buyerRegistrationNo: (buyerSnap?.registrationNo as string | undefined) ?? null,
      buyerEconomicCode: (buyerSnap?.economicCode as string | undefined) ?? null,
      buyerPostalCode: (buyerSnap?.postalCode as string | undefined) ?? null,
      buyerAddress: (buyerSnap?.address as string | undefined) ?? null,
      lines: invoice.lines.map(l => ({
        description: l.description,
        qty: l.qty,
        unitPrice: l.unitPrice.toString(),
        discount: l.discount.toString(),
        taxRateBps: l.taxRateBps,
        lineTotal: l.lineTotal.toString(),
      })),
      layout: {
        locale: invoice.locale,
        direction: (localeCfg?.direction ?? 'RTL') as 'RTL' | 'LTR',
        pageSize: localeCfg?.pageSize ?? 'A4',
        marginTopMm: localeCfg?.marginTopMm ?? 18,
        marginRightMm: localeCfg?.marginRightMm ?? 16,
        marginBottomMm: localeCfg?.marginBottomMm ?? 20,
        marginLeftMm: localeCfg?.marginLeftMm ?? 16,
        fontSizePt: localeCfg?.fontSizePt ?? 10,
        headingFontSizePt: localeCfg?.headingFontSizePt ?? 14,
        lineHeight: localeCfg?.lineHeight ?? 1.5,
        showPageNumbers: localeCfg?.showPageNumbers ?? true,
        pageNumberFormat: localeCfg?.pageNumberFormat ?? 'صفحه {page} از {total}',
        showHeader: localeCfg?.showHeader ?? true,
        showFooter: localeCfg?.showFooter ?? true,
        showSignatureStampBox: localeCfg?.showSignatureStampBox ?? true,
        primaryColorHex: localeCfg?.primaryColorHex ?? '#0F172A',
        accentColorHex: localeCfg?.accentColorHex ?? '#0D9488',
        labels:
          localeCfg?.labels && typeof localeCfg.labels === 'object' && !Array.isArray(localeCfg.labels)
            ? (localeCfg.labels as Record<string, string>)
            : {},
        regularFontBuffer,
        boldFontBuffer,
        logoImageBuffer,
        signatureImageBuffer,
        stampImageBuffer,
      },
    };

    if (invoice.status === InvoiceStatus.DRAFT) {
      const rendered = await this.invoicePdf.renderPdfBuffer(pdfInput);
      return {
        stream: Readable.from(rendered.buffer),
        contentLength: rendered.buffer.length,
        sha256: rendered.sha256,
        fileName: `draft-invoice-${invoice.invoiceNo}.pdf`,
      };
    }

    const cached = await this.invoicePdf.renderAndCache(pdfInput);
    await this.db.invoice.update({
      where: { id: invoice.id },
      data: { pdfStorageKey: cached.storageKey, pdfHash: cached.sha256 },
    });

    return {
      stream: Readable.from(cached.buffer),
      contentLength: cached.buffer.length,
      sha256: cached.sha256,
      fileName: `invoice-${invoice.invoiceNo}.pdf`,
    };
  }

  async issueInvoice(actorId: string, invoiceId: string, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'billing.manage');
    const now = new Date();
    return this.db.$transaction(async tx => {
      const current = await tx.invoice.findUnique({ where: { id: invoiceId } });
      if (!current) throw new NotFoundException('INVOICE_NOT_FOUND');
      if (current.status !== InvoiceStatus.DRAFT) {
        throw new ConflictException('ONLY_DRAFT_INVOICE_CAN_BE_ISSUED');
      }

      const billingProfile = await tx.companyBillingProfile.findFirst({
        where: { companyId: current.companyId, isCurrent: true },
        select: {
          id: true,
          version: true,
          customerType: true,
          legalFullName: true,
          nationalId: true,
          companyNationalId: true,
          registrationNo: true,
          economicCode: true,
          postalCode: true,
          address: true,
          representativeName: true,
          kycStatus: true,
        },
      });

      const issued = await tx.invoice.update({
        where: { id: invoiceId },
        data: {
          status: InvoiceStatus.ISSUED,
          issuedAt: now,
          ...(billingProfile ? { billingProfileSnapshot: billingProfile as Prisma.InputJsonValue } : {}),
        },
        include: { lines: { orderBy: { sortOrder: 'asc' } } },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'invoice.issued',
          resourceType: 'Invoice',
          resourceId: invoiceId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          oldValues: { status: InvoiceStatus.DRAFT },
          newValues: { status: InvoiceStatus.ISSUED, issuedAt: now.toISOString() },
        },
      });

      await tx.outboxEvent.upsert({
        where: { dedupeKey: `invoice.issued:${invoiceId}` },
        create: {
          aggregateType: 'Invoice',
          aggregateId: invoiceId,
          eventType: 'invoice.issued',
          dedupeKey: `invoice.issued:${invoiceId}`,
          payload: {
            invoiceId,
            invoiceNo: issued.invoiceNo,
            companyId: issued.companyId,
            projectId: issued.projectId,
            totalAmount: toJsonAmount(issued.totalAmount),
            currency: issued.currency,
            issuedAt: now.toISOString(),
          },
        },
        update: {},
      });

      return this.serializeInvoice(issued);
    });
  }

  async recordManualPayment(actorId: string, invoiceId: string, raw: unknown, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'billing.manage');
    const body = asRecord(raw);
    const amount = toBigIntAmount(body.amount as bigint | number | string | undefined);
    if (amount === null || amount <= 0n) throw new BadRequestException('INVALID_PAYMENT_AMOUNT');
    if (typeof body.idempotencyKey !== 'string' || body.idempotencyKey.trim().length < 4 || body.idempotencyKey.length > 200) {
      throw new BadRequestException('IDEMPOTENCY_KEY_REQUIRED');
    }
    const idempotencyKey = body.idempotencyKey.trim();
    const receiptAssetRef = typeof body.receiptAssetRef === 'string' && body.receiptAssetRef.trim() ? body.receiptAssetRef.trim().slice(0, 500) : null;
    const taxRegistryId = typeof body.taxRegistryId === 'string' && body.taxRegistryId.trim() ? body.taxRegistryId.trim().slice(0, 100) : null;
    const notes = typeof body.notes === 'string' && body.notes.trim() ? body.notes.trim().slice(0, 1000) : null;

    const now = new Date();
    return this.db.$transaction(async tx => {
      const existingOutbox = await tx.outboxEvent.findUnique({ where: { dedupeKey: `invoice.manual_payment:${idempotencyKey}` } });
      const invoice = await tx.invoice.findUnique({ where: { id: invoiceId }, include: { lines: { orderBy: { sortOrder: 'asc' } } } });
      if (!invoice) throw new NotFoundException('INVOICE_NOT_FOUND');
      if (existingOutbox) return this.serializeInvoice(invoice);

      if (invoice.status === InvoiceStatus.DRAFT || invoice.status === InvoiceStatus.VOID) {
        throw new ConflictException('INVOICE_NOT_PAYABLE');
      }
      if (invoice.status === InvoiceStatus.PAID) {
        throw new ConflictException('INVOICE_ALREADY_PAID');
      }
      const remaining = invoice.totalAmount - invoice.paidAmount;
      if (amount > remaining) {
        throw new BadRequestException('PAYMENT_EXCEEDS_INVOICE_BALANCE');
      }

      const nextPaid = invoice.paidAmount + amount;
      const nextStatus = nextPaid >= invoice.totalAmount ? InvoiceStatus.PAID : InvoiceStatus.PARTIAL;

      const updated = await tx.invoice.update({
        where: { id: invoiceId },
        data: {
          paidAmount: nextPaid,
          status: nextStatus,
          ...(nextStatus === InvoiceStatus.PAID ? { paidAt: now } : {}),
          ...(receiptAssetRef ? { receiptAssetRef } : {}),
          ...(taxRegistryId ? { taxRegistryId } : {}),
        },
        include: { lines: { orderBy: { sortOrder: 'asc' } } },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'invoice.manual_payment_recorded',
          resourceType: 'Invoice',
          resourceId: invoiceId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          oldValues: { paidAmount: toJsonAmount(invoice.paidAmount), status: invoice.status },
          newValues: { paidAmount: toJsonAmount(nextPaid), status: nextStatus, amount: toJsonAmount(amount), idempotencyKey, receiptAssetRef, taxRegistryId, notes },
        },
      });

      await tx.outboxEvent.create({
        data: {
          aggregateType: 'Invoice',
          aggregateId: invoiceId,
          eventType: 'invoice.payment_recorded',
          dedupeKey: `invoice.manual_payment:${idempotencyKey}`,
          payload: {
            invoiceId,
            invoiceNo: invoice.invoiceNo,
            companyId: invoice.companyId,
            projectId: invoice.projectId,
            amount: toJsonAmount(amount),
            status: nextStatus,
            recordedAt: now.toISOString(),
          },
        },
      });

      return this.serializeInvoice(updated);
    });
  }

  async voidInvoice(actorId: string, invoiceId: string, raw: unknown, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'billing.manage');
    const body = asRecord(raw);
    if (typeof body.reason !== 'string' || body.reason.trim().length < 3 || body.reason.length > 1000) {
      throw new BadRequestException('VOID_REASON_REQUIRED');
    }
    const reason = body.reason.trim();
    const now = new Date();

    return this.db.$transaction(async tx => {
      const current = await tx.invoice.findUnique({ where: { id: invoiceId } });
      if (!current) throw new NotFoundException('INVOICE_NOT_FOUND');
      if (current.status === InvoiceStatus.VOID) throw new ConflictException('INVOICE_ALREADY_VOID');
      if (current.paidAmount > 0n || current.status === InvoiceStatus.PAID || current.status === InvoiceStatus.PARTIAL) {
        throw new ConflictException('PAID_INVOICE_REQUIRES_REFUND_NOT_VOID');
      }

      const voided = await tx.invoice.update({
        where: { id: invoiceId },
        data: {
          status: InvoiceStatus.VOID,
          voidedAt: now,
          voidedById: actorId,
          voidReason: reason,
        },
        include: { lines: { orderBy: { sortOrder: 'asc' } } },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'invoice.voided',
          resourceType: 'Invoice',
          resourceId: invoiceId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          oldValues: { status: current.status },
          newValues: { status: InvoiceStatus.VOID, reason, voidedAt: now.toISOString() },
        },
      });

      await tx.outboxEvent.upsert({
        where: { dedupeKey: `invoice.voided:${invoiceId}` },
        create: {
          aggregateType: 'Invoice',
          aggregateId: invoiceId,
          eventType: 'invoice.voided',
          dedupeKey: `invoice.voided:${invoiceId}`,
          payload: { invoiceId, invoiceNo: current.invoiceNo, companyId: current.companyId, reason, voidedAt: now.toISOString() },
        },
        update: {},
      });

      return this.serializeInvoice(voided);
    });
  }

  private async requireCompanyOrAdminBillingRead(actorId: string, companyId: string) {
    try {
      await this.authorization.requireCompanyPermission(actorId, companyId, 'company.billing.read');
    } catch {
      await this.authorization.requireSystemPermission(actorId, 'billing.manage');
    }
  }

  private optionalUuid(value: unknown, code: string): string | null {
    if (value === undefined || value === null || value === '') return null;
    if (typeof value !== 'string' || !UUID_RE.test(value)) throw new BadRequestException(code);
    return value;
  }

  private generateInvoiceNo(): string {
    const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const suffix = randomBytes(3).toString('hex').toUpperCase();
    return `INV-${datePart}-${suffix}`;
  }

  private serializeInvoice<T extends {
    subtotal: bigint;
    discount: bigint;
    taxAmount: bigint;
    totalAmount: bigint;
    paidAmount: bigint;
    lines?: Array<{ unitPrice: bigint; discount: bigint; lineTotal: bigint }>;
  }>(invoice: T) {
    return {
      ...invoice,
      subtotal: toJsonAmount(invoice.subtotal),
      discount: toJsonAmount(invoice.discount),
      taxAmount: toJsonAmount(invoice.taxAmount),
      totalAmount: toJsonAmount(invoice.totalAmount),
      paidAmount: toJsonAmount(invoice.paidAmount),
      remainingAmount: toJsonAmount(invoice.totalAmount - invoice.paidAmount),
      ...(invoice.lines
        ? {
            lines: invoice.lines.map(line => ({
              ...line,
              unitPrice: toJsonAmount(line.unitPrice),
              discount: toJsonAmount(line.discount),
              lineTotal: toJsonAmount(line.lineTotal),
            })),
          }
        : {}),
    };
  }
}
