import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { toBigIntAmount, toJsonAmount } from '../../common/utils/money.util.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuthorizationService } from '../authorization/authorization.service.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CODE_RE = /^[a-z0-9]+(?:[._-][a-z0-9]+)*$/;

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new BadRequestException('INVALID_REQUEST_BODY');
  return value as Record<string, unknown>;
}
function validateSlug(value: unknown, required = false): string | undefined {
  if (value === undefined && !required) return undefined;
  if (typeof value !== 'string' || value.length > 150 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)) throw new BadRequestException('INVALID_SLUG');
  return value;
}
function validateText(value: unknown, key: string, max: number, required = false): string | undefined {
  if (value === undefined && !required) return undefined;
  if (typeof value !== 'string' || value.trim().length === 0 || value.length > max) throw new BadRequestException(`INVALID_${key.toUpperCase()}`);
  return value.trim();
}
function validateOptionalText(value: unknown, key: string, max: number): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  return validateText(value, key, max, true);
}
function validateInteger(value: unknown, key: string, min = 0, max = 1_000_000): number | undefined {
  if (value === undefined) return undefined;
  if (!Number.isSafeInteger(value) || (value as number) < min || (value as number) > max) throw new BadRequestException(`INVALID_${key.toUpperCase()}`);
  return value as number;
}
function validateBoolean(value: unknown, key: string): boolean | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'boolean') throw new BadRequestException(`INVALID_${key.toUpperCase()}`);
  return value;
}
function validateFeatures(value: unknown): string[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || value.length > 100 || !value.every(item => typeof item === 'string' && item.trim().length > 0 && item.length <= 300)) throw new BadRequestException('INVALID_FEATURES');
  return value.map(item => item.trim());
}
function validateOptionalUuid(value: unknown, code: string): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  if (typeof value !== 'string' || !UUID_RE.test(value)) throw new BadRequestException(code);
  return value;
}
function validateNonNegativeBigInt(value: unknown, code: string): bigint | undefined {
  if (value === undefined) return undefined;
  if (typeof value === 'bigint') {
    if (value < 0n) throw new BadRequestException(code);
    return value;
  }
  if (typeof value === 'number') {
    if (!Number.isSafeInteger(value) || value < 0) throw new BadRequestException(code);
    return BigInt(value);
  }
  if (typeof value === 'string' && /^\d+$/.test(value.trim())) return BigInt(value.trim());
  throw new BadRequestException(code);
}

export interface PlanMilestoneInput {
  code: string;
  title: string;
  description: string | null;
  percentage: number;
  sortOrder: number;
}

export function validateMilestonesInput(raw: unknown): PlanMilestoneInput[] {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 20) {
    throw new BadRequestException('INVALID_PAYMENT_MILESTONES');
  }
  const seen = new Set<string>();
  const items: PlanMilestoneInput[] = [];
  let sum = 0;

  for (let i = 0; i < raw.length; i++) {
    const item = record(raw[i]);
    if (typeof item.code !== 'string' || !CODE_RE.test(item.code.trim()) || item.code.length > 100) {
      throw new BadRequestException('INVALID_MILESTONE_CODE');
    }
    const code = item.code.trim();
    if (seen.has(code)) throw new BadRequestException('DUPLICATE_MILESTONE_CODE');
    seen.add(code);

    const title = validateText(item.title, 'milestone_title', 150, true)!;
    const description = validateOptionalText(item.description, 'milestone_description', 1000) ?? null;
    const percentage = validateInteger(item.percentage, 'milestone_percentage', 1, 100);
    if (percentage === undefined) throw new BadRequestException('INVALID_MILESTONE_PERCENTAGE');
    const sortOrder = validateInteger(item.sortOrder, 'milestone_sort_order', 0, 1000) ?? i + 1;

    sum += percentage;
    items.push({ code, title, description, percentage, sortOrder });
  }

  if (sum !== 100) throw new BadRequestException('PAYMENT_MILESTONES_MUST_SUM_TO_100');
  return items;
}

