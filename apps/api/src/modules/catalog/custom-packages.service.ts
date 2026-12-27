import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import type { Prisma } from '../../generated/prisma/client.js';
import {
  AuditSource,
  AuditStatus,
  CapabilitySourceType,
  CustomerType,
  CustomPackageOrigin,
  CustomPackageStatus,
  InvoiceStatus,
} from '../../generated/prisma/enums.js';
import { toBigIntAmount, toJsonAmount } from '../../common/utils/money.util.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuthorizationService } from '../authorization/authorization.service.js';
import { calculateContractTax } from '../contracts/contract-settings.service.js';
import { validateMilestonesInput, type PlanMilestoneInput } from './services.catalog.service.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CODE_RE = /^[a-z0-9]+(?:[._-][a-z0-9]+)*$/;
const COMPANY_OWNER_PERMISSIONS = [
  'company.members.read',
  'company.members.manage',
  'company.contracts.read',
  'company.contracts.manage',
  'company.billing.read',
  'company.wallet.pay',
  'company.billing.pay',
  'company.billing_profile.read',
  'company.billing_profile.manage',
  'company.forms.read',
  'company.forms.submit',
  'company.assets.upload',
  'company.assets.read',
  'company.academy.read',
  'projects.read',
  'projects.manage',
  'projects.members.manage',
  'sites.read',
  'sites.manage',
];
const PROJECT_OWNER_PERMISSIONS = [
  'project.read',
  'project.members.manage',
  'project.contracts.manage',
  'project.sites.read',
  'project.sites.manage',
  'project.forms.read',
  'project.forms.submit',
  'project.academy.read',
  'project.acceptance.submit',
  'project.revisions.request',
];

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new BadRequestException('INVALID_REQUEST_BODY');
  }
  return value as Record<string, unknown>;
}

function normalizeIranPhone(raw: unknown): string {
  if (typeof raw !== 'string') throw new BadRequestException('INVALID_PHONE');
  const trimmed = raw.trim().replace(/[\s-]/g, '');
  let normalized = trimmed;
  if (normalized.startsWith('+98')) normalized = `0${normalized.slice(3)}`;
  else if (normalized.startsWith('0098')) normalized = `0${normalized.slice(4)}`;
  else if (normalized.startsWith('98') && normalized.length === 12) normalized = `0${normalized.slice(2)}`;
  if (!/^09\d{9}$/.test(normalized)) throw new BadRequestException('INVALID_PHONE');
  return normalized;
}

