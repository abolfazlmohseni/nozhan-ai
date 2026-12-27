import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AuditSource, AuditStatus, CustomerType, KycStatus } from '../../generated/prisma/enums.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuthorizationService } from '../authorization/authorization.service.js';

const INDUSTRY_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new BadRequestException('INVALID_REQUEST_BODY');
  return value as Record<string, unknown>;
}

/**
 * Validates the 10-digit Iranian National ID checksum (structural check, not identity proof).
 */
export function isValidIranNationalId(code: string): boolean {
  if (!/^\d{10}$/.test(code) || /^(\d)\1{9}$/.test(code)) return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += Number(code[i]) * (10 - i);
  }
  const rem = sum % 11;
  const checkDigit = Number(code[9]);
  return rem < 2 ? checkDigit === rem : checkDigit === 11 - rem;
}

@Injectable()
export class BillingProfileService {
  constructor(
    private readonly db: PrismaService,
    private readonly authorization: AuthorizationService,
  ) {}

  async getCompanyBillingProfile(actorId: string, companyId: string) {
    await this.authorization.requireCompanyPermission(actorId, companyId, 'company.billing_profile.read');
    const company = await this.db.company.findFirst({
      where: { id: companyId, isActive: true, deletedAt: null },
      select: { id: true, name: true, customerType: true, industry: true },
    });
    if (!company) throw new NotFoundException('COMPANY_NOT_FOUND');

    const profiles = await this.db.companyBillingProfile.findMany({
      where: { companyId },
      orderBy: { version: 'desc' },
      take: 20,
      select: {
        id: true,
        version: true,
        isCurrent: true,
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
        kycReviewedAt: true,
        kycNote: true,
        createdAt: true,
      },
    });

    const current = profiles.find(profile => profile.isCurrent) ?? null;
    return { company, current, history: profiles };
  }

  async upsertCompanyBillingProfile(actorId: string, companyId: string, raw: unknown, requestId?: string) {
    await this.authorization.requireCompanyPermission(actorId, companyId, 'company.billing_profile.manage');
    const body = asRecord(raw);

    const customerType = body.customerType;
    if (customerType !== CustomerType.INDIVIDUAL && customerType !== CustomerType.ORGANIZATION) {
      throw new BadRequestException('INVALID_CUSTOMER_TYPE');
    }

    if (typeof body.legalFullName !== 'string' || body.legalFullName.trim().length < 2 || body.legalFullName.length > 200) {
      throw new BadRequestException('INVALID_LEGAL_FULL_NAME');
    }
    const legalFullName = body.legalFullName.trim();

    let industry: string | undefined;
    if (body.industry !== undefined && body.industry !== null) {
      if (typeof body.industry !== 'string' || body.industry.length > 100 || !INDUSTRY_RE.test(body.industry.trim())) {
        throw new BadRequestException('INVALID_INDUSTRY');
      }
      industry = body.industry.trim();
    }

    const nationalId = this.optionalDigits(body.nationalId, 'INVALID_NATIONAL_ID', 10, 10);
    const companyNationalId = this.optionalDigits(body.companyNationalId, 'INVALID_COMPANY_NATIONAL_ID', 11, 11);
    const registrationNo = this.optionalText(body.registrationNo, 'INVALID_REGISTRATION_NO', 50);
    const economicCode = this.optionalDigits(body.economicCode, 'INVALID_ECONOMIC_CODE', 10, 14);
    const postalCode = this.optionalDigits(body.postalCode, 'INVALID_POSTAL_CODE', 10, 10);
    const address = this.optionalText(body.address, 'INVALID_ADDRESS', 1000);
    const representativeName = this.optionalText(body.representativeName, 'INVALID_REPRESENTATIVE_NAME', 150);
    const representativeRole = this.optionalText(body.representativeRole, 'INVALID_REPRESENTATIVE_ROLE', 100);
    const representativePhone = body.representativePhone !== undefined && body.representativePhone !== null
      ? this.normalizePhone(body.representativePhone)
      : null;

    if (customerType === CustomerType.INDIVIDUAL) {
      if (!nationalId || !isValidIranNationalId(nationalId)) {
        throw new BadRequestException('INVALID_NATIONAL_ID');
      }
    } else {
      if (!companyNationalId) {
        throw new BadRequestException('COMPANY_NATIONAL_ID_REQUIRED');
      }
      if (!representativeName) {
        throw new BadRequestException('LEGAL_REPRESENTATIVE_REQUIRED');
      }
      if (nationalId && !isValidIranNationalId(nationalId)) {
        throw new BadRequestException('INVALID_NATIONAL_ID');
      }
    }

    return this.db.$transaction(async tx => {
      const company = await tx.company.findFirst({
        where: { id: companyId, isActive: true, deletedAt: null },
        select: { id: true },
      });
      if (!company) throw new NotFoundException('COMPANY_NOT_FOUND');

      const latest = await tx.companyBillingProfile.findFirst({
        where: { companyId },
        orderBy: { version: 'desc' },
        select: { version: true },
      });

      await tx.companyBillingProfile.updateMany({
        where: { companyId, isCurrent: true },
        data: { isCurrent: false },
      });

      const created = await tx.companyBillingProfile.create({
        data: {
          companyId,
          version: (latest?.version ?? 0) + 1,
          isCurrent: true,
          customerType,
          legalFullName,
          nationalId,
          companyNationalId,
          registrationNo,
          economicCode,
          postalCode,
          address,
          representativeName,
          representativeRole,
          representativePhone,
          kycStatus: KycStatus.PENDING,
          createdById: actorId,
        },
      });

      await tx.company.update({
        where: { id: companyId },
        data: {
          customerType,
          ...(industry !== undefined ? { industry } : {}),
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'company.billing_profile.updated',
          resourceType: 'CompanyBillingProfile',
          resourceId: created.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { companyId, version: created.version, customerType, industry: industry ?? null, kycStatus: KycStatus.PENDING },
        },
      });

      return created;
    });
  }