const PLAN_PUBLIC_INCLUDE = {
  category: { select: { id: true, slug: true, title: true, sortOrder: true } },
  capabilities: {
    include: {
      capability: {
        select: {
          id: true,
          code: true,
          name: true,
          description: true,
          moduleGroup: true,
          requiresTraining: true,
          unitPrice: true,
          currency: true,
          deliveryDaysImpact: true,
          sortOrder: true,
        },
      },
    },
    orderBy: { capability: { sortOrder: 'asc' as const } },
  },
  paymentMilestones: {
    where: { isActive: true, deletedAt: null },
    orderBy: { sortOrder: 'asc' as const },
    select: { id: true, code: true, title: true, description: true, percentage: true, sortOrder: true },
  },
};

@Injectable()
export class ServicesCatalogService {
  constructor(private readonly db: PrismaService, private readonly access: AuthorizationService) {}

  async listPublic() {
    const services = await this.db.service.findMany({
      where: { isPublished: true, deletedAt: null },
      orderBy: [{ sortOrder: 'asc' }, { title: 'asc' }],
      include: {
        categories: {
          where: { isPublished: true, deletedAt: null },
          orderBy: [{ sortOrder: 'asc' }, { title: 'asc' }],
        },
        capabilities: {
          where: { isActive: true },
          orderBy: [{ sortOrder: 'asc' }, { code: 'asc' }],
        },
        plans: {
          where: { isPublished: true, deletedAt: null },
          orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
          include: PLAN_PUBLIC_INCLUDE,
        },
      },
    });
    return services.map(service => this.serializeService(service));
  }

  async getPublic(slug: string) {
    const service = await this.db.service.findFirst({
      where: { slug, isPublished: true, deletedAt: null },
      include: {
        categories: {
          where: { isPublished: true, deletedAt: null },
          orderBy: [{ sortOrder: 'asc' }, { title: 'asc' }],
        },
        capabilities: {
          where: { isActive: true },
          orderBy: [{ sortOrder: 'asc' }, { code: 'asc' }],
        },
        plans: {
          where: { isPublished: true, deletedAt: null },
          orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
          include: PLAN_PUBLIC_INCLUDE,
        },
      },
    });
    if (!service) throw new NotFoundException('SERVICE_NOT_FOUND');
    return this.serializeService(service);
  }

  async getPublishedPlan(planId: string) {
    const plan = await this.db.servicePlan.findFirst({
      where: { id: planId, isPublished: true, deletedAt: null, service: { isPublished: true, deletedAt: null } },
      select: {
        id: true,
        slug: true,
        name: true,
        description: true,
        categoryId: true,
        billingType: true,
        isRecurring: true,
        billingPeriod: true,
        customIntervalValue: true,
        price: true,
        currency: true,
        deliveryDays: true,
        revisions: true,
        supportDurationMonths: true,
        monthlyTicketLimit: true,
        ticketRechargePrice: true,
        ticketRechargePackSize: true,
        features: true,
        category: { select: { id: true, slug: true, title: true } },
        paymentMilestones: {
          where: { isActive: true, deletedAt: null },
          orderBy: { sortOrder: 'asc' },
          select: { id: true, code: true, title: true, percentage: true, sortOrder: true },
        },
      },
    });
    if (!plan) throw new NotFoundException('SERVICE_PLAN_NOT_FOUND');
    return {
      ...plan,
      price: toJsonAmount(plan.price),
      ticketRechargePrice: toJsonAmount(plan.ticketRechargePrice),
    };
  }

  async getPublishedPlanPrice(planId: string) {
    const plan = await this.getPublishedPlan(planId);
    return {
      planId: plan.id,
      name: plan.name,
      categoryId: plan.categoryId,
      billingType: plan.billingType,
      isRecurring: plan.isRecurring,
      billingPeriod: plan.billingPeriod,
      customIntervalValue: plan.customIntervalValue,
      price: plan.price,
      currency: plan.currency,
      deliveryDays: plan.deliveryDays,
      paymentMilestones: plan.paymentMilestones,
    };
  }

