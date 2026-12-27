import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import type { Prisma } from '../../generated/prisma/client.js';
import { AuditSource, AuditStatus, ContractParameterStage, CustomerType, OtpPurpose, StepUpMethod } from '../../generated/prisma/enums.js';
import { toBigIntAmount, toJsonAmount } from '../../common/utils/money.util.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuthorizationService } from '../authorization/authorization.service.js';
import { SmsService } from '../sms/sms.service.js';
import { StorageService } from '../storage/storage.service.js';
import { ContractPdfService } from './contract-pdf.service.js';
import {
  calculateContractTax,
  ContractSettingsService,
  normalizeAndValidateCustomParamValue,
} from './contract-settings.service.js';
import { extractContractParameterMappings, type FormFieldSchema } from '../forms/forms.schema.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CONTRACT_STATUSES = ['AWAITING_SIGNATURE', 'SIGNED', 'TERMINATED'] as const;

function inputRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new BadRequestException('INVALID_REQUEST_BODY');
  return value as Record<string, unknown>;
}

@Injectable()
export class ContractTemplatesService {
  constructor(
    private readonly db: PrismaService,
    private readonly access: AuthorizationService,
    @Optional() private readonly sms?: SmsService,
    @Optional() private readonly config?: ConfigService,
    @Optional() private readonly contractPdf?: ContractPdfService,
    @Optional() private readonly contractSettings?: ContractSettingsService,
    @Optional() private readonly storage?: StorageService,
  ) {}

  async list(actorId: string, planId: string) {
    await this.access.requireSystemPermission(actorId, 'contracts.manage');
    await this.ensurePlan(planId);
    return this.db.servicePlanContractVersion.findMany({ where: { servicePlanId: planId }, orderBy: { version: 'desc' } });
  }

  async create(actorId: string, planId: string, body: unknown) {
    await this.access.requireSystemPermission(actorId, 'contracts.manage');
    await this.ensurePlan(planId);
    const data = this.versionData(inputRecord(body));
    const latest = await this.db.servicePlanContractVersion.findFirst({ where: { servicePlanId: planId }, orderBy: { version: 'desc' }, select: { version: true } });
    try {
      return await this.db.servicePlanContractVersion.create({ data: { servicePlanId: planId, version: (latest?.version ?? 0) + 1, createdById: actorId, ...data } });
    } catch (error) {
      if (this.isUniqueViolation(error)) throw new ConflictException('CONTRACT_VERSION_CONFLICT_RETRY');
      throw error;
    }
  }

  async update(actorId: string, planId: string, versionId: string, body: unknown) {
    await this.access.requireSystemPermission(actorId, 'contracts.manage');
    await this.ensurePlan(planId);
    const result = await this.db.servicePlanContractVersion.updateMany({
      where: { id: versionId, servicePlanId: planId, publishedAt: null },
      data: { ...this.versionData(inputRecord(body)), contentHash: null },
    });
    if (!result.count) throw new NotFoundException('EDITABLE_CONTRACT_VERSION_NOT_FOUND');
    return this.db.servicePlanContractVersion.findUniqueOrThrow({ where: { id: versionId } });
  }

  async publish(actorId: string, planId: string, versionId: string) {
    await this.access.requireSystemPermission(actorId, 'contracts.manage');
    await this.ensurePlan(planId);
    return this.db.$transaction(async tx => {
      const version = await tx.servicePlanContractVersion.findFirst({ where: { id: versionId, servicePlanId: planId } });
      if (!version) throw new NotFoundException('CONTRACT_VERSION_NOT_FOUND');
      const digest = version.contentHash ?? createHash('sha256').update(`${version.title}\n${version.body}\n${JSON.stringify(version.placeholders)}`).digest('hex');
      const published = version.publishedAt ? version : await tx.servicePlanContractVersion.update({ where: { id: versionId }, data: { publishedAt: new Date(), contentHash: digest } });
      await tx.servicePlan.update({ where: { id: planId }, data: { currentContractVersion: published.version } });
      return published;
    });
  }

  async getCurrentPublic(planId: string) {
    const plan = await this.db.servicePlan.findFirst({ where: { id: planId, isPublished: true, deletedAt: null }, select: { currentContract: true } });
    if (!plan?.currentContract) throw new NotFoundException('CONTRACT_TEMPLATE_NOT_FOUND');
    const { id, title, body, placeholders, version, contentHash, publishedAt } = plan.currentContract;
    return { id, title, body, placeholders, version, contentHash, publishedAt };
  }

  async createCustomerContract(actorId: string, raw: unknown) {
    const body = inputRecord(raw);
    if (
      typeof body.servicePlanId !== 'string' ||
      (body.projectId !== undefined && typeof body.projectId !== 'string') ||
      (body.addendumOfId !== undefined && (typeof body.addendumOfId !== 'string' || !UUID_RE.test(body.addendumOfId))) ||
      typeof body.name !== 'string' ||
      body.name.trim().length < 2 ||
      body.name.length > 150 ||
      (body.email !== undefined && (typeof body.email !== 'string' || body.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email)))
    ) throw new BadRequestException('INVALID_CUSTOMER_CONTRACT_REQUEST');

    if (typeof body.projectId === 'string') await this.access.requireProjectPermission(actorId, body.projectId, 'project.contracts.manage');

