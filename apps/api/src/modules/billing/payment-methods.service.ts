import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import {
  AuditSource,
  AuditStatus,
  CustomerType,
  InvoiceStatus,
  OfflinePaymentStatus,
  PaymentMethodType,
} from '../../generated/prisma/enums.js';
import { toBigIntAmount, toJsonAmount } from '../../common/utils/money.util.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuthorizationService } from '../authorization/authorization.service.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CODE_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const METHOD_TYPES = ['ONLINE_GATEWAY', 'CARD_TO_CARD', 'BANK_TRANSFER', 'WALLET', 'CHEQUE'] as const;
const OFFLINE_TYPES: ReadonlySet<PaymentMethodType> = new Set([
  PaymentMethodType.CARD_TO_CARD,
  PaymentMethodType.BANK_TRANSFER,
  PaymentMethodType.CHEQUE,
]);

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new BadRequestException('INVALID_REQUEST_BODY');
  }
  return value as Record<string, unknown>;
}

export function isPaymentMethodAllowedForCustomer(
  method: {
    isEnabled: boolean;
    allowedCustomerTypes: unknown;
    minAmount: bigint | null;
    maxAmount: bigint | null;
  },
  customerType: CustomerType,
  amount?: bigint | null,
): boolean {
  if (!method.isEnabled) return false;
  const allowed = Array.isArray(method.allowedCustomerTypes)
    ? method.allowedCustomerTypes.filter((t): t is string => typeof t === 'string')
    : [];
  if (allowed.length > 0 && !allowed.includes(customerType)) {
    return false;
  }
  if (amount !== undefined && amount !== null) {
    if (method.minAmount !== null && amount < method.minAmount) return false;
    if (method.maxAmount !== null && amount > method.maxAmount) return false;
  }
  return true;
}

@Injectable()
export class PaymentMethodsService {
  constructor(
    private readonly db: PrismaService,
    private readonly authorization: AuthorizationService,
  ) {}

  // =========================================================================
  // 1. Admin Configurable Payment Methods CRUD
  // =========================================================================