  async listAdmin(actorId: string) {
    await this.access.requireSystemPermission(actorId, 'catalog.manage');
    const services = await this.db.service.findMany({
      where: { deletedAt: null },
      orderBy: [{ sortOrder: 'asc' }, { title: 'asc' }],
      include: {
        categories: {
          where: { deletedAt: null },
          orderBy: [{ sortOrder: 'asc' }, { title: 'asc' }],
        },
        capabilities: {
          where: { isActive: true },
          orderBy: [{ sortOrder: 'asc' }, { code: 'asc' }],
        },
        plans: {
          where: { deletedAt: null },
          orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
          include: PLAN_PUBLIC_INCLUDE,
        },
      },
    });
    return services.map(service => this.serializeService(service));
  }

  async getAdmin(actorId: string, serviceId: string) {
    await this.access.requireSystemPermission(actorId, 'catalog.manage');
    const service = await this.db.service.findFirst({
      where: { id: serviceId, deletedAt: null },
      include: {
        categories: {
          where: { deletedAt: null },
          orderBy: [{ sortOrder: 'asc' }, { title: 'asc' }],
        },
        capabilities: {
          where: { isActive: true },
          orderBy: [{ sortOrder: 'asc' }, { code: 'asc' }],
        },
        plans: {
          where: { deletedAt: null },
          orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
          include: PLAN_PUBLIC_INCLUDE,
        },
      },
    });
    if (!service) throw new NotFoundException('SERVICE_NOT_FOUND');
    return this.serializeService(service);
  }

  async create(actorId: string, body: unknown) {
    await this.access.requireSystemPermission(actorId, 'catalog.manage');
    const data = this.serviceData(record(body), true);
    try { return await this.db.service.create({ data: data as Prisma.ServiceUncheckedCreateInput }); }
    catch (error) { if (this.isUniqueViolation(error)) throw new ConflictException('SERVICE_SLUG_EXISTS'); throw error; }
  }

  async update(actorId: string, serviceId: string, body: unknown) {
    await this.access.requireSystemPermission(actorId, 'catalog.manage');
    const data = this.serviceData(record(body), false);
    try {
      const result = await this.db.service.updateMany({ where: { id: serviceId, deletedAt: null }, data: data as Prisma.ServiceUpdateManyMutationInput });
      if (!result.count) throw new NotFoundException('SERVICE_NOT_FOUND');
      return this.getAdmin(actorId, serviceId);
    } catch (error) { if (this.isUniqueViolation(error)) throw new ConflictException('SERVICE_SLUG_EXISTS'); throw error; }
  }

  async remove(actorId: string, serviceId: string) {
    await this.access.requireSystemPermission(actorId, 'catalog.manage');
    const now = new Date();
    const result = await this.db.$transaction(async tx => {
      const deleted = await tx.service.updateMany({ where: { id: serviceId, deletedAt: null }, data: { deletedAt: now, isPublished: false } });
      if (deleted.count) {
        await tx.servicePlan.updateMany({ where: { serviceId, deletedAt: null }, data: { deletedAt: now, isPublished: false } });
        await tx.serviceCategory.updateMany({ where: { serviceId, deletedAt: null }, data: { deletedAt: now, isPublished: false } });
      }
      return deleted.count;
    });
    if (!result) throw new NotFoundException('SERVICE_NOT_FOUND');
    return { id: serviceId, deleted: true };
  }

  // =========================================================================
  // Service Categories (Optional per Service)
  // =========================================================================

  async listCategories(actorId: string, serviceId: string) {
    await this.access.requireSystemPermission(actorId, 'catalog.manage');
    await this.ensureService(serviceId);
    return this.db.serviceCategory.findMany({
      where: { serviceId, deletedAt: null },
      orderBy: [{ sortOrder: 'asc' }, { title: 'asc' }],
      include: { _count: { select: { plans: { where: { deletedAt: null } } } } },
    });
  }

  async createCategory(actorId: string, serviceId: string, raw: unknown) {
    await this.access.requireSystemPermission(actorId, 'catalog.manage');
    await this.ensureService(serviceId);
    const body = record(raw);
    const data = {
      serviceId,
      slug: validateSlug(body.slug, true)!,
      title: validateText(body.title, 'title', 150, true)!,
      description: validateOptionalText(body.description, 'description', 500) ?? null,
      sortOrder: validateInteger(body.sortOrder, 'sortOrder', -100_000, 100_000) ?? 0,
      isPublished: validateBoolean(body.isPublished, 'isPublished') ?? true,
    };
    try {
      return await this.db.serviceCategory.create({ data });
    } catch (error) {
      if (this.isUniqueViolation(error)) throw new ConflictException('SERVICE_CATEGORY_SLUG_EXISTS');
      throw error;
    }
  }

