import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import type { Prisma } from '../../generated/prisma/client.js';
import { AuditSource, AuditStatus, BillingPeriod, InvoiceStatus, SubscriptionStatus } from '../../generated/prisma/enums.js';
import { toBigIntAmount, toJsonAmount } from '../../common/utils/money.util.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuthorizationService } from '../authorization/authorization.service.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const BILLING_PERIODS = ['WEEKLY', 'MONTHLY', 'BI_MONTHLY', 'QUARTERLY', 'SEMI_ANNUAL', 'ANNUAL', 'CUSTOM_DAYS', 'CUSTOM_MONTHS'] as const;
const PERIOD_KEY_RE = /^[A-Za-z0-9_-]{4,30}$/;

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new BadRequestException('INVALID_REQUEST_BODY');
  return value as Record<string, unknown>;
}

export function addBillingPeriod(start: Date, period: BillingPeriod, customIntervalValue?: number | null): Date {
  if (period === BillingPeriod.WEEKLY) {
    return new Date(start.getTime() + 7 * 24 * 60 * 60 * 1000);
  }
  if (period === BillingPeriod.CUSTOM_DAYS) {
    const days = customIntervalValue && customIntervalValue > 0 ? customIntervalValue : 30;
    return new Date(start.getTime() + days * 24 * 60 * 60 * 1000);
  }

  const months =
    period === BillingPeriod.MONTHLY ? 1 :
    period === BillingPeriod.BI_MONTHLY ? 2 :
    period === BillingPeriod.QUARTERLY ? 3 :
    period === BillingPeriod.SEMI_ANNUAL ? 6 :
    period === BillingPeriod.CUSTOM_MONTHS ? (customIntervalValue && customIntervalValue > 0 ? customIntervalValue : 1) :
    12;

  const year = start.getUTCFullYear();
  const month = start.getUTCMonth();
  const day = start.getUTCDate();
  const hours = start.getUTCHours();
  const minutes = start.getUTCMinutes();
  const seconds = start.getUTCSeconds();
  const ms = start.getUTCMilliseconds();

  const targetMonthIndex = month + months;
  const targetYear = year + Math.floor(targetMonthIndex / 12);
  const normalizedMonth = ((targetMonthIndex % 12) + 12) % 12;
  const maxDayInTargetMonth = new Date(Date.UTC(targetYear, normalizedMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(day, maxDayInTargetMonth);

  return new Date(Date.UTC(targetYear, normalizedMonth, clampedDay, hours, minutes, seconds, ms));
}

@Injectable()
export class SubscriptionsService {
  constructor(
    private readonly db: PrismaService,
    private readonly authorization: AuthorizationService,
  ) {}

  async createSubscription(actorId: string, raw: unknown, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'billing.manage');
    const body = asRecord(raw);

    if (typeof body.companyId !== 'string' || !UUID_RE.test(body.companyId)) {
      throw new BadRequestException('INVALID_COMPANY_ID');
    }
    const companyId = body.companyId;
    const projectId = this.optionalUuid(body.projectId, 'INVALID_PROJECT_ID');
    const siteId = this.optionalUuid(body.siteId, 'INVALID_SITE_ID');
    const servicePlanId = this.optionalUuid(body.servicePlanId, 'INVALID_SERVICE_PLAN_ID');

    if (typeof body.title !== 'string' || !body.title.trim() || body.title.length > 200) {
      throw new BadRequestException('INVALID_SUBSCRIPTION_TITLE');
    }
    const title = body.title.trim();

    if (typeof body.billingPeriod !== 'string' || !(BILLING_PERIODS as readonly string[]).includes(body.billingPeriod)) {
      throw new BadRequestException('INVALID_BILLING_PERIOD');
    }
    const billingPeriod = body.billingPeriod as BillingPeriod;

    let customIntervalValue: number | null = null;
    if (billingPeriod === BillingPeriod.CUSTOM_DAYS || billingPeriod === BillingPeriod.CUSTOM_MONTHS) {
      const maxVal = billingPeriod === BillingPeriod.CUSTOM_DAYS ? 365 : 60;
      if (typeof body.customIntervalValue !== 'number' || !Number.isSafeInteger(body.customIntervalValue) || body.customIntervalValue < 1 || body.customIntervalValue > maxVal) {
        throw new BadRequestException('INVALID_CUSTOM_INTERVAL_VALUE');
      }
      customIntervalValue = body.customIntervalValue;
    } else if (body.customIntervalValue !== undefined && body.customIntervalValue !== null) {
      throw new BadRequestException('CUSTOM_INTERVAL_ONLY_FOR_CUSTOM_PERIOD');
    }

    const price = toBigIntAmount(body.price as bigint | number | string | undefined);
    if (price === null || price < 0n) {
      throw new BadRequestException('INVALID_SUBSCRIPTION_PRICE');
    }

    const currency = body.currency === undefined ? 'IRR' : body.currency;
    if (typeof currency !== 'string' || !/^[A-Z]{3,10}$/.test(currency)) {
      throw new BadRequestException('INVALID_CURRENCY');
    }

    const graceDays = body.graceDays === undefined ? 7 : body.graceDays;
    if (!Number.isSafeInteger(graceDays) || (graceDays as number) < 0 || (graceDays as number) > 90) {
      throw new BadRequestException('INVALID_GRACE_DAYS');
    }

    const autoSuspendExempt = body.autoSuspendExempt === true;
    let startsAt = new Date();
    if (body.startsAt !== undefined && body.startsAt !== null) {
      if (typeof body.startsAt !== 'string' || Number.isNaN(Date.parse(body.startsAt))) {
        throw new BadRequestException('INVALID_STARTS_AT');
      }
      startsAt = new Date(body.startsAt);
    }

    const currentPeriodEnd = addBillingPeriod(startsAt, billingPeriod, customIntervalValue);

    return this.db.$transaction(async tx => {
      const company = await tx.company.findFirst({ where: { id: companyId, isActive: true, deletedAt: null }, select: { id: true } });
      if (!company) throw new NotFoundException('COMPANY_NOT_FOUND');

      if (projectId) {
        const project = await tx.project.findFirst({ where: { id: projectId, companyId, deletedAt: null }, select: { id: true } });
        if (!project) throw new NotFoundException('PROJECT_NOT_FOUND_IN_COMPANY');
      }

      if (siteId) {
        const site = await tx.site.findFirst({ where: { id: siteId, companyId, deletedAt: null }, select: { id: true } });
        if (!site) throw new NotFoundException('SITE_NOT_FOUND_IN_COMPANY');
      }

      if (servicePlanId) {
        const plan = await tx.servicePlan.findFirst({ where: { id: servicePlanId, deletedAt: null }, select: { id: true } });
        if (!plan) throw new NotFoundException('SERVICE_PLAN_NOT_FOUND');
      }

      const created = await tx.serviceSubscription.create({
        data: {
          companyId,
          projectId,
          siteId,
          servicePlanId,
          title,
          billingPeriod,
          customIntervalValue,
          price,
          currency,
          graceDays: graceDays as number,
          status: SubscriptionStatus.ACTIVE,
          startsAt,
          currentPeriodStart: startsAt,
          currentPeriodEnd,
          autoSuspendExempt,
          createdById: actorId,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'subscription.created',
          resourceType: 'ServiceSubscription',
          resourceId: created.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: {
            companyId,
            projectId,
            siteId,
            title,
            billingPeriod,
            customIntervalValue,
            price: toJsonAmount(price),
            graceDays,
            autoSuspendExempt,
          },
        },
      });

      return this.serializeSubscription(created);
    });
  }

  async listCompanySubscriptions(actorId: string, companyId: string) {
    try {
      await this.authorization.requireCompanyPermission(actorId, companyId, 'company.billing.read');
    } catch {
      await this.authorization.requireSystemPermission(actorId, 'billing.manage');
    }

    const items = await this.db.serviceSubscription.findMany({
      where: { companyId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    return items.map(item => this.serializeSubscription(item));
  }

  async renewSubscription(actorId: string, subscriptionId: string, raw: unknown = {}, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'billing.manage');
    const body = raw === undefined || raw === null ? {} : asRecord(raw);

    const taxRateBps = body.taxRateBps === undefined ? 0 : body.taxRateBps;
    if (!Number.isSafeInteger(taxRateBps) || (taxRateBps as number) < 0 || (taxRateBps as number) > 10_000) {
      throw new BadRequestException('INVALID_TAX_RATE');
    }

    let explicitPeriodKey: string | null = null;
    if (body.billingPeriodKey !== undefined && body.billingPeriodKey !== null && body.billingPeriodKey !== '') {
      if (typeof body.billingPeriodKey !== 'string' || !PERIOD_KEY_RE.test(body.billingPeriodKey.trim())) {
        throw new BadRequestException('INVALID_BILLING_PERIOD_KEY');
      }
      explicitPeriodKey = body.billingPeriodKey.trim();
    }

    const now = new Date();

    return this.db.$transaction(async tx => {
      const subscription = await tx.serviceSubscription.findUnique({ where: { id: subscriptionId } });
      if (!subscription) throw new NotFoundException('SUBSCRIPTION_NOT_FOUND');
      if (subscription.status === SubscriptionStatus.CANCELLED) {
        throw new ConflictException('SUBSCRIPTION_CANCELLED');
      }

      const billingPeriodKey = explicitPeriodKey ?? subscription.currentPeriodEnd.toISOString().slice(0, 10);

      const existingInvoice = await tx.invoice.findUnique({
        where: { subscriptionId_billingPeriodKey: { subscriptionId, billingPeriodKey } },
        include: { lines: { orderBy: { sortOrder: 'asc' } } },
      });
      if (existingInvoice) {
        return {
          invoice: this.serializeInvoice(existingInvoice),
          subscription: this.serializeSubscription(subscription),
          idempotent: true,
        };
      }

      const billingProfile = await tx.companyBillingProfile.findFirst({
        where: { companyId: subscription.companyId, isCurrent: true },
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

      const subtotal = subscription.price;
      const taxAmount = (subtotal * BigInt(taxRateBps as number)) / 10_000n;
      const totalAmount = subtotal + taxAmount;
      const dueAt = new Date(subscription.currentPeriodEnd.getTime() + subscription.graceDays * 24 * 60 * 60 * 1000);
      const invoiceNo = this.generateInvoiceNo();

      const invoice = await tx.invoice.create({
        data: {
          invoiceNo,
          companyId: subscription.companyId,
          projectId: subscription.projectId,
          subscriptionId: subscription.id,
          billingPeriodKey,
          billingProfileSnapshot: billingProfile ? (billingProfile as Prisma.InputJsonValue) : undefined,
          status: InvoiceStatus.ISSUED,
          subtotal,
          discount: 0n,
          taxAmount,
          totalAmount,
          paidAmount: 0n,
          currency: subscription.currency,
          dueAt,
          issuedAt: now,
          createdById: actorId,
          lines: {
            create: [
              {
                description: `${subscription.title} (${billingPeriodKey})`,
                qty: 1,
                unitPrice: subtotal,
                discount: 0n,
                taxRateBps: taxRateBps as number,
                lineTotal: totalAmount,
                sortOrder: 0,
              },
            ],
          },
        },
        include: { lines: { orderBy: { sortOrder: 'asc' } } },
      });

      const nextPeriodStart = subscription.currentPeriodEnd;
      const nextPeriodEnd = addBillingPeriod(nextPeriodStart, subscription.billingPeriod, subscription.customIntervalValue);
      const updatedSubscription = await tx.serviceSubscription.update({
        where: { id: subscription.id },
        data: {
          currentPeriodStart: nextPeriodStart,
          currentPeriodEnd: nextPeriodEnd,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'subscription.renewal_invoiced',
          resourceType: 'ServiceSubscription',
          resourceId: subscription.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: {
            invoiceId: invoice.id,
            invoiceNo: invoice.invoiceNo,
            billingPeriodKey,
            totalAmount: toJsonAmount(totalAmount),
            nextPeriodEnd: nextPeriodEnd.toISOString(),
          },
        },
      });

      await tx.outboxEvent.upsert({
        where: { dedupeKey: `subscription.renewal_invoiced:${subscription.id}:${billingPeriodKey}` },
        create: {
          aggregateType: 'ServiceSubscription',
          aggregateId: subscription.id,
          eventType: 'subscription.renewal_invoiced',
          dedupeKey: `subscription.renewal_invoiced:${subscription.id}:${billingPeriodKey}`,
          payload: {
            subscriptionId: subscription.id,
            companyId: subscription.companyId,
            invoiceId: invoice.id,
            invoiceNo: invoice.invoiceNo,
            billingPeriodKey,
            totalAmount: toJsonAmount(totalAmount),
            dueAt: dueAt.toISOString(),
          },
        },
        update: {},
      });

      return {
        invoice: this.serializeInvoice(invoice),
        subscription: this.serializeSubscription(updatedSubscription),
        idempotent: false,
      };
    });
  }

  async suspendSubscription(actorId: string, subscriptionId: string, raw: unknown, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'billing.manage');
    const body = asRecord(raw);
    if (typeof body.reason !== 'string' || body.reason.trim().length < 3 || body.reason.length > 1000) {
      throw new BadRequestException('SUSPEND_REASON_REQUIRED');
    }
    const reason = body.reason.trim();
    const forceOverride = body.forceOverride === true;
    const now = new Date();

    return this.db.$transaction(async tx => {
      const subscription = await tx.serviceSubscription.findUnique({ where: { id: subscriptionId } });
      if (!subscription) throw new NotFoundException('SUBSCRIPTION_NOT_FOUND');
      if (subscription.status === SubscriptionStatus.CANCELLED) {
        throw new ConflictException('SUBSCRIPTION_CANCELLED');
      }
      if (subscription.status === SubscriptionStatus.SUSPENDED) {
        return { subscription: this.serializeSubscription(subscription), idempotent: true };
      }

      if (subscription.autoSuspendExempt && !forceOverride) {
        throw new ConflictException('SUBSCRIPTION_EXEMPT_FROM_AUTO_SUSPEND');
      }

      if (!forceOverride) {
        const overdueInvoice = await tx.invoice.findFirst({
          where: {
            subscriptionId: subscription.id,
            status: { in: [InvoiceStatus.ISSUED, InvoiceStatus.PARTIAL, InvoiceStatus.OVERDUE] },
            OR: [{ dueAt: null }, { dueAt: { lte: now } }],
          },
          select: { id: true },
        });
        if (!overdueInvoice) {
          throw new ConflictException('SUBSCRIPTION_HAS_NO_OVERDUE_INVOICE');
        }
      }

      const suspended = await tx.serviceSubscription.update({
        where: { id: subscription.id },
        data: {
          status: SubscriptionStatus.SUSPENDED,
          suspendedAt: now,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'subscription.suspended',
          resourceType: 'ServiceSubscription',
          resourceId: subscription.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          oldValues: { status: subscription.status },
          newValues: { status: SubscriptionStatus.SUSPENDED, reason, forceOverride, suspendedAt: now.toISOString() },
        },
      });

      await tx.outboxEvent.upsert({
        where: { dedupeKey: `subscription.suspended:${subscription.id}:${now.getTime()}` },
        create: {
          aggregateType: 'ServiceSubscription',
          aggregateId: subscription.id,
          eventType: 'subscription.suspended',
          dedupeKey: `subscription.suspended:${subscription.id}:${now.getTime()}`,
          payload: {
            subscriptionId: subscription.id,
            companyId: subscription.companyId,
            siteId: subscription.siteId,
            reason,
            suspendedAt: now.toISOString(),
          },
        },
        update: {},
      });

      return { subscription: this.serializeSubscription(suspended), idempotent: false };
    });
  }

  async unsuspendSubscription(actorId: string, subscriptionId: string, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'billing.manage');
    const now = new Date();

    return this.db.$transaction(async tx => {
      const subscription = await tx.serviceSubscription.findUnique({ where: { id: subscriptionId } });
      if (!subscription) throw new NotFoundException('SUBSCRIPTION_NOT_FOUND');
      if (subscription.status === SubscriptionStatus.CANCELLED) {
        throw new ConflictException('SUBSCRIPTION_CANCELLED');
      }
      if (subscription.status === SubscriptionStatus.ACTIVE) {
        return { subscription: this.serializeSubscription(subscription), idempotent: true };
      }

      const unsuspended = await tx.serviceSubscription.update({
        where: { id: subscription.id },
        data: {
          status: SubscriptionStatus.ACTIVE,
          suspendedAt: null,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'subscription.unsuspended',
          resourceType: 'ServiceSubscription',
          resourceId: subscription.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          oldValues: { status: subscription.status },
          newValues: { status: SubscriptionStatus.ACTIVE, unsuspendedAt: now.toISOString() },
        },
      });

      await tx.outboxEvent.upsert({
        where: { dedupeKey: `subscription.unsuspended:${subscription.id}:${now.getTime()}` },
        create: {
          aggregateType: 'ServiceSubscription',
          aggregateId: subscription.id,
          eventType: 'subscription.unsuspended',
          dedupeKey: `subscription.unsuspended:${subscription.id}:${now.getTime()}`,
          payload: {
            subscriptionId: subscription.id,
            companyId: subscription.companyId,
            siteId: subscription.siteId,
            unsuspendedAt: now.toISOString(),
          },
        },
        update: {},
      });

      return { subscription: this.serializeSubscription(unsuspended), idempotent: false };
    });
  }

  private optionalUuid(value: unknown, code: string): string | null {
    if (value === undefined || value === null || value === '') return null;
    if (typeof value !== 'string' || !UUID_RE.test(value)) throw new BadRequestException(code);
    return value;
  }

  private generateInvoiceNo(): string {
    const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const suffix = randomBytes(3).toString('hex').toUpperCase();
    return `REN-${datePart}-${suffix}`;
  }

  private serializeSubscription<T extends { price: bigint }>(sub: T) {
    return { ...sub, price: toJsonAmount(sub.price) };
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
