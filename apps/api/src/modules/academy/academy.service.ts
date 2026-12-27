import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import {
  AuditSource,
  AuditStatus,
  CapabilitySourceType,
  InvoiceStatus,
  MediaKind,
  ProjectDeliveryStage,
  RevisionRequestStatus,
  TutorialContentType,
  TutorialMatchMode,
} from '../../generated/prisma/enums.js';
import { toJsonAmount } from '../../common/utils/money.util.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuthorizationService } from '../authorization/authorization.service.js';
import { StorageService } from '../storage/storage.service.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CODE_RE = /^[a-z0-9]+(?:[._-][a-z0-9]+)*$/;
const CONTENT_TYPES = ['VIDEO', 'ARTICLE', 'PDF', 'AUDIO'] as const;
const MATCH_MODES = ['ANY', 'ALL'] as const;

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new BadRequestException('INVALID_REQUEST_BODY');
  }
  return value as Record<string, unknown>;
}

export interface ProjectSettlementEvaluation {
  hasFinancialObligation: boolean;
  isSettled: boolean;
  remainingContractAmount: bigint;
  remainingInvoiceAmount: bigint;
  unpaidContractInstallments: number;
  unpaidInvoices: number;
}

export function evaluateProjectSettlement(
  contracts: Array<{ status: string; payments: Array<{ status: string; amount: bigint }> }>,
  invoices: Array<{ status: InvoiceStatus; totalAmount: bigint; paidAmount: bigint }>,
): ProjectSettlementEvaluation {
  const activeContracts = contracts.filter(c => c.status !== 'TERMINATED');
  const activeInvoices = invoices.filter(i => i.status !== InvoiceStatus.DRAFT && i.status !== InvoiceStatus.VOID);

  let unpaidContractInstallments = 0;
  let remainingContractAmount = 0n;
  let hasContractPayments = false;

  for (const contract of activeContracts) {
    if (contract.status !== 'SIGNED') {
      // An unsigned active contract means obligation is not yet finalized/paid
      unpaidContractInstallments++;
      continue;
    }
    if (contract.payments.length === 0) {
      unpaidContractInstallments++;
      continue;
    }
    hasContractPayments = true;
    for (const payment of contract.payments) {
      if (payment.status !== 'PAID') {
        unpaidContractInstallments++;
        remainingContractAmount += payment.amount;
      }
    }
  }

  let unpaidInvoices = 0;
  let remainingInvoiceAmount = 0n;

  for (const invoice of activeInvoices) {
    const remaining = invoice.totalAmount > invoice.paidAmount ? invoice.totalAmount - invoice.paidAmount : 0n;
    if (invoice.status !== InvoiceStatus.PAID || remaining > 0n) {
      unpaidInvoices++;
      remainingInvoiceAmount += remaining;
    }
  }

  const hasFinancialObligation = hasContractPayments || activeInvoices.length > 0;
  const isSettled = hasFinancialObligation && unpaidContractInstallments === 0 && unpaidInvoices === 0;

  return {
    hasFinancialObligation,
    isSettled,
    remainingContractAmount,
    remainingInvoiceAmount,
    unpaidContractInstallments,
    unpaidInvoices,
  };
}

export function matchesTutorialCapabilities(
  matchMode: TutorialMatchMode,
  tutorialCapabilityIds: readonly string[],
  projectCapabilityIds: ReadonlySet<string>,
): boolean {
  if (tutorialCapabilityIds.length === 0) return false;
  if (matchMode === TutorialMatchMode.ALL) {
    return tutorialCapabilityIds.every(id => projectCapabilityIds.has(id));
  }
  return tutorialCapabilityIds.some(id => projectCapabilityIds.has(id));
}

@Injectable()
export class AcademyService {
  constructor(
    private readonly db: PrismaService,
    private readonly authorization: AuthorizationService,
    private readonly storage: StorageService,
  ) {}

  // =========================================================================
  // 1. Capabilities Catalog & Standard Plan / Custom Project Mapping
  // =========================================================================

  async listCapabilities(
    actorId: string,
    query: { moduleGroup?: string; isCustom?: string; serviceId?: string; requiresTraining?: string },
  ) {
    await this.authorization.requireSystemPermission(actorId, 'academy.manage');
    if (query.serviceId && !UUID_RE.test(query.serviceId)) {
      throw new BadRequestException('INVALID_SERVICE_ID');
    }
    const where: Prisma.FeatureCapabilityWhereInput = {
      isActive: true,
      ...(query.moduleGroup ? { moduleGroup: query.moduleGroup.trim() } : {}),
      ...(query.isCustom !== undefined ? { isCustom: query.isCustom === 'true' } : {}),
      ...(query.serviceId ? { serviceId: query.serviceId } : {}),
      ...(query.requiresTraining !== undefined ? { requiresTraining: query.requiresTraining === 'true' } : {}),
    };

    const items = await this.db.featureCapability.findMany({
      where,
      orderBy: [{ sortOrder: 'asc' }, { moduleGroup: 'asc' }, { code: 'asc' }],
      include: {
        service: { select: { id: true, slug: true, title: true } },
        _count: {
          select: {
            planLinks: true,
            projectLinks: { where: { isActive: true } },
            tutorialLinks: true,
          },
        },
      },
    });
    return items.map(item => ({ ...item, unitPrice: toJsonAmount(item.unitPrice) }));
  }

  async createCapability(actorId: string, raw: unknown, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'academy.manage');
    const body = asRecord(raw);
    if (typeof body.code !== 'string' || !CODE_RE.test(body.code.trim()) || body.code.length > 100) {
      throw new BadRequestException('INVALID_CAPABILITY_CODE');
    }
    if (typeof body.name !== 'string' || !body.name.trim() || body.name.length > 150) {
      throw new BadRequestException('INVALID_CAPABILITY_NAME');
    }
    const code = body.code.trim();
    const name = body.name.trim();
    const description = typeof body.description === 'string' && body.description.trim() ? body.description.trim().slice(0, 500) : null;
    const moduleGroup = typeof body.moduleGroup === 'string' && CODE_RE.test(body.moduleGroup.trim()) ? body.moduleGroup.trim().slice(0, 80) : 'core';
    const isCustom = body.isCustom === true;
    const serviceId = this.optionalUuid(body.serviceId, 'INVALID_SERVICE_ID');
    const requiresTraining = body.requiresTraining === undefined ? true : body.requiresTraining === true;
    const unitPrice = this.parseNonNegativeBigInt(body.unitPrice, 0n, 'INVALID_UNIT_PRICE');
    const currency = typeof body.currency === 'string' && /^[A-Z]{3,10}$/.test(body.currency.trim()) ? body.currency.trim() : 'IRR';
    const deliveryDaysImpact = this.parseIntRange(body.deliveryDaysImpact, 0, 0, 1000, 'INVALID_DELIVERY_DAYS_IMPACT');
    const isSelectableInCustomBuilder = body.isSelectableInCustomBuilder === undefined ? true : body.isSelectableInCustomBuilder === true;
    const isRequiredInCustomBuilder = body.isRequiredInCustomBuilder === true;
    const sortOrder = this.parseIntRange(body.sortOrder, 0, -100_000, 100_000, 'INVALID_SORT_ORDER');