  async updateCategory(actorId: string, serviceId: string, categoryId: string, raw: unknown) {
    await this.access.requireSystemPermission(actorId, 'catalog.manage');
    const body = record(raw);
    const data = Object.fromEntries(
      Object.entries({
        slug: validateSlug(body.slug, false),
        title: validateText(body.title, 'title', 150, false),
        description: validateOptionalText(body.description, 'description', 500),
        sortOrder: validateInteger(body.sortOrder, 'sortOrder', -100_000, 100_000),
        isPublished: validateBoolean(body.isPublished, 'isPublished'),
      }).filter(([, v]) => v !== undefined),
    ) as Prisma.ServiceCategoryUpdateManyMutationInput;

    try {
      const result = await this.db.serviceCategory.updateMany({
        where: { id: categoryId, serviceId, deletedAt: null },
        data,
      });
      if (!result.count) throw new NotFoundException('SERVICE_CATEGORY_NOT_FOUND');
      return this.db.serviceCategory.findUniqueOrThrow({ where: { id: categoryId } });
    } catch (error) {
      if (this.isUniqueViolation(error)) throw new ConflictException('SERVICE_CATEGORY_SLUG_EXISTS');
      throw error;
    }
  }

  async removeCategory(actorId: string, serviceId: string, categoryId: string) {
    await this.access.requireSystemPermission(actorId, 'catalog.manage');
    const now = new Date();
    const deleted = await this.db.$transaction(async tx => {
      const result = await tx.serviceCategory.updateMany({
        where: { id: categoryId, serviceId, deletedAt: null },
        data: { deletedAt: now, isPublished: false },
      });
      if (result.count) {
        await tx.servicePlan.updateMany({
          where: { serviceId, categoryId, deletedAt: null },
          data: { categoryId: null },
        });
      }
      return result.count;
    });
    if (!deleted) throw new NotFoundException('SERVICE_CATEGORY_NOT_FOUND');
    return { id: categoryId, deleted: true };
  }

  // =========================================================================
  // Service Capabilities (Full Feature Catalog per Service with Pricing & Training Flag)
  // =========================================================================

  async listServiceCapabilities(actorId: string, serviceId: string) {
    await this.access.requireSystemPermission(actorId, 'catalog.manage');
    await this.ensureService(serviceId);
    const items = await this.db.featureCapability.findMany({
      where: { serviceId },
      orderBy: [{ sortOrder: 'asc' }, { code: 'asc' }],
      include: {
        _count: {
          select: {
            planLinks: true,
            tutorialLinks: true,
          },
        },
      },
    });
    return items.map(item => ({ ...item, unitPrice: toJsonAmount(item.unitPrice) }));
  }

