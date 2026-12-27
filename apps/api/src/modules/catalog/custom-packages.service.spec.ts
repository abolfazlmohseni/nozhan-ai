import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { allocateMilestoneAmounts, CustomPackagesService } from './custom-packages.service.js';
import { validateMilestonesInput } from './services.catalog.service.js';

const SERVICE_ID = '11111111-1111-4111-8111-111111111111';
const CAP_SHOP = '22222222-2222-4222-8222-222222222222';
const CAP_DOMAIN = '33333333-3333-4333-8333-333333333333';
const CAP_CORE = '44444444-4444-4444-8444-444444444444';

describe('Plan Milestones & Custom Packages', () => {
  it('validates payment milestones summing to 100% and rejects invalid totals', () => {
    const valid = validateMilestonesInput([
      { code: 'deposit', title: 'پیش‌پرداخت', percentage: 40 },
      { code: 'design', title: 'تایید طراحی', percentage: 30 },
      { code: 'final', title: 'تسویه نهایی', percentage: 30 },
    ]);
    expect(valid).toHaveLength(3);

    expect(() =>
      validateMilestonesInput([
        { code: 'deposit', title: 'پیش‌پرداخت', percentage: 40 },
        { code: 'final', title: 'تسویه نهایی', percentage: 50 },
      ]),
    ).toThrow(BadRequestException);

    expect(() =>
      validateMilestonesInput([
        { code: 'deposit', title: 'پیش‌پرداخت', percentage: 50 },
        { code: 'deposit', title: 'تکراری', percentage: 50 },
      ]),
    ).toThrow(BadRequestException);
  });

  it('allocates BigInt milestone amounts without losing rounding remainder', () => {
    const allocated = allocateMilestoneAmounts(10_000_001n, [
      { code: 'p1', title: 'فاز ۱', description: null, percentage: 33, sortOrder: 1 },
      { code: 'p2', title: 'فاز ۲', description: null, percentage: 33, sortOrder: 2 },
      { code: 'p3', title: 'فاز ۳', description: null, percentage: 34, sortOrder: 3 },
    ]);
    const total = allocated.reduce((sum, item) => sum + item.amountBigInt, 0n);
    expect(total).toBe(10_000_001n);
    expect(allocated[2].amountBigInt).toBe(3_400_001n);
  });

  it('estimates custom package price, auto-includes required capabilities, applies VAT, and preserves requiresTraining flag', async () => {
    const db = {
      service: {
        findFirst: vi.fn().mockResolvedValue({ id: SERVICE_ID, slug: 'web-design', title: 'طراحی سایت' }),
      },
      featureCapability: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: CAP_CORE,
            code: 'core-setup',
            name: 'راه‌اندازی هسته سایت',
            unitPrice: 10_000_000n,
            requiresTraining: true,
            deliveryDaysImpact: 7,
            isSelectableInCustomBuilder: true,
            isRequiredInCustomBuilder: true,
          },
          {
            id: CAP_SHOP,
            code: 'woocommerce-shop',
            name: 'ماژول فروشگاه',
            unitPrice: 15_000_000n,
            requiresTraining: true,
            deliveryDaysImpact: 10,
            isSelectableInCustomBuilder: true,
            isRequiredInCustomBuilder: false,
          },
          {
            id: CAP_DOMAIN,
            code: 'free-ir-domain',
            name: 'دامنه رایگان یک‌ساله',
            unitPrice: 0n,
            requiresTraining: false,
            deliveryDaysImpact: 0,
            isSelectableInCustomBuilder: true,
            isRequiredInCustomBuilder: false,
          },
        ]),
      },
      contractSettingsProfile: {
        findUnique: vi.fn().mockResolvedValue({ officialTaxInvoiceEnabled: true, defaultTaxRateBps: 1000 }),
      },
    };
    const access = { requireSystemPermission: vi.fn() };
    const service = new CustomPackagesService(db as never, access as never);

    const result = await service.estimateCustomPackage(SERVICE_ID, {
      capabilityIds: [CAP_SHOP, CAP_DOMAIN],
      customerType: 'ORGANIZATION',
      requiresOfficialTaxInvoice: true,
    });

    expect(result.subtotalAmount).toBe(25_000_000);
    expect(result.taxRateBps).toBe(1000);
    expect(result.taxAmount).toBe(2_500_000);
    expect(result.totalAmount).toBe(27_500_000);
    expect(result.estimatedDeliveryDays).toBe(17);
    expect(result.items).toHaveLength(3);
    expect(result.items.find(i => i.capabilityId === CAP_CORE)?.autoIncluded).toBe(true);
    expect(result.items.find(i => i.capabilityId === CAP_DOMAIN)?.requiresTraining).toBe(false);
  });

  it('provisions a customer account, company, project, custom package, contract, and official invoice while excluding non-training perks from missing-video warnings', async () => {
    const tx = {
      service: { findFirst: vi.fn().mockResolvedValue({ id: SERVICE_ID, slug: 'web-design', title: 'طراحی سایت' }) },
      user: {
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue({
          id: 'u-1',
          phone: '09121112233',
          firstName: 'رضا محسنی',
          lastName: null,
          email: 'reza@example.com',
        }),
      },
      companyMember: {
        findFirst: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue({ id: 'cm-1' }),
        upsert: vi.fn().mockResolvedValue({ id: 'cm-1' }),
      },
      company: { create: vi.fn().mockResolvedValue({ id: 'comp-1', name: 'شرکت نوژان' }) },
      permission: { findMany: vi.fn().mockResolvedValue([{ id: 'perm-1' }]) },
      role: { create: vi.fn().mockResolvedValue({ id: 'role-1' }) },
      rolePermission: { createMany: vi.fn().mockResolvedValue({ count: 1 }) },
      companyRoleAssignment: { create: vi.fn().mockResolvedValue({}) },
      project: { create: vi.fn().mockResolvedValue({ id: 'proj-1', name: 'سایت اختصاصی', code: 'custom-site' }) },
      projectMember: { create: vi.fn().mockResolvedValue({ id: 'pm-1' }) },
      projectRoleAssignment: { create: vi.fn().mockResolvedValue({}) },
      featureCapability: {
        findMany: vi
          .fn()
          .mockResolvedValueOnce([
            { id: CAP_SHOP, code: 'shop', name: 'فروشگاه', unitPrice: 20_000_000n, requiresTraining: true, deliveryDaysImpact: 14 },
            { id: CAP_DOMAIN, code: 'support-6m', name: 'پشتیبانی ۶ ماهه', unitPrice: 5_000_000n, requiresTraining: false, deliveryDaysImpact: 0 },
          ])
          .mockResolvedValueOnce([
            // Only requiresTraining=true capability is queried for missing videos
            { id: CAP_SHOP, code: 'shop', name: 'فروشگاه', isCustom: false, tutorialLinks: [] },
          ]),
      },
      contractSettingsProfile: { findUnique: vi.fn().mockResolvedValue(null) },
      customPackage: {
        create: vi.fn().mockResolvedValue({ id: 'pkg-1', packageNo: 'PKG-20261226-AAAAAA' }),
        update: vi.fn().mockResolvedValue({ id: 'pkg-1' }),
        findUniqueOrThrow: vi.fn().mockResolvedValue({
          id: 'pkg-1',
          packageNo: 'PKG-20261226-AAAAAA',
          subtotalAmount: 25_000_000n,
          discountAmount: 0n,
          taxAmount: 0n,
          totalAmount: 25_000_000n,
          items: [
            { id: 'i1', code: 'shop', title: 'فروشگاه', unitPrice: 20_000_000n, lineTotal: 20_000_000n, requiresTraining: true },
            { id: 'i2', code: 'support-6m', title: 'پشتیبانی ۶ ماهه', unitPrice: 5_000_000n, lineTotal: 5_000_000n, requiresTraining: false },
          ],
          contract: { id: 'cnt-1', contractNo: 'CNT-1', status: 'AWAITING_SIGNATURE', totalAmount: 25_000_000n },
          invoice: { id: 'inv-1', invoiceNo: 'INV-1', status: 'ISSUED', totalAmount: 25_000_000n, paidAmount: 0n },
        }),
      },
      servicePlan: { create: vi.fn().mockResolvedValue({ id: 'plan-priv-1' }) },
      servicePlanCapability: { createMany: vi.fn().mockResolvedValue({ count: 2 }) },
      servicePlanPaymentMilestone: { createMany: vi.fn().mockResolvedValue({ count: 2 }) },
      servicePlanContractVersion: { create: vi.fn().mockResolvedValue({ id: 'cv-1' }) },
      customerContract: { create: vi.fn().mockResolvedValue({ id: 'cnt-1', contractNo: 'CNT-1', status: 'AWAITING_SIGNATURE', totalAmount: 25_000_000n }) },
      customerContractPayment: { createMany: vi.fn().mockResolvedValue({ count: 2 }) },
      projectCapability: { upsert: vi.fn().mockResolvedValue({}) },
      invoice: { create: vi.fn().mockResolvedValue({ id: 'inv-1', invoiceNo: 'INV-1', status: 'ISSUED', totalAmount: 25_000_000n }) },
      auditLog: { create: vi.fn().mockResolvedValue({}) },
    };

    const db = { $transaction: vi.fn(async (cb: (client: typeof tx) => Promise<unknown>) => cb(tx)) };
    const access = { requireSystemPermission: vi.fn().mockResolvedValue(undefined) };
    const service = new CustomPackagesService(db as never, access as never);

    const res = await service.adminProvisionCustomPackage('admin-1', {
      serviceId: SERVICE_ID,
      title: 'پکیج اختصاصی فروشگاه شرکت نوژان',
      customerPhone: '09121112233',
      customerName: 'رضا محسنی',
      customerEmail: 'reza@example.com',
      companyName: 'شرکت نوژان',
      capabilityIds: [CAP_SHOP, CAP_DOMAIN],
      milestones: [
        { code: 'deposit', title: 'پیش‌پرداخت', percentage: 50 },
        { code: 'delivery', title: 'تحویل نهایی', percentage: 50 },
      ],
      finalizeContract: true,
      createInvoice: true,
    });

    expect(res.customerAccount.created).toBe(true);
    expect(res.customerAccount.phone).toBe('09121112233');
    expect(res.contract?.id).toBe('cnt-1');
    expect(res.invoice?.id).toBe('inv-1');
    expect(res.missingVideoWarnings).toHaveLength(1);
    expect(res.missingVideoWarnings[0].code).toBe('shop');
  });
});
