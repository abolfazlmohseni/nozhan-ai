import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import {
  AuditSource,
  AuditStatus,
  ContractParameterInputType,
  ContractParameterStage,
  CustomerType,
  MediaKind,
  TextDirection,
} from '../../generated/prisma/enums.js';
import { randomBytes } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuthorizationService } from '../authorization/authorization.service.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PARAM_KEY_RE = /^[a-zA-Z][a-zA-Z0-9_]{1,60}$/;
const LOCALE_RE = /^[a-z]{2,8}(?:-[a-zA-Z]{2,8})?$/;
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const PAGE_SIZES = ['A4', 'A5', 'LETTER'] as const;
const FONT_MIMES = new Set(['font/ttf', 'font/otf', 'application/x-font-ttf', 'application/x-font-otf']);
const DOMAIN_RE = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/i;
const INPUT_TYPES = ['TEXT', 'DOMAIN', 'URL', 'NUMBER', 'DATE', 'SELECT'] as const;
const STAGES = ['BEFORE_SIGN', 'AFTER_PAYMENT'] as const;

const BUILTIN_CONTRACT_PLACEHOLDERS = new Set([
  'customerName',
  'customerPhone',
  'customerEmail',
  'planName',
  'price',
  'subtotalAmount',
  'taxRatePercent',
  'taxAmount',
  'totalAmount',
  'requiresOfficialTaxInvoice',
  'currency',
  'deliveryDays',
  'revisions',
  'legalFullName',
  'customerType',
  'nationalId',
  'companyNationalId',
  'registrationNo',
  'economicCode',
  'postalCode',
  'address',
  'representativeName',
  'sellerName',
  'sellerNationalId',
  'sellerRegistrationNo',
  'sellerEconomicCode',
  'sellerPhone',
  'sellerPostalCode',
  'sellerAddress',
  'signatoryName',
  'signatoryTitle',
]);

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new BadRequestException('INVALID_REQUEST_BODY');
  }
  return value as Record<string, unknown>;
}

export interface ContractTaxResolution {
  requiresOfficialTaxInvoice: boolean;
  sellerProfileType: CustomerType;
  taxRateBps: number;
  taxAmount: bigint;
  subtotalAmount: bigint;
  totalAmount: bigint;
}

export function calculateContractTax(
  subtotalAmount: bigint,
  customerType: CustomerType,
  explicitOfficialTaxInvoice: boolean | undefined,
  sellerSettings: {
    officialTaxInvoiceEnabled: boolean;
    defaultTaxRateBps: number;
  } | null,
): ContractTaxResolution {
  const requiresOfficialTaxInvoice =
    explicitOfficialTaxInvoice !== undefined
      ? explicitOfficialTaxInvoice
      : customerType === CustomerType.ORGANIZATION;
  const sellerProfileType = requiresOfficialTaxInvoice ? CustomerType.ORGANIZATION : CustomerType.INDIVIDUAL;

  const effectiveTaxRateBps =
    requiresOfficialTaxInvoice
      ? (sellerSettings?.defaultTaxRateBps ?? 1000)
      : (sellerSettings?.officialTaxInvoiceEnabled ? sellerSettings.defaultTaxRateBps : 0);

  const taxAmount = (subtotalAmount * BigInt(effectiveTaxRateBps)) / 10_000n;
  const totalAmount = subtotalAmount + taxAmount;

  return {
    requiresOfficialTaxInvoice,
    sellerProfileType,
    taxRateBps: effectiveTaxRateBps,
    taxAmount,
    subtotalAmount,
    totalAmount,
  };
}