  async listAdminPaymentMethods(actorId: string) {
    await this.authorization.requireSystemPermission(actorId, 'billing.manage');
    const items = await this.db.paymentMethodConfig.findMany({
      where: { deletedAt: null },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    return items.map(item => this.serializeMethod(item));
  }

  async createPaymentMethod(actorId: string, raw: unknown, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'billing.manage');
    const body = asRecord(raw);

    if (typeof body.code !== 'string' || !CODE_RE.test(body.code.trim()) || body.code.length > 80) {
      throw new BadRequestException('INVALID_PAYMENT_METHOD_CODE');
    }
    if (typeof body.title !== 'string' || !body.title.trim() || body.title.length > 150) {
      throw new BadRequestException('INVALID_PAYMENT_METHOD_TITLE');
    }
    if (typeof body.type !== 'string' || !(METHOD_TYPES as readonly string[]).includes(body.type)) {
      throw new BadRequestException('INVALID_PAYMENT_METHOD_TYPE');
    }

    const code = body.code.trim();
    const title = body.title.trim();
    const type = body.type as PaymentMethodType;
    const isEnabled = body.isEnabled === undefined ? true : body.isEnabled === true;
    const sortOrder = body.sortOrder === undefined ? 0 : body.sortOrder;
    if (!Number.isSafeInteger(sortOrder)) throw new BadRequestException('INVALID_SORT_ORDER');

    const allowedCustomerTypes = this.validateAllowedCustomerTypes(body.allowedCustomerTypes);
    const minAmount = this.optionalNonNegativeBigInt(body.minAmount, 'INVALID_MIN_AMOUNT');
    const maxAmount = this.optionalNonNegativeBigInt(body.maxAmount, 'INVALID_MAX_AMOUNT');
    if (minAmount !== null && maxAmount !== null && minAmount > maxAmount) {
      throw new BadRequestException('MIN_AMOUNT_EXCEEDS_MAX_AMOUNT');
    }

    const defaultOffline = OFFLINE_TYPES.has(type);
    const requiresReceiptUpload = body.requiresReceiptUpload === undefined ? defaultOffline : body.requiresReceiptUpload === true;
    const requiresManualApproval = body.requiresManualApproval === undefined ? defaultOffline : body.requiresManualApproval === true;
    const details = body.details === undefined ? {} : asRecord(body.details);

    return this.db.$transaction(async tx => {
      const existing = await tx.paymentMethodConfig.findUnique({ where: { code }, select: { id: true } });
      if (existing) throw new ConflictException('PAYMENT_METHOD_CODE_EXISTS');

      const created = await tx.paymentMethodConfig.create({
        data: {
          code,
          title,
          type,
          isEnabled,
          sortOrder: sortOrder as number,
          allowedCustomerTypes,
          minAmount,
          maxAmount,
          requiresReceiptUpload,
          requiresManualApproval,
          details: details as Prisma.InputJsonValue,
          createdById: actorId,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'billing.payment_method.created',
          resourceType: 'PaymentMethodConfig',
          resourceId: created.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { code, title, type, allowedCustomerTypes, isEnabled },
        },
      });

      return this.serializeMethod(created);
    });
  }

  async updatePaymentMethod(actorId: string, methodId: string, raw: unknown, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'billing.manage');
    const body = asRecord(raw);

    return this.db.$transaction(async tx => {
      const current = await tx.paymentMethodConfig.findFirst({ where: { id: methodId, deletedAt: null } });
      if (!current) throw new NotFoundException('PAYMENT_METHOD_NOT_FOUND');

      const data: Prisma.PaymentMethodConfigUpdateInput = {};
      if (body.title !== undefined) {
        if (typeof body.title !== 'string' || !body.title.trim() || body.title.length > 150) {
          throw new BadRequestException('INVALID_PAYMENT_METHOD_TITLE');
        }
        data.title = body.title.trim();
      }
      if (body.isEnabled !== undefined) {
        if (typeof body.isEnabled !== 'boolean') throw new BadRequestException('INVALID_IS_ENABLED');
        data.isEnabled = body.isEnabled;
      }
      if (body.sortOrder !== undefined) {
        if (!Number.isSafeInteger(body.sortOrder)) throw new BadRequestException('INVALID_SORT_ORDER');
        data.sortOrder = body.sortOrder as number;
      }
      if (body.allowedCustomerTypes !== undefined) {
        data.allowedCustomerTypes = this.validateAllowedCustomerTypes(body.allowedCustomerTypes);
      }
      const nextMin = body.minAmount !== undefined ? this.optionalNonNegativeBigInt(body.minAmount, 'INVALID_MIN_AMOUNT') : current.minAmount;
      const nextMax = body.maxAmount !== undefined ? this.optionalNonNegativeBigInt(body.maxAmount, 'INVALID_MAX_AMOUNT') : current.maxAmount;
      if (nextMin !== null && nextMax !== null && nextMin > nextMax) {
        throw new BadRequestException('MIN_AMOUNT_EXCEEDS_MAX_AMOUNT');
      }
      if (body.minAmount !== undefined) data.minAmount = nextMin;
      if (body.maxAmount !== undefined) data.maxAmount = nextMax;
      if (body.requiresReceiptUpload !== undefined) data.requiresReceiptUpload = body.requiresReceiptUpload === true;
      if (body.requiresManualApproval !== undefined) data.requiresManualApproval = body.requiresManualApproval === true;
      if (body.details !== undefined) data.details = asRecord(body.details) as Prisma.InputJsonValue;

      const updated = await tx.paymentMethodConfig.update({ where: { id: methodId }, data });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'billing.payment_method.updated',
          resourceType: 'PaymentMethodConfig',
          resourceId: methodId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: {
            title: updated.title,
            isEnabled: updated.isEnabled,
            allowedCustomerTypes: updated.allowedCustomerTypes,
          },
        },
      });