function parseNonNegativeBigInt(value: unknown, fallback: bigint, code: string): bigint {
  if (value === undefined || value === null) return fallback;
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

function generateDocumentNo(prefix: string): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${datePart}-${rand}`;
}

export function allocateMilestoneAmounts(totalAmount: bigint, milestones: PlanMilestoneInput[]) {
  let remaining = totalAmount;
  return milestones.map((milestone, index) => {
    const amount =
      index === milestones.length - 1
        ? remaining
        : (totalAmount * BigInt(milestone.percentage)) / 100n;
    remaining -= amount;
    return {
      code: milestone.code,
      title: milestone.title,
      description: milestone.description,
      percentage: milestone.percentage,
      sortOrder: milestone.sortOrder,
      amount: toJsonAmount(amount) ?? 0,
      amountBigInt: amount,
    };
  });
}

@Injectable()
export class CustomPackagesService {
  constructor(
    private readonly db: PrismaService,
    private readonly access: AuthorizationService,
  ) {}

  // =========================================================================
  // 1. Public Builder Metadata & Interactive Price Estimator
  // =========================================================================

  async getPublicServiceBuilder(serviceId: string) {
    const service = await this.db.service.findFirst({
      where: { id: serviceId, isPublished: true, deletedAt: null },
      select: {
        id: true,
        slug: true,
        title: true,
        summary: true,
        categories: {
          where: { isPublished: true, deletedAt: null },
          orderBy: [{ sortOrder: 'asc' }, { title: 'asc' }],
          select: { id: true, slug: true, title: true, description: true, sortOrder: true },
        },
        capabilities: {
          where: { isActive: true, OR: [{ isSelectableInCustomBuilder: true }, { isRequiredInCustomBuilder: true }] },
          orderBy: [{ sortOrder: 'asc' }, { code: 'asc' }],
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
            isSelectableInCustomBuilder: true,
            isRequiredInCustomBuilder: true,
            sortOrder: true,
          },
        },
      },
    });
    if (!service) throw new NotFoundException('SERVICE_NOT_FOUND');

    return {
      service: { id: service.id, slug: service.slug, title: service.title, summary: service.summary },
      categories: service.categories,
      capabilities: service.capabilities.map(cap => ({
        ...cap,
        unitPrice: toJsonAmount(cap.unitPrice),
      })),
    };
  }

  async estimateCustomPackage(serviceId: string, raw: unknown) {
    const body = asRecord(raw);
    const service = await this.db.service.findFirst({
      where: { id: serviceId, isPublished: true, deletedAt: null },
      select: { id: true, slug: true, title: true },
    });
    if (!service) throw new NotFoundException('SERVICE_NOT_FOUND');

    let categoryId: string | null = null;
    if (body.categoryId !== undefined && body.categoryId !== null && body.categoryId !== '') {
      if (typeof body.categoryId !== 'string' || !UUID_RE.test(body.categoryId)) {
        throw new BadRequestException('INVALID_CATEGORY_ID');
      }
      const cat = await this.db.serviceCategory.findFirst({
        where: { id: body.categoryId, serviceId, isPublished: true, deletedAt: null },
        select: { id: true },
      });
      if (!cat) throw new NotFoundException('SERVICE_CATEGORY_NOT_FOUND');
      categoryId = cat.id;
    }

    if (!Array.isArray(body.capabilityIds) || !body.capabilityIds.every(id => typeof id === 'string' && UUID_RE.test(id))) {
      throw new BadRequestException('INVALID_CAPABILITY_IDS');
    }
    const requestedIds = [...new Set(body.capabilityIds as string[])];

    const serviceCapabilities = await this.db.featureCapability.findMany({
      where: { serviceId, isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { code: 'asc' }],
    });
    const byId = new Map(serviceCapabilities.map(c => [c.id, c]));

    const selectedSet = new Set<string>();
    for (const id of requestedIds) {
      const cap = byId.get(id);
      if (!cap) throw new NotFoundException('CAPABILITY_NOT_FOUND');
      if (!cap.isSelectableInCustomBuilder && !cap.isRequiredInCustomBuilder) {
        throw new BadRequestException('CAPABILITY_NOT_SELECTABLE_IN_BUILDER');
      }
      selectedSet.add(id);
    }

    const autoIncludedIds = new Set<string>();
    for (const cap of serviceCapabilities) {
      if (cap.isRequiredInCustomBuilder && !selectedSet.has(cap.id)) {
        selectedSet.add(cap.id);
        autoIncludedIds.add(cap.id);
      }
    }

    if (selectedSet.size === 0) {
      throw new BadRequestException('AT_LEAST_ONE_CAPABILITY_REQUIRED');
    }

    const items = serviceCapabilities
      .filter(cap => selectedSet.has(cap.id))
      .map(cap => ({
        capabilityId: cap.id,
        code: cap.code,
        title: cap.name,
        unitPrice: toJsonAmount(cap.unitPrice) ?? 0,
        unitPriceBigInt: cap.unitPrice,
        requiresTraining: cap.requiresTraining,
        deliveryDaysImpact: cap.deliveryDaysImpact,
        autoIncluded: autoIncludedIds.has(cap.id),
      }));

    const subtotal = items.reduce((sum, item) => sum + item.unitPriceBigInt, 0n);
    const estimatedDeliveryDays = items.reduce((sum, item) => sum + item.deliveryDaysImpact, 0);

    const customerType =
      body.customerType === CustomerType.ORGANIZATION ? CustomerType.ORGANIZATION : CustomerType.INDIVIDUAL;
    const explicitTax =
      typeof body.requiresOfficialTaxInvoice === 'boolean' ? body.requiresOfficialTaxInvoice : undefined;

    const profile = await this.db.contractSettingsProfile.findUnique({
      where: { profileType: customerType },
      select: { officialTaxInvoiceEnabled: true, defaultTaxRateBps: true },
    });
    const tax = calculateContractTax(
      subtotal,
      customerType,
      explicitTax,
      profile ?? { officialTaxInvoiceEnabled: false, defaultTaxRateBps: 0 },
    );

    return {
      service,
      categoryId,
      currency: 'IRR',
      subtotalAmount: toJsonAmount(tax.subtotalAmount),
      requiresOfficialTaxInvoice: tax.requiresOfficialTaxInvoice,
      taxRateBps: tax.taxRateBps,
      taxAmount: toJsonAmount(tax.taxAmount),
      totalAmount: toJsonAmount(tax.totalAmount),
      estimatedDeliveryDays,
      items: items.map(({ unitPriceBigInt: _ignored, ...rest }) => rest),
    };
  }

  // =========================================================================
  // 2. Customer Self-Service Custom Package Submission & Viewing
  // =========================================================================

  async createCustomerPackage(actorId: string, raw: unknown, requestId?: string) {
    const body = asRecord(raw);
    if (typeof body.serviceId !== 'string' || !UUID_RE.test(body.serviceId)) {
      throw new BadRequestException('INVALID_SERVICE_ID');
    }
    const estimate = await this.estimateCustomPackage(body.serviceId, body);

    const companyId = this.optionalUuid(body.companyId, 'INVALID_COMPANY_ID');
    const projectId = this.optionalUuid(body.projectId, 'INVALID_PROJECT_ID');
    if (companyId) {
      await this.access.requireCompanyPermission(actorId, companyId, 'company.contracts.read');
    }
    if (projectId) {
      await this.access.requireProjectPermission(actorId, projectId, 'project.read');
    }

    const user = await this.db.user.findUnique({
      where: { id: actorId },
      select: { id: true, firstName: true, lastName: true, phone: true, email: true },
    });
    if (!user) throw new NotFoundException('USER_NOT_FOUND');

    const title =
      typeof body.title === 'string' && body.title.trim()
        ? body.title.trim().slice(0, 200)
        : `پکیج اختصاصی ${estimate.service.title}`;
    const notes = typeof body.notes === 'string' && body.notes.trim() ? body.notes.trim().slice(0, 3000) : null;
    const customerName = [user.firstName, user.lastName].filter(Boolean).join(' ').trim() || null;

    const created = await this.db.$transaction(async tx => {
      const pkg = await tx.customPackage.create({
        data: {
          packageNo: generateDocumentNo('PKG'),
          serviceId: body.serviceId as string,
          categoryId: estimate.categoryId,
          companyId,
          projectId,
          customerUserId: actorId,
          origin: CustomPackageOrigin.CUSTOMER_BUILDER,
          status: CustomPackageStatus.PENDING_ADMIN_SETUP,
          title,
          notes,
          customerName,
          customerPhone: user.phone,
          customerEmail: user.email,
          subtotalAmount: toBigIntAmount(estimate.subtotalAmount) ?? 0n,
          discountAmount: 0n,
          requiresOfficialTaxInvoice: estimate.requiresOfficialTaxInvoice,
          taxRateBps: estimate.taxRateBps,
          taxAmount: toBigIntAmount(estimate.taxAmount) ?? 0n,
          totalAmount: toBigIntAmount(estimate.totalAmount) ?? 0n,
          currency: estimate.currency,
          estimatedDeliveryDays: estimate.estimatedDeliveryDays || null,
          createdById: actorId,
          items: {
            create: estimate.items.map((item, idx) => ({
              capabilityId: item.capabilityId,
              code: item.code,
              title: item.title,
              unitPrice: toBigIntAmount(item.unitPrice) ?? 0n,
              quantity: 1,
              lineTotal: toBigIntAmount(item.unitPrice) ?? 0n,
              requiresTraining: item.requiresTraining,
              deliveryDaysImpact: item.deliveryDaysImpact,
              sortOrder: idx + 1,
            })),
          },
        },
        include: CUSTOM_PACKAGE_INCLUDE,
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'catalog.custom_package.created_by_customer',
          resourceType: 'CustomPackage',
          resourceId: pkg.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: {
            packageNo: pkg.packageNo,
            serviceId: pkg.serviceId,
            itemCount: pkg.items.length,
            totalAmount: toJsonAmount(pkg.totalAmount),
          },
        },
      });

      return pkg;
    });

    return this.serializePackage(created);
  }

  async listCustomerPackages(actorId: string) {
    const memberships = await this.db.companyMember.findMany({
      where: { userId: actorId, isActive: true },
      select: { companyId: true },
    });
    const companyIds = memberships.map(m => m.companyId);

    const packages = await this.db.customPackage.findMany({
      where: {
        OR: [
          { customerUserId: actorId },
          ...(companyIds.length > 0 ? [{ companyId: { in: companyIds } }] : []),
        ],
      },
      orderBy: { createdAt: 'desc' },
      include: CUSTOM_PACKAGE_INCLUDE,
    });
    return packages.map(pkg => this.serializePackage(pkg));
  }

  async getCustomerPackage(actorId: string, packageId: string) {
    const pkg = await this.db.customPackage.findUnique({
      where: { id: packageId },
      include: CUSTOM_PACKAGE_INCLUDE,
    });
    if (!pkg) throw new NotFoundException('CUSTOM_PACKAGE_NOT_FOUND');

    const isOwner = pkg.customerUserId === actorId;
    if (!isOwner) {
      let allowed = false;
      if (pkg.companyId) {
        try {
          await this.access.requireCompanyPermission(actorId, pkg.companyId, 'company.contracts.read');
          allowed = true;
        } catch {
          allowed = false;
        }
      }
      if (!allowed) {
        try {
          await this.access.requireSystemPermission(actorId, 'catalog.manage');
          allowed = true;
        } catch {
          allowed = false;
        }
      }
      if (!allowed) throw new ForbiddenException('CUSTOM_PACKAGE_ACCESS_DENIED');
    }

    return this.serializePackage(pkg);
  }

  // =========================================================================
  // 3. Admin Management, Configuration & Full Assisted Provisioning
  // =========================================================================

  async listAdminPackages(
    actorId: string,
    query: { status?: string; origin?: string; serviceId?: string },
  ) {
    await this.access.requireSystemPermission(actorId, 'catalog.manage');
    const where: Prisma.CustomPackageWhereInput = {
      ...(query.status ? { status: query.status as CustomPackageStatus } : {}),
      ...(query.origin ? { origin: query.origin as CustomPackageOrigin } : {}),
      ...(query.serviceId && UUID_RE.test(query.serviceId) ? { serviceId: query.serviceId } : {}),
    };
    const packages = await this.db.customPackage.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: CUSTOM_PACKAGE_INCLUDE,
    });
    return packages.map(pkg => this.serializePackage(pkg));
  }

  /**
   * Admin-assisted creation for custom / contact-us plans:
   * - Finds or creates the customer account by phone (plus Company + Project if not supplied)
   * - Selects service capabilities + optional ad-hoc custom capabilities
   * - Sets payment milestones (must sum to 100%)
   * - Optionally finalizes the CustomerContract + PaymentInstallments + ProjectCapabilities + Official Invoice
   */
  async adminProvisionCustomPackage(actorId: string, raw: unknown, requestId?: string) {
    await this.access.requireSystemPermission(actorId, 'catalog.manage');
    const body = asRecord(raw);

    if (typeof body.serviceId !== 'string' || !UUID_RE.test(body.serviceId)) {
      throw new BadRequestException('INVALID_SERVICE_ID');
    }
    const serviceId = body.serviceId;
    const categoryId = this.optionalUuid(body.categoryId, 'INVALID_CATEGORY_ID');
    const title = typeof body.title === 'string' && body.title.trim() ? body.title.trim().slice(0, 200) : null;
    if (!title) throw new BadRequestException('INVALID_PACKAGE_TITLE');

    const notes = typeof body.notes === 'string' && body.notes.trim() ? body.notes.trim().slice(0, 5000) : null;
    const discountAmount = parseNonNegativeBigInt(body.discountAmount, 0n, 'INVALID_DISCOUNT_AMOUNT');
    const deliveryDaysOverride =
      body.deliveryDays === undefined || body.deliveryDays === null
        ? null
        : Number.isSafeInteger(body.deliveryDays) && (body.deliveryDays as number) >= 1
          ? (body.deliveryDays as number)
          : (() => { throw new BadRequestException('INVALID_DELIVERY_DAYS'); })();
    const revisions =
      body.revisions === undefined || body.revisions === null
        ? 1
        : Number.isSafeInteger(body.revisions) && (body.revisions as number) >= 0
          ? (body.revisions as number)
          : (() => { throw new BadRequestException('INVALID_REVISIONS'); })();

    const milestones = body.milestones !== undefined ? validateMilestonesInput(body.milestones) : [];
    const finalizeContract = body.finalizeContract === undefined ? milestones.length > 0 : body.finalizeContract === true;
    const createInvoice = body.createInvoice === true;
    const issueInvoice = body.issueInvoice === undefined ? true : body.issueInvoice === true;
    const contractTitle = typeof body.contractTitle === 'string' && body.contractTitle.trim() ? body.contractTitle.trim().slice(0, 200) : `قرارداد ${title}`;
    const contractBody = typeof body.contractBody === 'string' && body.contractBody.trim() ? body.contractBody.trim() : null;
    const locale = typeof body.locale === 'string' && /^[a-z]{2}(?:-[A-Z]{2})?$/.test(body.locale.trim()) ? body.locale.trim() : 'fa';

    if (finalizeContract && milestones.length === 0) {
      throw new BadRequestException('PAYMENT_MILESTONES_REQUIRED_TO_FINALIZE');
    }

    const capabilityIds = this.parseCapabilityIds(body.capabilityIds);
    const priceOverrides = this.parsePriceOverrides(body.capabilityPriceOverrides);
    const customCaps = this.parseCustomCapabilities(body.customCapabilities);

    if (capabilityIds.length === 0 && customCaps.length === 0) {
      throw new BadRequestException('AT_LEAST_ONE_CAPABILITY_REQUIRED');
    }

    const customerType =
      body.customerType === CustomerType.ORGANIZATION ? CustomerType.ORGANIZATION : CustomerType.INDIVIDUAL;
    const explicitTax =
      typeof body.requiresOfficialTaxInvoice === 'boolean' ? body.requiresOfficialTaxInvoice : undefined;

    return this.db.$transaction(async tx => {
      const service = await tx.service.findFirst({ where: { id: serviceId, deletedAt: null }, select: { id: true, title: true, slug: true } });
      if (!service) throw new NotFoundException('SERVICE_NOT_FOUND');

      if (categoryId) {
        const cat = await tx.serviceCategory.findFirst({ where: { id: categoryId, serviceId, deletedAt: null }, select: { id: true } });
        if (!cat) throw new NotFoundException('SERVICE_CATEGORY_NOT_FOUND');
      }

      // 1. Resolve or create customer User + Company + Project
      const provisioned = await this.ensureCustomerWorkspace(tx, actorId, {
        customerUserId: this.optionalUuid(body.customerUserId, 'INVALID_CUSTOMER_USER_ID'),
        customerPhone: body.customerPhone !== undefined ? normalizeIranPhone(body.customerPhone) : null,
        customerName: typeof body.customerName === 'string' && body.customerName.trim() ? body.customerName.trim().slice(0, 150) : null,
        customerEmail: typeof body.customerEmail === 'string' && body.customerEmail.trim() ? body.customerEmail.trim().slice(0, 254) : null,
        companyId: this.optionalUuid(body.companyId, 'INVALID_COMPANY_ID'),
        companyName: typeof body.companyName === 'string' && body.companyName.trim() ? body.companyName.trim().slice(0, 200) : null,
        customerType,
        projectId: this.optionalUuid(body.projectId, 'INVALID_PROJECT_ID'),
        projectName: typeof body.projectName === 'string' && body.projectName.trim() ? body.projectName.trim().slice(0, 150) : title.slice(0, 150),
        projectCode: typeof body.projectCode === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(body.projectCode.trim()) ? body.projectCode.trim() : null,
      });

      // 2. Resolve capabilities & create custom capabilities
      const resolvedItems: Array<{
        capabilityId: string;
        code: string;
        title: string;
        unitPrice: bigint;
        requiresTraining: boolean;
        deliveryDaysImpact: number;
      }> = [];

      if (capabilityIds.length > 0) {
        const found = await tx.featureCapability.findMany({
          where: { id: { in: capabilityIds }, isActive: true },
          orderBy: [{ sortOrder: 'asc' }, { code: 'asc' }],
        });
        if (found.length !== capabilityIds.length) throw new NotFoundException('CAPABILITY_NOT_FOUND');
        for (const cap of found) {
          const override = priceOverrides.get(cap.id);
          resolvedItems.push({
            capabilityId: cap.id,
            code: cap.code,
            title: cap.name,
            unitPrice: override ?? cap.unitPrice,
            requiresTraining: cap.requiresTraining,
            deliveryDaysImpact: cap.deliveryDaysImpact,
          });
        }
      }

      for (const custom of customCaps) {
        const code = custom.code ?? `custom-${randomBytes(4).toString('hex')}`;
        const cap = await tx.featureCapability.upsert({
          where: { code },
          create: {
            serviceId,
            code,
            name: custom.title,
            description: custom.description,
            moduleGroup: 'custom',
            requiresTraining: custom.requiresTraining,
            unitPrice: custom.unitPrice,
            deliveryDaysImpact: custom.deliveryDaysImpact,
            isSelectableInCustomBuilder: false,
            isCustom: true,
            isActive: true,
          },
          update: {
            name: custom.title,
            requiresTraining: custom.requiresTraining,
            unitPrice: custom.unitPrice,
            isActive: true,
          },
        });
        resolvedItems.push({
          capabilityId: cap.id,
          code: cap.code,
          title: cap.name,
          unitPrice: custom.unitPrice,
          requiresTraining: custom.requiresTraining,
          deliveryDaysImpact: custom.deliveryDaysImpact,
        });
      }

      const subtotal = resolvedItems.reduce((sum, item) => sum + item.unitPrice, 0n);
      if (discountAmount > subtotal) throw new BadRequestException('DISCOUNT_EXCEEDS_SUBTOTAL');
      const netAmount = subtotal - discountAmount;
      const estimatedDeliveryDays =
        deliveryDaysOverride ?? (resolvedItems.reduce((sum, item) => sum + item.deliveryDaysImpact, 0) || 30);

      const sellerProfile = await tx.contractSettingsProfile.findUnique({
        where: { profileType: customerType },
        include: {
          signatureAsset: { select: { storedSha256: true } },
          stampAsset: { select: { storedSha256: true } },
          logoAsset: { select: { storedSha256: true } },
        },
      });
      const tax = calculateContractTax(
        netAmount,
        customerType,
        explicitTax,
        sellerProfile ?? { officialTaxInvoiceEnabled: false, defaultTaxRateBps: 0 },
      );

      const pkg = await tx.customPackage.create({
        data: {
          packageNo: generateDocumentNo('PKG'),
          serviceId,
          categoryId,
          companyId: provisioned.company.id,
          projectId: provisioned.project.id,
          customerUserId: provisioned.user.id,
          origin: CustomPackageOrigin.ADMIN_ASSISTED,
          status: finalizeContract ? CustomPackageStatus.CONTRACT_CREATED : CustomPackageStatus.READY_FOR_CUSTOMER,
          title,
          notes,
          customerName: provisioned.customerName,
          customerPhone: provisioned.user.phone,
          customerEmail: provisioned.user.email,
          subtotalAmount: subtotal,
          discountAmount,
          requiresOfficialTaxInvoice: tax.requiresOfficialTaxInvoice,
          taxRateBps: tax.taxRateBps,
          taxAmount: tax.taxAmount,
          totalAmount: tax.totalAmount,
          currency: 'IRR',
          estimatedDeliveryDays,
          revisions,
          milestones: milestones as unknown as Prisma.InputJsonValue,
          createdById: actorId,
          configuredById: actorId,
          items: {
            create: resolvedItems.map((item, idx) => ({
              capabilityId: item.capabilityId,
              code: item.code,
              title: item.title,
              unitPrice: item.unitPrice,
              quantity: 1,
              lineTotal: item.unitPrice,
              requiresTraining: item.requiresTraining,
              deliveryDaysImpact: item.deliveryDaysImpact,
              sortOrder: idx + 1,
            })),
          },
        },
      });

      const finalized = finalizeContract
        ? await this.finalizeInsideTx(tx, actorId, {
            pkgId: pkg.id,
            serviceId,
            categoryId,
            companyId: provisioned.company.id,
            projectId: provisioned.project.id,
            customerUserId: provisioned.user.id,
            customerName: provisioned.customerName ?? provisioned.user.phone,
            customerPhone: provisioned.user.phone,
            customerEmail: provisioned.user.email,
            title,
            contractTitle,
            contractBody,
            locale,
            subtotalAmount: subtotal,
            discountAmount,
            netAmount,
            taxRateBps: tax.taxRateBps,
            taxAmount: tax.taxAmount,
            totalAmount: tax.totalAmount,
            requiresOfficialTaxInvoice: tax.requiresOfficialTaxInvoice,
            customerType,
            sellerProfile,
            deliveryDays: estimatedDeliveryDays,
            revisions,
            milestones,
            items: resolvedItems,
            createInvoice,
            issueInvoice,
          })
        : { contract: null, invoice: null, missingVideoWarnings: [] };

      const fullPkg = await tx.customPackage.findUniqueOrThrow({
        where: { id: pkg.id },
        include: CUSTOM_PACKAGE_INCLUDE,
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'catalog.custom_package.admin_provisioned',
          resourceType: 'CustomPackage',
          resourceId: pkg.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: {
            packageNo: pkg.packageNo,
            customerUserId: provisioned.user.id,
            customerAccountCreated: provisioned.userCreated,
            companyId: provisioned.company.id,
            projectId: provisioned.project.id,
            contractId: finalized.contract?.id ?? null,
            invoiceId: finalized.invoice?.id ?? null,
            totalAmount: toJsonAmount(tax.totalAmount),
          },
        },
      });

      return {
        customPackage: this.serializePackage(fullPkg),
        customerAccount: {
          userId: provisioned.user.id,
          phone: provisioned.user.phone,
          created: provisioned.userCreated,
        },
        company: { id: provisioned.company.id, name: provisioned.company.name },
        project: { id: provisioned.project.id, name: provisioned.project.name, code: provisioned.project.code },
        contract: finalized.contract
          ? {
              id: finalized.contract.id,
              contractNo: finalized.contract.contractNo,
              status: finalized.contract.status,
              totalAmount: toJsonAmount(finalized.contract.totalAmount),
            }
          : null,
        invoice: finalized.invoice
          ? {
              id: finalized.invoice.id,
              invoiceNo: finalized.invoice.invoiceNo,
              status: finalized.invoice.status,
              totalAmount: toJsonAmount(finalized.invoice.totalAmount),
            }
          : null,
        missingVideoWarnings: finalized.missingVideoWarnings,
      };
    });
  }

  async configureAdminPackage(actorId: string, packageId: string, raw: unknown, requestId?: string) {
    await this.access.requireSystemPermission(actorId, 'catalog.manage');
    const body = asRecord(raw);

    return this.db.$transaction(async tx => {
      const existing = await tx.customPackage.findUnique({
        where: { id: packageId },
        include: { items: { orderBy: { sortOrder: 'asc' } } },
      });
      if (!existing) throw new NotFoundException('CUSTOM_PACKAGE_NOT_FOUND');
      if (existing.status === CustomPackageStatus.CONTRACT_CREATED || existing.status === CustomPackageStatus.CANCELLED) {
        throw new ConflictException('CUSTOM_PACKAGE_NOT_EDITABLE');
      }

      const milestones =
        body.milestones !== undefined
          ? validateMilestonesInput(body.milestones)
          : (Array.isArray(existing.milestones) ? (existing.milestones as unknown as PlanMilestoneInput[]) : []);

      let subtotal = existing.subtotalAmount;
      let deliveryDays = existing.estimatedDeliveryDays;

      if (body.capabilityIds !== undefined || body.customCapabilities !== undefined) {
        const capIds = this.parseCapabilityIds(body.capabilityIds);
        const overrides = this.parsePriceOverrides(body.capabilityPriceOverrides);
        const customCaps = this.parseCustomCapabilities(body.customCapabilities);

        const nextItems: Array<{
          capabilityId: string;
          code: string;
          title: string;
          unitPrice: bigint;
          requiresTraining: boolean;
          deliveryDaysImpact: number;
        }> = [];

        if (capIds.length > 0) {
          const found = await tx.featureCapability.findMany({ where: { id: { in: capIds }, isActive: true } });
          if (found.length !== capIds.length) throw new NotFoundException('CAPABILITY_NOT_FOUND');
          for (const cap of found) {
            nextItems.push({
              capabilityId: cap.id,
              code: cap.code,
              title: cap.name,
              unitPrice: overrides.get(cap.id) ?? cap.unitPrice,
              requiresTraining: cap.requiresTraining,
              deliveryDaysImpact: cap.deliveryDaysImpact,
            });
          }
        }

        for (const custom of customCaps) {
          const code = custom.code ?? `custom-${randomBytes(4).toString('hex')}`;
          const cap = await tx.featureCapability.upsert({
            where: { code },
            create: {
              serviceId: existing.serviceId,
              code,
              name: custom.title,
              description: custom.description,
              moduleGroup: 'custom',
              requiresTraining: custom.requiresTraining,
              unitPrice: custom.unitPrice,
              deliveryDaysImpact: custom.deliveryDaysImpact,
              isSelectableInCustomBuilder: false,
              isCustom: true,
              isActive: true,
            },
            update: { name: custom.title, requiresTraining: custom.requiresTraining, unitPrice: custom.unitPrice, isActive: true },
          });
          nextItems.push({
            capabilityId: cap.id,
            code: cap.code,
            title: cap.name,
            unitPrice: custom.unitPrice,
            requiresTraining: custom.requiresTraining,
            deliveryDaysImpact: custom.deliveryDaysImpact,
          });
        }

        if (nextItems.length === 0) throw new BadRequestException('AT_LEAST_ONE_CAPABILITY_REQUIRED');

        await tx.customPackageItem.deleteMany({ where: { customPackageId: packageId } });
        await tx.customPackageItem.createMany({
          data: nextItems.map((item, idx) => ({
            customPackageId: packageId,
            capabilityId: item.capabilityId,
            code: item.code,
            title: item.title,
            unitPrice: item.unitPrice,
            quantity: 1,
            lineTotal: item.unitPrice,
            requiresTraining: item.requiresTraining,
            deliveryDaysImpact: item.deliveryDaysImpact,
            sortOrder: idx + 1,
          })),
        });

        subtotal = nextItems.reduce((sum, i) => sum + i.unitPrice, 0n);
        deliveryDays = nextItems.reduce((sum, i) => sum + i.deliveryDaysImpact, 0) || deliveryDays;
      }

      const discountAmount =
        body.discountAmount !== undefined
          ? parseNonNegativeBigInt(body.discountAmount, 0n, 'INVALID_DISCOUNT_AMOUNT')
          : existing.discountAmount;
      if (discountAmount > subtotal) throw new BadRequestException('DISCOUNT_EXCEEDS_SUBTOTAL');
      const netAmount = subtotal - discountAmount;

      const customerType =
        body.customerType === CustomerType.ORGANIZATION ? CustomerType.ORGANIZATION : CustomerType.INDIVIDUAL;
      const explicitTax =
        typeof body.requiresOfficialTaxInvoice === 'boolean'
          ? body.requiresOfficialTaxInvoice
          : existing.requiresOfficialTaxInvoice;
      const sellerProfile = await tx.contractSettingsProfile.findUnique({
        where: { profileType: customerType },
        select: { officialTaxInvoiceEnabled: true, defaultTaxRateBps: true },
      });
      const tax = calculateContractTax(
        netAmount,
        customerType,
        explicitTax,
        sellerProfile ?? { officialTaxInvoiceEnabled: false, defaultTaxRateBps: 0 },
      );

      if (body.deliveryDays !== undefined && body.deliveryDays !== null) {
        if (!Number.isSafeInteger(body.deliveryDays) || (body.deliveryDays as number) < 1) {
          throw new BadRequestException('INVALID_DELIVERY_DAYS');
        }
        deliveryDays = body.deliveryDays as number;
      }
      const revisions =
        body.revisions !== undefined && body.revisions !== null
          ? Number.isSafeInteger(body.revisions) && (body.revisions as number) >= 0
            ? (body.revisions as number)
            : (() => { throw new BadRequestException('INVALID_REVISIONS'); })()
          : existing.revisions;

      const updated = await tx.customPackage.update({
        where: { id: packageId },
        data: {
          title: typeof body.title === 'string' && body.title.trim() ? body.title.trim().slice(0, 200) : existing.title,
          notes: body.notes !== undefined ? (typeof body.notes === 'string' ? body.notes.trim().slice(0, 5000) : null) : existing.notes,
          subtotalAmount: subtotal,
          discountAmount,
          requiresOfficialTaxInvoice: tax.requiresOfficialTaxInvoice,
          taxRateBps: tax.taxRateBps,
          taxAmount: tax.taxAmount,
          totalAmount: tax.totalAmount,
          estimatedDeliveryDays: deliveryDays,
          revisions,
          milestones: milestones as unknown as Prisma.InputJsonValue,
          status: CustomPackageStatus.READY_FOR_CUSTOMER,
          configuredById: actorId,
        },
        include: CUSTOM_PACKAGE_INCLUDE,
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'catalog.custom_package.configured',
          resourceType: 'CustomPackage',
          resourceId: packageId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { totalAmount: toJsonAmount(tax.totalAmount), milestoneCount: milestones.length },
        },
      });

      return this.serializePackage(updated);
    });
  }

  async finalizeAdminPackage(actorId: string, packageId: string, raw: unknown, requestId?: string) {
    await this.access.requireSystemPermission(actorId, 'catalog.manage');
    const body = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};

    return this.db.$transaction(async tx => {
      const existing = await tx.customPackage.findUnique({
        where: { id: packageId },
        include: { items: { orderBy: { sortOrder: 'asc' } } },
      });
      if (!existing) throw new NotFoundException('CUSTOM_PACKAGE_NOT_FOUND');
      if (existing.contractId) throw new ConflictException('CUSTOM_PACKAGE_ALREADY_FINALIZED');
      if (existing.status === CustomPackageStatus.CANCELLED) throw new ConflictException('CUSTOM_PACKAGE_CANCELLED');

      const milestones =
        body.milestones !== undefined
          ? validateMilestonesInput(body.milestones)
          : validateMilestonesInput(existing.milestones);

      const customerType =
        body.customerType === CustomerType.ORGANIZATION ? CustomerType.ORGANIZATION : CustomerType.INDIVIDUAL;
      const provisioned = await this.ensureCustomerWorkspace(tx, actorId, {
        customerUserId: existing.customerUserId,
        customerPhone: existing.customerPhone,
        customerName: existing.customerName,
        customerEmail: existing.customerEmail,
        companyId: existing.companyId,
        companyName: existing.customerName ? `شرکت ${existing.customerName}` : null,
        customerType,
        projectId: existing.projectId,
        projectName: existing.title.slice(0, 150),
        projectCode: null,
      });

      const sellerProfile = await tx.contractSettingsProfile.findUnique({
        where: { profileType: customerType },
        include: {
          signatureAsset: { select: { storedSha256: true } },
          stampAsset: { select: { storedSha256: true } },
          logoAsset: { select: { storedSha256: true } },
        },
      });

      const netAmount = existing.subtotalAmount - existing.discountAmount;
      const contractTitle =
        typeof body.contractTitle === 'string' && body.contractTitle.trim()
          ? body.contractTitle.trim().slice(0, 200)
          : `قرارداد ${existing.title}`;
      const contractBody = typeof body.contractBody === 'string' && body.contractBody.trim() ? body.contractBody.trim() : null;
      const locale = typeof body.locale === 'string' && /^[a-z]{2}(?:-[A-Z]{2})?$/.test(body.locale.trim()) ? body.locale.trim() : 'fa';

      const finalized = await this.finalizeInsideTx(tx, actorId, {
        pkgId: existing.id,
        serviceId: existing.serviceId,
        categoryId: existing.categoryId,
        companyId: provisioned.company.id,
        projectId: provisioned.project.id,
        customerUserId: provisioned.user.id,
        customerName: provisioned.customerName ?? provisioned.user.phone,
        customerPhone: provisioned.user.phone,
        customerEmail: provisioned.user.email,
        title: existing.title,
        contractTitle,
        contractBody,
        locale,
        subtotalAmount: existing.subtotalAmount,
        discountAmount: existing.discountAmount,
        netAmount,
        taxRateBps: existing.taxRateBps,
        taxAmount: existing.taxAmount,
        totalAmount: existing.totalAmount,
        requiresOfficialTaxInvoice: existing.requiresOfficialTaxInvoice,
        customerType,
        sellerProfile,
        deliveryDays: existing.estimatedDeliveryDays ?? 30,
        revisions: existing.revisions ?? 1,
        milestones,
        items: existing.items.map(i => ({
          capabilityId: i.capabilityId ?? '',
          code: i.code,
          title: i.title,
          unitPrice: i.unitPrice,
          requiresTraining: i.requiresTraining,
          deliveryDaysImpact: i.deliveryDaysImpact,
        })),
        createInvoice: body.createInvoice === true,
        issueInvoice: body.issueInvoice === undefined ? true : body.issueInvoice === true,
      });

      const fullPkg = await tx.customPackage.findUniqueOrThrow({
        where: { id: existing.id },
        include: CUSTOM_PACKAGE_INCLUDE,
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'catalog.custom_package.finalized',
          resourceType: 'CustomPackage',
          resourceId: existing.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: {
            contractId: finalized.contract.id,
            invoiceId: finalized.invoice?.id ?? null,
            companyId: provisioned.company.id,
            projectId: provisioned.project.id,
          },
        },
      });

      return {
        customPackage: this.serializePackage(fullPkg),
        contract: {
          id: finalized.contract.id,
          contractNo: finalized.contract.contractNo,
          status: finalized.contract.status,
          totalAmount: toJsonAmount(finalized.contract.totalAmount),
        },
        invoice: finalized.invoice
          ? {
              id: finalized.invoice.id,
              invoiceNo: finalized.invoice.invoiceNo,
              status: finalized.invoice.status,
              totalAmount: toJsonAmount(finalized.invoice.totalAmount),
            }
          : null,
        missingVideoWarnings: finalized.missingVideoWarnings,
      };
    });
  }

  // =========================================================================
  // Internal Helpers
  // =========================================================================

  private async ensureCustomerWorkspace(
    tx: Prisma.TransactionClient,
    actorId: string,
    input: {
      customerUserId: string | null;
      customerPhone: string | null;
      customerName: string | null;
      customerEmail: string | null;
      companyId: string | null;
      companyName: string | null;
      customerType: CustomerType;
      projectId: string | null;
      projectName: string;
      projectCode: string | null;
    },
  ) {
    let user: { id: string; phone: string; firstName: string | null; lastName: string | null; email: string | null } | null = null;
    let userCreated = false;

    if (input.customerUserId) {
      user = await tx.user.findUnique({
        where: { id: input.customerUserId },
        select: { id: true, phone: true, firstName: true, lastName: true, email: true },
      });
      if (!user) throw new NotFoundException('CUSTOMER_USER_NOT_FOUND');
    } else if (input.customerPhone) {
      const existing = await tx.user.findUnique({
        where: { phone: input.customerPhone },
        select: { id: true, phone: true, firstName: true, lastName: true, email: true },
      });
      if (existing) {
        user = existing;
      } else {
        user = await tx.user.create({
          data: {
            phone: input.customerPhone,
            firstName: input.customerName ?? undefined,
            email: input.customerEmail ?? undefined,
          },
          select: { id: true, phone: true, firstName: true, lastName: true, email: true },
        });
        userCreated = true;
      }
    } else {
      throw new BadRequestException('CUSTOMER_USER_OR_PHONE_REQUIRED');
    }

    const customerName =
      input.customerName || [user.firstName, user.lastName].filter(Boolean).join(' ').trim() || user.phone;

    let company: { id: string; name: string };
    if (input.companyId) {
      const found = await tx.company.findFirst({ where: { id: input.companyId, deletedAt: null }, select: { id: true, name: true } });
      if (!found) throw new NotFoundException('COMPANY_NOT_FOUND');
      company = found;
    } else {
      const existingMembership = await tx.companyMember.findFirst({
        where: { userId: user.id, isActive: true, company: { deletedAt: null } },
        select: { company: { select: { id: true, name: true } } },
      });
      if (existingMembership && !input.companyName) {
        company = existingMembership.company;
      } else {
        company = await tx.company.create({
          data: { name: input.companyName ?? customerName, customerType: input.customerType },
          select: { id: true, name: true },
        });
        const member = await tx.companyMember.create({ data: { userId: user.id, companyId: company.id } });
        const ownerPerms = await tx.permission.findMany({
          where: { code: { in: COMPANY_OWNER_PERMISSIONS }, audience: 'CUSTOMER', scope: 'COMPANY', isActive: true, deletedAt: null },
          select: { id: true },
        });
        const role = await tx.role.create({
          data: { companyId: company.id, scope: 'COMPANY', code: 'company-owner', name: 'Company owner', isProtected: true, createdById: actorId },
        });
        if (ownerPerms.length > 0) {
          await tx.rolePermission.createMany({
            data: ownerPerms.map(p => ({ roleId: role.id, permissionId: p.id, scope: 'COMPANY' })),
          });
        }
        await tx.companyRoleAssignment.create({
          data: { companyMemberId: member.id, companyId: company.id, roleId: role.id, scope: 'COMPANY', assignedById: actorId },
        });
      }
    }

    // Ensure user is an active member of the company
    await tx.companyMember.upsert({
      where: { userId_companyId: { userId: user.id, companyId: company.id } },
      create: { userId: user.id, companyId: company.id },
      update: { isActive: true },
    });

    let project: { id: string; name: string; code: string };
    if (input.projectId) {
      const found = await tx.project.findFirst({
        where: { id: input.projectId, companyId: company.id, deletedAt: null },
        select: { id: true, name: true, code: true },
      });
      if (!found) throw new NotFoundException('PROJECT_NOT_FOUND');
      project = found;
    } else {
      const code = input.projectCode ?? `custom-${randomBytes(4).toString('hex')}`;
      project = await tx.project.create({
        data: {
          companyId: company.id,
          name: input.projectName,
          code,
          createdById: actorId,
        },
        select: { id: true, name: true, code: true },
      });
      const pm = await tx.projectMember.create({
        data: { userId: user.id, companyId: company.id, projectId: project.id },
      });
      const projPerms = await tx.permission.findMany({
        where: { code: { in: PROJECT_OWNER_PERMISSIONS }, audience: 'CUSTOMER', scope: 'PROJECT', isActive: true, deletedAt: null },
        select: { id: true },
      });
      const role = await tx.role.create({
        data: { companyId: company.id, projectId: project.id, scope: 'PROJECT', code: 'project-owner', name: 'Project owner', isProtected: true, createdById: actorId },
      });
      if (projPerms.length > 0) {
        await tx.rolePermission.createMany({
          data: projPerms.map(p => ({ roleId: role.id, permissionId: p.id, scope: 'PROJECT' })),
        });
      }
      await tx.projectRoleAssignment.create({
        data: { projectMemberId: pm.id, projectId: project.id, companyId: company.id, roleId: role.id, scope: 'PROJECT', assignedById: actorId },
      });
    }

    return { user, userCreated, customerName, company, project };
  }

  private async finalizeInsideTx(
    tx: Prisma.TransactionClient,
    actorId: string,
    params: {
      pkgId: string;
      serviceId: string;
      categoryId: string | null;
      companyId: string;
      projectId: string;
      customerUserId: string;
      customerName: string;
      customerPhone: string;
      customerEmail: string | null;
      title: string;
      contractTitle: string;
      contractBody: string | null;
      locale: string;
      subtotalAmount: bigint;
      discountAmount: bigint;
      netAmount: bigint;
      taxRateBps: number;
      taxAmount: bigint;
      totalAmount: bigint;
      requiresOfficialTaxInvoice: boolean;
      customerType: CustomerType;
      sellerProfile: {
        id: string;
        profileType: CustomerType;
        sellerName: string;
        sellerNationalId: string | null;
        sellerRegistrationNo: string | null;
        sellerEconomicCode: string | null;
        sellerPhone: string | null;
        sellerEmail: string | null;
        sellerPostalCode: string | null;
        sellerAddress: string | null;
        signatoryName: string | null;
        signatoryTitle: string | null;
        signatureAssetId: string | null;
        stampAssetId: string | null;
        logoAssetId: string | null;
        officialTaxInvoiceEnabled: boolean;
        requirePaymentForPdfDownload: boolean;
        defaultTaxRateBps: number;
        taxTitle: string;
        signatureAsset?: { storedSha256: string } | null;
        stampAsset?: { storedSha256: string } | null;
        logoAsset?: { storedSha256: string } | null;
      } | null;
      deliveryDays: number;
      revisions: number;
      milestones: PlanMilestoneInput[];
      items: Array<{
        capabilityId: string;
        code: string;
        title: string;
        unitPrice: bigint;
        requiresTraining: boolean;
        deliveryDaysImpact: number;
      }>;
      createInvoice: boolean;
      issueInvoice: boolean;
    },
  ) {
    // 1. Create private unpublished ServicePlan + published ContractVersion + Milestones
    const planSlug = `custom-pkg-${randomBytes(4).toString('hex')}`;
    const generatedPlan = await tx.servicePlan.create({
      data: {
        serviceId: params.serviceId,
        categoryId: params.categoryId,
        slug: planSlug,
        name: params.title.slice(0, 150),
        billingType: 'CUSTOM',
        price: params.netAmount,
        currency: 'IRR',
        deliveryDays: params.deliveryDays,
        revisions: params.revisions,
        features: params.items.map(i => i.title),
        isFeatured: false,
        isPublished: false,
        currentContractVersion: 1,
      },
    });

    const validCapIds = [...new Set(params.items.map(i => i.capabilityId).filter(Boolean))];
    if (validCapIds.length > 0) {
      await tx.servicePlanCapability.createMany({
        data: validCapIds.map(capabilityId => ({ servicePlanId: generatedPlan.id, capabilityId })),
        skipDuplicates: true,
      });
    }

    await tx.servicePlanPaymentMilestone.createMany({
      data: params.milestones.map(m => ({
        servicePlanId: generatedPlan.id,
        code: m.code,
        title: m.title,
        description: m.description,
        percentage: m.percentage,
        sortOrder: m.sortOrder,
        isActive: true,
      })),
    });

    const defaultBody =
      params.contractBody ??
      `این قرارداد برای اجرای پکیج اختصاصی «${params.title}» با مدت تحویل ${params.deliveryDays} روز کاری و ${params.revisions} نوبت اصلاحیه تنظیم شده است.`;
    const contentHash = createHash('sha256').update(`${params.contractTitle}\n${defaultBody}`).digest('hex');

    const contractVersion = await tx.servicePlanContractVersion.create({
      data: {
        servicePlanId: generatedPlan.id,
        version: 1,
        title: params.contractTitle,
        locale: params.locale,
        body: defaultBody,
        placeholders: [],
        contentHash,
        createdById: actorId,
        publishedAt: new Date(),
      },
    });

    const allocated = allocateMilestoneAmounts(params.totalAmount, params.milestones);
    const paymentSchedule = allocated.map(({ amountBigInt: _ignored, ...rest }) => rest);

    const sellerSnapshot = params.sellerProfile
      ? {
          id: params.sellerProfile.id,
          profileType: params.sellerProfile.profileType,
          sellerName: params.sellerProfile.sellerName,
          sellerNationalId: params.sellerProfile.sellerNationalId,
          sellerRegistrationNo: params.sellerProfile.sellerRegistrationNo,
          sellerEconomicCode: params.sellerProfile.sellerEconomicCode,
          sellerPhone: params.sellerProfile.sellerPhone,
          sellerEmail: params.sellerProfile.sellerEmail,
          sellerPostalCode: params.sellerProfile.sellerPostalCode,
          sellerAddress: params.sellerProfile.sellerAddress,
          signatoryName: params.sellerProfile.signatoryName,
          signatoryTitle: params.sellerProfile.signatoryTitle,
          signatureAssetId: params.sellerProfile.signatureAssetId,
          signatureAssetSha256: params.sellerProfile.signatureAsset?.storedSha256 ?? null,
          stampAssetId: params.sellerProfile.stampAssetId,
          stampAssetSha256: params.sellerProfile.stampAsset?.storedSha256 ?? null,
          logoAssetId: params.sellerProfile.logoAssetId,
          logoAssetSha256: params.sellerProfile.logoAsset?.storedSha256 ?? null,
          officialTaxInvoiceEnabled: params.sellerProfile.officialTaxInvoiceEnabled,
          requirePaymentForPdfDownload: params.sellerProfile.requirePaymentForPdfDownload,
          defaultTaxRateBps: params.sellerProfile.defaultTaxRateBps,
          taxTitle: params.sellerProfile.taxTitle,
        }
      : null;

    const contract = await tx.customerContract.create({
      data: {
        contractNo: generateDocumentNo('CNT'),
        customerUserId: params.customerUserId,
        servicePlanId: generatedPlan.id,
        projectId: params.projectId,
        contractVersionId: contractVersion.id,
        customerName: params.customerName,
        customerPhone: params.customerPhone,
        customerEmail: params.customerEmail,
        title: params.contractTitle,
        locale: params.locale,
        bodySnapshot: defaultBody,
        planSnapshot: {
          planId: generatedPlan.id,
          name: params.title,
          billingType: 'CUSTOM',
          deliveryDays: params.deliveryDays,
          revisions: params.revisions,
          features: params.items.map(i => i.title),
          capabilities: params.items.map(i => ({
            code: i.code,
            title: i.title,
            unitPrice: toJsonAmount(i.unitPrice),
            requiresTraining: i.requiresTraining,
          })),
        },
        requiresOfficialTaxInvoice: params.requiresOfficialTaxInvoice,
        sellerProfileType: params.customerType,
        sellerProfileSnapshot: sellerSnapshot ?? undefined,
        paymentSchedule: paymentSchedule as unknown as Prisma.InputJsonValue,
        subtotalAmount: params.netAmount,
        taxRateBps: params.taxRateBps,
        taxAmount: params.taxAmount,
        totalAmount: params.totalAmount,
        currency: 'IRR',
        status: 'AWAITING_SIGNATURE',
      },
    });

    // Create milestone payment rows
    await tx.customerContractPayment.createMany({
      data: allocated.map(item => ({
        contractId: contract.id,
        milestoneCode: item.code,
        title: item.title,
        amount: item.amountBigInt,
        currency: 'IRR',
        status: 'PENDING',
      })),
    });

    // Sync capabilities to ProjectCapability & detect missing training videos ONLY for requiresTraining=true
    for (const capabilityId of validCapIds) {
      await tx.projectCapability.upsert({
        where: { projectId_capabilityId: { projectId: params.projectId, capabilityId } },
        create: {
          companyId: params.companyId,
          projectId: params.projectId,
          capabilityId,
          source: CapabilitySourceType.CUSTOM,
          isActive: true,
          grantedById: actorId,
        },
        update: { isActive: true, grantedById: actorId },
      });
    }

    const capsRequiringTraining = validCapIds.length
      ? await tx.featureCapability.findMany({
          where: { id: { in: validCapIds }, requiresTraining: true },
          include: {
            tutorialLinks: {
              where: { tutorial: { deletedAt: null } },
              include: { tutorial: { select: { isPublished: true, videoAssetId: true, externalVideoUrl: true } } },
            },
          },
        })
      : [];

    const missingVideoWarnings = capsRequiringTraining
      .filter(cap => !cap.tutorialLinks.some(l => l.tutorial.isPublished && (l.tutorial.videoAssetId || l.tutorial.externalVideoUrl)))
      .map(cap => ({
        capabilityId: cap.id,
        code: cap.code,
        name: cap.name,
        isCustom: cap.isCustom,
        actionRequired: 'RECORD_UPLOAD_AND_LINK_TRAINING_VIDEO',
      }));

    // Optional Official Invoice
    let invoice: { id: string; invoiceNo: string; status: InvoiceStatus; totalAmount: bigint } | null = null;
    if (params.createInvoice) {
      const now = new Date();
      invoice = await tx.invoice.create({
        data: {
          invoiceNo: generateDocumentNo('INV'),
          companyId: params.companyId,
          projectId: params.projectId,
          contractId: contract.id,
          status: params.issueInvoice ? InvoiceStatus.ISSUED : InvoiceStatus.DRAFT,
          subtotal: params.subtotalAmount,
          discount: params.discountAmount,
          taxAmount: params.taxAmount,
          totalAmount: params.totalAmount,
          paidAmount: 0n,
          currency: 'IRR',
          issuedAt: params.issueInvoice ? now : null,
          createdById: actorId,
          lines: {
            create: params.items.map((item, idx) => ({
              description: item.title,
              qty: 1,
              unitPrice: item.unitPrice,
              discount: 0n,
              taxRateBps: params.taxRateBps,
              lineTotal: item.unitPrice,
              sortOrder: idx + 1,
            })),
          },
        },
        select: { id: true, invoiceNo: true, status: true, totalAmount: true },
      });
    }

    await tx.customPackage.update({
      where: { id: params.pkgId },
      data: {
        companyId: params.companyId,
        projectId: params.projectId,
        customerUserId: params.customerUserId,
        generatedPlanId: generatedPlan.id,
        contractId: contract.id,
        invoiceId: invoice?.id ?? null,
        milestones: params.milestones as unknown as Prisma.InputJsonValue,
        status: CustomPackageStatus.CONTRACT_CREATED,
        configuredById: actorId,
      },
    });

    return { contract, invoice, missingVideoWarnings };
  }

  private parseCapabilityIds(value: unknown): string[] {
    if (value === undefined || value === null) return [];
    if (!Array.isArray(value) || value.length > 200 || !value.every(id => typeof id === 'string' && UUID_RE.test(id))) {
      throw new BadRequestException('INVALID_CAPABILITY_IDS');
    }
    return [...new Set(value as string[])];
  }

  private parsePriceOverrides(value: unknown): Map<string, bigint> {
    const map = new Map<string, bigint>();
    if (value === undefined || value === null) return map;
    if (typeof value !== 'object' || Array.isArray(value)) throw new BadRequestException('INVALID_PRICE_OVERRIDES');
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (!UUID_RE.test(key)) throw new BadRequestException('INVALID_PRICE_OVERRIDES');
      map.set(key, parseNonNegativeBigInt(val, 0n, 'INVALID_PRICE_OVERRIDES'));
    }
    return map;
  }

  private parseCustomCapabilities(value: unknown) {
    if (value === undefined || value === null) return [];
    if (!Array.isArray(value) || value.length > 50) throw new BadRequestException('INVALID_CUSTOM_CAPABILITIES');
    return value.map(item => {
      const rec = asRecord(item);
      if (typeof rec.title !== 'string' || !rec.title.trim() || rec.title.length > 150) {
        throw new BadRequestException('INVALID_CUSTOM_CAPABILITY_TITLE');
      }
      const code =
        rec.code !== undefined && rec.code !== null && rec.code !== ''
          ? typeof rec.code === 'string' && CODE_RE.test(rec.code.trim()) && rec.code.length <= 100
            ? rec.code.trim()
            : (() => { throw new BadRequestException('INVALID_CAPABILITY_CODE'); })()
          : null;
      return {
        code,
        title: rec.title.trim(),
        description: typeof rec.description === 'string' && rec.description.trim() ? rec.description.trim().slice(0, 500) : null,
        unitPrice: parseNonNegativeBigInt(rec.unitPrice, 0n, 'INVALID_UNIT_PRICE'),
        requiresTraining: rec.requiresTraining === undefined ? true : rec.requiresTraining === true,
        deliveryDaysImpact:
          rec.deliveryDaysImpact === undefined
            ? 0
            : Number.isSafeInteger(rec.deliveryDaysImpact) && (rec.deliveryDaysImpact as number) >= 0
              ? (rec.deliveryDaysImpact as number)
              : (() => { throw new BadRequestException('INVALID_DELIVERY_DAYS_IMPACT'); })(),
      };
    });
  }

  private optionalUuid(value: unknown, code: string): string | null {
    if (value === undefined || value === null || value === '') return null;
    if (typeof value !== 'string' || !UUID_RE.test(value)) throw new BadRequestException(code);
    return value;
  }

  private serializePackage<
    T extends {
      subtotalAmount: bigint;
      discountAmount: bigint;
      taxAmount: bigint;
      totalAmount: bigint;
      items: Array<{ unitPrice: bigint; lineTotal: bigint; [k: string]: unknown }>;
      contract?: { totalAmount: bigint; [k: string]: unknown } | null;
      invoice?: { totalAmount: bigint; paidAmount: bigint; [k: string]: unknown } | null;
    },
  >(pkg: T) {
    return {
      ...pkg,
      subtotalAmount: toJsonAmount(pkg.subtotalAmount),
      discountAmount: toJsonAmount(pkg.discountAmount),
      taxAmount: toJsonAmount(pkg.taxAmount),
      totalAmount: toJsonAmount(pkg.totalAmount),
      items: pkg.items.map(item => ({
        ...item,
        unitPrice: toJsonAmount(item.unitPrice),
        lineTotal: toJsonAmount(item.lineTotal),
      })),
      ...(pkg.contract
        ? { contract: { ...pkg.contract, totalAmount: toJsonAmount(pkg.contract.totalAmount) } }
        : {}),
      ...(pkg.invoice
        ? {
            invoice: {
              ...pkg.invoice,
              totalAmount: toJsonAmount(pkg.invoice.totalAmount),
              paidAmount: toJsonAmount(pkg.invoice.paidAmount),
            },
          }
        : {}),
    };
  }
}

const CUSTOM_PACKAGE_INCLUDE = {
  service: { select: { id: true, slug: true, title: true } },
  category: { select: { id: true, slug: true, title: true } },
  company: { select: { id: true, name: true } },
  project: { select: { id: true, name: true, code: true } },
  contract: { select: { id: true, contractNo: true, status: true, totalAmount: true } },
  invoice: { select: { id: true, invoiceNo: true, status: true, totalAmount: true, paidAmount: true } },
  items: { orderBy: { sortOrder: 'asc' as const } },
};
