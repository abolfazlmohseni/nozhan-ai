import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import {
  CapabilitySourceType,
  InvoiceStatus,
  TutorialContentType,
  TutorialMatchMode,
} from '../../generated/prisma/enums.js';
import {
  AcademyService,
  evaluateProjectSettlement,
  matchesTutorialCapabilities,
} from './academy.service.js';

const ACTOR_ID = '11111111-1111-4111-8111-111111111111';
const COMPANY_ID = '22222222-2222-4222-8222-222222222222';
const PROJECT_ID = '33333333-3333-4333-8333-333333333333';
const CAP_SHOP_ID = '44444444-4444-4444-8444-444444444444';
const CAP_CUSTOM_ERP_ID = '55555555-5555-4555-8555-555555555555';
const CAP_LMS_ID = '66666666-6666-4666-8666-666666666666';
const VIDEO_ASSET_ID = '77777777-7777-4777-8777-777777777777';

function createAuthzMock() {
  return {
    requireSystemPermission: vi.fn().mockResolvedValue(undefined),
    requireCompanyPermission: vi.fn().mockResolvedValue(undefined),
    requireProjectPermission: vi.fn().mockResolvedValue(undefined),
  };
}

describe('Academy & Plan/Project Entitlements', () => {
  describe('evaluateProjectSettlement & matchesTutorialCapabilities', () => {
    it('marks project settled only when obligations exist and zero contract installments or invoices remain unpaid', () => {
      const noObligations = evaluateProjectSettlement([], []);
      expect(noObligations.isSettled).toBe(false);
      expect(noObligations.hasFinancialObligation).toBe(false);

      const unpaidInstallment = evaluateProjectSettlement(
        [
          {
            status: 'SIGNED',
            payments: [
              { status: 'PAID', amount: 100_000_000n },
              { status: 'PENDING', amount: 100_000_000n },
            ],
          },
        ],
        [],
      );
      expect(unpaidInstallment.isSettled).toBe(false);
      expect(unpaidInstallment.remainingContractAmount).toBe(100_000_000n);

      const unpaidInvoice = evaluateProjectSettlement(
        [{ status: 'SIGNED', payments: [{ status: 'PAID', amount: 100_000_000n }] }],
        [{ status: InvoiceStatus.PARTIAL, totalAmount: 50_000_000n, paidAmount: 20_000_000n }],
      );
      expect(unpaidInvoice.isSettled).toBe(false);
      expect(unpaidInvoice.remainingInvoiceAmount).toBe(30_000_000n);

      const fullySettled = evaluateProjectSettlement(
        [{ status: 'SIGNED', payments: [{ status: 'PAID', amount: 100_000_000n }] }],
        [{ status: InvoiceStatus.PAID, totalAmount: 50_000_000n, paidAmount: 50_000_000n }],
      );
      expect(fullySettled.isSettled).toBe(true);
      expect(fullySettled.remainingContractAmount).toBe(0n);
      expect(fullySettled.remainingInvoiceAmount).toBe(0n);
    });

    it('matches ANY and ALL tutorial capability requirements accurately', () => {
      const projectCaps = new Set([CAP_SHOP_ID]);
      expect(matchesTutorialCapabilities(TutorialMatchMode.ANY, [CAP_SHOP_ID, CAP_LMS_ID], projectCaps)).toBe(true);
      expect(matchesTutorialCapabilities(TutorialMatchMode.ALL, [CAP_SHOP_ID, CAP_LMS_ID], projectCaps)).toBe(false);
      expect(matchesTutorialCapabilities(TutorialMatchMode.ALL, [CAP_SHOP_ID], projectCaps)).toBe(true);
    });
  });

  describe('Strict Client Acceptance + Full Settlement Unlock Gate', () => {
    it('locks tutorials until client acceptance is submitted', async () => {
      const db = {
        project: {
          findFirst: vi.fn().mockResolvedValue({
            id: PROJECT_ID,
            companyId: COMPANY_ID,
            name: 'Shop',
            code: 'shop',
            clientAcceptedAt: null,
          }),
        },
        customerContract: {
          findMany: vi.fn().mockResolvedValue([{ status: 'SIGNED', payments: [{ status: 'PAID', amount: 100n }] }]),
        },
        invoice: { findMany: vi.fn().mockResolvedValue([]) },
      };
      const service = new AcademyService(db as never, createAuthzMock() as never, {} as never);

      await expect(service.listProjectTutorials(ACTOR_ID, PROJECT_ID)).rejects.toThrow(ForbiddenException);
    });

    it('locks tutorials when client accepted but project is not 100% financially settled', async () => {
      const db = {
        project: {
          findFirst: vi.fn().mockResolvedValue({
            id: PROJECT_ID,
            companyId: COMPANY_ID,
            name: 'Shop',
            code: 'shop',
            clientAcceptedAt: new Date(),
          }),
        },
        customerContract: {
          findMany: vi.fn().mockResolvedValue([
            { status: 'SIGNED', payments: [{ status: 'PENDING', amount: 50_000_000n }] },
          ]),
        },
        invoice: { findMany: vi.fn().mockResolvedValue([]) },
      };
      const service = new AcademyService(db as never, createAuthzMock() as never, {} as never);

      await expect(service.listProjectTutorials(ACTOR_ID, PROJECT_ID)).rejects.toThrow(ForbiddenException);
    });

    it('unlocks ONLY capability-matched tutorials once client accepted AND fully settled', async () => {
      const db = {
        project: {
          findFirst: vi.fn().mockResolvedValue({
            id: PROJECT_ID,
            companyId: COMPANY_ID,
            name: 'Custom Shop',
            code: 'custom-shop',
            clientAcceptedAt: new Date(),
          }),
        },
        customerContract: {
          findMany: vi
            .fn()
            // 1st call: settlement evaluation
            .mockResolvedValueOnce([{ status: 'SIGNED', payments: [{ status: 'PAID', amount: 200_000_000n }] }])
            // 2nd call: plan capabilities
            .mockResolvedValueOnce([
              {
                servicePlan: {
                  capabilities: [
                    { capability: { id: CAP_SHOP_ID, code: 'woocommerce.products', name: 'Products', description: null, moduleGroup: 'ecommerce', isCustom: false } },
                  ],
                },
              },
            ]),
        },
        invoice: { findMany: vi.fn().mockResolvedValue([]) },
        projectCapability: {
          findMany: vi.fn().mockResolvedValue([
            {
              source: CapabilitySourceType.CUSTOM,
              capability: { id: CAP_CUSTOM_ERP_ID, code: 'custom.erp-sync', name: 'Custom ERP Sync', description: null, moduleGroup: 'custom', isCustom: true },
            },
          ]),
        },
        tutorial: {
          findMany: vi.fn().mockResolvedValue([
            {
              id: 'tut-shop',
              key: 'shop-products',
              title: 'Products Guide',
              summary: null,
              body: null,
              contentType: TutorialContentType.VIDEO,
              videoAssetId: VIDEO_ASSET_ID,
              externalVideoUrl: null,
              matchMode: TutorialMatchMode.ANY,
              durationMinutes: 12,
              sortOrder: 0,
              capabilities: [{ capabilityId: CAP_SHOP_ID, capability: { id: CAP_SHOP_ID, code: 'woocommerce.products', name: 'Products', isCustom: false } }],
            },
            {
              id: 'tut-shop-plus-lms',
              key: 'shop-and-lms',
              title: 'Requires Both Shop and LMS',
              summary: null,
              body: null,
              contentType: TutorialContentType.VIDEO,
              videoAssetId: VIDEO_ASSET_ID,
              externalVideoUrl: null,
              matchMode: TutorialMatchMode.ALL,
              durationMinutes: 15,
              sortOrder: 1,
              capabilities: [
                { capabilityId: CAP_SHOP_ID, capability: { id: CAP_SHOP_ID, code: 'woocommerce.products', name: 'Products', isCustom: false } },
                { capabilityId: CAP_LMS_ID, capability: { id: CAP_LMS_ID, code: 'lms.courses', name: 'LMS', isCustom: false } },
              ],
            },
          ]),
        },
        tutorialProgress: { findMany: vi.fn().mockResolvedValue([]) },
      };

      const service = new AcademyService(db as never, createAuthzMock() as never, {} as never);
      const res = await service.listProjectTutorials(ACTOR_ID, PROJECT_ID);

      expect(res.capabilities.map(c => c.code)).toEqual(['custom.erp-sync', 'woocommerce.products']);
      expect(res.tutorials).toHaveLength(1);
      expect(res.tutorials[0].key).toBe('shop-products');
      expect(res.tutorials[0].videoStreamUrl).toBe(`/api/v1/projects/${PROJECT_ID}/academy/tutorials/tut-shop/video`);
    });
  });

  describe('Admin Missing-Video Alert Dashboard & Video Publish Gate', () => {
    it('flags CRITICAL alert for custom project capability without video and ignores capabilities with published video', async () => {
      const db = {
        featureCapability: {
          findMany: vi.fn().mockResolvedValue([
            {
              id: CAP_CUSTOM_ERP_ID,
              code: 'custom.erp-sync',
              name: 'همگام‌سازی ERP اختصاصی',
              moduleGroup: 'custom',
              isCustom: true,
              planLinks: [],
              projectLinks: [
                {
                  source: CapabilitySourceType.CUSTOM,
                  project: { id: PROJECT_ID, code: 'erp-client', name: 'ERP Portal', companyId: COMPANY_ID, clientAcceptedAt: null },
                },
              ],
              tutorialLinks: [],
            },
            {
              id: CAP_SHOP_ID,
              code: 'woocommerce.products',
              name: 'مدیریت محصولات',
              moduleGroup: 'ecommerce',
              isCustom: false,
              planLinks: [
                { servicePlan: { id: 'plan-1', slug: 'shop-pro', name: 'Shop Pro', billingType: 'FIXED', isPublished: true } },
              ],
              projectLinks: [],
              tutorialLinks: [
                {
                  tutorial: { id: 'tut-ok', key: 'ok', title: 'OK', isPublished: true, videoAssetId: VIDEO_ASSET_ID, externalVideoUrl: null },
                },
              ],
            },
          ]),
        },
      };

      const service = new AcademyService(db as never, createAuthzMock() as never, {} as never);
      const dashboard = await service.getMissingVideoAlerts(ACTOR_ID);

      expect(dashboard.summary.totalAlerts).toBe(1);
      expect(dashboard.summary.criticalCount).toBe(1);
      expect(dashboard.summary.affectedCustomCapabilitiesCount).toBe(1);
      expect(dashboard.alerts[0].issueCode).toBe('NO_TUTORIAL_LINKED');
      expect(dashboard.alerts[0].capability.code).toBe('custom.erp-sync');
      expect(dashboard.alerts[0].affectedProjects).toHaveLength(1);
    });

    it('rejects publishing a VIDEO tutorial without an attached video asset or URL', async () => {
      const service = new AcademyService({} as never, createAuthzMock() as never, {} as never);
      await expect(
        service.createTutorial(ACTOR_ID, {
          key: 'missing-video-tut',
          title: 'No Video Yet',
          contentType: TutorialContentType.VIDEO,
          capabilityIds: [CAP_CUSTOM_ERP_ID],
          isPublished: true,
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
