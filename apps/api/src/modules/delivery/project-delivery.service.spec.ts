import { ConflictException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import {
  InvoiceStatus,
  ProjectDeliveryStage,
  RevisionRequestStatus,
} from '../../generated/prisma/enums.js';
import {
  computeRevisionQuota,
  ProjectDeliveryService,
} from './project-delivery.service.js';

const ACTOR_ID = '11111111-1111-4111-8111-111111111111';
const COMPANY_ID = '22222222-2222-4222-8222-222222222222';
const PROJECT_ID = '33333333-3333-4333-8333-333333333333';
const REVISION_ID = '44444444-4444-4444-8444-444444444444';
const INVOICE_ID = '55555555-5555-4555-8555-555555555555';

function createAuthzMock() {
  return {
    requireSystemPermission: vi.fn().mockResolvedValue(undefined),
    requireCompanyPermission: vi.fn().mockResolvedValue(undefined),
    requireProjectPermission: vi.fn().mockResolvedValue(undefined),
  };
}

describe('Project Delivery & Contractual Revision Requests', () => {
  describe('computeRevisionQuota', () => {
    it('sums revisions across signed contracts plus admin grants and excludes rejected/cancelled/billable requests from free quota', () => {
      const quota = computeRevisionQuota(
        [
          { status: 'SIGNED', planSnapshot: { revisions: 2 } },
          { status: 'SIGNED', planSnapshot: { revisions: 1 } },
          { status: 'TERMINATED', planSnapshot: { revisions: 5 } },
        ],
        1,
        [
          { status: RevisionRequestStatus.DELIVERED, isBillable: false },
          { status: RevisionRequestStatus.REJECTED, isBillable: false },
          { status: RevisionRequestStatus.CANCELLED, isBillable: false },
          { status: RevisionRequestStatus.DELIVERED, isBillable: true },
        ],
      );

      expect(quota.contractualRevisions).toBe(3);
      expect(quota.additionalRevisionsGranted).toBe(1);
      expect(quota.totalAllowance).toBe(4);
      expect(quota.consumed).toBe(1);
      expect(quota.remaining).toBe(3);
      expect(quota.billableRevisions).toBe(1);
    });
  });

  describe('requestRevision', () => {
    it('consumes 1 contractual revision when in DELIVERED_FOR_REVIEW and moves project to REVISION_REQUESTED', async () => {
      const tx = {
        $queryRaw: vi.fn().mockResolvedValue([{ id: PROJECT_ID }]),
        project: {
          findFirst: vi.fn().mockResolvedValue({
            id: PROJECT_ID,
            companyId: COMPANY_ID,
            deliveryStage: ProjectDeliveryStage.DELIVERED_FOR_REVIEW,
            deliveryRound: 1,
            clientAcceptedAt: null,
            additionalRevisionsGranted: 0,
          }),
          update: vi.fn().mockResolvedValue({}),
        },
        customerContract: {
          findMany: vi.fn().mockResolvedValue([{ status: 'SIGNED', planSnapshot: { revisions: 1 } }]),
        },
        projectRevisionRequest: {
          findMany: vi.fn().mockResolvedValue([]),
          create: vi.fn().mockResolvedValue({
            id: REVISION_ID,
            projectId: PROJECT_ID,
            sequenceNo: 1,
            isBillable: false,
            quotedAmount: null,
            status: RevisionRequestStatus.REQUESTED,
          }),
        },
        auditLog: { create: vi.fn().mockResolvedValue({}) },
        outboxEvent: { create: vi.fn().mockResolvedValue({}) },
      };

      const db = {
        project: {
          findFirst: vi.fn().mockResolvedValue({
            id: PROJECT_ID,
            companyId: COMPANY_ID,
            code: 'shop',
            name: 'Shop',
            deliveryStage: ProjectDeliveryStage.DELIVERED_FOR_REVIEW,
            deliveryRound: 1,
            deliveredAt: new Date(),
            clientAcceptedAt: null,
            additionalRevisionsGranted: 0,
          }),
        },
        $transaction: vi.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
      };

      const service = new ProjectDeliveryService(db as never, createAuthzMock() as never);
      const res = await service.requestRevision(ACTOR_ID, PROJECT_ID, {
        title: 'First round of design tweaks',
        items: [{ title: 'Adjust hero spacing' }],
      });

      expect(res.revision.isBillable).toBe(false);
      expect(res.revision.status).toBe(RevisionRequestStatus.REQUESTED);
      expect(res.quota.consumed).toBe(1);
      expect(res.quota.remaining).toBe(0);
      expect(tx.project.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { deliveryStage: ProjectDeliveryStage.REVISION_REQUESTED } }),
      );
    });

    it('blocks when contractual quota is exhausted unless acceptExtraCharge=true, which opens PENDING_QUOTE', async () => {
      const makeTx = () => ({
        $queryRaw: vi.fn().mockResolvedValue([{ id: PROJECT_ID }]),
        project: {
          findFirst: vi.fn().mockResolvedValue({
            id: PROJECT_ID,
            companyId: COMPANY_ID,
            deliveryStage: ProjectDeliveryStage.DELIVERED_FOR_REVIEW,
            deliveryRound: 2,
            clientAcceptedAt: null,
            additionalRevisionsGranted: 0,
          }),
          update: vi.fn().mockResolvedValue({}),
        },
        customerContract: {
          findMany: vi.fn().mockResolvedValue([{ status: 'SIGNED', planSnapshot: { revisions: 1 } }]),
        },
        projectRevisionRequest: {
          findMany: vi.fn().mockResolvedValue([
            { status: RevisionRequestStatus.DELIVERED, isBillable: false, sequenceNo: 1 },
          ]),
          create: vi.fn().mockResolvedValue({
            id: REVISION_ID,
            projectId: PROJECT_ID,
            sequenceNo: 2,
            isBillable: true,
            quotedAmount: null,
            status: RevisionRequestStatus.PENDING_QUOTE,
          }),
        },
        auditLog: { create: vi.fn().mockResolvedValue({}) },
        outboxEvent: { create: vi.fn().mockResolvedValue({}) },
      });

      const db = {
        project: {
          findFirst: vi.fn().mockResolvedValue({
            id: PROJECT_ID,
            companyId: COMPANY_ID,
            code: 'shop',
            name: 'Shop',
            deliveryStage: ProjectDeliveryStage.DELIVERED_FOR_REVIEW,
            deliveryRound: 2,
            deliveredAt: new Date(),
            clientAcceptedAt: null,
            additionalRevisionsGranted: 0,
          }),
        },
        $transaction: vi.fn((fn: (t: ReturnType<typeof makeTx>) => unknown) => fn(makeTx())),
      };

      const service = new ProjectDeliveryService(db as never, createAuthzMock() as never);

      await expect(
        service.requestRevision(ACTOR_ID, PROJECT_ID, {
          title: 'Second round beyond contract',
          items: [{ title: 'Extra change' }],
        }),
      ).rejects.toThrow(ConflictException);

      const extra = await service.requestRevision(ACTOR_ID, PROJECT_ID, {
        title: 'Second round beyond contract',
        items: [{ title: 'Extra change' }],
        acceptExtraCharge: true,
      });
      expect(extra.revision.isBillable).toBe(true);
      expect(extra.revision.status).toBe(RevisionRequestStatus.PENDING_QUOTE);
    });
  });

  describe('Admin Revision Execution & Billing Gate', () => {
    it('blocks starting a billable extra revision until its invoice is PAID, and allows starting once PAID', async () => {
      const txUnpaid = {
        projectRevisionRequest: {
          findUnique: vi.fn().mockResolvedValue({
            id: REVISION_ID,
            projectId: PROJECT_ID,
            isBillable: true,
            status: RevisionRequestStatus.AWAITING_PAYMENT,
            quotedAmount: 25_000_000n,
            invoice: { id: INVOICE_ID, status: InvoiceStatus.ISSUED, totalAmount: 25_000_000n, paidAmount: 0n },
          }),
        },
      };
      const serviceUnpaid = new ProjectDeliveryService(
        { $transaction: vi.fn((fn: (t: typeof txUnpaid) => unknown) => fn(txUnpaid)) } as never,
        createAuthzMock() as never,
      );
      await expect(serviceUnpaid.startRevision(ACTOR_ID, REVISION_ID)).rejects.toThrow(ConflictException);

      const txPaid = {
        projectRevisionRequest: {
          findUnique: vi.fn().mockResolvedValue({
            id: REVISION_ID,
            projectId: PROJECT_ID,
            isBillable: true,
            status: RevisionRequestStatus.AWAITING_PAYMENT,
            quotedAmount: 25_000_000n,
            invoice: { id: INVOICE_ID, status: InvoiceStatus.PAID, totalAmount: 25_000_000n, paidAmount: 25_000_000n },
          }),
          update: vi.fn().mockResolvedValue({
            id: REVISION_ID,
            status: RevisionRequestStatus.IN_PROGRESS,
            quotedAmount: 25_000_000n,
            invoice: { id: INVOICE_ID, invoiceNo: 'REV-1', status: InvoiceStatus.PAID, totalAmount: 25_000_000n, paidAmount: 25_000_000n, dueAt: null },
          }),
        },
        project: { update: vi.fn().mockResolvedValue({}) },
        auditLog: { create: vi.fn().mockResolvedValue({}) },
      };
      const servicePaid = new ProjectDeliveryService(
        { $transaction: vi.fn((fn: (t: typeof txPaid) => unknown) => fn(txPaid)) } as never,
        createAuthzMock() as never,
      );
      const started = await servicePaid.startRevision(ACTOR_ID, REVISION_ID);
      expect(started.status).toBe(RevisionRequestStatus.IN_PROGRESS);
      expect(txPaid.project.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { deliveryStage: ProjectDeliveryStage.REVISION_IN_PROGRESS } }),
      );
    });

    it('delivers revision, increments deliveryRound, and returns project to DELIVERED_FOR_REVIEW', async () => {
      const tx = {
        projectRevisionRequest: {
          findUnique: vi.fn().mockResolvedValue({
            id: REVISION_ID,
            projectId: PROJECT_ID,
            companyId: COMPANY_ID,
            status: RevisionRequestStatus.IN_PROGRESS,
            quotedAmount: null,
          }),
          update: vi.fn().mockResolvedValue({
            id: REVISION_ID,
            status: RevisionRequestStatus.DELIVERED,
            quotedAmount: null,
          }),
        },
        project: {
          findUnique: vi.fn().mockResolvedValue({ deliveryRound: 1 }),
          update: vi.fn().mockResolvedValue({}),
        },
        auditLog: { create: vi.fn().mockResolvedValue({}) },
        outboxEvent: { create: vi.fn().mockResolvedValue({}) },
      };

      const service = new ProjectDeliveryService(
        { $transaction: vi.fn((fn: (t: typeof tx) => unknown) => fn(tx)) } as never,
        createAuthzMock() as never,
      );
      const delivered = await service.deliverRevision(ACTOR_ID, REVISION_ID, { staffNote: 'Done' });
      expect(delivered.status).toBe(RevisionRequestStatus.DELIVERED);
      expect(tx.project.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            deliveryStage: ProjectDeliveryStage.DELIVERED_FOR_REVIEW,
            deliveryRound: 2,
          }),
        }),
      );
    });
  });
});