  async createServiceCapability(actorId: string, serviceId: string, raw: unknown) {
    await this.access.requireSystemPermission(actorId, 'catalog.manage');
    await this.ensureService(serviceId);
    const body = record(raw);

    if (typeof body.code !== 'string' || !CODE_RE.test(body.code.trim()) || body.code.length > 100) {
      throw new BadRequestException('INVALID_CAPABILITY_CODE');
    }
    const code = body.code.trim();
    const name = validateText(body.name, 'capability_name', 150, true)!;
    const description = validateOptionalText(body.description, 'description', 500) ?? null;
    const moduleGroup = typeof body.moduleGroup === 'string' && CODE_RE.test(body.moduleGroup.trim()) ? body.moduleGroup.trim().slice(0, 80) : 'service';
    const requiresTraining = validateBoolean(body.requiresTraining, 'requiresTraining') ?? true;
    const unitPrice = validateNonNegativeBigInt(body.unitPrice, 'INVALID_UNIT_PRICE') ?? 0n;
    const currency = body.currency === undefined ? 'IRR' : validateText(body.currency, 'currency', 10, true)!;
    if (!/^[A-Z]{3,10}$/.test(currency)) throw new BadRequestException('INVALID_CURRENCY');
    const deliveryDaysImpact = validateInteger(body.deliveryDaysImpact, 'deliveryDaysImpact', 0, 1000) ?? 0;
    const isSelectableInCustomBuilder = validateBoolean(body.isSelectableInCustomBuilder, 'isSelectableInCustomBuilder') ?? true;
    const isRequiredInCustomBuilder = validateBoolean(body.isRequiredInCustomBuilder, 'isRequiredInCustomBuilder') ?? false;
    const sortOrder = validateInteger(body.sortOrder, 'sortOrder', -100_000, 100_000) ?? 0;

    try {
      const created = await this.db.featureCapability.create({
        data: {
          serviceId,
          code,
          name,
          description,
          moduleGroup,
          requiresTraining,
          unitPrice,
          currency,
          deliveryDaysImpact,
          isSelectableInCustomBuilder,
          isRequiredInCustomBuilder,
          sortOrder,
          isCustom: false,
          isActive: true,
        },
      });
      return { ...created, unitPrice: toJsonAmount(created.unitPrice) };
    } catch (error) {
      if (this.isUniqueViolation(error)) throw new ConflictException('CAPABILITY_CODE_EXISTS');
      throw error;
    }
  }

  async updateServiceCapability(actorId: string, serviceId: string, capabilityId: string, raw: unknown) {
    await this.access.requireSystemPermission(actorId, 'catalog.manage');
    const body = record(raw);
    const currency = body.currency === undefined ? undefined : validateText(body.currency, 'currency', 10, true);
    if (currency && !/^[A-Z]{3,10}$/.test(currency)) throw new BadRequestException('INVALID_CURRENCY');

    const data = Object.fromEntries(
      Object.entries({
        name: validateText(body.name, 'capability_name', 150, false),
        description: validateOptionalText(body.description, 'description', 500),
        moduleGroup:
          body.moduleGroup === undefined
            ? undefined
            : typeof body.moduleGroup === 'string' && CODE_RE.test(body.moduleGroup.trim())
              ? body.moduleGroup.trim().slice(0, 80)
              : (() => { throw new BadRequestException('INVALID_MODULE_GROUP'); })(),
        requiresTraining: validateBoolean(body.requiresTraining, 'requiresTraining'),
        unitPrice: validateNonNegativeBigInt(body.unitPrice, 'INVALID_UNIT_PRICE'),
        currency,
        deliveryDaysImpact: validateInteger(body.deliveryDaysImpact, 'deliveryDaysImpact', 0, 1000),
        isSelectableInCustomBuilder: validateBoolean(body.isSelectableInCustomBuilder, 'isSelectableInCustomBuilder'),
        isRequiredInCustomBuilder: validateBoolean(body.isRequiredInCustomBuilder, 'isRequiredInCustomBuilder'),
        sortOrder: validateInteger(body.sortOrder, 'sortOrder', -100_000, 100_000),
        isActive: validateBoolean(body.isActive, 'isActive'),
      }).filter(([, v]) => v !== undefined),
    ) as Prisma.FeatureCapabilityUpdateManyMutationInput;

    const result = await this.db.featureCapability.updateMany({
      where: { id: capabilityId, serviceId },
      data,
    });
    if (!result.count) throw new NotFoundException('CAPABILITY_NOT_FOUND');
    const updated = await this.db.featureCapability.findUniqueOrThrow({ where: { id: capabilityId } });
    return { ...updated, unitPrice: toJsonAmount(updated.unitPrice) };
  }

  async removeServiceCapability(actorId: string, serviceId: string, capabilityId: string) {
    await this.access.requireSystemPermission(actorId, 'catalog.manage');
    const result = await this.db.featureCapability.updateMany({
      where: { id: capabilityId, serviceId, isActive: true },
      data: { isActive: false },
    });
    if (!result.count) throw new NotFoundException('CAPABILITY_NOT_FOUND');
    return { id: capabilityId, deleted: true };
  }