    let billingProfile: {
      id: string;
      version: number;
      customerType: string;
      legalFullName: string;
      nationalId: string | null;
      companyNationalId: string | null;
      registrationNo: string | null;
      economicCode: string | null;
      postalCode: string | null;
      address: string | null;
      representativeName: string | null;
      representativeRole: string | null;
      representativePhone: string | null;
      kycStatus: string;
    } | null = null;
    if (typeof body.projectId === 'string') {
      const project = await this.db.project.findFirst({
        where: { id: body.projectId, deletedAt: null },
        select: { companyId: true },
      });
      if (project) {
        billingProfile = await this.db.companyBillingProfile.findFirst({
          where: { companyId: project.companyId, isCurrent: true },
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
            representativeRole: true,
            representativePhone: true,
            kycStatus: true,
          },
        });
      }
    }

    if (typeof body.addendumOfId === 'string') {
      const parent = await this.db.customerContract.findFirst({
        where: { id: body.addendumOfId, customerUserId: actorId, status: 'SIGNED' },
        select: { id: true },
      });
      if (!parent) throw new NotFoundException('PARENT_SIGNED_CONTRACT_NOT_FOUND');
    }

    const user = await this.db.user.findUnique({ where: { id: actorId }, select: { phone: true, phoneVerifiedAt: true } });
    if (!user?.phoneVerifiedAt) throw new BadRequestException('VERIFIED_PHONE_REQUIRED');
    const plan = await this.db.servicePlan.findFirst({
      where: { id: body.servicePlanId, isPublished: true, deletedAt: null, service: { isPublished: true, deletedAt: null } },
      include: { currentContract: true, paymentMilestones: { where: { isActive: true, deletedAt: null }, orderBy: { sortOrder: 'asc' } } },
    });
    if (!plan) throw new NotFoundException('SERVICE_PLAN_NOT_FOUND');
    const planPrice = toBigIntAmount(plan.price);
    if (plan.billingType !== 'FIXED' || planPrice === null || planPrice < 1000n) throw new BadRequestException('PLAN_REQUIRES_CUSTOM_QUOTE');
    const template = plan.currentContract;
    if (!template?.publishedAt) throw new NotFoundException('CONTRACT_TEMPLATE_NOT_FOUND');
    if (!plan.paymentMilestones.length || plan.paymentMilestones.reduce((sum, item) => sum + item.percentage, 0) !== 100) throw new BadRequestException('PLAN_PAYMENT_SCHEDULE_INVALID');

    const customerType =
      billingProfile?.customerType === CustomerType.ORGANIZATION
        ? CustomerType.ORGANIZATION
        : CustomerType.INDIVIDUAL;
    const explicitOfficialTax =
      typeof body.requiresOfficialTaxInvoice === 'boolean' ? body.requiresOfficialTaxInvoice : undefined;

    const sellerResolution = this.contractSettings
      ? await this.contractSettings.resolveSellerSnapshotForContract(customerType, explicitOfficialTax)
      : { requiresOfficialTaxInvoice: explicitOfficialTax ?? customerType === CustomerType.ORGANIZATION, sellerProfileType: customerType, profile: null };

    const taxCalc = calculateContractTax(
      planPrice,
      customerType,
      explicitOfficialTax,
      sellerResolution.profile
        ? {
            officialTaxInvoiceEnabled: sellerResolution.profile.officialTaxInvoiceEnabled,
            defaultTaxRateBps: sellerResolution.profile.defaultTaxRateBps,
          }
        : { officialTaxInvoiceEnabled: false, defaultTaxRateBps: 0 },
    );

    const sellerProfile = sellerResolution.profile;
    const sellerProfileSnapshot = sellerProfile
      ? {
          id: sellerProfile.id,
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
          signatureAssetSha256: sellerProfile.signatureAsset?.storedSha256 ?? null,
          stampAssetId: sellerProfile.stampAssetId,
          stampAssetSha256: sellerProfile.stampAsset?.storedSha256 ?? null,
          logoAssetId: sellerProfile.logoAssetId,
          logoAssetSha256: sellerProfile.logoAsset?.storedSha256 ?? null,
          officialTaxInvoiceEnabled: sellerProfile.officialTaxInvoiceEnabled,
          requirePaymentForPdfDownload: sellerProfile.requirePaymentForPdfDownload,
          defaultTaxRateBps: sellerProfile.defaultTaxRateBps,
          taxTitle: sellerProfile.taxTitle,
        }
      : null;

    const activeCustomParams = this.contractSettings
      ? await this.contractSettings.listActiveCustomParameters()
      : [];
    const formDerivedCustomValues: Record<string, unknown> = {};
    if (typeof body.projectId === 'string' && activeCustomParams.length > 0 && this.db.projectFormSubmission) {
      const submissions = await this.db.projectFormSubmission.findMany({
        where: { projectId: body.projectId, status: { in: ['SUBMITTED', 'ACCEPTED'] } },
        orderBy: [{ submittedAt: 'asc' }, { updatedAt: 'asc' }],
        select: { values: true, formDefinition: { select: { fields: true } } },
      });
      for (const sub of submissions) {
        const formFields = Array.isArray(sub.formDefinition.fields)
          ? (sub.formDefinition.fields as unknown as FormFieldSchema[])
          : [];
        const subVals =
          sub.values && typeof sub.values === 'object' && !Array.isArray(sub.values)
            ? (sub.values as Record<string, unknown>)
            : {};
        Object.assign(formDerivedCustomValues, extractContractParameterMappings(formFields, subVals));
      }
    }
    const rawCustomValues: Record<string, unknown> = {
      ...formDerivedCustomValues,
      ...(body.customValues && typeof body.customValues === 'object' && !Array.isArray(body.customValues)
        ? (body.customValues as Record<string, unknown>)
        : {}),
    };
    const customParameterValues: Record<string, string> = {};

    const finalContractAmount = taxCalc.totalAmount;

    const phone = user.phone;
    const substitutions: Record<string, string> = {
      customerName: body.name.trim(),
      customerPhone: phone,
      customerEmail: typeof body.email === 'string' ? body.email.trim() : '',
      planName: plan.name,
      price: finalContractAmount.toString(),
      subtotalAmount: taxCalc.subtotalAmount.toString(),
      taxRatePercent: String(Number((taxCalc.taxRateBps / 100).toFixed(2))),
      taxAmount: taxCalc.taxAmount.toString(),
      totalAmount: finalContractAmount.toString(),
      requiresOfficialTaxInvoice: taxCalc.requiresOfficialTaxInvoice ? 'true' : 'false',
      currency: plan.currency,
      deliveryDays: String(plan.deliveryDays ?? ''),
      revisions: String(plan.revisions ?? 0),
      legalFullName: billingProfile?.legalFullName ?? body.name.trim(),
      customerType: billingProfile?.customerType ?? 'INDIVIDUAL',
      nationalId: billingProfile?.nationalId ?? '',
      companyNationalId: billingProfile?.companyNationalId ?? '',
      registrationNo: billingProfile?.registrationNo ?? '',
      economicCode: billingProfile?.economicCode ?? '',
      postalCode: billingProfile?.postalCode ?? '',
      address: billingProfile?.address ?? '',
      representativeName: billingProfile?.representativeName ?? '',
      sellerName: sellerProfile?.sellerName ?? '',
      sellerNationalId: sellerProfile?.sellerNationalId ?? '',
      sellerRegistrationNo: sellerProfile?.sellerRegistrationNo ?? '',
      sellerEconomicCode: sellerProfile?.sellerEconomicCode ?? '',
      sellerPhone: sellerProfile?.sellerPhone ?? '',
      sellerPostalCode: sellerProfile?.sellerPostalCode ?? '',
      sellerAddress: sellerProfile?.sellerAddress ?? '',
      signatoryName: sellerProfile?.signatoryName ?? '',
      signatoryTitle: sellerProfile?.signatoryTitle ?? '',
    };

    const placeholders = Array.isArray(template.placeholders) ? template.placeholders.filter((item): item is string => typeof item === 'string') : [];
    for (const param of activeCustomParams) {
      const provided = rawCustomValues[param.key];
      const usedInTemplate = placeholders.includes(param.key);
      if (provided !== undefined && provided !== null && provided !== '') {
        const validated = normalizeAndValidateCustomParamValue(param, provided);
        customParameterValues[param.key] = validated;
        substitutions[param.key] = validated;
      } else if (usedInTemplate && param.collectionStage === ContractParameterStage.BEFORE_SIGN && param.required) {
        throw new BadRequestException(`MISSING_REQUIRED_CONTRACT_PARAMETER:${param.key}`);
      } else {
        substitutions[param.key] = `{{pending:${param.key}}}`;
      }
    }

    for (const key of placeholders) if (!(key in substitutions)) throw new BadRequestException(`CONTRACT_PLACEHOLDER_UNSUPPORTED:${key}`);
    const contractBody = template.body.replace(/\{\{([a-zA-Z][a-zA-Z0-9_]*)\}\}/g, (_match, key: string) => substitutions[key] ?? '');
    const bodyTokens = [...template.body.matchAll(/\{\{([a-zA-Z][a-zA-Z0-9_]*)\}\}/g)].map(match => match[1]);
    if (bodyTokens.some(key => !placeholders.includes(key) || !(key in substitutions))) throw new BadRequestException('CONTRACT_PLACEHOLDER_UNDECLARED_OR_UNSUPPORTED');

    let allocated = 0n;
    const schedule = plan.paymentMilestones.map((item, index) => {
      const amount = index === plan.paymentMilestones.length - 1
        ? finalContractAmount - allocated
        : (finalContractAmount * BigInt(item.percentage)) / 100n;
      allocated += amount;
      return {
        code: item.code,
        title: item.title,
        description: item.description,
        percentage: item.percentage,
        amount: toJsonAmount(amount),
      };
    });

    const contractLocale =
      typeof body.locale === 'string' && /^[a-z]{2,8}(?:-[a-zA-Z]{2,8})?$/.test(body.locale.trim())
        ? body.locale.trim().toLowerCase()
        : (template.locale || 'fa');
    const localeConfig = this.contractSettings
      ? await this.contractSettings.resolveLocaleConfig(contractLocale)
      : null;

    const contractNo = this.contractSettings
      ? this.contractSettings.formatDocumentNumber('CONTRACT', localeConfig)
      : this.generateContractNo();
    const saved = await this.db.customerContract.create({
      data: {
        contractNo,
        customerUserId: actorId,
        servicePlanId: plan.id,
        projectId: typeof body.projectId === 'string' ? body.projectId : null,
        addendumOfId: typeof body.addendumOfId === 'string' ? body.addendumOfId : null,
        billingProfileId: billingProfile?.id ?? null,
        billingProfileSnapshot: billingProfile ? (billingProfile as Prisma.InputJsonValue) : undefined,
        requiresOfficialTaxInvoice: taxCalc.requiresOfficialTaxInvoice,
        sellerProfileType: taxCalc.sellerProfileType,
        sellerProfileSnapshot: sellerProfileSnapshot ? (sellerProfileSnapshot as Prisma.InputJsonValue) : undefined,
        customParameterValues: customParameterValues as Prisma.InputJsonValue,
        contractVersionId: template.id,
        customerName: body.name.trim(),
        customerPhone: phone,
        customerEmail: typeof body.email === 'string' ? body.email.trim() || null : null,
        title: template.title,
        locale: contractLocale,
        bodySnapshot: contractBody,
        planSnapshot: {
          id: plan.id,
          name: plan.name,
          slug: plan.slug,
          billingType: plan.billingType,
          price: toJsonAmount(planPrice),
          currency: plan.currency,
          deliveryDays: plan.deliveryDays,
          revisions: plan.revisions,
          features: plan.features,
        } as Prisma.InputJsonValue,
        paymentSchedule: schedule as Prisma.InputJsonValue,
        subtotalAmount: taxCalc.subtotalAmount,
        taxRateBps: taxCalc.taxRateBps,
        taxAmount: taxCalc.taxAmount,
        totalAmount: finalContractAmount,
        currency: plan.currency,
      },
      select: {
        id: true,
        contractNo: true,
        projectId: true,
        addendumOfId: true,
        title: true,
        bodySnapshot: true,
        planSnapshot: true,
        requiresOfficialTaxInvoice: true,
        sellerProfileType: true,
        sellerProfileSnapshot: true,
        customParameterValues: true,
        paymentSchedule: true,
        subtotalAmount: true,
        taxRateBps: true,
        taxAmount: true,
        totalAmount: true,
        currency: true,
        status: true,
        createdAt: true,
      },
    });
    return {
      ...saved,
      subtotalAmount: saved.subtotalAmount !== null ? toJsonAmount(saved.subtotalAmount) : toJsonAmount(saved.totalAmount),
      taxAmount: toJsonAmount(saved.taxAmount),
      totalAmount: toJsonAmount(saved.totalAmount),
    };
  }

  async getCustomerContract(actorId: string, id: string) {
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new BadRequestException('INVALID_CONTRACT_ID');
    const contract = await this.db.customerContract.findUnique({ where: { id }, include: { payments: { orderBy: { createdAt: 'asc' } } } });
    if (!contract) throw new NotFoundException('CUSTOMER_CONTRACT_NOT_FOUND');
    if (contract.customerUserId !== actorId) {
      if (!contract.projectId) throw new NotFoundException('CUSTOMER_CONTRACT_NOT_FOUND');
      await this.access.requireProjectPermission(actorId, contract.projectId, 'project.contracts.read');
    }
    return {
      ...contract,
      subtotalAmount: contract.subtotalAmount !== null ? toJsonAmount(contract.subtotalAmount) : toJsonAmount(contract.totalAmount),
      taxAmount: toJsonAmount(contract.taxAmount),
      totalAmount: toJsonAmount(contract.totalAmount),
      payments: contract.payments.map(payment => ({
        ...payment,
        amount: toJsonAmount(payment.amount),
        trackId: payment.trackId !== null ? payment.trackId.toString() : null,
        refNumber: payment.refNumber !== null ? payment.refNumber.toString() : null,
      })),
    };
  }

  async listProjectContracts(actorId: string, projectId: string) {
    await this.access.requireProjectPermission(actorId, projectId, 'project.contracts.read');
    const contracts = await this.db.customerContract.findMany({
      where: { projectId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: { id: true, contractNo: true, title: true, status: true, totalAmount: true, currency: true, createdAt: true, signedAt: true, paymentSchedule: true },
    });
    return contracts.map(contract => ({ ...contract, totalAmount: toJsonAmount(contract.totalAmount) }));
  }

  async signCustomerContract(actorId: string, id: string, raw: unknown, ipAddress?: string, sessionId?: string, requestId?: string) {
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new BadRequestException('INVALID_CONTRACT_ID');
    const body = inputRecord(raw);
    if (body.accept !== true || typeof body.name !== 'string' || body.name.trim().length < 2 || body.name.length > 150) throw new BadRequestException('CONTRACT_SIGNATURE_REQUIRED');
    const signerName = body.name.trim();
    const signedAt = new Date();

    const updatedCount = await this.db.$transaction(async tx => {
      const result = await tx.customerContract.updateMany({
        where: { id, customerUserId: actorId, status: 'AWAITING_SIGNATURE', signedAt: null, customerName: signerName },
        data: { status: 'SIGNED', signatureName: signerName, signatureIp: ipAddress ?? null, signedAt },
      });
      if (!result.count) return 0;
      await tx.auditLog.create({
        data: {
          actorId,
          sessionId: sessionId ?? null,
          requestId: requestId ?? null,
          action: 'contract.signed',
          resourceType: 'CustomerContract',
          resourceId: id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          ipAddress: ipAddress ?? null,
          newValues: { status: 'SIGNED', method: 'DIRECT', signedAt: signedAt.toISOString() },
        },
      });
      await tx.outboxEvent.upsert({
        where: { dedupeKey: `contract.signed:${id}` },
        create: {
          aggregateType: 'CustomerContract',
          aggregateId: id,
          eventType: 'contract.signed',
          dedupeKey: `contract.signed:${id}`,
          payload: { contractId: id, customerUserId: actorId, signedAt: signedAt.toISOString(), method: 'DIRECT' },
        },
        update: {},
      });
      return result.count;
    });

    if (!updatedCount) throw new NotFoundException('SIGNABLE_CUSTOMER_CONTRACT_NOT_FOUND');
    await this.ensureSignedPdfArtifact(id);
    return this.getCustomerContract(actorId, id);
  }

  async requestContractSignChallenge(actorId: string, sessionId: string, contractId: string, ipAddress?: string, userAgent?: string, requestId?: string) {
    if (!this.sms || !this.config) throw new ServiceUnavailableException('STEP_UP_UNAVAILABLE');
    const contract = await this.db.customerContract.findFirst({
      where: { id: contractId, customerUserId: actorId, status: 'AWAITING_SIGNATURE', signedAt: null },
      select: { id: true, customerPhone: true },
    });
    if (!contract) throw new NotFoundException('SIGNABLE_CUSTOMER_CONTRACT_NOT_FOUND');

    const otpLength = this.config.getOrThrow<number>('auth.otp.length');
    const otpExpirySeconds = this.config.getOrThrow<number>('auth.otp.expirySeconds');
    const otpMaxAttempts = this.config.getOrThrow<number>('auth.otp.maxAttempts');
    const resendSeconds = this.config.getOrThrow<number>('auth.otp.resendSeconds');
    const otpSecret = this.config.getOrThrow<string>('auth.otp.secret');

    const now = new Date();
    const since = new Date(now.getTime() - resendSeconds * 1000);
    const recent = await this.db.otpChallenge.findFirst({
      where: {
        userId: actorId,
        sessionId,
        purpose: OtpPurpose.STEP_UP,
        action: 'contract.sign',
        resourceType: 'CustomerContract',
        resourceId: contract.id,
        createdAt: { gte: since },
        consumedAt: null,
        invalidatedAt: null,
      },
      select: { id: true },
    });
    if (recent) throw new HttpException('STEP_UP_OTP_RESEND_TOO_SOON', HttpStatus.TOO_MANY_REQUESTS);

    const code = randomInt(0, 10 ** otpLength).toString().padStart(otpLength, '0');
    const expiresAt = new Date(now.getTime() + otpExpirySeconds * 1000);
    const challenge = await this.db.otpChallenge.create({
      data: {
        userId: actorId,
        sessionId,
        action: 'contract.sign',
        resourceType: 'CustomerContract',
        resourceId: contract.id,
        phone: contract.customerPhone,
        codeHash: this.hashStepUpOtp(otpSecret, contract.customerPhone, contract.id, code),
        purpose: OtpPurpose.STEP_UP,
        maxAttempts: otpMaxAttempts,
        ipAddress: ipAddress ?? null,
        userAgent: userAgent?.slice(0, 1000) ?? null,
        expiresAt,
      },
      select: { id: true, expiresAt: true },
    });

    try {
      const delivery = await this.sms.sendEvent({
        eventKey: 'AUTH_STEP_UP',
        recipient: contract.customerPhone,
        values: { code },
        requestId,
      });
      if (!['ACCEPTED', 'SIMULATED'].includes(delivery.status)) throw new Error('SMS_NOT_ACCEPTED');
    } catch {
      await this.db.otpChallenge.update({ where: { id: challenge.id }, data: { invalidatedAt: new Date() } });
      throw new ServiceUnavailableException('STEP_UP_OTP_DELIVERY_UNAVAILABLE');
    }

    return {
      challengeId: challenge.id,
      action: 'contract.sign',
      resourceId: contract.id,
      expiresAt: challenge.expiresAt.toISOString(),
    };
  }

  async confirmContractSign(actorId: string, sessionId: string, contractId: string, raw: unknown, ipAddress?: string, requestId?: string) {
    if (!this.config) throw new ServiceUnavailableException('STEP_UP_UNAVAILABLE');
    const body = inputRecord(raw);
    if (
      body.accept !== true ||
      typeof body.challengeId !== 'string' ||
      !UUID_RE.test(body.challengeId) ||
      typeof body.code !== 'string' ||
      typeof body.name !== 'string' ||
      body.name.trim().length < 2 ||
      body.name.length > 150
    ) {
      throw new BadRequestException('INVALID_STEP_UP_CONTRACT_SIGNATURE');
    }

    const otpLength = this.config.getOrThrow<number>('auth.otp.length');
    const stepUpExpirySeconds = this.config.getOrThrow<number>('auth.stepUp.expirySeconds');
    const otpSecret = this.config.getOrThrow<string>('auth.otp.secret');
    if (!new RegExp(`^\\d{${otpLength}}$`).test(body.code)) throw new UnauthorizedException('STEP_UP_OTP_INVALID');

    const now = new Date();
    const challenge = await this.db.otpChallenge.findFirst({
      where: {
        id: body.challengeId,
        userId: actorId,
        sessionId,
        purpose: OtpPurpose.STEP_UP,
        action: 'contract.sign',
        resourceType: 'CustomerContract',
        resourceId: contractId,
        consumedAt: null,
        invalidatedAt: null,
        expiresAt: { gt: now },
      },
    });
    if (!challenge || challenge.attempts >= challenge.maxAttempts) {
      throw new UnauthorizedException('STEP_UP_OTP_INVALID');
    }

    const supplied = Buffer.from(this.hashStepUpOtp(otpSecret, challenge.phone, contractId, body.code), 'hex');
    const expected = Buffer.from(challenge.codeHash, 'hex');
    const valid = supplied.length === expected.length && timingSafeEqual(supplied, expected);
    if (!valid) {
      await this.db.otpChallenge.updateMany({
        where: { id: challenge.id, attempts: challenge.attempts, consumedAt: null, invalidatedAt: null },
        data: {
          attempts: { increment: 1 },
          ...(challenge.attempts + 1 >= challenge.maxAttempts ? { invalidatedAt: now } : {}),
        },
      });
      await this.db.auditLog.create({
        data: {
          actorId,
          sessionId,
          requestId: requestId ?? null,
          action: 'contract.sign.step_up_failed',
          resourceType: 'CustomerContract',
          resourceId: contractId,
          source: AuditSource.API,
          status: AuditStatus.FAILURE,
          ipAddress: ipAddress ?? null,
          errorCode: 'STEP_UP_OTP_INVALID',
        },
      }).catch(() => undefined);
      throw new UnauthorizedException('STEP_UP_OTP_INVALID');
    }

    const signerName = body.name.trim();
    const grantExpiresAt = new Date(now.getTime() + stepUpExpirySeconds * 1000);

    await this.db.$transaction(async tx => {
      const consumed = await tx.otpChallenge.updateMany({
        where: { id: challenge.id, attempts: challenge.attempts, consumedAt: null, invalidatedAt: null, expiresAt: { gt: now } },
        data: { consumedAt: now },
      });
      if (consumed.count !== 1) throw new UnauthorizedException('STEP_UP_OTP_INVALID');

      const grant = await tx.stepUpGrant.create({
        data: {
          userId: actorId,
          sessionId,
          otpChallengeId: challenge.id,
          method: StepUpMethod.SMS_OTP,
          action: 'contract.sign',
          resourceType: 'CustomerContract',
          resourceId: contractId,
          expiresAt: grantExpiresAt,
        },
        select: { id: true },
      });

      const signed = await tx.customerContract.updateMany({
        where: { id: contractId, customerUserId: actorId, status: 'AWAITING_SIGNATURE', signedAt: null, customerName: signerName },
        data: { status: 'SIGNED', signatureName: signerName, signatureIp: ipAddress ?? null, signedAt: now },
      });
      if (!signed.count) throw new NotFoundException('SIGNABLE_CUSTOMER_CONTRACT_NOT_FOUND');

      await tx.auditLog.create({
        data: {
          actorId,
          sessionId,
          requestId: requestId ?? null,
          action: 'contract.signed',
          resourceType: 'CustomerContract',
          resourceId: contractId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          ipAddress: ipAddress ?? null,
          newValues: { status: 'SIGNED', method: 'STEP_UP_SMS_OTP', stepUpGrantId: grant.id, signedAt: now.toISOString() },
        },
      });
      await tx.outboxEvent.upsert({
        where: { dedupeKey: `contract.signed:${contractId}` },
        create: {
          aggregateType: 'CustomerContract',
          aggregateId: contractId,
          eventType: 'contract.signed',
          dedupeKey: `contract.signed:${contractId}`,
          payload: { contractId, customerUserId: actorId, signedAt: now.toISOString(), method: 'STEP_UP_SMS_OTP', stepUpGrantId: grant.id },
        },
        update: {},
      });
    });

    await this.ensureSignedPdfArtifact(contractId);
    return this.getCustomerContract(actorId, contractId);
  }

  async updateContractCustomParameters(actorId: string, contractId: string, raw: unknown, requestId?: string) {
    if (!UUID_RE.test(contractId)) throw new BadRequestException('INVALID_CONTRACT_ID');
    const body = inputRecord(raw);
    const rawValues =
      body.values && typeof body.values === 'object' && !Array.isArray(body.values)
        ? (body.values as Record<string, unknown>)
        : body;

    const contract = await this.db.customerContract.findUnique({
      where: { id: contractId },
      select: {
        id: true,
        customerUserId: true,
        projectId: true,
        status: true,
        bodySnapshot: true,
        customParameterValues: true,
      },
    });
    if (!contract) throw new NotFoundException('CUSTOMER_CONTRACT_NOT_FOUND');

    if (contract.customerUserId !== actorId) {
      let authorized = false;
      if (contract.projectId) {
        try {
          await this.access.requireProjectPermission(actorId, contract.projectId, 'project.contracts.manage');
          authorized = true;
        } catch {
          authorized = false;
        }
      }
      if (!authorized) {
        await this.access.requireSystemPermission(actorId, 'contracts.manage');
      }
    }

    if (contract.status === 'TERMINATED') {
      throw new ConflictException('CONTRACT_TERMINATED');
    }

    const activeParams = this.contractSettings
      ? await this.contractSettings.listActiveCustomParameters()
      : [];
    const paramByKey = new Map(activeParams.map(p => [p.key, p]));

    const currentValues: Record<string, string> =
      contract.customParameterValues && typeof contract.customParameterValues === 'object' && !Array.isArray(contract.customParameterValues)
        ? Object.fromEntries(
            Object.entries(contract.customParameterValues as Record<string, unknown>)
              .filter(([, v]) => typeof v === 'string')
              .map(([k, v]) => [k, v as string]),
          )
        : {};

    const updatedKeys: string[] = [];
    let updatedBody = contract.bodySnapshot;

    for (const [key, val] of Object.entries(rawValues)) {
      if (key === 'values') continue;
      const def = paramByKey.get(key);
      if (!def) throw new BadRequestException(`UNKNOWN_CONTRACT_PARAMETER:${key}`);
      const normalized = normalizeAndValidateCustomParamValue(def, val);
      currentValues[key] = normalized;
      updatedBody = updatedBody.split(`{{pending:${key}}}`).join(normalized);
      updatedKeys.push(key);
    }

    if (updatedKeys.length === 0) {
      throw new BadRequestException('NO_CONTRACT_PARAMETERS_PROVIDED');
    }

    await this.db.$transaction(async tx => {
      await tx.customerContract.update({
        where: { id: contractId },
        data: {
          customParameterValues: currentValues as Prisma.InputJsonValue,
          bodySnapshot: updatedBody,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'contract.custom_parameters.updated',
          resourceType: 'CustomerContract',
          resourceId: contractId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { updatedKeys, customParameterValues: currentValues },
        },
      });
    });

    return this.getCustomerContract(actorId, contractId);
  }

  private async resolveAuthorizedContractPdfMeta(actorId: string, contractId: string) {
    if (!this.contractPdf) throw new ServiceUnavailableException('CONTRACT_PDF_UNAVAILABLE');
    const contract = await this.db.customerContract.findUnique({
      where: { id: contractId },
      select: {
        id: true,
        contractNo: true,
        customerUserId: true,
        projectId: true,
        status: true,
        sellerProfileSnapshot: true,
        customParameterValues: true,
        pdfStorageKey: true,
        pdfHash: true,
        payments: { select: { status: true } },
        invoices: { select: { paidAmount: true } },
      },
    });
    if (!contract) throw new NotFoundException('CUSTOMER_CONTRACT_NOT_FOUND');

    if (contract.customerUserId !== actorId) {
      let authorized = false;
      if (contract.projectId) {
        try {
          await this.access.requireProjectPermission(actorId, contract.projectId, 'project.contracts.read');
          authorized = true;
        } catch {
          authorized = false;
        }
      }
      if (!authorized) {
        await this.access.requireSystemPermission(actorId, 'contracts.manage');
      }
    }

    if (contract.status !== 'SIGNED' && contract.status !== 'TERMINATED') {
      throw new ConflictException('CONTRACT_NOT_SIGNED');
    }

    // 1) Optional payment gate for downloading the signed contract PDF
    const sellerSnap =
      contract.sellerProfileSnapshot && typeof contract.sellerProfileSnapshot === 'object' && !Array.isArray(contract.sellerProfileSnapshot)
        ? (contract.sellerProfileSnapshot as Record<string, unknown>)
        : null;
    const requirePayment = sellerSnap?.requirePaymentForPdfDownload === true;
    if (requirePayment && contract.status === 'SIGNED') {
      const hasPaidInstallment = contract.payments.some(p => p.status === 'PAID');
      const hasPaidInvoice = contract.invoices.some(i => i.paidAmount > 0n);
      if (!hasPaidInstallment && !hasPaidInvoice) {
        throw new ConflictException({
          code: 'CONTRACT_PDF_REQUIRES_PAYMENT',
          message: 'برای دانلود نسخه امضاشده قرارداد، ابتدا پرداخت الزامی است.',
        });
      }
    }

    // 2) Blocking custom parameters gate (e.g. domain must be submitted before PDF download)
    if (this.contractSettings && contract.status === 'SIGNED') {
      const activeParams = await this.contractSettings.listActiveCustomParameters();
      const currentValues =
        contract.customParameterValues && typeof contract.customParameterValues === 'object' && !Array.isArray(contract.customParameterValues)
          ? (contract.customParameterValues as Record<string, unknown>)
          : {};

      const missingParams = activeParams
        .filter(p => p.blocksPdfDownload && p.required)
        .filter(p => {
          const val = currentValues[p.key];
          return typeof val !== 'string' || !val.trim();
        })
        .map(p => ({ key: p.key, label: p.label, inputType: p.inputType, collectionStage: p.collectionStage }));

      if (missingParams.length > 0) {
        const labels = missingParams.map(p => p.label).join('، ');
        throw new ConflictException({
          code: 'CONTRACT_PDF_BLOCKED_MISSING_PARAMETERS',
          message: `لطفاً ${labels} را وارد کنید تا بتوانید قرارداد را دانلود کنید.`,
          missingParameters: missingParams,
        });
      }
    }

    if (!contract.pdfStorageKey || !contract.pdfHash) {
      await this.ensureSignedPdfArtifact(contractId);
      const refreshed = await this.db.customerContract.findUnique({
        where: { id: contractId },
        select: { pdfStorageKey: true, pdfHash: true },
      });
      if (!refreshed?.pdfStorageKey || !refreshed?.pdfHash) {
        throw new NotFoundException('CONTRACT_PDF_NOT_FOUND');
      }
      const safeName = (contract.contractNo ?? contract.id).replace(/[^A-Za-z0-9_-]/g, '');
      return { storageKey: refreshed.pdfStorageKey, contentHash: refreshed.pdfHash, fileName: `${safeName || contract.id}.pdf` };
    }

    const safeName = (contract.contractNo ?? contract.id).replace(/[^A-Za-z0-9_-]/g, '');
    return {
      storageKey: contract.pdfStorageKey,
      contentHash: contract.pdfHash,
      fileName: `${safeName || contract.id}.pdf`,
    };
  }

  async getContractPdf(actorId: string, contractId: string) {
    const resolved = await this.resolveAuthorizedContractPdfMeta(actorId, contractId);
    const buffer = await this.contractPdf!.readAndVerify(resolved.storageKey, resolved.contentHash);
    return { buffer, fileName: resolved.fileName, contentHash: resolved.contentHash };
  }

  async getContractPdfStream(actorId: string, contractId: string) {
    const resolved = await this.resolveAuthorizedContractPdfMeta(actorId, contractId);
    const streamed = await this.contractPdf!.readAndVerifyStream(resolved.storageKey, resolved.contentHash);
    return {
      stream: streamed.stream,
      contentLength: streamed.contentLength,
      fileName: resolved.fileName,
      contentHash: resolved.contentHash,
    };
  }

  async listAdminContracts(
    actorId: string,
    query: { page?: string; limit?: string; status?: string; projectId?: string; q?: string },
  ) {
    await this.access.requireSystemPermission(actorId, 'contracts.manage');
    const page = query.page === undefined ? 1 : Number(query.page);
    const limit = query.limit === undefined ? 20 : Number(query.limit);
    if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
      throw new BadRequestException('INVALID_PAGINATION');
    }
    if (query.status !== undefined && !(CONTRACT_STATUSES as readonly string[]).includes(query.status)) {
      throw new BadRequestException('INVALID_CONTRACT_STATUS');
    }
    if (query.projectId !== undefined && !UUID_RE.test(query.projectId)) {
      throw new BadRequestException('INVALID_PROJECT_ID');
    }
    const search = query.q?.trim();
    if (search !== undefined && search.length > 150) {
      throw new BadRequestException('INVALID_CONTRACT_SEARCH');
    }

    const where: Prisma.CustomerContractWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.projectId ? { projectId: query.projectId } : {}),
      ...(search
        ? {
            OR: [
              { contractNo: { contains: search, mode: 'insensitive' } },
              { customerName: { contains: search, mode: 'insensitive' } },
              { customerPhone: { contains: search } },
              { customerEmail: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [total, items] = await Promise.all([
      this.db.customerContract.count({ where }),
      this.db.customerContract.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          contractNo: true,
          projectId: true,
          addendumOfId: true,
          customerUserId: true,
          customerName: true,
          customerPhone: true,
          customerEmail: true,
          title: true,
          totalAmount: true,
          currency: true,
          status: true,
          signedAt: true,
          terminatedAt: true,
          pdfHash: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
    ]);

    return {
      items: items.map(item => ({ ...item, totalAmount: toJsonAmount(item.totalAmount) })),
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    };
  }

  async getAdminContract(actorId: string, contractId: string) {
    await this.access.requireSystemPermission(actorId, 'contracts.manage');
    const contract = await this.db.customerContract.findUnique({
      where: { id: contractId },
      include: { payments: { orderBy: { createdAt: 'asc' } } },
    });
    if (!contract) throw new NotFoundException('CUSTOMER_CONTRACT_NOT_FOUND');
    return {
      ...contract,
      subtotalAmount: contract.subtotalAmount !== null ? toJsonAmount(contract.subtotalAmount) : toJsonAmount(contract.totalAmount),
      taxAmount: toJsonAmount(contract.taxAmount),
      totalAmount: toJsonAmount(contract.totalAmount),
      payments: contract.payments.map(payment => ({
        ...payment,
        amount: toJsonAmount(payment.amount),
        trackId: payment.trackId !== null ? payment.trackId.toString() : null,
        refNumber: payment.refNumber !== null ? payment.refNumber.toString() : null,
      })),
    };
  }

  async terminateContract(
    actorId: string,
    contractId: string,
    raw: unknown,
    ipAddress?: string,
    sessionId?: string,
    requestId?: string,
  ) {
    await this.access.requireSystemPermission(actorId, 'contracts.manage');
    const body = inputRecord(raw);
    if (typeof body.reason !== 'string' || body.reason.trim().length < 3 || body.reason.length > 1000) {
      throw new BadRequestException('INVALID_TERMINATION_REASON');
    }
    const reason = body.reason.trim();
    const terminatedAt = new Date();

    await this.db.$transaction(async tx => {
      const current = await tx.customerContract.findUnique({
        where: { id: contractId },
        select: { id: true, status: true, customerUserId: true, projectId: true },
      });
      if (!current) throw new NotFoundException('CUSTOMER_CONTRACT_NOT_FOUND');
      if (current.status === 'TERMINATED') throw new ConflictException('CONTRACT_ALREADY_TERMINATED');

      const updated = await tx.customerContract.updateMany({
        where: { id: contractId, status: { in: ['AWAITING_SIGNATURE', 'SIGNED'] } },
        data: {
          status: 'TERMINATED',
          terminatedAt,
          terminatedById: actorId,
          terminationReason: reason,
        },
      });
      if (!updated.count) throw new ConflictException('CONTRACT_ALREADY_TERMINATED');

      await tx.auditLog.create({
        data: {
          actorId,
          sessionId: sessionId ?? null,
          requestId: requestId ?? null,
          action: 'contract.terminated',
          resourceType: 'CustomerContract',
          resourceId: contractId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          ipAddress: ipAddress ?? null,
          oldValues: { status: current.status },
          newValues: { status: 'TERMINATED', reason, terminatedAt: terminatedAt.toISOString() },
        },
      });

      await tx.outboxEvent.upsert({
        where: { dedupeKey: `contract.terminated:${contractId}` },
        create: {
          aggregateType: 'CustomerContract',
          aggregateId: contractId,
          eventType: 'contract.terminated',
          dedupeKey: `contract.terminated:${contractId}`,
          payload: {
            contractId,
            customerUserId: current.customerUserId,
            projectId: current.projectId,
            terminatedById: actorId,
            reason,
            terminatedAt: terminatedAt.toISOString(),
          },
        },
        update: {},
      });
    });

    return this.getAdminContract(actorId, contractId);
  }

  private async ensureSignedPdfArtifact(contractId: string): Promise<void> {
    if (!this.contractPdf) return;
    const contract = await this.db.customerContract.findUnique({
      where: { id: contractId },
      select: {
        id: true,
        contractNo: true,
        title: true,
        locale: true,
        customerName: true,
        customerPhone: true,
        customerEmail: true,
        subtotalAmount: true,
        taxRateBps: true,
        taxAmount: true,
        requiresOfficialTaxInvoice: true,
        sellerProfileSnapshot: true,
        billingProfileSnapshot: true,
        planSnapshot: true,
        customParameterValues: true,
        totalAmount: true,
        currency: true,
        signedAt: true,
        signatureName: true,
        signatureIp: true,
        bodySnapshot: true,
        paymentSchedule: true,
        pdfStorageKey: true,
      },
    });
    if (!contract || contract.pdfStorageKey || !contract.signedAt || !contract.signatureName) return;

    const sellerSnap =
      contract.sellerProfileSnapshot && typeof contract.sellerProfileSnapshot === 'object' && !Array.isArray(contract.sellerProfileSnapshot)
        ? (contract.sellerProfileSnapshot as Record<string, unknown>)
        : null;
    const buyerSnap =
      contract.billingProfileSnapshot && typeof contract.billingProfileSnapshot === 'object' && !Array.isArray(contract.billingProfileSnapshot)
        ? (contract.billingProfileSnapshot as Record<string, unknown>)
        : null;
    const planSnap =
      contract.planSnapshot && typeof contract.planSnapshot === 'object' && !Array.isArray(contract.planSnapshot)
        ? (contract.planSnapshot as Record<string, unknown>)
        : null;
    const planFeatures = Array.isArray(planSnap?.features)
      ? planSnap.features.filter((f): f is string => typeof f === 'string')
      : [];
    const customParameters =
      contract.customParameterValues && typeof contract.customParameterValues === 'object' && !Array.isArray(contract.customParameterValues)
        ? Object.fromEntries(
            Object.entries(contract.customParameterValues as Record<string, unknown>)
              .filter(([, v]) => typeof v === 'string')
              .map(([k, v]) => [k, v as string]),
          )
        : {};

    const localeCfg = this.contractSettings
      ? await this.contractSettings.resolveLocaleConfig(contract.locale)
      : null;

    const readAssetSafe = async (assetId: unknown): Promise<Buffer | null> => {
      if (!this.storage || typeof assetId !== 'string' || !UUID_RE.test(assetId)) return null;
      try {
        const res = await this.storage.readVerifiedAssetBuffer(assetId);
        return res.buffer;
      } catch {
        return null;
      }
    };

    const [regularFontBuffer, boldFontBuffer, logoImageBuffer, signatureImageBuffer, stampImageBuffer] = await Promise.all([
      readAssetSafe(localeCfg?.regularFontAssetId),
      readAssetSafe(localeCfg?.boldFontAssetId),
      readAssetSafe(sellerSnap?.logoAssetId),
      readAssetSafe(sellerSnap?.signatureAssetId),
      readAssetSafe(sellerSnap?.stampAssetId),
    ]);

    const localeLabels =
      localeCfg?.labels && typeof localeCfg.labels === 'object' && !Array.isArray(localeCfg.labels)
        ? Object.fromEntries(
            Object.entries(localeCfg.labels as Record<string, unknown>)
              .filter(([, v]) => typeof v === 'string')
              .map(([k, v]) => [k, v as string]),
          )
        : undefined;

    const artifact = await this.contractPdf.createImmutablePdf({
      id: contract.id,
      contractNo: contract.contractNo,
      title: contract.title,
      customerName: contract.customerName,
      customerPhone: contract.customerPhone,
      customerEmail: contract.customerEmail,
      sellerName: typeof sellerSnap?.sellerName === 'string' ? sellerSnap.sellerName : null,
      sellerNationalId: typeof sellerSnap?.sellerNationalId === 'string' ? sellerSnap.sellerNationalId : null,
      sellerEconomicCode: typeof sellerSnap?.sellerEconomicCode === 'string' ? sellerSnap.sellerEconomicCode : null,
      sellerAddress: typeof sellerSnap?.sellerAddress === 'string' ? sellerSnap.sellerAddress : null,
      signatoryName: typeof sellerSnap?.signatoryName === 'string' ? sellerSnap.signatoryName : null,
      signatoryTitle: typeof sellerSnap?.signatoryTitle === 'string' ? sellerSnap.signatoryTitle : null,
      buyerLegalName: typeof buyerSnap?.legalFullName === 'string' ? buyerSnap.legalFullName : null,
      buyerNationalId:
        typeof buyerSnap?.companyNationalId === 'string'
          ? buyerSnap.companyNationalId
          : typeof buyerSnap?.nationalId === 'string'
            ? buyerSnap.nationalId
            : null,
      buyerAddress: typeof buyerSnap?.address === 'string' ? buyerSnap.address : null,
      customParameters,
      planFeatures,
      subtotalAmount: (contract.subtotalAmount ?? contract.totalAmount).toString(),
      taxRateBps: contract.taxRateBps,
      taxAmount: contract.taxAmount.toString(),
      requiresOfficialTaxInvoice: contract.requiresOfficialTaxInvoice,
      signatureAssetHash: typeof sellerSnap?.signatureAssetSha256 === 'string' ? sellerSnap.signatureAssetSha256 : null,
      stampAssetHash: typeof sellerSnap?.stampAssetSha256 === 'string' ? sellerSnap.stampAssetSha256 : null,
      totalAmount: contract.totalAmount.toString(),
      currency: contract.currency,
      signedAt: contract.signedAt,
      signatureName: contract.signatureName,
      signatureIp: contract.signatureIp,
      bodySnapshot: contract.bodySnapshot,
      paymentSchedule: contract.paymentSchedule,
      layout: localeCfg
        ? {
            locale: localeCfg.locale,
            direction: localeCfg.direction,
            pageSize: localeCfg.pageSize,
            marginTopMm: localeCfg.marginTopMm,
            marginRightMm: localeCfg.marginRightMm,
            marginBottomMm: localeCfg.marginBottomMm,
            marginLeftMm: localeCfg.marginLeftMm,
            fontSizePt: localeCfg.fontSizePt,
            headingFontSizePt: localeCfg.headingFontSizePt,
            lineHeight: localeCfg.lineHeight,
            showPageNumbers: localeCfg.showPageNumbers,
            pageNumberFormat: localeCfg.pageNumberFormat,
            showHeader: localeCfg.showHeader,
            showFooter: localeCfg.showFooter,
            showFeaturesTable: localeCfg.showFeaturesTable,
            showPaymentScheduleTable: localeCfg.showPaymentScheduleTable,
            showSignatureStampBox: localeCfg.showSignatureStampBox,
            primaryColorHex: localeCfg.primaryColorHex,
            accentColorHex: localeCfg.accentColorHex,
            labels: localeLabels,
            regularFontBuffer,
            boldFontBuffer,
            logoImageBuffer,
            signatureImageBuffer,
            stampImageBuffer,
          }
        : {
            locale: contract.locale,
            logoImageBuffer,
            signatureImageBuffer,
            stampImageBuffer,
          },
    });

    await this.db.customerContract.updateMany({
      where: { id: contract.id, pdfStorageKey: null },
      data: { pdfStorageKey: artifact.storageKey, pdfHash: artifact.hash },
    });
  }

  private hashStepUpOtp(secret: string, phone: string, contractId: string, code: string): string {
    return createHmac('sha256', secret).update(`step-up:contract.sign:${contractId}:${phone}:${code}`).digest('hex');
  }

  private generateContractNo(): string {
    const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const suffix = randomBytes(3).toString('hex').toUpperCase();
    return `CNT-${datePart}-${suffix}`;
  }

  private versionData(body: Record<string, unknown>) {
    if (typeof body.title !== 'string' || !body.title.trim() || body.title.length > 200) throw new BadRequestException('INVALID_CONTRACT_TITLE');
    if (typeof body.body !== 'string' || !body.body.trim() || body.body.length > 100_000) throw new BadRequestException('INVALID_CONTRACT_BODY');
    const locale = body.locale === undefined ? 'fa' : body.locale;
    if (typeof locale !== 'string' || !/^[a-z]{2,8}(?:-[a-zA-Z]{2,8})?$/.test(locale.trim())) {
      throw new BadRequestException('INVALID_CONTRACT_LOCALE');
    }
    const placeholders = body.placeholders ?? [];
    if (!Array.isArray(placeholders) || placeholders.length > 100 || !placeholders.every(item => typeof item === 'string' && /^[a-zA-Z][a-zA-Z0-9_]{0,99}$/.test(item)) || new Set(placeholders).size !== placeholders.length) throw new BadRequestException('INVALID_CONTRACT_PLACEHOLDERS');
    return { title: body.title.trim(), locale: locale.trim().toLowerCase(), body: body.body.trim(), placeholders: placeholders as Prisma.InputJsonValue };
  }

  private async ensurePlan(planId: string) {
    const plan = await this.db.servicePlan.findFirst({ where: { id: planId, deletedAt: null }, select: { id: true } });
    if (!plan) throw new NotFoundException('SERVICE_PLAN_NOT_FOUND');
  }

  private isUniqueViolation(error: unknown) { return typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002'; }
}