      return this.serializeMethod(updated);
    });
  }

  async deletePaymentMethod(actorId: string, methodId: string, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'billing.manage');
    const now = new Date();
    return this.db.$transaction(async tx => {
      const current = await tx.paymentMethodConfig.findFirst({ where: { id: methodId, deletedAt: null } });
      if (!current) throw new NotFoundException('PAYMENT_METHOD_NOT_FOUND');

      await tx.paymentMethodConfig.update({
        where: { id: methodId },
        data: { isEnabled: false, deletedAt: now },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'billing.payment_method.deleted',
          resourceType: 'PaymentMethodConfig',
          resourceId: methodId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          oldValues: { code: current.code, type: current.type },
        },
      });

      return { id: methodId, code: current.code, deleted: true };
    });
  }

  // =========================================================================
  // 2. Customer Payment Method Discovery (Filtered by INDIVIDUAL / ORGANIZATION & Amount)
  // =========================================================================

  async listCompanyPaymentMethods(actorId: string, companyId: string, rawAmount?: string) {
    await this.requireCompanyBillingOrPay(actorId, companyId, false);
    const amount = rawAmount !== undefined && rawAmount !== '' ? this.optionalNonNegativeBigInt(rawAmount, 'INVALID_AMOUNT') : null;

    const customerType = await this.resolveCompanyCustomerType(companyId);
    const allEnabled = await this.db.paymentMethodConfig.findMany({
      where: { isEnabled: true, deletedAt: null },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });

    const eligible = allEnabled.filter(m => isPaymentMethodAllowedForCustomer(m, customerType, amount));
    return {
      companyId,
      customerType,
      methods: eligible.map(m => this.serializeMethod(m)),
    };
  }

  // =========================================================================
  // 3. Offline Payment Submission (Card-to-Card / Bank Transfer / Cheque) & Finance Review
  // =========================================================================

  async submitOfflinePayment(actorId: string, companyId: string, raw: unknown, requestId?: string) {
    await this.requireCompanyBillingOrPay(actorId, companyId, true);
    const body = asRecord(raw);

    if (typeof body.paymentMethodId !== 'string' || !UUID_RE.test(body.paymentMethodId)) {
      throw new BadRequestException('INVALID_PAYMENT_METHOD_ID');
    }
    const paymentMethodId = body.paymentMethodId;
    const invoiceId = this.optionalUuid(body.invoiceId, 'INVALID_INVOICE_ID');
    const contractPaymentId = this.optionalUuid(body.contractPaymentId, 'INVALID_CONTRACT_PAYMENT_ID');
    if ((invoiceId && contractPaymentId) || (!invoiceId && !contractPaymentId)) {
      throw new BadRequestException('EXACTLY_ONE_PAYMENT_TARGET_REQUIRED');
    }

    const amount = toBigIntAmount(body.amount as bigint | number | string | undefined);
    if (amount === null || amount <= 0n) throw new BadRequestException('INVALID_PAYMENT_AMOUNT');

    if (typeof body.trackingCode !== 'string' || body.trackingCode.trim().length < 3 || body.trackingCode.length > 120) {
      throw new BadRequestException('TRACKING_CODE_REQUIRED');
    }
    if (typeof body.idempotencyKey !== 'string' || body.idempotencyKey.trim().length < 4 || body.idempotencyKey.length > 200) {
      throw new BadRequestException('IDEMPOTENCY_KEY_REQUIRED');
    }

    const trackingCode = body.trackingCode.trim();
    const idempotencyKey = body.idempotencyKey.trim();
    const payerName = typeof body.payerName === 'string' && body.payerName.trim() ? body.payerName.trim().slice(0, 150) : null;
    const receiptAssetId = this.optionalUuid(body.receiptAssetId, 'INVALID_RECEIPT_ASSET_ID');

    let paidAt: Date | null = null;
    if (body.paidAt !== undefined && body.paidAt !== null) {
      if (typeof body.paidAt !== 'string' || Number.isNaN(Date.parse(body.paidAt))) {
        throw new BadRequestException('INVALID_PAID_AT');
      }
      paidAt = new Date(body.paidAt);
    }

    const customerType = await this.resolveCompanyCustomerType(companyId);

    return this.db.$transaction(async tx => {
      const existing = await tx.offlinePaymentRequest.findUnique({ where: { idempotencyKey } });
      if (existing) {
        return { ...this.serializeOfflineRequest(existing), idempotent: true };
      }

      const method = await tx.paymentMethodConfig.findFirst({ where: { id: paymentMethodId, deletedAt: null } });
      if (!method) throw new NotFoundException('PAYMENT_METHOD_NOT_FOUND');
      if (!OFFLINE_TYPES.has(method.type)) {
        throw new BadRequestException('PAYMENT_METHOD_NOT_OFFLINE');
      }
      if (!isPaymentMethodAllowedForCustomer(method, customerType, amount)) {
        throw new ConflictException('PAYMENT_METHOD_NOT_ALLOWED_FOR_CUSTOMER_OR_AMOUNT');
      }

      if (method.requiresReceiptUpload && !receiptAssetId) {
        throw new BadRequestException('RECEIPT_UPLOAD_REQUIRED');
      }
      if (receiptAssetId) {
        const asset = await tx.mediaAsset.findFirst({
          where: { id: receiptAssetId, companyId, deletedAt: null },
          select: { id: true },
        });
        if (!asset) throw new NotFoundException('RECEIPT_ASSET_NOT_FOUND');
      }

      let projectId: string | null = null;
      let currency = 'IRR';

      if (invoiceId) {
        const invoice = await tx.invoice.findFirst({ where: { id: invoiceId, companyId } });
        if (!invoice) throw new NotFoundException('INVOICE_NOT_FOUND');
        if (invoice.status === InvoiceStatus.DRAFT || invoice.status === InvoiceStatus.VOID) {
          throw new ConflictException('INVOICE_NOT_PAYABLE');
        }
        if (invoice.status === InvoiceStatus.PAID) throw new ConflictException('INVOICE_ALREADY_PAID');
        const remaining = invoice.totalAmount - invoice.paidAmount;
        if (amount > remaining) throw new BadRequestException('PAYMENT_EXCEEDS_INVOICE_BALANCE');
        projectId = invoice.projectId;
        currency = invoice.currency;
      } else if (contractPaymentId) {
        const cp = await tx.customerContractPayment.findUnique({
          where: { id: contractPaymentId },
          include: { contract: { select: { status: true, projectId: true, project: { select: { companyId: true } } } } },
        });
        if (!cp || !cp.contract.project || cp.contract.project.companyId !== companyId) {
          throw new NotFoundException('CONTRACT_PAYMENT_NOT_FOUND');
        }
        if (cp.contract.status !== 'SIGNED') throw new ConflictException('CONTRACT_NOT_SIGNED');
        if (cp.status === 'PAID') throw new ConflictException('CONTRACT_INSTALLMENT_ALREADY_PAID');
        if (amount !== cp.amount) throw new BadRequestException('OFFLINE_CONTRACT_PAYMENT_MUST_MATCH_INSTALLMENT_AMOUNT');
        projectId = cp.contract.projectId;
        currency = cp.currency;
      }

      const created = await tx.offlinePaymentRequest.create({
        data: {
          companyId,
          projectId,
          paymentMethodId,
          invoiceId,
          contractPaymentId,
          amount,
          currency,
          trackingCode,
          payerName,
          paidAt,
          receiptAssetId,
          status: OfflinePaymentStatus.PENDING_REVIEW,
          idempotencyKey,
          submittedById: actorId,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'billing.offline_payment.submitted',
          resourceType: 'OfflinePaymentRequest',
          resourceId: created.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: {
            companyId,
            paymentMethodCode: method.code,
            amount: toJsonAmount(amount),
            invoiceId,
            contractPaymentId,
            trackingCode,
          },
        },
      });

      await tx.outboxEvent.upsert({
        where: { dedupeKey: `billing.offline_payment.submitted:${created.id}` },
        create: {
          aggregateType: 'OfflinePaymentRequest',
          aggregateId: created.id,
          eventType: 'billing.offline_payment.submitted',
          dedupeKey: `billing.offline_payment.submitted:${created.id}`,
          payload: {
            requestId: created.id,
            companyId,
            projectId,
            methodCode: method.code,
            amount: toJsonAmount(amount),
            trackingCode,
          },
        },
        update: {},
      });

      return { ...this.serializeOfflineRequest(created), idempotent: false };
    });
  }

  async listAdminOfflinePayments(actorId: string, query: { status?: string; companyId?: string }) {
    await this.authorization.requireSystemPermission(actorId, 'billing.manage');
    const companyId = this.optionalUuid(query.companyId, 'INVALID_COMPANY_ID');
    if (query.status !== undefined && !['PENDING_REVIEW', 'APPROVED', 'REJECTED'].includes(query.status)) {
      throw new BadRequestException('INVALID_OFFLINE_PAYMENT_STATUS');
    }

    const items = await this.db.offlinePaymentRequest.findMany({
      where: {
        ...(companyId ? { companyId } : {}),
        ...(query.status ? { status: query.status as OfflinePaymentStatus } : {}),
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      include: {
        paymentMethod: { select: { id: true, code: true, title: true, type: true } },
      },
    });
    return items.map(item => this.serializeOfflineRequest(item));
  }

  async listCompanyOfflinePayments(actorId: string, companyId: string) {
    await this.requireCompanyBillingOrPay(actorId, companyId, false);
    const items = await this.db.offlinePaymentRequest.findMany({
      where: { companyId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      include: {
        paymentMethod: { select: { id: true, code: true, title: true, type: true } },
      },
    });
    return items.map(item => this.serializeOfflineRequest(item));
  }

  async reviewOfflinePayment(actorId: string, offlinePaymentId: string, raw: unknown, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'billing.manage');
    const body = asRecord(raw);
    if (body.decision !== 'APPROVED' && body.decision !== 'REJECTED') {
      throw new BadRequestException('INVALID_REVIEW_DECISION');
    }
    const decision = body.decision as OfflinePaymentStatus;
    const note = typeof body.note === 'string' && body.note.trim() ? body.note.trim().slice(0, 1000) : null;
    if (decision === OfflinePaymentStatus.REJECTED && !note) {
      throw new BadRequestException('REJECTION_NOTE_REQUIRED');
    }
    const now = new Date();

    return this.db.$transaction(async tx => {
      const current = await tx.offlinePaymentRequest.findUnique({
        where: { id: offlinePaymentId },
        include: { paymentMethod: { select: { type: true, code: true } } },
      });
      if (!current) throw new NotFoundException('OFFLINE_PAYMENT_REQUEST_NOT_FOUND');
      if (current.status !== OfflinePaymentStatus.PENDING_REVIEW) {
        throw new ConflictException('OFFLINE_PAYMENT_ALREADY_REVIEWED');
      }

      if (decision === OfflinePaymentStatus.APPROVED) {
        if (current.invoiceId) {
          const invoice = await tx.invoice.findUnique({ where: { id: current.invoiceId } });
          if (!invoice) throw new NotFoundException('INVOICE_NOT_FOUND');
          if (invoice.status === InvoiceStatus.DRAFT || invoice.status === InvoiceStatus.VOID) {
            throw new ConflictException('INVOICE_NOT_PAYABLE');
          }
          const remaining = invoice.totalAmount - invoice.paidAmount;
          if (current.amount > remaining) {
            throw new ConflictException('PAYMENT_EXCEEDS_INVOICE_BALANCE');
          }
          const nextPaid = invoice.paidAmount + current.amount;
          const nextStatus = nextPaid >= invoice.totalAmount ? InvoiceStatus.PAID : InvoiceStatus.PARTIAL;
          await tx.invoice.update({
            where: { id: invoice.id },
            data: {
              paidAmount: nextPaid,
              status: nextStatus,
              ...(nextStatus === InvoiceStatus.PAID ? { paidAt: now } : {}),
              ...(current.receiptAssetId ? { receiptAssetRef: current.receiptAssetId } : {}),
            },
          });
        } else if (current.contractPaymentId) {
          const cp = await tx.customerContractPayment.findUnique({ where: { id: current.contractPaymentId } });
          if (!cp) throw new NotFoundException('CONTRACT_PAYMENT_NOT_FOUND');
          if (cp.status === 'PAID') throw new ConflictException('CONTRACT_INSTALLMENT_ALREADY_PAID');
          await tx.customerContractPayment.update({
            where: { id: cp.id },
            data: {
              status: 'PAID',
              gateway: current.paymentMethod.type,
              paidAt: current.paidAt ?? now,
            },
          });
        }
      }

      const updated = await tx.offlinePaymentRequest.update({
        where: { id: offlinePaymentId },
        data: {
          status: decision,
          reviewedById: actorId,
          reviewedAt: now,
          reviewNote: note,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: decision === OfflinePaymentStatus.APPROVED ? 'billing.offline_payment.approved' : 'billing.offline_payment.rejected',
          resourceType: 'OfflinePaymentRequest',
          resourceId: offlinePaymentId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { decision, note, amount: toJsonAmount(current.amount), invoiceId: current.invoiceId, contractPaymentId: current.contractPaymentId },
        },
      });

      await tx.outboxEvent.upsert({
        where: { dedupeKey: `billing.offline_payment.reviewed:${offlinePaymentId}` },
        create: {
          aggregateType: 'OfflinePaymentRequest',
          aggregateId: offlinePaymentId,
          eventType: decision === OfflinePaymentStatus.APPROVED ? 'billing.offline_payment.approved' : 'billing.offline_payment.rejected',
          dedupeKey: `billing.offline_payment.reviewed:${offlinePaymentId}`,
          payload: {
            offlinePaymentId,
            companyId: current.companyId,
            projectId: current.projectId,
            decision,
            amount: toJsonAmount(current.amount),
          },
        },
        update: {},
      });

      return this.serializeOfflineRequest(updated);
    });
  }

  // =========================================================================
  // Internal Helpers
  // =========================================================================

  private async resolveCompanyCustomerType(companyId: string): Promise<CustomerType> {
    const [company, profile] = await Promise.all([
      this.db.company.findFirst({ where: { id: companyId, isActive: true, deletedAt: null }, select: { id: true, customerType: true } }),
      this.db.companyBillingProfile.findFirst({ where: { companyId, isCurrent: true }, select: { customerType: true } }),
    ]);
    if (!company) throw new NotFoundException('COMPANY_NOT_FOUND');
    return profile?.customerType ?? company.customerType;
  }

  private async requireCompanyBillingOrPay(actorId: string, companyId: string, requirePay: boolean) {
    const primaryPerm = requirePay ? 'company.billing.pay' : 'company.billing.read';
    try {
      await this.authorization.requireCompanyPermission(actorId, companyId, primaryPerm);
      return;
    } catch {
      if (!requirePay) {
        try {
          await this.authorization.requireCompanyPermission(actorId, companyId, 'company.billing.pay');
          return;
        } catch {
          // Fall through to admin permission
        }
      }
      await this.authorization.requireSystemPermission(actorId, 'billing.manage');
    }
  }

  private validateAllowedCustomerTypes(raw: unknown): CustomerType[] {
    if (raw === undefined || raw === null) return [];
    if (!Array.isArray(raw)) throw new BadRequestException('INVALID_ALLOWED_CUSTOMER_TYPES');
    const out: CustomerType[] = [];
    for (const item of raw) {
      if (item !== CustomerType.INDIVIDUAL && item !== CustomerType.ORGANIZATION) {
        throw new BadRequestException('INVALID_ALLOWED_CUSTOMER_TYPES');
      }
      if (!out.includes(item)) out.push(item);
    }
    return out;
  }

  private optionalNonNegativeBigInt(raw: unknown, code: string): bigint | null {
    if (raw === undefined || raw === null || raw === '') return null;
    const val = toBigIntAmount(raw as bigint | number | string);
    if (val === null || val < 0n) throw new BadRequestException(code);
    return val;
  }

  private optionalUuid(value: unknown, code: string): string | null {
    if (value === undefined || value === null || value === '') return null;
    if (typeof value !== 'string' || !UUID_RE.test(value)) throw new BadRequestException(code);
    return value;
  }

  private serializeMethod<T extends { minAmount: bigint | null; maxAmount: bigint | null }>(m: T) {
    return {
      ...m,
      minAmount: m.minAmount === null ? null : toJsonAmount(m.minAmount),
      maxAmount: m.maxAmount === null ? null : toJsonAmount(m.maxAmount),
    };
  }

  private serializeOfflineRequest<T extends { amount: bigint }>(r: T) {
    return {
      ...r,
      amount: toJsonAmount(r.amount),
    };
  }
}