  async reviewCompanyKyc(actorId: string, companyId: string, raw: unknown, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'companies.manage');
    const body = asRecord(raw);
    if (body.kycStatus !== KycStatus.VERIFIED && body.kycStatus !== KycStatus.REJECTED) {
      throw new BadRequestException('INVALID_KYC_STATUS');
    }
    const note = this.optionalText(body.note, 'INVALID_KYC_NOTE', 500);
    if (body.kycStatus === KycStatus.REJECTED && !note) {
      throw new BadRequestException('KYC_REJECTION_NOTE_REQUIRED');
    }
    const nextStatus = body.kycStatus;
    const reviewedAt = new Date();

    return this.db.$transaction(async tx => {
      const current = await tx.companyBillingProfile.findFirst({
        where: { companyId, isCurrent: true },
        select: { id: true, version: true, kycStatus: true },
      });
      if (!current) throw new NotFoundException('COMPANY_BILLING_PROFILE_NOT_FOUND');

      const updated = await tx.companyBillingProfile.update({
        where: { id: current.id },
        data: {
          kycStatus: nextStatus,
          kycReviewedById: actorId,
          kycReviewedAt: reviewedAt,
          kycNote: note,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'company.billing_profile.kyc_reviewed',
          resourceType: 'CompanyBillingProfile',
          resourceId: current.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          oldValues: { kycStatus: current.kycStatus },
          newValues: { kycStatus: nextStatus, note },
        },
      });

      return updated;
    });
  }

  private optionalText(value: unknown, code: string, max: number): string | null {
    if (value === undefined || value === null || value === '') return null;
    if (typeof value !== 'string' || value.trim().length === 0 || value.length > max) {
      throw new BadRequestException(code);
    }
    return value.trim();
  }

  private optionalDigits(value: unknown, code: string, min: number, max: number): string | null {
    if (value === undefined || value === null || value === '') return null;
    if (typeof value !== 'string') throw new BadRequestException(code);
    const cleaned = value.trim().replace(/[-\s]/g, '');
    if (!new RegExp(`^\\d{${min},${max}}$`).test(cleaned)) {
      throw new BadRequestException(code);
    }
    return cleaned;
  }

  private normalizePhone(value: unknown): string {
    if (typeof value !== 'string') throw new BadRequestException('INVALID_REPRESENTATIVE_PHONE');
    const phone = value.trim();
    if (/^09\d{9}$/.test(phone)) return `+98${phone.slice(1)}`;
    if (/^\+989\d{9}$/.test(phone)) return phone;
    if (/^989\d{9}$/.test(phone)) return `+${phone}`;
    throw new BadRequestException('INVALID_REPRESENTATIVE_PHONE');
  }
}