export function normalizeAndValidateCustomParamValue(
  param: { key: string; inputType: ContractParameterInputType; options: unknown },
  rawValue: unknown,
): string {
  if (typeof rawValue !== 'string' && typeof rawValue !== 'number') {
    throw new BadRequestException(`INVALID_CONTRACT_PARAMETER_VALUE:${param.key}`);
  }
  const str = String(rawValue).trim();
  if (!str || str.length > 500) {
    throw new BadRequestException(`INVALID_CONTRACT_PARAMETER_VALUE:${param.key}`);
  }

  switch (param.inputType) {
    case ContractParameterInputType.DOMAIN: {
      const normalized = str.replace(/^https?:\/\//i, '').replace(/\/.*$/, '').replace(/^www\./i, '').toLowerCase();
      if (!DOMAIN_RE.test(normalized)) {
        throw new BadRequestException(`INVALID_DOMAIN_VALUE:${param.key}`);
      }
      return normalized;
    }
    case ContractParameterInputType.URL: {
      if (!/^https?:\/\/\S+$/i.test(str)) {
        throw new BadRequestException(`INVALID_URL_VALUE:${param.key}`);
      }
      return str;
    }
    case ContractParameterInputType.NUMBER: {
      if (!/^-?\d+(?:\.\d+)?$/.test(str)) {
        throw new BadRequestException(`INVALID_NUMBER_VALUE:${param.key}`);
      }
      return str;
    }
    case ContractParameterInputType.DATE: {
      if (Number.isNaN(Date.parse(str))) {
        throw new BadRequestException(`INVALID_DATE_VALUE:${param.key}`);
      }
      return str;
    }
    case ContractParameterInputType.SELECT: {
      const options = Array.isArray(param.options)
        ? param.options.filter((o): o is string => typeof o === 'string')
        : [];
      if (options.length > 0 && !options.includes(str)) {
        throw new BadRequestException(`INVALID_SELECT_VALUE:${param.key}`);
      }
      return str;
    }
    case ContractParameterInputType.TEXT:
    default:
      return str;
  }
}

@Injectable()
export class ContractSettingsService {
  constructor(
    private readonly db: PrismaService,
    private readonly authorization: AuthorizationService,
  ) {}

  // =========================================================================
  // 1. Seller Legal & Tax Profiles (INDIVIDUAL / ORGANIZATION)
  // =========================================================================

  async listAdminSettings(actorId: string) {
    await this.authorization.requireSystemPermission(actorId, 'contracts.manage');
    const profiles = await this.db.contractSettingsProfile.findMany({
      orderBy: { profileType: 'asc' },
      include: {
        signatureAsset: { select: { id: true, originalFileName: true, detectedMimeType: true, storedSha256: true } },
        stampAsset: { select: { id: true, originalFileName: true, detectedMimeType: true, storedSha256: true } },
        logoAsset: { select: { id: true, originalFileName: true, detectedMimeType: true, storedSha256: true } },
      },
    });
    return profiles.map(p => this.serializeProfile(p));
  }

  async upsertAdminProfile(actorId: string, rawProfileType: string, raw: unknown, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'contracts.manage');
    if (rawProfileType !== CustomerType.INDIVIDUAL && rawProfileType !== CustomerType.ORGANIZATION) {
      throw new BadRequestException('INVALID_CONTRACT_SETTINGS_PROFILE_TYPE');
    }
    const profileType = rawProfileType as CustomerType;
    const body = asRecord(raw);

    if (typeof body.sellerName !== 'string' || body.sellerName.trim().length < 2 || body.sellerName.length > 200) {
      throw new BadRequestException('INVALID_SELLER_NAME');
    }
    const sellerName = body.sellerName.trim();
    const sellerNationalId = this.optionalCleanString(body.sellerNationalId, 20, 'INVALID_SELLER_NATIONAL_ID');
    const sellerRegistrationNo = this.optionalCleanString(body.sellerRegistrationNo, 50, 'INVALID_SELLER_REGISTRATION_NO');
    const sellerEconomicCode = this.optionalCleanString(body.sellerEconomicCode, 50, 'INVALID_SELLER_ECONOMIC_CODE');
    const sellerPhone = this.optionalCleanString(body.sellerPhone, 30, 'INVALID_SELLER_PHONE');
    const sellerEmail = this.optionalCleanString(body.sellerEmail, 254, 'INVALID_SELLER_EMAIL');
    const sellerPostalCode = this.optionalCleanString(body.sellerPostalCode, 20, 'INVALID_SELLER_POSTAL_CODE');
    const sellerAddress = this.optionalCleanString(body.sellerAddress, 1000, 'INVALID_SELLER_ADDRESS');
    const signatoryName = this.optionalCleanString(body.signatoryName, 150, 'INVALID_SIGNATORY_NAME');
    const signatoryTitle = this.optionalCleanString(body.signatoryTitle, 120, 'INVALID_SIGNATORY_TITLE');
    const defaultFooterNote = this.optionalCleanString(body.defaultFooterNote, 1000, 'INVALID_DEFAULT_FOOTER_NOTE');

    const signatureAssetId = this.optionalUuid(body.signatureAssetId, 'INVALID_SIGNATURE_ASSET_ID');
    const stampAssetId = this.optionalUuid(body.stampAssetId, 'INVALID_STAMP_ASSET_ID');
    const logoAssetId = this.optionalUuid(body.logoAssetId, 'INVALID_LOGO_ASSET_ID');

    const officialTaxInvoiceEnabled =
      body.officialTaxInvoiceEnabled === undefined
        ? profileType === CustomerType.ORGANIZATION
        : body.officialTaxInvoiceEnabled === true;

    const requirePaymentForPdfDownload = body.requirePaymentForPdfDownload === true;

    const defaultTaxRateBps =
      body.defaultTaxRateBps === undefined
        ? (officialTaxInvoiceEnabled ? 1000 : 0)
        : body.defaultTaxRateBps;
    if (!Number.isSafeInteger(defaultTaxRateBps) || (defaultTaxRateBps as number) < 0 || (defaultTaxRateBps as number) > 10_000) {
      throw new BadRequestException('INVALID_DEFAULT_TAX_RATE_BPS');
    }
    const taxTitle =
      typeof body.taxTitle === 'string' && body.taxTitle.trim()
        ? body.taxTitle.trim().slice(0, 120)
        : (officialTaxInvoiceEnabled ? 'مالیات بر ارزش افزوده' : 'بدون مالیات ارزش افزوده');
    const isActive = body.isActive === undefined ? true : body.isActive === true;

    return this.db.$transaction(async tx => {
      const assetChecks = [
        { id: signatureAssetId, code: 'SIGNATURE_ASSET_NOT_FOUND' },
        { id: stampAssetId, code: 'STAMP_ASSET_NOT_FOUND' },
        { id: logoAssetId, code: 'LOGO_ASSET_NOT_FOUND' },
      ];
      for (const check of assetChecks) {
        if (!check.id) continue;
        const asset = await tx.mediaAsset.findFirst({
          where: { id: check.id, deletedAt: null },
          select: { id: true, mediaKind: true },
        });
        if (!asset) throw new NotFoundException(check.code);
        if (asset.mediaKind !== MediaKind.IMAGE) {
          throw new BadRequestException('CONTRACT_BRANDING_ASSET_MUST_BE_IMAGE');
        }
      }

      const saved = await tx.contractSettingsProfile.upsert({
        where: { profileType },
        create: {
          profileType,
          sellerName,
          sellerNationalId,
          sellerRegistrationNo,
          sellerEconomicCode,
          sellerPhone,
          sellerEmail,
          sellerPostalCode,
          sellerAddress,
          signatoryName,
          signatoryTitle,
          signatureAssetId,
          stampAssetId,
          logoAssetId,
          officialTaxInvoiceEnabled,
          requirePaymentForPdfDownload,
          defaultTaxRateBps: defaultTaxRateBps as number,
          taxTitle,
          defaultFooterNote,
          isActive,
          updatedById: actorId,
        },
        update: {
          sellerName,
          sellerNationalId,
          sellerRegistrationNo,
          sellerEconomicCode,
          sellerPhone,
          sellerEmail,
          sellerPostalCode,
          sellerAddress,
          signatoryName,
          signatoryTitle,
          signatureAssetId,
          stampAssetId,
          logoAssetId,
          officialTaxInvoiceEnabled,
          requirePaymentForPdfDownload,
          defaultTaxRateBps: defaultTaxRateBps as number,
          taxTitle,
          defaultFooterNote,
          isActive,
          updatedById: actorId,
        },
        include: {
          signatureAsset: { select: { id: true, originalFileName: true, detectedMimeType: true, storedSha256: true } },
          stampAsset: { select: { id: true, originalFileName: true, detectedMimeType: true, storedSha256: true } },
          logoAsset: { select: { id: true, originalFileName: true, detectedMimeType: true, storedSha256: true } },
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'contract.settings.updated',
          resourceType: 'ContractSettingsProfile',
          resourceId: saved.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: {
            profileType,
            sellerName,
            officialTaxInvoiceEnabled,
            requirePaymentForPdfDownload,
            defaultTaxRateBps: defaultTaxRateBps as number,
            hasSignature: Boolean(signatureAssetId),
            hasStamp: Boolean(stampAssetId),
            hasLogo: Boolean(logoAssetId),
          },
        },
      });

      return this.serializeProfile(saved);
    });
  }

  async getPublicTaxPreview(rawCustomerType?: string, rawRequiresOfficialTaxInvoice?: string) {
    const customerType =
      rawCustomerType === CustomerType.ORGANIZATION ? CustomerType.ORGANIZATION : CustomerType.INDIVIDUAL;
    const explicitTax =
      rawRequiresOfficialTaxInvoice === undefined
        ? undefined
        : rawRequiresOfficialTaxInvoice === 'true';
    const targetProfileType =
      explicitTax === true || (explicitTax === undefined && customerType === CustomerType.ORGANIZATION)
        ? CustomerType.ORGANIZATION
        : CustomerType.INDIVIDUAL;

    const settings = await this.db.contractSettingsProfile.findUnique({
      where: { profileType: targetProfileType },
      select: {
        profileType: true,
        officialTaxInvoiceEnabled: true,
        requirePaymentForPdfDownload: true,
        defaultTaxRateBps: true,
        taxTitle: true,
      },
    });

    const taxRateBps =
      targetProfileType === CustomerType.ORGANIZATION
        ? (settings?.defaultTaxRateBps ?? 1000)
        : (settings?.officialTaxInvoiceEnabled ? settings.defaultTaxRateBps : 0);

    return {
      customerType,
      sellerProfileType: targetProfileType,
      requiresOfficialTaxInvoice: targetProfileType === CustomerType.ORGANIZATION,
      requirePaymentForPdfDownload: settings?.requirePaymentForPdfDownload ?? false,
      taxRateBps,
      taxRatePercent: Number((taxRateBps / 100).toFixed(2)),
      taxTitle: settings?.taxTitle ?? (taxRateBps > 0 ? 'مالیات بر ارزش افزوده' : 'بدون مالیات ارزش افزوده'),
    };
  }

  async resolveSellerSnapshotForContract(
    customerType: CustomerType,
    explicitOfficialTaxInvoice: boolean | undefined,
  ) {
    const requiresOfficialTaxInvoice =
      explicitOfficialTaxInvoice !== undefined
        ? explicitOfficialTaxInvoice
        : customerType === CustomerType.ORGANIZATION;
    const targetProfileType = requiresOfficialTaxInvoice ? CustomerType.ORGANIZATION : CustomerType.INDIVIDUAL;

    const profile = await this.db.contractSettingsProfile.findUnique({
      where: { profileType: targetProfileType },
      include: {
        signatureAsset: { select: { id: true, storedSha256: true, originalFileName: true } },
        stampAsset: { select: { id: true, storedSha256: true, originalFileName: true } },
        logoAsset: { select: { id: true, storedSha256: true, originalFileName: true } },
      },
    });

    return {
      requiresOfficialTaxInvoice,
      sellerProfileType: targetProfileType,
      profile,
    };
  }

  // =========================================================================
  // 2. Dynamic Custom Contract Parameters (e.g. domain collected after payment)
  // =========================================================================

  async listCustomParameters(actorId: string) {
    await this.authorization.requireSystemPermission(actorId, 'contracts.manage');
    return this.db.contractCustomParameter.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async listActiveCustomParameters() {
    return this.db.contractCustomParameter.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async createCustomParameter(actorId: string, raw: unknown, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'contracts.manage');
    const body = asRecord(raw);
    if (typeof body.key !== 'string' || !PARAM_KEY_RE.test(body.key.trim())) {
      throw new BadRequestException('INVALID_CONTRACT_PARAMETER_KEY');
    }
    const key = body.key.trim();
    if (BUILTIN_CONTRACT_PLACEHOLDERS.has(key)) {
      throw new ConflictException('CONTRACT_PARAMETER_KEY_RESERVED');
    }
    if (typeof body.label !== 'string' || !body.label.trim() || body.label.length > 150) {
      throw new BadRequestException('INVALID_CONTRACT_PARAMETER_LABEL');
    }
    const inputType = body.inputType === undefined ? ContractParameterInputType.TEXT : body.inputType;
    if (typeof inputType !== 'string' || !(INPUT_TYPES as readonly string[]).includes(inputType)) {
      throw new BadRequestException('INVALID_CONTRACT_PARAMETER_INPUT_TYPE');
    }
    const collectionStage = body.collectionStage === undefined ? ContractParameterStage.BEFORE_SIGN : body.collectionStage;
    if (typeof collectionStage !== 'string' || !(STAGES as readonly string[]).includes(collectionStage)) {
      throw new BadRequestException('INVALID_CONTRACT_PARAMETER_STAGE');
    }

    const options = this.validateOptions(inputType as ContractParameterInputType, body.options);
    const label = body.label.trim();
    const description = this.optionalCleanString(body.description, 500, 'INVALID_CONTRACT_PARAMETER_DESCRIPTION');
    const required = body.required === undefined ? true : body.required === true;
    const blocksPdfDownload = body.blocksPdfDownload === true;
    const sortOrder = body.sortOrder === undefined ? 0 : body.sortOrder;
    if (!Number.isSafeInteger(sortOrder)) throw new BadRequestException('INVALID_SORT_ORDER');

    return this.db.$transaction(async tx => {
      const existing = await tx.contractCustomParameter.findUnique({ where: { key }, select: { id: true } });
      if (existing) throw new ConflictException('CONTRACT_PARAMETER_KEY_EXISTS');

      const created = await tx.contractCustomParameter.create({
        data: {
          key,
          label,
          description,
          inputType: inputType as ContractParameterInputType,
          options: options ? (options as Prisma.InputJsonValue) : undefined,
          collectionStage: collectionStage as ContractParameterStage,
          required,
          blocksPdfDownload,
          isActive: true,
          sortOrder: sortOrder as number,
          createdById: actorId,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'contract.parameter.created',
          resourceType: 'ContractCustomParameter',
          resourceId: created.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { key, label, inputType, collectionStage, required, blocksPdfDownload },
        },
      });

      return created;
    });
  }

  async updateCustomParameter(actorId: string, parameterId: string, raw: unknown, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'contracts.manage');
    const body = asRecord(raw);

    return this.db.$transaction(async tx => {
      const current = await tx.contractCustomParameter.findUnique({ where: { id: parameterId } });
      if (!current) throw new NotFoundException('CONTRACT_PARAMETER_NOT_FOUND');

      const data: Prisma.ContractCustomParameterUpdateInput = {};
      if (body.label !== undefined) {
        if (typeof body.label !== 'string' || !body.label.trim() || body.label.length > 150) {
          throw new BadRequestException('INVALID_CONTRACT_PARAMETER_LABEL');
        }
        data.label = body.label.trim();
      }
      if (body.description !== undefined) {
        data.description = this.optionalCleanString(body.description, 500, 'INVALID_CONTRACT_PARAMETER_DESCRIPTION');
      }
      if (body.collectionStage !== undefined) {
        if (typeof body.collectionStage !== 'string' || !(STAGES as readonly string[]).includes(body.collectionStage)) {
          throw new BadRequestException('INVALID_CONTRACT_PARAMETER_STAGE');
        }
        data.collectionStage = body.collectionStage as ContractParameterStage;
      }
      if (body.required !== undefined) data.required = body.required === true;
      if (body.blocksPdfDownload !== undefined) data.blocksPdfDownload = body.blocksPdfDownload === true;
      if (body.isActive !== undefined) data.isActive = body.isActive === true;
      if (body.sortOrder !== undefined) {
        if (!Number.isSafeInteger(body.sortOrder)) throw new BadRequestException('INVALID_SORT_ORDER');
        data.sortOrder = body.sortOrder as number;
      }
      if (body.options !== undefined) {
        const opts = this.validateOptions(current.inputType, body.options);
        data.options = opts ? (opts as Prisma.InputJsonValue) : undefined;
      }

      const updated = await tx.contractCustomParameter.update({ where: { id: parameterId }, data });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'contract.parameter.updated',
          resourceType: 'ContractCustomParameter',
          resourceId: parameterId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: {
            key: updated.key,
            collectionStage: updated.collectionStage,
            blocksPdfDownload: updated.blocksPdfDownload,
            isActive: updated.isActive,
          },
        },
      });

      return updated;
    });
  }

  async deleteCustomParameter(actorId: string, parameterId: string, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'contracts.manage');
    return this.db.$transaction(async tx => {
      const current = await tx.contractCustomParameter.findUnique({ where: { id: parameterId } });
      if (!current) throw new NotFoundException('CONTRACT_PARAMETER_NOT_FOUND');

      const updated = await tx.contractCustomParameter.update({
        where: { id: parameterId },
        data: { isActive: false },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'contract.parameter.disabled',
          resourceType: 'ContractCustomParameter',
          resourceId: parameterId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          oldValues: { key: current.key, isActive: current.isActive },
        },
      });

      return updated;
    });
  }

  // =========================================================================
  // 3. Multi-Language Document PDF Settings (Fonts, Margins, Numbering, Tables)
  // =========================================================================

  async listDocumentLocales(actorId: string) {
    await this.authorization.requireSystemPermission(actorId, 'contracts.manage');
    const items = await this.db.documentLocaleConfig.findMany({
      orderBy: [{ isDefault: 'desc' }, { locale: 'asc' }],
      include: {
        regularFontAsset: { select: { id: true, originalFileName: true, detectedMimeType: true } },
        boldFontAsset: { select: { id: true, originalFileName: true, detectedMimeType: true } },
      },
    });
    return items.map(item => this.serializeLocale(item));
  }

  async upsertDocumentLocale(actorId: string, rawLocale: string, raw: unknown, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'contracts.manage');
    const locale = rawLocale.trim().toLowerCase();
    if (!LOCALE_RE.test(locale)) throw new BadRequestException('INVALID_LOCALE_CODE');

    const body = asRecord(raw);
    if (typeof body.name !== 'string' || !body.name.trim() || body.name.length > 100) {
      throw new BadRequestException('INVALID_LOCALE_NAME');
    }
    const name = body.name.trim();
    const direction = body.direction === TextDirection.LTR ? TextDirection.LTR : TextDirection.RTL;
    const isDefault = body.isDefault === true;
    const isActive = body.isActive === undefined ? true : body.isActive === true;

    const regularFontAssetId = this.optionalUuid(body.regularFontAssetId, 'INVALID_REGULAR_FONT_ASSET_ID');
    const boldFontAssetId = this.optionalUuid(body.boldFontAssetId, 'INVALID_BOLD_FONT_ASSET_ID');

    const fontSizePt = this.validateIntRange(body.fontSizePt, 11, 8, 20, 'INVALID_FONT_SIZE_PT');
    const headingFontSizePt = this.validateIntRange(body.headingFontSizePt, 15, 10, 30, 'INVALID_HEADING_FONT_SIZE_PT');
    const lineHeight = body.lineHeight === undefined ? 1.6 : body.lineHeight;
    if (typeof lineHeight !== 'number' || !Number.isFinite(lineHeight) || lineHeight < 1.0 || lineHeight > 2.5) {
      throw new BadRequestException('INVALID_LINE_HEIGHT');
    }

    const pageSize = body.pageSize === undefined ? 'A4' : body.pageSize;
    if (typeof pageSize !== 'string' || !(PAGE_SIZES as readonly string[]).includes(pageSize)) {
      throw new BadRequestException('INVALID_PAGE_SIZE');
    }

    const marginTopMm = this.validateIntRange(body.marginTopMm, 20, 5, 60, 'INVALID_MARGIN_MM');
    const marginRightMm = this.validateIntRange(body.marginRightMm, 18, 5, 60, 'INVALID_MARGIN_MM');
    const marginBottomMm = this.validateIntRange(body.marginBottomMm, 22, 5, 60, 'INVALID_MARGIN_MM');
    const marginLeftMm = this.validateIntRange(body.marginLeftMm, 18, 5, 60, 'INVALID_MARGIN_MM');

    const contractNoPrefix = this.validatePrefix(body.contractNoPrefix, 'CNT', 'INVALID_CONTRACT_NO_PREFIX');
    const invoiceNoPrefix = this.validatePrefix(body.invoiceNoPrefix, 'INV', 'INVALID_INVOICE_NO_PREFIX');
    const numberSeparator =
      body.numberSeparator === undefined
        ? '-'
        : typeof body.numberSeparator === 'string' && body.numberSeparator.length <= 5
          ? body.numberSeparator
          : (() => {
              throw new BadRequestException('INVALID_NUMBER_SEPARATOR');
            })();
    const includeDateInNumber = body.includeDateInNumber === undefined ? true : body.includeDateInNumber === true;

    const showPageNumbers = body.showPageNumbers === undefined ? true : body.showPageNumbers === true;
    const pageNumberFormat =
      typeof body.pageNumberFormat === 'string' && body.pageNumberFormat.trim() && body.pageNumberFormat.length <= 80
        ? body.pageNumberFormat.trim()
        : direction === TextDirection.RTL
          ? 'صفحه {page} از {total}'
          : 'Page {page} of {total}';

    const showHeader = body.showHeader === undefined ? true : body.showHeader === true;
    const showFooter = body.showFooter === undefined ? true : body.showFooter === true;
    const showFeaturesTable = body.showFeaturesTable === undefined ? true : body.showFeaturesTable === true;
    const showPaymentScheduleTable = body.showPaymentScheduleTable === undefined ? true : body.showPaymentScheduleTable === true;
    const showSignatureStampBox = body.showSignatureStampBox === undefined ? true : body.showSignatureStampBox === true;

    const primaryColorHex = this.validateHexColor(body.primaryColorHex, '#0F172A', 'INVALID_PRIMARY_COLOR_HEX');
    const accentColorHex = this.validateHexColor(body.accentColorHex, '#0D9488', 'INVALID_ACCENT_COLOR_HEX');
    const labels =
      body.labels && typeof body.labels === 'object' && !Array.isArray(body.labels)
        ? Object.fromEntries(
            Object.entries(body.labels as Record<string, unknown>)
              .filter(([, v]) => typeof v === 'string' && v.trim().length > 0)
              .map(([k, v]) => [k, (v as string).trim().slice(0, 150)]),
          )
        : {};

    return this.db.$transaction(async tx => {
      for (const fontCheck of [
        { id: regularFontAssetId, code: 'REGULAR_FONT_ASSET_NOT_FOUND' },
        { id: boldFontAssetId, code: 'BOLD_FONT_ASSET_NOT_FOUND' },
      ]) {
        if (!fontCheck.id) continue;
        const asset = await tx.mediaAsset.findFirst({
          where: { id: fontCheck.id, deletedAt: null },
          select: { id: true, detectedMimeType: true },
        });
        if (!asset) throw new NotFoundException(fontCheck.code);
        if (!FONT_MIMES.has(asset.detectedMimeType)) {
          throw new BadRequestException('DOCUMENT_FONT_ASSET_MUST_BE_TTF_OR_OTF');
        }
      }

      if (isDefault) {
        await tx.documentLocaleConfig.updateMany({ where: { isDefault: true, locale: { not: locale } }, data: { isDefault: false } });
      }

      const saved = await tx.documentLocaleConfig.upsert({
        where: { locale },
        create: {
          locale,
          name,
          direction,
          isDefault,
          isActive,
          regularFontAssetId,
          boldFontAssetId,
          fontSizePt,
          headingFontSizePt,
          lineHeight,
          pageSize,
          marginTopMm,
          marginRightMm,
          marginBottomMm,
          marginLeftMm,
          contractNoPrefix,
          invoiceNoPrefix,
          numberSeparator,
          includeDateInNumber,
          showPageNumbers,
          pageNumberFormat,
          showHeader,
          showFooter,
          showFeaturesTable,
          showPaymentScheduleTable,
          showSignatureStampBox,
          primaryColorHex,
          accentColorHex,
          labels: labels as Prisma.InputJsonValue,
          updatedById: actorId,
        },
        update: {
          name,
          direction,
          isDefault,
          isActive,
          regularFontAssetId,
          boldFontAssetId,
          fontSizePt,
          headingFontSizePt,
          lineHeight,
          pageSize,
          marginTopMm,
          marginRightMm,
          marginBottomMm,
          marginLeftMm,
          contractNoPrefix,
          invoiceNoPrefix,
          numberSeparator,
          includeDateInNumber,
          showPageNumbers,
          pageNumberFormat,
          showHeader,
          showFooter,
          showFeaturesTable,
          showPaymentScheduleTable,
          showSignatureStampBox,
          primaryColorHex,
          accentColorHex,
          ...(Object.keys(labels).length > 0 ? { labels: labels as Prisma.InputJsonValue } : {}),
          updatedById: actorId,
        },
        include: {
          regularFontAsset: { select: { id: true, originalFileName: true, detectedMimeType: true } },
          boldFontAsset: { select: { id: true, originalFileName: true, detectedMimeType: true } },
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'contract.locale_settings.updated',
          resourceType: 'DocumentLocaleConfig',
          resourceId: saved.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: {
            locale,
            direction,
            pageSize,
            margins: [marginTopMm, marginRightMm, marginBottomMm, marginLeftMm],
            contractNoPrefix,
            invoiceNoPrefix,
            hasRegularFont: Boolean(regularFontAssetId),
            hasBoldFont: Boolean(boldFontAssetId),
          },
        },
      });

      return this.serializeLocale(saved);
    });
  }

  async disableDocumentLocale(actorId: string, rawLocale: string, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'contracts.manage');
    const locale = rawLocale.trim().toLowerCase();
    return this.db.$transaction(async tx => {
      const current = await tx.documentLocaleConfig.findUnique({ where: { locale } });
      if (!current) throw new NotFoundException('DOCUMENT_LOCALE_NOT_FOUND');
      if (current.isDefault) throw new ConflictException('CANNOT_DISABLE_DEFAULT_LOCALE');

      const updated = await tx.documentLocaleConfig.update({
        where: { locale },
        data: { isActive: false, updatedById: actorId },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'contract.locale_settings.disabled',
          resourceType: 'DocumentLocaleConfig',
          resourceId: current.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          oldValues: { locale, isActive: current.isActive },
        },
      });

      return updated;
    });
  }

  async resolveLocaleConfig(locale?: string | null) {
    if (locale) {
      const exact = await this.db.documentLocaleConfig.findFirst({
        where: { locale: locale.trim().toLowerCase(), isActive: true },
      });
      if (exact) return exact;
    }
    return this.db.documentLocaleConfig.findFirst({
      where: { isActive: true },
      orderBy: [{ isDefault: 'desc' }, { locale: 'asc' }],
    });
  }

  formatDocumentNumber(
    kind: 'CONTRACT' | 'INVOICE',
    localeConfig?: { contractNoPrefix: string; invoiceNoPrefix: string; numberSeparator: string; includeDateInNumber: boolean } | null,
  ): string {
    const prefix =
      kind === 'CONTRACT'
        ? (localeConfig?.contractNoPrefix ?? 'CNT')
        : (localeConfig?.invoiceNoPrefix ?? 'INV');
    const sep = localeConfig?.numberSeparator ?? '-';
    const includeDate = localeConfig?.includeDateInNumber ?? true;
    const suffix = randomBytes(3).toString('hex').toUpperCase();
    if (includeDate) {
      const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      return `${prefix}${sep}${datePart}${sep}${suffix}`;
    }
    return `${prefix}${sep}${suffix}`;
  }

  private serializeLocale<
    T extends { regularFontAssetId: string | null; boldFontAssetId: string | null },
  >(item: T) {
    return {
      ...item,
      regularFontDownloadUrl: item.regularFontAssetId ? `/api/v1/storage/assets/${item.regularFontAssetId}/download` : null,
      boldFontDownloadUrl: item.boldFontAssetId ? `/api/v1/storage/assets/${item.boldFontAssetId}/download` : null,
    };
  }

  private validateIntRange(raw: unknown, fallback: number, min: number, max: number, code: string): number {
    const val = raw === undefined ? fallback : raw;
    if (!Number.isSafeInteger(val) || (val as number) < min || (val as number) > max) {
      throw new BadRequestException(code);
    }
    return val as number;
  }

  private validatePrefix(raw: unknown, fallback: string, code: string): string {
    if (raw === undefined || raw === null || raw === '') return fallback;
    if (typeof raw !== 'string' || !/^[A-Z0-9_-]{1,20}$/i.test(raw.trim())) {
      throw new BadRequestException(code);
    }
    return raw.trim().toUpperCase();
  }

  private validateHexColor(raw: unknown, fallback: string, code: string): string {
    if (raw === undefined || raw === null || raw === '') return fallback;
    if (typeof raw !== 'string' || !HEX_COLOR_RE.test(raw.trim())) {
      throw new BadRequestException(code);
    }
    return raw.trim().toUpperCase();
  }

  private validateOptions(inputType: ContractParameterInputType, raw: unknown): string[] | null {
    if (inputType !== ContractParameterInputType.SELECT) return null;
    if (!Array.isArray(raw) || raw.length === 0 || !raw.every(o => typeof o === 'string' && o.trim().length > 0)) {
      throw new BadRequestException('SELECT_PARAMETER_OPTIONS_REQUIRED');
    }
    return [...new Set(raw.map(o => (o as string).trim()))];
  }

  private serializeProfile<
    T extends {
      defaultTaxRateBps: number;
      signatureAssetId: string | null;
      stampAssetId: string | null;
      logoAssetId: string | null;
    },
  >(profile: T) {
    return {
      ...profile,
      defaultTaxRatePercent: Number((profile.defaultTaxRateBps / 100).toFixed(2)),
      signatureDownloadUrl: profile.signatureAssetId ? `/api/v1/storage/assets/${profile.signatureAssetId}/download` : null,
      stampDownloadUrl: profile.stampAssetId ? `/api/v1/storage/assets/${profile.stampAssetId}/download` : null,
      logoDownloadUrl: profile.logoAssetId ? `/api/v1/storage/assets/${profile.logoAssetId}/download` : null,
    };
  }

  private optionalCleanString(value: unknown, maxLen: number, code: string): string | null {
    if (value === undefined || value === null || value === '') return null;
    if (typeof value !== 'string' || value.trim().length > maxLen) throw new BadRequestException(code);
    return value.trim() || null;
  }

  private optionalUuid(value: unknown, code: string): string | null {
    if (value === undefined || value === null || value === '') return null;
    if (typeof value !== 'string' || !UUID_RE.test(value)) throw new BadRequestException(code);
    return value;
  }
}