  // =========================================================================
  // Plans (Optional Category + Inline Capabilities + Inline Payment Milestones)
  // =========================================================================

  async createPlan(actorId: string, serviceId: string, raw: unknown) {
    await this.access.requireSystemPermission(actorId, 'catalog.manage');
    await this.ensureService(serviceId);
    const body = record(raw);
    const data = this.planData(body, true);
    const capabilityIds = this.parseOptionalCapabilityIds(body.capabilityIds);
    const milestones = body.milestones !== undefined ? validateMilestonesInput(body.milestones) : undefined;

    try {
      const plan = await this.db.$transaction(async tx => {
        if (typeof data.categoryId === 'string') {
          const cat = await tx.serviceCategory.findFirst({
            where: { id: data.categoryId, serviceId, deletedAt: null },
            select: { id: true },
          });
          if (!cat) throw new NotFoundException('SERVICE_CATEGORY_NOT_FOUND');
        }

        if (capabilityIds && capabilityIds.length > 0) {
          const found = await tx.featureCapability.findMany({
            where: {
              id: { in: capabilityIds },
              isActive: true,
              OR: [{ serviceId }, { serviceId: null }],
            },
            select: { id: true },
          });
          if (found.length !== capabilityIds.length) throw new NotFoundException('CAPABILITY_NOT_FOUND');
        }

        const created = await tx.servicePlan.create({
          data: { ...data, serviceId } as Prisma.ServicePlanUncheckedCreateInput,
        });

        if (capabilityIds && capabilityIds.length > 0) {
          await tx.servicePlanCapability.createMany({
            data: capabilityIds.map(capabilityId => ({ servicePlanId: created.id, capabilityId })),
          });
        }

        if (milestones) {
          await tx.servicePlanPaymentMilestone.createMany({
            data: milestones.map(m => ({
              servicePlanId: created.id,
              code: m.code,
              title: m.title,
              description: m.description,
              percentage: m.percentage,
              sortOrder: m.sortOrder,
              isActive: true,
            })),
          });
        }

        return tx.servicePlan.findUniqueOrThrow({
          where: { id: created.id },
          include: PLAN_PUBLIC_INCLUDE,
        });
      });

      return this.serializePlan(plan);
    } catch (error) {
      if (this.isUniqueViolation(error)) throw new ConflictException('SERVICE_PLAN_SLUG_EXISTS');
      throw error;
    }
  }

  async updatePlan(actorId: string, serviceId: string, planId: string, raw: unknown) {
    await this.access.requireSystemPermission(actorId, 'catalog.manage');
    const body = record(raw);
    const data = this.planData(body, false);
    const capabilityIds = this.parseOptionalCapabilityIds(body.capabilityIds);
    const milestones = body.milestones !== undefined ? validateMilestonesInput(body.milestones) : undefined;

    try {
      const plan = await this.db.$transaction(async tx => {
        const existing = await tx.servicePlan.findFirst({
          where: { id: planId, serviceId, deletedAt: null },
          select: { id: true },
        });
        if (!existing) throw new NotFoundException('SERVICE_PLAN_NOT_FOUND');

        if (typeof data.categoryId === 'string') {
          const cat = await tx.serviceCategory.findFirst({
            where: { id: data.categoryId, serviceId, deletedAt: null },
            select: { id: true },
          });
          if (!cat) throw new NotFoundException('SERVICE_CATEGORY_NOT_FOUND');
        }

        if (Object.keys(data).length > 0) {
          await tx.servicePlan.update({
            where: { id: planId },
            data: data as Prisma.ServicePlanUncheckedUpdateInput,
          });
        }

        if (capabilityIds !== undefined) {
          if (capabilityIds.length > 0) {
            const found = await tx.featureCapability.findMany({
              where: {
                id: { in: capabilityIds },
                isActive: true,
                OR: [{ serviceId }, { serviceId: null }],
              },
              select: { id: true },
            });
            if (found.length !== capabilityIds.length) throw new NotFoundException('CAPABILITY_NOT_FOUND');
          }
          await tx.servicePlanCapability.deleteMany({ where: { servicePlanId: planId } });
          if (capabilityIds.length > 0) {
            await tx.servicePlanCapability.createMany({
              data: capabilityIds.map(capabilityId => ({ servicePlanId: planId, capabilityId })),
            });
          }
        }

        if (milestones !== undefined) {
          await tx.servicePlanPaymentMilestone.deleteMany({ where: { servicePlanId: planId } });
          await tx.servicePlanPaymentMilestone.createMany({
            data: milestones.map(m => ({
              servicePlanId: planId,
              code: m.code,
              title: m.title,
              description: m.description,
              percentage: m.percentage,
              sortOrder: m.sortOrder,
              isActive: true,
            })),
          });
        }

        return tx.servicePlan.findUniqueOrThrow({
          where: { id: planId },
          include: PLAN_PUBLIC_INCLUDE,
        });
      });

      return this.serializePlan(plan);
    } catch (error) {
      if (this.isUniqueViolation(error)) throw new ConflictException('SERVICE_PLAN_SLUG_EXISTS');
      throw error;
    }
  }

