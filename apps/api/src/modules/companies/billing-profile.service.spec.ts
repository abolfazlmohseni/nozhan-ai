import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { BillingProfileService, isValidIranNationalId } from './billing-profile.service.js';

describe('BillingProfileService (Legal & Contractual Identity)', () => {
  it('validates Iranian 10-digit national ID checksum accurately', () => {
    expect(isValidIranNationalId('0013520849')).toBe(true);
    expect(isValidIranNationalId('0000000000')).toBe(false);
    expect(isValidIranNationalId('1234567890')).toBe(false);
    expect(isValidIranNationalId('12345')).toBe(false);
  });

  it('rejects organization billing profile missing companyNationalId or legal representative', async () => {
    const authorization = { requireCompanyPermission: vi.fn().mockResolvedValue(undefined) };
    const service = new BillingProfileService({} as never, authorization as never);

    await expect(
      service.upsertCompanyBillingProfile('user-1', 'company-1', {
        customerType: 'ORGANIZATION',
        legalFullName: 'Noujan Tech Co.',
      }),
    ).rejects.toThrow('COMPANY_NATIONAL_ID_REQUIRED');

    await expect(
      service.upsertCompanyBillingProfile('user-1', 'company-1', {
        customerType: 'ORGANIZATION',
        legalFullName: 'Noujan Tech Co.',
        companyNationalId: '14001234567',
      }),
    ).rejects.toThrow('LEGAL_REPRESENTATIVE_REQUIRED');
  });

  it('creates a new versioned organization profile, updates company customerType/industry, and logs AuditLog', async () => {
    const companyUpdate = vi.fn().mockResolvedValue({});
    const profileCreate = vi.fn().mockResolvedValue({
      id: 'bp-2',
      version: 2,
      isCurrent: true,
      customerType: 'ORGANIZATION',
      legalFullName: 'Noujan Education Institute',
      companyNationalId: '14001234567',
      kycStatus: 'PENDING',
    });
    const auditCreate = vi.fn().mockResolvedValue({});
    const tx = {
      company: { findFirst: vi.fn().mockResolvedValue({ id: 'company-1' }), update: companyUpdate },
      companyBillingProfile: {
        findFirst: vi.fn().mockResolvedValue({ version: 1 }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        create: profileCreate,
      },
      auditLog: { create: auditCreate },
    };
    const db = { $transaction: vi.fn(async (cb: (t: typeof tx) => unknown) => cb(tx)) };
    const authorization = { requireCompanyPermission: vi.fn().mockResolvedValue(undefined) };

    const service = new BillingProfileService(db as never, authorization as never);
    const saved = await service.upsertCompanyBillingProfile(
      'user-1',
      'company-1',
      {
        customerType: 'ORGANIZATION',
        industry: 'education',
        legalFullName: 'Noujan Education Institute',
        companyNationalId: '14001234567',
        registrationNo: '543210',
        economicCode: '411122223333',
        postalCode: '1991712345',
        address: 'Tehran, Valiasr St.',
        representativeName: 'Reza Mohseni',
        representativeRole: 'CEO',
        representativePhone: '09123456789',
      },
      'req-12345678',
    );

    expect(saved.version).toBe(2);
    expect(companyUpdate).toHaveBeenCalledWith({
      where: { id: 'company-1' },
      data: { customerType: 'ORGANIZATION', industry: 'education' },
    });
    expect(auditCreate).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ action: 'company.billing_profile.updated', requestId: 'req-12345678' }),
    }));
  });

  it('requires a rejection note when admin rejects KYC', async () => {
    const authorization = { requireSystemPermission: vi.fn().mockResolvedValue(undefined) };
    const service = new BillingProfileService({} as never, authorization as never);

    await expect(
      service.reviewCompanyKyc('admin-1', 'company-1', { kycStatus: 'REJECTED' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
