import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { AuditSource, AuditStatus } from '../../generated/prisma/enums.js';
import { toBigIntAmount, toJsonAmount } from '../../common/utils/money.util.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuthorizationService } from '../authorization/authorization.service.js';
import { ServicesCatalogService } from '../catalog/services.catalog.service.js';

const STATUSES = ['NEW', 'CONTACTED', 'IN_PROGRESS', 'QUOTED', 'ACCEPTED', 'REJECTED', 'CLOSED'] as const;
type QuoteStatus = (typeof STATUSES)[number];
function isRecord(value: unknown): value is Record<string, unknown> { return typeof value === 'object' && value !== null && !Array.isArray(value); }

@Injectable()
export class CrmService {
  constructor(private readonly db: PrismaService, private readonly authorization: AuthorizationService, private readonly catalog: ServicesCatalogService) {}

  async createQuote(raw: unknown) {
    if (!isRecord(raw) || typeof raw.name !== 'string' || raw.name.trim().length < 2 || raw.name.length > 150 || typeof raw.phone !== 'string' || (raw.email !== undefined && typeof raw.email !== 'string') || (raw.planId !== undefined && typeof raw.planId !== 'string') || (raw.requestType !== undefined && (typeof raw.requestType !== 'string' || !['CONSULTATION', 'PLAN', 'CUSTOM'].includes(raw.requestType)))) throw new BadRequestException('INVALID_QUOTE_REQUEST');
    const phone = this.normalizePhone(raw.phone), email = raw.email as string | undefined;
    if (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) throw new BadRequestException('INVALID_QUOTE_EMAIL');
    const requestType = (raw.requestType as string | undefined) ?? (raw.planId ? 'PLAN' : 'CONSULTATION');
    if (requestType === 'PLAN' && !raw.planId) throw new BadRequestException('PLAN_ID_REQUIRED');
    if (requestType !== 'PLAN' && raw.planId) throw new BadRequestException('PLAN_ID_NOT_ALLOWED');
    const plan = raw.planId ? await this.catalog.getPublishedPlan(raw.planId as string) : null;
    if (raw.configuration !== undefined && !isRecord(raw.configuration)) throw new BadRequestException('INVALID_REQUEST_CONFIGURATION');
    const configuration = { requestType, ...(plan ? { plan: { id: plan.id, name: plan.name, slug: plan.slug, billingType: plan.billingType, price: plan.price, currency: plan.currency, deliveryDays: plan.deliveryDays } } : {}), ...(raw.configuration ? { details: raw.configuration } : {}) };
    const planPrice = plan?.price !== undefined && plan.price !== null ? toBigIntAmount(plan.price) : null;
    const request = await this.db.publicQuoteRequest.create({ data: { name: raw.name.trim(), phone, email: email?.trim() || null, configuration: configuration as Prisma.InputJsonValue, servicePlanId: plan?.id ?? null, subtotal: planPrice, discount: 0n, total: planPrice, currency: plan?.currency ?? null, estimatedDays: plan?.deliveryDays ?? null }, select: { id: true, createdAt: true } });
    return { id: request.id, createdAt: request.createdAt, planSnapshot: configuration.plan ?? null };
  }

  async listQuoteRequests(actorId: string, query: { page?: string; limit?: string; status?: string; q?: string }) {
    await this.authorization.requireSystemPermission(actorId, 'quote-requests.manage');
    const page = query.page === undefined ? 1 : Number(query.page), limit = query.limit === undefined ? 20 : Number(query.limit);
    if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100) throw new BadRequestException('INVALID_PAGINATION');
    if (query.status !== undefined && !this.isStatus(query.status)) throw new BadRequestException('INVALID_QUOTE_STATUS');
    const search = query.q?.trim();
    if (search !== undefined && search.length > 150) throw new BadRequestException('INVALID_QUOTE_SEARCH');
    const where: Prisma.PublicQuoteRequestWhereInput = { ...(query.status === undefined ? {} : { status: query.status }), ...(search ? { OR: [{ name: { contains: search, mode: 'insensitive' } }, { phone: { contains: search } }, { email: { contains: search, mode: 'insensitive' } }] } : {}) };
    const [total, items] = await Promise.all([this.db.publicQuoteRequest.count({ where }), this.db.publicQuoteRequest.findMany({ where, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (page - 1) * limit, take: limit, select: { id: true, name: true, phone: true, email: true, subtotal: true, discount: true, total: true, currency: true, estimatedDays: true, status: true, createdAt: true, updatedAt: true } })]);
    return {
      items: items.map(item => ({
        ...item,
        subtotal: toJsonAmount(item.subtotal),
        discount: toJsonAmount(item.discount),
        total: toJsonAmount(item.total),
      })),
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    };
  }

  async getQuoteRequest(actorId: string, id: string) {
    await this.authorization.requireSystemPermission(actorId, 'quote-requests.manage');
    this.assertId(id);
    const request = await this.db.publicQuoteRequest.findUnique({ where: { id } });
    if (!request) throw new NotFoundException('QUOTE_REQUEST_NOT_FOUND');
    return {
      ...request,
      subtotal: toJsonAmount(request.subtotal),
      discount: toJsonAmount(request.discount),
      total: toJsonAmount(request.total),
    };
  }

  async updateQuoteRequestStatus(actorId: string, id: string, raw: unknown) {
    await this.authorization.requireSystemPermission(actorId, 'quote-requests.manage');
    this.assertId(id);
    if (!isRecord(raw) || !this.isStatus(raw.status)) throw new BadRequestException('INVALID_QUOTE_STATUS');
    const status = raw.status;
    return this.db.$transaction(async tx => {
      const current = await tx.publicQuoteRequest.findUnique({ where: { id }, select: { id: true, status: true } });
      if (!current) throw new NotFoundException('QUOTE_REQUEST_NOT_FOUND');
      const saved = await tx.publicQuoteRequest.update({ where: { id }, data: { status }, select: { id: true, status: true, updatedAt: true } });
      await tx.auditLog.create({ data: { actorId, action: 'quote_request.status_updated', resourceType: 'PublicQuoteRequest', resourceId: id, source: AuditSource.API, status: AuditStatus.SUCCESS, oldValues: { status: current.status }, newValues: { status } } });
      return saved;
    });
  }

  private isStatus(value: unknown): value is QuoteStatus { return typeof value === 'string' && (STATUSES as readonly string[]).includes(value); }
  private assertId(id: string) { if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) throw new BadRequestException('INVALID_QUOTE_REQUEST_ID'); }
  private normalizePhone(value: string) {
    const phone = value.trim();
    if (/^09\d{9}$/.test(phone)) return `+98${phone.slice(1)}`;
    if (/^\+989\d{9}$/.test(phone)) return phone;
    if (/^989\d{9}$/.test(phone)) return `+${phone}`;
    throw new BadRequestException('INVALID_QUOTE_PHONE');
  }
}