    return this.db.$transaction(async tx => {
      const existing = await tx.featureCapability.findUnique({ where: { code }, select: { id: true } });
      if (existing) throw new ConflictException('CAPABILITY_CODE_EXISTS');

      if (serviceId) {
        const service = await tx.service.findFirst({ where: { id: serviceId, deletedAt: null }, select: { id: true } });
        if (!service) throw new NotFoundException('SERVICE_NOT_FOUND');
      }

      const created = await tx.featureCapability.create({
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
          isCustom,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'academy.capability.created',
          resourceType: 'FeatureCapability',
          resourceId: created.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: {
            serviceId,
            code,
            name,
            moduleGroup,
            requiresTraining,
            unitPrice: toJsonAmount(unitPrice),
            deliveryDaysImpact,
            isSelectableInCustomBuilder,
            isRequiredInCustomBuilder,
            isCustom,
          },
        },
      });
      return { ...created, unitPrice: toJsonAmount(created.unitPrice) };
    });
  }

  async updateCapability(actorId: string, capabilityId: string, raw: unknown, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'academy.manage');
    const body = asRecord(raw);

    return this.db.$transaction(async tx => {
      const current = await tx.featureCapability.findUnique({ where: { id: capabilityId } });
      if (!current) throw new NotFoundException('CAPABILITY_NOT_FOUND');

      const data: Prisma.FeatureCapabilityUncheckedUpdateInput = {};
      if (body.name !== undefined) {
        if (typeof body.name !== 'string' || !body.name.trim() || body.name.length > 150) {
          throw new BadRequestException('INVALID_CAPABILITY_NAME');
        }
        data.name = body.name.trim();
      }
      if (body.description !== undefined) {
        data.description = typeof body.description === 'string' && body.description.trim() ? body.description.trim().slice(0, 500) : null;
      }
      if (body.moduleGroup !== undefined) {
        if (typeof body.moduleGroup !== 'string' || !CODE_RE.test(body.moduleGroup.trim()) || body.moduleGroup.length > 80) {
          throw new BadRequestException('INVALID_MODULE_GROUP');
        }
        data.moduleGroup = body.moduleGroup.trim();
      }
      if (body.serviceId !== undefined) {
        const serviceId = this.optionalUuid(body.serviceId, 'INVALID_SERVICE_ID');
        if (serviceId) {
          const service = await tx.service.findFirst({ where: { id: serviceId, deletedAt: null }, select: { id: true } });
          if (!service) throw new NotFoundException('SERVICE_NOT_FOUND');
        }
        data.serviceId = serviceId;
      }
      if (body.requiresTraining !== undefined) {
        if (typeof body.requiresTraining !== 'boolean') throw new BadRequestException('INVALID_REQUIRES_TRAINING');
        data.requiresTraining = body.requiresTraining;
      }
      if (body.unitPrice !== undefined) {
        data.unitPrice = this.parseNonNegativeBigInt(body.unitPrice, 0n, 'INVALID_UNIT_PRICE');
      }
      if (body.currency !== undefined) {
        if (typeof body.currency !== 'string' || !/^[A-Z]{3,10}$/.test(body.currency.trim())) {
          throw new BadRequestException('INVALID_CURRENCY');
        }
        data.currency = body.currency.trim();
      }
      if (body.deliveryDaysImpact !== undefined) {
        data.deliveryDaysImpact = this.parseIntRange(body.deliveryDaysImpact, 0, 0, 1000, 'INVALID_DELIVERY_DAYS_IMPACT');
      }
      if (body.isSelectableInCustomBuilder !== undefined) {
        if (typeof body.isSelectableInCustomBuilder !== 'boolean') throw new BadRequestException('INVALID_IS_SELECTABLE_IN_CUSTOM_BUILDER');
        data.isSelectableInCustomBuilder = body.isSelectableInCustomBuilder;
      }
      if (body.isRequiredInCustomBuilder !== undefined) {
        if (typeof body.isRequiredInCustomBuilder !== 'boolean') throw new BadRequestException('INVALID_IS_REQUIRED_IN_CUSTOM_BUILDER');
        data.isRequiredInCustomBuilder = body.isRequiredInCustomBuilder;
      }
      if (body.sortOrder !== undefined) {
        data.sortOrder = this.parseIntRange(body.sortOrder, 0, -100_000, 100_000, 'INVALID_SORT_ORDER');
      }
      if (body.isActive !== undefined) {
        if (typeof body.isActive !== 'boolean') throw new BadRequestException('INVALID_IS_ACTIVE');
        data.isActive = body.isActive;
      }

      const updated = await tx.featureCapability.update({ where: { id: capabilityId }, data });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'academy.capability.updated',
          resourceType: 'FeatureCapability',
          resourceId: capabilityId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          oldValues: {
            name: current.name,
            requiresTraining: current.requiresTraining,
            unitPrice: toJsonAmount(current.unitPrice),
            serviceId: current.serviceId,
          },
          newValues: {
            name: updated.name,
            requiresTraining: updated.requiresTraining,
            unitPrice: toJsonAmount(updated.unitPrice),
            serviceId: updated.serviceId,
          },
        },
      });

      return { ...updated, unitPrice: toJsonAmount(updated.unitPrice) };
    });
  }

  async listPlanCapabilities(actorId: string, planId: string) {
    await this.authorization.requireSystemPermission(actorId, 'academy.manage');
    const plan = await this.db.servicePlan.findFirst({ where: { id: planId, deletedAt: null }, select: { id: true, name: true, billingType: true } });
    if (!plan) throw new NotFoundException('SERVICE_PLAN_NOT_FOUND');

    const links = await this.db.servicePlanCapability.findMany({
      where: { servicePlanId: planId },
      include: { capability: true },
      orderBy: { capability: { sortOrder: 'asc' } },
    });
    return { plan, capabilities: links.map(l => ({ ...l.capability, unitPrice: toJsonAmount(l.capability.unitPrice) })) };
  }

  async replacePlanCapabilities(actorId: string, planId: string, raw: unknown, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'academy.manage');
    const body = asRecord(raw);
    if (!Array.isArray(body.capabilityIds) || !body.capabilityIds.every(id => typeof id === 'string' && UUID_RE.test(id))) {
      throw new BadRequestException('INVALID_CAPABILITY_IDS');
    }
    const capabilityIds = [...new Set(body.capabilityIds as string[])];

    return this.db.$transaction(async tx => {
      const plan = await tx.servicePlan.findFirst({ where: { id: planId, deletedAt: null }, select: { id: true, name: true, billingType: true } });
      if (!plan) throw new NotFoundException('SERVICE_PLAN_NOT_FOUND');

      if (capabilityIds.length > 0) {
        const found = await tx.featureCapability.findMany({
          where: { id: { in: capabilityIds }, isActive: true },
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

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'academy.plan_capabilities.replaced',
          resourceType: 'ServicePlan',
          resourceId: planId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { capabilityIds },
        },
      });

      const links = await tx.servicePlanCapability.findMany({
        where: { servicePlanId: planId },
        include: { capability: true },
        orderBy: { capability: { sortOrder: 'asc' } },
      });
      return { plan, capabilities: links.map(l => ({ ...l.capability, unitPrice: toJsonAmount(l.capability.unitPrice) })) };
    });
  }

  async listProjectCapabilities(actorId: string, projectId: string) {
    await this.authorization.requireSystemPermission(actorId, 'academy.manage');
    const project = await this.db.project.findFirst({
      where: { id: projectId, deletedAt: null },
      select: { id: true, companyId: true, name: true, code: true, clientAcceptedAt: true },
    });
    if (!project) throw new NotFoundException('PROJECT_NOT_FOUND');

    const effective = await this.resolveEffectiveProjectCapabilities(projectId);
    return { project, capabilities: effective };
  }

  /**
   * Assign standard or custom capabilities to a project (especially custom/dedicated projects).
   * Supports creating custom capabilities inline and immediately returns missing-video warnings.
   */
  async grantProjectCapabilities(actorId: string, projectId: string, raw: unknown, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'academy.manage');
    const body = asRecord(raw);

    const capabilityIds: string[] = [];
    if (body.capabilityIds !== undefined) {
      if (!Array.isArray(body.capabilityIds) || !body.capabilityIds.every(id => typeof id === 'string' && UUID_RE.test(id))) {
        throw new BadRequestException('INVALID_CAPABILITY_IDS');
      }
      capabilityIds.push(...new Set(body.capabilityIds as string[]));
    }

    const customInputs: Array<{ code: string; name: string; description: string | null; notes: string | null; requiresTraining: boolean }> = [];
    if (body.customCapabilities !== undefined) {
      if (!Array.isArray(body.customCapabilities) || body.customCapabilities.length > 50) {
        throw new BadRequestException('INVALID_CUSTOM_CAPABILITIES');
      }
      for (const item of body.customCapabilities) {
        const rec = asRecord(item);
        if (typeof rec.code !== 'string' || !CODE_RE.test(rec.code.trim()) || rec.code.length > 100) {
          throw new BadRequestException('INVALID_CAPABILITY_CODE');
        }
        if (typeof rec.name !== 'string' || !rec.name.trim() || rec.name.length > 150) {
          throw new BadRequestException('INVALID_CAPABILITY_NAME');
        }
        customInputs.push({
          code: rec.code.trim(),
          name: rec.name.trim(),
          description: typeof rec.description === 'string' && rec.description.trim() ? rec.description.trim().slice(0, 500) : null,
          notes: typeof rec.notes === 'string' && rec.notes.trim() ? rec.notes.trim().slice(0, 500) : null,
          requiresTraining: rec.requiresTraining === undefined ? true : rec.requiresTraining === true,
        });
      }
    }

    if (capabilityIds.length === 0 && customInputs.length === 0) {
      throw new BadRequestException('AT_LEAST_ONE_CAPABILITY_REQUIRED');
    }

    const source: CapabilitySourceType =
      body.source === CapabilitySourceType.PLAN ? CapabilitySourceType.PLAN : CapabilitySourceType.CUSTOM;

    return this.db.$transaction(async tx => {
      const project = await tx.project.findFirst({
        where: { id: projectId, deletedAt: null },
        select: { id: true, companyId: true, name: true, code: true },
      });
      if (!project) throw new NotFoundException('PROJECT_NOT_FOUND');

      if (capabilityIds.length > 0) {
        const found = await tx.featureCapability.findMany({
          where: { id: { in: capabilityIds }, isActive: true },
          select: { id: true },
        });
        if (found.length !== capabilityIds.length) throw new NotFoundException('CAPABILITY_NOT_FOUND');
      }

      const grantedIds: string[] = [];

      for (const capabilityId of capabilityIds) {
        await tx.projectCapability.upsert({
          where: { projectId_capabilityId: { projectId, capabilityId } },
          create: {
            companyId: project.companyId,
            projectId,
            capabilityId,
            source,
            isActive: true,
            grantedById: actorId,
          },
          update: { isActive: true, source, grantedById: actorId },
        });
        grantedIds.push(capabilityId);
      }

      for (const custom of customInputs) {
        const cap = await tx.featureCapability.upsert({
          where: { code: custom.code },
          create: {
            code: custom.code,
            name: custom.name,
            description: custom.description,
            moduleGroup: 'custom',
            requiresTraining: custom.requiresTraining,
            isCustom: true,
            isActive: true,
          },
          update: { name: custom.name, requiresTraining: custom.requiresTraining, isActive: true },
        });
        await tx.projectCapability.upsert({
          where: { projectId_capabilityId: { projectId, capabilityId: cap.id } },
          create: {
            companyId: project.companyId,
            projectId,
            capabilityId: cap.id,
            source: CapabilitySourceType.CUSTOM,
            notes: custom.notes,
            isActive: true,
            grantedById: actorId,
          },
          update: { isActive: true, notes: custom.notes, grantedById: actorId },
        });
        grantedIds.push(cap.id);
      }

      // Check immediately which newly granted capabilities that REQUIRE training have NO published video tutorial
      const capabilitiesWithTutorials = await tx.featureCapability.findMany({
        where: { id: { in: grantedIds }, requiresTraining: true },
        include: {
          tutorialLinks: {
            where: { tutorial: { deletedAt: null } },
            include: {
              tutorial: {
                select: { id: true, isPublished: true, videoAssetId: true, externalVideoUrl: true },
              },
            },
          },
        },
      });

      const missingVideoWarnings = capabilitiesWithTutorials
        .filter(cap => !cap.tutorialLinks.some(l => l.tutorial.isPublished && (l.tutorial.videoAssetId || l.tutorial.externalVideoUrl)))
        .map(cap => ({
          capabilityId: cap.id,
          code: cap.code,
          name: cap.name,
          isCustom: cap.isCustom,
          actionRequired: 'RECORD_UPLOAD_AND_LINK_TRAINING_VIDEO',
        }));

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'academy.project_capabilities.granted',
          resourceType: 'Project',
          resourceId: projectId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { grantedIds, missingVideoWarningCount: missingVideoWarnings.length },
        },
      });

      return {
        projectId,
        grantedCount: grantedIds.length,
        missingVideoWarnings,
      };
    });
  }

  async syncPlanCapabilitiesToProject(actorId: string, projectId: string, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'academy.manage');
    return this.db.$transaction(async tx => {
      const project = await tx.project.findFirst({
        where: { id: projectId, deletedAt: null },
        select: { id: true, companyId: true },
      });
      if (!project) throw new NotFoundException('PROJECT_NOT_FOUND');

      const signedContracts = await tx.customerContract.findMany({
        where: { projectId, status: 'SIGNED' },
        select: { servicePlanId: true },
      });
      const planIds = [...new Set(signedContracts.map(c => c.servicePlanId))];
      if (planIds.length === 0) {
        return { projectId, syncedCount: 0 };
      }

      const planCaps = await tx.servicePlanCapability.findMany({
        where: { servicePlanId: { in: planIds } },
        select: { capabilityId: true },
      });
      const capIds = [...new Set(planCaps.map(c => c.capabilityId))];
      for (const capabilityId of capIds) {
        await tx.projectCapability.upsert({
          where: { projectId_capabilityId: { projectId, capabilityId } },
          create: {
            companyId: project.companyId,
            projectId,
            capabilityId,
            source: CapabilitySourceType.PLAN,
            isActive: true,
            grantedById: actorId,
          },
          update: { isActive: true },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'academy.project_capabilities.synced_from_plans',
          resourceType: 'Project',
          resourceId: projectId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { planIds, syncedCapabilityIds: capIds },
        },
      });

      return { projectId, syncedCount: capIds.length };
    });
  }

  // =========================================================================
  // 2. Admin Tutorials & Training Video Linking + Missing-Video Alert Dashboard
  // =========================================================================

  async listAdminTutorials(actorId: string) {
    await this.authorization.requireSystemPermission(actorId, 'academy.manage');
    const tutorials = await this.db.tutorial.findMany({
      where: { deletedAt: null },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
      include: {
        capabilities: { include: { capability: true } },
        videoAsset: { select: { id: true, originalFileName: true, detectedMimeType: true, storedSizeBytes: true } },
        attachmentAsset: { select: { id: true, originalFileName: true, detectedMimeType: true } },
      },
    });
    return tutorials.map(t => ({
      ...t,
      videoAsset: t.videoAsset ? { ...t.videoAsset, storedSizeBytes: toJsonAmount(t.videoAsset.storedSizeBytes) } : null,
      capabilities: t.capabilities.map(c => ({
        ...c,
        capability: { ...c.capability, unitPrice: toJsonAmount(c.capability.unitPrice) },
      })),
    }));
  }

  async createTutorial(actorId: string, raw: unknown, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'academy.manage');
    const body = asRecord(raw);

    if (typeof body.key !== 'string' || !CODE_RE.test(body.key.trim()) || body.key.length > 120) {
      throw new BadRequestException('INVALID_TUTORIAL_KEY');
    }
    if (typeof body.title !== 'string' || !body.title.trim() || body.title.length > 200) {
      throw new BadRequestException('INVALID_TUTORIAL_TITLE');
    }
    const contentType = body.contentType === undefined ? TutorialContentType.VIDEO : body.contentType;
    if (typeof contentType !== 'string' || !(CONTENT_TYPES as readonly string[]).includes(contentType)) {
      throw new BadRequestException('INVALID_TUTORIAL_CONTENT_TYPE');
    }
    const matchMode = body.matchMode === undefined ? TutorialMatchMode.ANY : body.matchMode;
    if (typeof matchMode !== 'string' || !(MATCH_MODES as readonly string[]).includes(matchMode)) {
      throw new BadRequestException('INVALID_TUTORIAL_MATCH_MODE');
    }

    const videoAssetId = this.optionalUuid(body.videoAssetId, 'INVALID_VIDEO_ASSET_ID');
    const attachmentAssetId = this.optionalUuid(body.attachmentAssetId, 'INVALID_ATTACHMENT_ASSET_ID');
    const externalVideoUrl = this.optionalHttpUrl(body.externalVideoUrl, 'INVALID_EXTERNAL_VIDEO_URL');
    const isPublished = body.isPublished === true;

    if (isPublished && contentType === TutorialContentType.VIDEO && !videoAssetId && !externalVideoUrl) {
      throw new BadRequestException('VIDEO_REQUIRED_TO_PUBLISH_TUTORIAL');
    }

    if (!Array.isArray(body.capabilityIds) || body.capabilityIds.length === 0 || !body.capabilityIds.every(id => typeof id === 'string' && UUID_RE.test(id))) {
      throw new BadRequestException('TUTORIAL_CAPABILITY_IDS_REQUIRED');
    }
    const capabilityIds = [...new Set(body.capabilityIds as string[])];

    const durationMinutes =
      body.durationMinutes === undefined || body.durationMinutes === null ? null : body.durationMinutes;
    if (durationMinutes !== null && (!Number.isSafeInteger(durationMinutes) || (durationMinutes as number) < 1 || (durationMinutes as number) > 1000)) {
      throw new BadRequestException('INVALID_DURATION_MINUTES');
    }

    const sortOrder = body.sortOrder === undefined ? 0 : body.sortOrder;
    if (!Number.isSafeInteger(sortOrder)) throw new BadRequestException('INVALID_SORT_ORDER');

    const key = body.key.trim();
    const title = body.title.trim();
    const summary = typeof body.summary === 'string' && body.summary.trim() ? body.summary.trim().slice(0, 500) : null;
    const bodyText = typeof body.body === 'string' ? body.body : null;
    const now = new Date();

    return this.db.$transaction(async tx => {
      const existing = await tx.tutorial.findUnique({ where: { key }, select: { id: true } });
      if (existing) throw new ConflictException('TUTORIAL_KEY_EXISTS');

      const caps = await tx.featureCapability.findMany({ where: { id: { in: capabilityIds }, isActive: true }, select: { id: true } });
      if (caps.length !== capabilityIds.length) throw new NotFoundException('CAPABILITY_NOT_FOUND');

      if (videoAssetId) {
        const asset = await tx.mediaAsset.findFirst({ where: { id: videoAssetId, deletedAt: null }, select: { id: true, mediaKind: true } });
        if (!asset) throw new NotFoundException('VIDEO_ASSET_NOT_FOUND');
        if (asset.mediaKind !== MediaKind.VIDEO) throw new BadRequestException('ASSET_MUST_BE_VIDEO');
      }
      if (attachmentAssetId) {
        const asset = await tx.mediaAsset.findFirst({ where: { id: attachmentAssetId, deletedAt: null }, select: { id: true } });
        if (!asset) throw new NotFoundException('ATTACHMENT_ASSET_NOT_FOUND');
      }

      const created = await tx.tutorial.create({
        data: {
          key,
          title,
          summary,
          body: bodyText,
          contentType: contentType as TutorialContentType,
          videoAssetId,
          externalVideoUrl,
          attachmentAssetId,
          matchMode: matchMode as TutorialMatchMode,
          durationMinutes: durationMinutes as number | null,
          sortOrder: sortOrder as number,
          isPublished,
          publishedAt: isPublished ? now : null,
          createdById: actorId,
          capabilities: {
            create: capabilityIds.map(capabilityId => ({ capabilityId })),
          },
        },
        include: {
          capabilities: { include: { capability: true } },
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'academy.tutorial.created',
          resourceType: 'Tutorial',
          resourceId: created.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { key, title, contentType, videoAssetId, isPublished, capabilityIds },
        },
      });

      return {
        ...created,
        capabilities: created.capabilities.map(c => ({
          ...c,
          capability: { ...c.capability, unitPrice: toJsonAmount(c.capability.unitPrice) },
        })),
      };
    });
  }

  async updateTutorial(actorId: string, tutorialId: string, raw: unknown, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'academy.manage');
    const body = asRecord(raw);

    return this.db.$transaction(async tx => {
      const current = await tx.tutorial.findFirst({ where: { id: tutorialId, deletedAt: null } });
      if (!current) throw new NotFoundException('TUTORIAL_NOT_FOUND');

      const data: Prisma.TutorialUpdateInput = {};
      if (body.title !== undefined) {
        if (typeof body.title !== 'string' || !body.title.trim() || body.title.length > 200) throw new BadRequestException('INVALID_TUTORIAL_TITLE');
        data.title = body.title.trim();
      }
      if (body.summary !== undefined) {
        data.summary = typeof body.summary === 'string' && body.summary.trim() ? body.summary.trim().slice(0, 500) : null;
      }
      if (body.body !== undefined) {
        data.body = typeof body.body === 'string' ? body.body : null;
      }
      if (body.videoAssetId !== undefined) {
        const videoAssetId = this.optionalUuid(body.videoAssetId, 'INVALID_VIDEO_ASSET_ID');
        if (videoAssetId) {
          const asset = await tx.mediaAsset.findFirst({ where: { id: videoAssetId, deletedAt: null }, select: { id: true, mediaKind: true } });
          if (!asset) throw new NotFoundException('VIDEO_ASSET_NOT_FOUND');
          if (asset.mediaKind !== MediaKind.VIDEO) throw new BadRequestException('ASSET_MUST_BE_VIDEO');
        }
        data.videoAsset = videoAssetId ? { connect: { id: videoAssetId } } : { disconnect: true };
      }
      if (body.externalVideoUrl !== undefined) {
        data.externalVideoUrl = this.optionalHttpUrl(body.externalVideoUrl, 'INVALID_EXTERNAL_VIDEO_URL');
      }
      if (body.attachmentAssetId !== undefined) {
        const attachmentAssetId = this.optionalUuid(body.attachmentAssetId, 'INVALID_ATTACHMENT_ASSET_ID');
        if (attachmentAssetId) {
          const asset = await tx.mediaAsset.findFirst({ where: { id: attachmentAssetId, deletedAt: null }, select: { id: true } });
          if (!asset) throw new NotFoundException('ATTACHMENT_ASSET_NOT_FOUND');
        }
        data.attachmentAsset = attachmentAssetId ? { connect: { id: attachmentAssetId } } : { disconnect: true };
      }
      if (body.matchMode !== undefined) {
        if (typeof body.matchMode !== 'string' || !(MATCH_MODES as readonly string[]).includes(body.matchMode)) {
          throw new BadRequestException('INVALID_TUTORIAL_MATCH_MODE');
        }
        data.matchMode = body.matchMode as TutorialMatchMode;
      }
      if (body.isPublished !== undefined) {
        if (typeof body.isPublished !== 'boolean') throw new BadRequestException('INVALID_IS_PUBLISHED');
        const effectiveVideoAssetId = body.videoAssetId !== undefined ? this.optionalUuid(body.videoAssetId, 'INVALID_VIDEO_ASSET_ID') : current.videoAssetId;
        const effectiveExternalUrl = body.externalVideoUrl !== undefined ? this.optionalHttpUrl(body.externalVideoUrl, 'INVALID_EXTERNAL_VIDEO_URL') : current.externalVideoUrl;
        if (body.isPublished && current.contentType === TutorialContentType.VIDEO && !effectiveVideoAssetId && !effectiveExternalUrl) {
          throw new BadRequestException('VIDEO_REQUIRED_TO_PUBLISH_TUTORIAL');
        }
        data.isPublished = body.isPublished;
        if (body.isPublished && !current.publishedAt) data.publishedAt = new Date();
      }

      if (body.capabilityIds !== undefined) {
        if (!Array.isArray(body.capabilityIds) || body.capabilityIds.length === 0 || !body.capabilityIds.every(id => typeof id === 'string' && UUID_RE.test(id))) {
          throw new BadRequestException('TUTORIAL_CAPABILITY_IDS_REQUIRED');
        }
        const capIds = [...new Set(body.capabilityIds as string[])];
        const found = await tx.featureCapability.findMany({ where: { id: { in: capIds }, isActive: true }, select: { id: true } });
        if (found.length !== capIds.length) throw new NotFoundException('CAPABILITY_NOT_FOUND');

        await tx.tutorialCapability.deleteMany({ where: { tutorialId } });
        await tx.tutorialCapability.createMany({
          data: capIds.map(capabilityId => ({ tutorialId, capabilityId })),
        });
      }

      const updated = await tx.tutorial.update({
        where: { id: tutorialId },
        data,
        include: { capabilities: { include: { capability: true } } },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'academy.tutorial.updated',
          resourceType: 'Tutorial',
          resourceId: tutorialId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { isPublished: updated.isPublished, videoAssetId: updated.videoAssetId },
        },
      });

      return {
        ...updated,
        capabilities: updated.capabilities.map(c => ({
          ...c,
          capability: { ...c.capability, unitPrice: toJsonAmount(c.capability.unitPrice) },
        })),
      };
    });
  }

  /**
   * Admin Dashboard Alert Feed: detects every standard plan capability AND every custom project capability
   * that lacks a published training video so managers know exactly what to record, upload, and attach.
   */
  async getMissingVideoAlerts(actorId: string) {
    await this.authorization.requireSystemPermission(actorId, 'academy.manage');

    const capabilities = await this.db.featureCapability.findMany({
      where: {
        isActive: true,
        requiresTraining: true,
        OR: [
          { planLinks: { some: { servicePlan: { deletedAt: null } } } },
          { projectLinks: { some: { isActive: true, project: { deletedAt: null } } } },
        ],
      },
      include: {
        planLinks: {
          where: { servicePlan: { deletedAt: null } },
          include: { servicePlan: { select: { id: true, slug: true, name: true, billingType: true, isPublished: true } } },
        },
        projectLinks: {
          where: { isActive: true, project: { deletedAt: null } },
          include: {
            project: { select: { id: true, code: true, name: true, companyId: true, clientAcceptedAt: true } },
          },
        },
        tutorialLinks: {
          where: { tutorial: { deletedAt: null } },
          include: {
            tutorial: {
              select: { id: true, key: true, title: true, isPublished: true, videoAssetId: true, externalVideoUrl: true },
            },
          },
        },
      },
      orderBy: [{ isCustom: 'desc' }, { code: 'asc' }],
    });

    const alerts: Array<{
      severity: 'CRITICAL' | 'WARNING';
      issueCode: 'NO_TUTORIAL_LINKED' | 'TUTORIAL_MISSING_VIDEO' | 'TUTORIAL_NOT_PUBLISHED';
      actionRequired: string;
      messageFa: string;
      capability: { id: string; code: string; name: string; moduleGroup: string; isCustom: boolean };
      affectedProjects: Array<{ id: string; code: string; name: string; companyId: string; clientAcceptedAt: Date | null; source: CapabilitySourceType }>;
      affectedPlans: Array<{ id: string; slug: string; name: string; billingType: string; isPublished: boolean }>;
      linkedDraftTutorials: Array<{ id: string; key: string; title: string; hasVideo: boolean; isPublished: boolean }>;
    }> = [];

    const affectedProjectIds = new Set<string>();

    for (const cap of capabilities) {
      const tutorials = cap.tutorialLinks.map(l => l.tutorial);
      const hasPublishedVideo = tutorials.some(t => t.isPublished && (Boolean(t.videoAssetId) || Boolean(t.externalVideoUrl)));
      if (hasPublishedVideo) continue;

      let issueCode: 'NO_TUTORIAL_LINKED' | 'TUTORIAL_MISSING_VIDEO' | 'TUTORIAL_NOT_PUBLISHED';
      let actionRequired: string;
      let messageFa: string;

      if (tutorials.length === 0) {
        issueCode = 'NO_TUTORIAL_LINKED';
        actionRequired = 'RECORD_UPLOAD_AND_CREATE_TUTORIAL';
        messageFa = `برای قابلیت «${cap.name}» هیچ ویدئو و آموزش متصل نشده است. مدیر باید ویدئوی آموزشی ضبط، در دسته TRAINING_MEDIA آپلود و به این قابلیت متصل کند.`;
      } else if (tutorials.some(t => Boolean(t.videoAssetId) || Boolean(t.externalVideoUrl))) {
        issueCode = 'TUTORIAL_NOT_PUBLISHED';
        actionRequired = 'PUBLISH_TUTORIAL';
        messageFa = `آموزش قابلیت «${cap.name}» دارای ویدئو است اما هنوز منتشر (Publish) نشده است.`;
      } else {
        issueCode = 'TUTORIAL_MISSING_VIDEO';
        actionRequired = 'RECORD_UPLOAD_AND_ATTACH_VIDEO';
        messageFa = `آموزش قابلیت «${cap.name}» ایجاد شده اما هنوز فایل ویدئویی به آن متصل نشده است.`;
      }

      const affectedProjects = cap.projectLinks.map(l => {
        affectedProjectIds.add(l.project.id);
        return { ...l.project, source: l.source };
      });
      const affectedPlans = cap.planLinks.map(l => l.servicePlan);
      const severity: 'CRITICAL' | 'WARNING' = affectedProjects.length > 0 ? 'CRITICAL' : 'WARNING';

      alerts.push({
        severity,
        issueCode,
        actionRequired,
        messageFa,
        capability: {
          id: cap.id,
          code: cap.code,
          name: cap.name,
          moduleGroup: cap.moduleGroup,
          isCustom: cap.isCustom,
        },
        affectedProjects,
        affectedPlans,
        linkedDraftTutorials: tutorials.map(t => ({
          id: t.id,
          key: t.key,
          title: t.title,
          hasVideo: Boolean(t.videoAssetId) || Boolean(t.externalVideoUrl),
          isPublished: t.isPublished,
        })),
      });
    }

    alerts.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === 'CRITICAL' ? -1 : 1));

    return {
      summary: {
        totalAlerts: alerts.length,
        criticalCount: alerts.filter(a => a.severity === 'CRITICAL').length,
        warningCount: alerts.filter(a => a.severity === 'WARNING').length,
        affectedProjectCount: affectedProjectIds.size,
        affectedCustomCapabilitiesCount: alerts.filter(a => a.capability.isCustom).length,
      },
      alerts,
    };
  }

  // =========================================================================
  // 3. Client Project Acceptance Sign-Off & Entitlement-Gated Customer Academy
  // =========================================================================

  async submitProjectClientAcceptance(actorId: string, projectId: string, raw: unknown = {}, requestId?: string) {
    const project = await this.db.project.findFirst({
      where: { id: projectId, deletedAt: null },
      select: { id: true, companyId: true, name: true, code: true, clientAcceptedAt: true, clientAcceptanceNote: true },
    });
    if (!project) throw new NotFoundException('PROJECT_NOT_FOUND');

    let authorized = false;
    try {
      await this.authorization.requireProjectPermission(actorId, projectId, 'project.acceptance.submit');
      authorized = true;
    } catch {
      authorized = false;
    }
    if (!authorized) {
      await this.authorization.requireCompanyPermission(actorId, project.companyId, 'projects.manage');
    }

    const body = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
    if (body.confirm !== true) {
      throw new BadRequestException('CLIENT_ACCEPTANCE_CONFIRMATION_REQUIRED');
    }
    const note = typeof body.note === 'string' && body.note.trim() ? body.note.trim().slice(0, 1000) : null;

    if (project.clientAcceptedAt) {
      return {
        projectId: project.id,
        clientAcceptedAt: project.clientAcceptedAt,
        clientAcceptanceNote: project.clientAcceptanceNote,
        alreadyAccepted: true,
      };
    }

    const now = new Date();
    const updated = await this.db.$transaction(async tx => {
      const openRevision = await tx.projectRevisionRequest.findFirst({
        where: {
          projectId,
          status: {
            in: [
              RevisionRequestStatus.REQUESTED,
              RevisionRequestStatus.PENDING_QUOTE,
              RevisionRequestStatus.AWAITING_PAYMENT,
              RevisionRequestStatus.IN_PROGRESS,
            ],
          },
        },
        select: { id: true },
      });
      if (openRevision) {
        throw new ConflictException('REVISION_OPEN_CANNOT_ACCEPT_PROJECT');
      }

      const saved = await tx.project.update({
        where: { id: projectId },
        data: {
          clientAcceptedAt: now,
          clientAcceptedById: actorId,
          clientAcceptanceNote: note,
          deliveryStage: ProjectDeliveryStage.ACCEPTED,
        },
        select: { id: true, companyId: true, deliveryStage: true, clientAcceptedAt: true, clientAcceptanceNote: true },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'project.client_accepted',
          resourceType: 'Project',
          resourceId: projectId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { clientAcceptedAt: now.toISOString(), note },
        },
      });

      await tx.outboxEvent.upsert({
        where: { dedupeKey: `project.client_accepted:${projectId}` },
        create: {
          aggregateType: 'Project',
          aggregateId: projectId,
          eventType: 'project.client_accepted',
          dedupeKey: `project.client_accepted:${projectId}`,
          payload: { projectId, companyId: project.companyId, acceptedById: actorId, acceptedAt: now.toISOString() },
        },
        update: {},
      });

      return saved;
    });

    return { ...updated, alreadyAccepted: false };
  }

  async getProjectAcademyAccessStatus(actorId: string, projectId: string) {
    const project = await this.requireProjectAcademyRead(actorId, projectId);
    const gate = await this.evaluateProjectAcademyGate(project);
    const capabilities = await this.resolveEffectiveProjectCapabilities(projectId);

    return {
      projectId: project.id,
      projectCode: project.code,
      projectName: project.name,
      clientAccepted: gate.clientAccepted,
      clientAcceptedAt: project.clientAcceptedAt,
      isSettled: gate.settlement.isSettled,
      hasFinancialObligation: gate.settlement.hasFinancialObligation,
      remainingContractAmount: toJsonAmount(gate.settlement.remainingContractAmount),
      remainingInvoiceAmount: toJsonAmount(gate.settlement.remainingInvoiceAmount),
      unpaidContractInstallments: gate.settlement.unpaidContractInstallments,
      unpaidInvoices: gate.settlement.unpaidInvoices,
      unlocked: gate.unlocked,
      lockReasons: gate.lockReasons,
      capabilities: capabilities.map(c => ({ id: c.id, code: c.code, name: c.name, isCustom: c.isCustom, source: c.source })),
    };
  }

  async listProjectTutorials(actorId: string, projectId: string) {
    const project = await this.requireProjectAcademyRead(actorId, projectId);
    await this.assertProjectAcademyUnlocked(project);

    const capabilities = await this.resolveEffectiveProjectCapabilities(projectId);
    const capIdSet = new Set(capabilities.map(c => c.id));
    if (capIdSet.size === 0) {
      return { projectId, capabilities: [], tutorials: [] };
    }

    const [publishedTutorials, progressRows] = await Promise.all([
      this.db.tutorial.findMany({
        where: {
          isPublished: true,
          deletedAt: null,
          capabilities: { some: { capabilityId: { in: [...capIdSet] } } },
        },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        include: {
          capabilities: { include: { capability: { select: { id: true, code: true, name: true, isCustom: true } } } },
        },
      }),
      this.db.tutorialProgress.findMany({
        where: { userId: actorId, projectId },
      }),
    ]);

    const progressMap = new Map(progressRows.map(p => [p.tutorialId, p]));

    const eligible = publishedTutorials
      .filter(t => matchesTutorialCapabilities(t.matchMode, t.capabilities.map(c => c.capabilityId), capIdSet))
      .map(t => {
        const progress = progressMap.get(t.id);
        return {
          id: t.id,
          key: t.key,
          title: t.title,
          summary: t.summary,
          body: t.body,
          contentType: t.contentType,
          durationMinutes: t.durationMinutes,
          sortOrder: t.sortOrder,
          hasVideo: Boolean(t.videoAssetId) || Boolean(t.externalVideoUrl),
          videoStreamUrl: t.videoAssetId ? `/api/v1/projects/${projectId}/academy/tutorials/${t.id}/video` : null,
          externalVideoUrl: t.externalVideoUrl,
          capabilities: t.capabilities.map(c => c.capability),
          progress: {
            progressPercent: progress?.progressPercent ?? 0,
            completedAt: progress?.completedAt ?? null,
            lastViewedAt: progress?.lastViewedAt ?? null,
          },
        };
      });

    return {
      projectId,
      capabilities: capabilities.map(c => ({ id: c.id, code: c.code, name: c.name, isCustom: c.isCustom, source: c.source })),
      tutorials: eligible,
    };
  }

  async recordTutorialProgress(actorId: string, projectId: string, tutorialId: string, raw: unknown) {
    const project = await this.requireProjectAcademyRead(actorId, projectId);
    await this.assertProjectAcademyUnlocked(project);

    const body = asRecord(raw);
    const progressPercent = body.progressPercent;
    if (!Number.isSafeInteger(progressPercent) || (progressPercent as number) < 0 || (progressPercent as number) > 100) {
      throw new BadRequestException('INVALID_PROGRESS_PERCENT');
    }

    await this.assertTutorialEntitledForProject(projectId, tutorialId);
    const now = new Date();
    const completedAt = (progressPercent as number) === 100 ? now : null;

    return this.db.tutorialProgress.upsert({
      where: { userId_projectId_tutorialId: { userId: actorId, projectId, tutorialId } },
      create: {
        userId: actorId,
        companyId: project.companyId,
        projectId,
        tutorialId,
        progressPercent: progressPercent as number,
        completedAt,
        lastViewedAt: now,
      },
      update: {
        progressPercent: progressPercent as number,
        lastViewedAt: now,
        ...(completedAt ? { completedAt } : {}),
      },
    });
  }

  async streamTutorialVideo(actorId: string, projectId: string, tutorialId: string) {
    const project = await this.requireProjectAcademyRead(actorId, projectId);
    await this.assertProjectAcademyUnlocked(project);
    const tutorial = await this.assertTutorialEntitledForProject(projectId, tutorialId);
    if (!tutorial.videoAssetId) {
      throw new NotFoundException('TUTORIAL_VIDEO_ASSET_NOT_ATTACHED');
    }
    return this.storage.readVerifiedAssetBuffer(tutorial.videoAssetId);
  }

  // =========================================================================
  // Internal Helpers
  // =========================================================================

  private async requireProjectAcademyRead(actorId: string, projectId: string) {
    const project = await this.db.project.findFirst({
      where: { id: projectId, deletedAt: null },
      select: { id: true, companyId: true, name: true, code: true, clientAcceptedAt: true },
    });
    if (!project) throw new NotFoundException('PROJECT_NOT_FOUND');

    try {
      await this.authorization.requireProjectPermission(actorId, projectId, 'project.academy.read');
      return project;
    } catch {
      // Fallback to company-level or staff-level academy read
    }
    try {
      await this.authorization.requireCompanyPermission(actorId, project.companyId, 'company.academy.read');
      return project;
    } catch {
      await this.authorization.requireSystemPermission(actorId, 'academy.manage');
      return project;
    }
  }

  private async evaluateProjectAcademyGate(project: { id: string; clientAcceptedAt: Date | null }) {
    const [contracts, invoices] = await Promise.all([
      this.db.customerContract.findMany({
        where: { projectId: project.id },
        select: { status: true, payments: { select: { status: true, amount: true } } },
      }),
      this.db.invoice.findMany({
        where: { projectId: project.id },
        select: { status: true, totalAmount: true, paidAmount: true },
      }),
    ]);

    const settlement = evaluateProjectSettlement(contracts, invoices);
    const clientAccepted = project.clientAcceptedAt !== null;
    const lockReasons: string[] = [];
    if (!clientAccepted) lockReasons.push('PENDING_CLIENT_ACCEPTANCE');
    if (!settlement.hasFinancialObligation) lockReasons.push('NO_SETTLED_CONTRACT_OR_INVOICE');
    else if (!settlement.isSettled) lockReasons.push('PENDING_FULL_SETTLEMENT');

    return {
      clientAccepted,
      settlement,
      unlocked: clientAccepted && settlement.isSettled,
      lockReasons,
    };
  }

  private async assertProjectAcademyUnlocked(project: { id: string; clientAcceptedAt: Date | null }) {
    const gate = await this.evaluateProjectAcademyGate(project);
    if (!gate.clientAccepted) {
      throw new ForbiddenException('TRAINING_LOCKED_PENDING_CLIENT_ACCEPTANCE');
    }
    if (!gate.settlement.isSettled) {
      throw new ForbiddenException('TRAINING_LOCKED_PENDING_FULL_SETTLEMENT');
    }
  }

  private async resolveEffectiveProjectCapabilities(projectId: string) {
    const [directLinks, signedContracts] = await Promise.all([
      this.db.projectCapability.findMany({
        where: { projectId, isActive: true, capability: { isActive: true } },
        include: { capability: true },
      }),
      this.db.customerContract.findMany({
        where: { projectId, status: 'SIGNED' },
        select: {
          servicePlan: {
            select: {
              capabilities: {
                where: { capability: { isActive: true } },
                include: { capability: true },
              },
            },
          },
        },
      }),
    ]);

    const map = new Map<
      string,
      { id: string; code: string; name: string; description: string | null; moduleGroup: string; isCustom: boolean; source: CapabilitySourceType }
    >();

    for (const contract of signedContracts) {
      for (const link of contract.servicePlan.capabilities) {
        map.set(link.capability.id, {
          id: link.capability.id,
          code: link.capability.code,
          name: link.capability.name,
          description: link.capability.description,
          moduleGroup: link.capability.moduleGroup,
          isCustom: link.capability.isCustom,
          source: CapabilitySourceType.PLAN,
        });
      }
    }

    for (const link of directLinks) {
      map.set(link.capability.id, {
        id: link.capability.id,
        code: link.capability.code,
        name: link.capability.name,
        description: link.capability.description,
        moduleGroup: link.capability.moduleGroup,
        isCustom: link.capability.isCustom,
        source: link.source,
      });
    }

    return [...map.values()].sort((a, b) => a.code.localeCompare(b.code));
  }

  private async assertTutorialEntitledForProject(projectId: string, tutorialId: string) {
    const tutorial = await this.db.tutorial.findFirst({
      where: { id: tutorialId, isPublished: true, deletedAt: null },
      include: { capabilities: { select: { capabilityId: true } } },
    });
    if (!tutorial) throw new NotFoundException('TUTORIAL_NOT_FOUND');

    const capabilities = await this.resolveEffectiveProjectCapabilities(projectId);
    const capIdSet = new Set(capabilities.map(c => c.id));
    if (!matchesTutorialCapabilities(tutorial.matchMode, tutorial.capabilities.map(c => c.capabilityId), capIdSet)) {
      throw new ForbiddenException('TUTORIAL_NOT_INCLUDED_IN_PROJECT_CAPABILITIES');
    }
    return tutorial;
  }

  private optionalUuid(value: unknown, code: string): string | null {
    if (value === undefined || value === null || value === '') return null;
    if (typeof value !== 'string' || !UUID_RE.test(value)) throw new BadRequestException(code);
    return value;
  }

  private optionalHttpUrl(value: unknown, code: string): string | null {
    if (value === undefined || value === null || value === '') return null;
    if (typeof value !== 'string' || !/^https?:\/\//i.test(value.trim()) || value.trim().length > 2048) {
      throw new BadRequestException(code);
    }
    return value.trim();
  }

  private parseNonNegativeBigInt(value: unknown, fallback: bigint, code: string): bigint {
    if (value === undefined || value === null) return fallback;
    if (typeof value === 'bigint') {
      if (value < 0n) throw new BadRequestException(code);
      return value;
    }
    if (typeof value === 'number') {
      if (!Number.isSafeInteger(value) || value < 0) throw new BadRequestException(code);
      return BigInt(value);
    }
    if (typeof value === 'string' && /^\d+$/.test(value.trim())) {
      return BigInt(value.trim());
    }
    throw new BadRequestException(code);
  }

  private parseIntRange(value: unknown, fallback: number, min: number, max: number, code: string): number {
    if (value === undefined || value === null) return fallback;
    if (!Number.isSafeInteger(value) || (value as number) < min || (value as number) > max) {
      throw new BadRequestException(code);
    }
    return value as number;
  }
}