  async removePlan(actorId: string, serviceId: string, planId: string) {
    await this.access.requireSystemPermission(actorId, 'catalog.manage');
    const result = await this.db.servicePlan.updateMany({ where: { id: planId, serviceId, deletedAt: null }, data: { deletedAt: new Date(), isPublished: false } });
    if (!result.count) throw new NotFoundException('SERVICE_PLAN_NOT_FOUND');
    return { id: planId, deleted: true };
  }

  private parseOptionalCapabilityIds(value: unknown): string[] | undefined {
    if (value === undefined) return undefined;
    if (!Array.isArray(value) || value.length > 200 || !value.every(id => typeof id === 'string' && UUID_RE.test(id))) {
      throw new BadRequestException('INVALID_CAPABILITY_IDS');
    }
    return [...new Set(value as string[])];
  }

  private serviceData(body: Record<string, unknown>, create: boolean) {
    const data = {
      slug: validateSlug(body.slug, create),
      title: validateText(body.title, 'title', 150, create),
      summary: validateText(body.summary, 'summary', 500, create),
      description: validateText(body.description, 'description', 50_000, create),
      icon: validateOptionalText(body.icon, 'icon', 100),
      imageUrl: validateOptionalText(body.imageUrl, 'imageUrl', 2048),
      features: validateFeatures(body.features),
      sortOrder: validateInteger(body.sortOrder, 'sortOrder', -100_000, 100_000),
      isFeatured: validateBoolean(body.isFeatured, 'isFeatured'),
      isPublished: validateBoolean(body.isPublished, 'isPublished'),
    };
    return Object.fromEntries(Object.entries(data).filter(([, value]) => value !== undefined)) as Record<string, unknown>;
  }

  private planData(body: Record<string, unknown>, create: boolean) {
    const billingType = body.billingType;
    if (billingType !== undefined && (typeof billingType !== 'string' || !['FIXED', 'FROM', 'CUSTOM'].includes(billingType))) throw new BadRequestException('INVALID_BILLING_TYPE');
    const validPeriods = ['WEEKLY', 'MONTHLY', 'BI_MONTHLY', 'QUARTERLY', 'SEMI_ANNUAL', 'ANNUAL', 'CUSTOM_DAYS', 'CUSTOM_MONTHS'];
    const billingPeriod = body.billingPeriod;
    if (billingPeriod !== undefined && billingPeriod !== null && (typeof billingPeriod !== 'string' || !validPeriods.includes(billingPeriod))) {
      throw new BadRequestException('INVALID_BILLING_PERIOD');
    }
    const isRecurring = validateBoolean(body.isRecurring, 'isRecurring');
    const customIntervalValue =
      body.customIntervalValue === null
        ? null
        : validateInteger(body.customIntervalValue, 'customIntervalValue', 1, 3650);
    if ((billingPeriod === 'CUSTOM_DAYS' || billingPeriod === 'CUSTOM_MONTHS') && !customIntervalValue) {
      throw new BadRequestException('INVALID_CUSTOM_INTERVAL_VALUE');
    }
    const currency = body.currency === undefined ? undefined : validateText(body.currency, 'currency', 10, true);
    if (currency && !/^[A-Z]{3,10}$/.test(currency)) throw new BadRequestException('INVALID_CURRENCY');
    const rawPrice = body.price === null ? null : validateInteger(body.price, 'price', 0, Number.MAX_SAFE_INTEGER);
    const price = rawPrice === undefined ? undefined : toBigIntAmount(rawPrice);
    const data = {
      categoryId: validateOptionalUuid(body.categoryId, 'INVALID_CATEGORY_ID'),
      slug: validateSlug(body.slug, create),
      name: validateText(body.name, 'name', 150, create),
      description: validateOptionalText(body.description, 'description', 500),
      billingType: billingType as ServicePlanBillingType | undefined,
      isRecurring: isRecurring ?? (billingPeriod ? true : undefined),
      billingPeriod: billingPeriod as string | null | undefined,
      customIntervalValue,
      price,
      currency,
      deliveryDays: body.deliveryDays === null ? null : validateInteger(body.deliveryDays, 'deliveryDays', 0, 100_000),
      revisions: body.revisions === null ? null : validateInteger(body.revisions, 'revisions', 0, 100_000),
      supportDurationMonths: validateInteger(body.supportDurationMonths, 'supportDurationMonths', 0, 120),
      monthlyTicketLimit: body.monthlyTicketLimit === null ? null : validateInteger(body.monthlyTicketLimit, 'monthlyTicketLimit', 1, 100_000),
      ticketRechargePrice: validateNonNegativeBigInt(body.ticketRechargePrice, 'INVALID_TICKET_RECHARGE_PRICE'),
      ticketRechargePackSize: validateInteger(body.ticketRechargePackSize, 'ticketRechargePackSize', 1, 1000),
      features: validateFeatures(body.features),
      isFeatured: validateBoolean(body.isFeatured, 'isFeatured'),
      isPublished: validateBoolean(body.isPublished, 'isPublished'),
      sortOrder: validateInteger(body.sortOrder, 'sortOrder', -100_000, 100_000),
    };
    if (create && body.price === undefined && billingType !== 'CUSTOM') throw new BadRequestException('INVALID_PRICE');
    return Object.fromEntries(Object.entries(data).filter(([, value]) => value !== undefined)) as Record<string, unknown>;
  }

  private serializePlan<
    T extends {
      price: bigint | null;
      ticketRechargePrice?: bigint;
      capabilities?: Array<{
        capability: { unitPrice: bigint; [k: string]: unknown };
      }>;
    },
  >(plan: T) {
    const { capabilities, ...rest } = plan;
    return {
      ...rest,
      price: toJsonAmount(plan.price),
      ...(plan.ticketRechargePrice !== undefined ? { ticketRechargePrice: toJsonAmount(plan.ticketRechargePrice) } : {}),
      ...(capabilities
        ? {
            capabilities: capabilities.map(link => ({
              ...link.capability,
              unitPrice: toJsonAmount(link.capability.unitPrice),
            })),
          }
        : {}),
    };
  }

  private serializeService<
    T extends {
      plans: Array<{
        price: bigint | null;
        ticketRechargePrice?: bigint;
        capabilities?: Array<{
          capability: { unitPrice: bigint; [k: string]: unknown };
        }>;
      }>;
      capabilities?: Array<{ unitPrice: bigint; [k: string]: unknown }>;
    },
  >(service: T) {
    return {
      ...service,
      ...(service.capabilities
        ? {
            capabilities: service.capabilities.map(cap => ({
              ...cap,
              unitPrice: toJsonAmount(cap.unitPrice),
            })),
          }
        : {}),
      plans: service.plans.map(plan => this.serializePlan(plan)),
    };
  }

  private async ensureService(serviceId: string) {
    const service = await this.db.service.findFirst({ where: { id: serviceId, deletedAt: null }, select: { id: true } });
    if (!service) throw new NotFoundException('SERVICE_NOT_FOUND');
  }

  private isUniqueViolation(error: unknown) {
    return !!error && typeof error === 'object' && 'code' in error && error.code === 'P2002';
  }
}

type ServicePlanBillingType = 'FIXED' | 'FROM' | 'CUSTOM';
