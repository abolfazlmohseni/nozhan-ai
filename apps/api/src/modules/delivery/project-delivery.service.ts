import { BadRequestException, ConflictException, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import type { Prisma } from '../../generated/prisma/client.js';
import {
  AuditSource,
  AuditStatus,
  InternalDeadlineMode,
  InvoiceStatus,
  ProjectDeliveryStage,
  RevisionRequestStatus,
} from '../../generated/prisma/enums.js';
import { toBigIntAmount, toJsonAmount } from '../../common/utils/money.util.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuthorizationService } from '../authorization/authorization.service.js';
import { computeInvoiceTotals } from '../billing/invoices.service.js';
import { computeProjectDeadlines, DeliveryRequestsService } from './delivery-requests.service.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const REVISION_STATUSES = ['REQUESTED', 'PENDING_QUOTE', 'AWAITING_PAYMENT', 'IN_PROGRESS', 'DELIVERED', 'REJECTED', 'CANCELLED'] as const;

export const OPEN_REVISION_STATUSES: readonly RevisionRequestStatus[] = [
  RevisionRequestStatus.REQUESTED,
  RevisionRequestStatus.PENDING_QUOTE,
  RevisionRequestStatus.AWAITING_PAYMENT,
  RevisionRequestStatus.IN_PROGRESS,
];

/** Statuses that consume one contractual (free) revision from the quota. */
const QUOTA_CONSUMING_STATUSES: ReadonlySet<RevisionRequestStatus> = new Set([
  RevisionRequestStatus.REQUESTED,
  RevisionRequestStatus.IN_PROGRESS,
  RevisionRequestStatus.DELIVERED,
]);

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new BadRequestException('INVALID_REQUEST_BODY');
  }
  return value as Record<string, unknown>;
}

function readContractRevisions(planSnapshot: unknown): number {
  if (!planSnapshot || typeof planSnapshot !== 'object' || Array.isArray(planSnapshot)) return 0;
  const value = (planSnapshot as Record<string, unknown>).revisions;
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : 0;
}

export interface RevisionQuota {
  contractualRevisions: number;
  additionalRevisionsGranted: number;
  totalAllowance: number;
  consumed: number;
  remaining: number;
  billableRevisions: number;
}

/**
 * Revision allowance = SUM(planSnapshot.revisions of SIGNED contracts linked to the project, including addenda)
 * + additional revisions granted by admin (e.g. custom/dedicated contracts or goodwill).
 * Rejected / cancelled requests and paid (billable) extra revisions never consume the free quota.
 */
export function computeRevisionQuota(
  contracts: ReadonlyArray<{ status: string; planSnapshot: unknown }>,
  additionalRevisionsGranted: number,
  requests: ReadonlyArray<{ status: RevisionRequestStatus; isBillable: boolean }>,
): RevisionQuota {
  const contractualRevisions = contracts
    .filter(c => c.status === 'SIGNED')
    .reduce((sum, c) => sum + readContractRevisions(c.planSnapshot), 0);
  const granted = Math.max(0, additionalRevisionsGranted);
  const totalAllowance = contractualRevisions + granted;
  const consumed = requests.filter(r => !r.isBillable && QUOTA_CONSUMING_STATUSES.has(r.status)).length;
  const billableRevisions = requests.filter(r => r.isBillable && r.status !== RevisionRequestStatus.CANCELLED && r.status !== RevisionRequestStatus.REJECTED).length;

  return {
    contractualRevisions,
    additionalRevisionsGranted: granted,
    totalAllowance,
    consumed,
    remaining: Math.max(0, totalAllowance - consumed),
    billableRevisions,
  };
}

@Injectable()
export class ProjectDeliveryService {
  constructor(
    private readonly db: PrismaService,
    private readonly authorization: AuthorizationService,
    @Optional() private readonly deliveryRequests?: DeliveryRequestsService,
  ) {}

  // =========================================================================
  // 1. Customer: Delivery Status, Revision Quota & Revision Requests
  // =========================================================================

  async getProjectDelivery(actorId: string, projectId: string) {
    const project = await this.loadProject(projectId);
    await this.requireProjectRead(actorId, project);

    const [contracts, revisions] = await Promise.all([
      this.db.customerContract.findMany({
        where: { projectId, status: 'SIGNED' },
        select: { id: true, contractNo: true, status: true, planSnapshot: true },
      }),
      this.db.projectRevisionRequest.findMany({
        where: { projectId },
        orderBy: { sequenceNo: 'desc' },
        include: {
          invoice: { select: { id: true, invoiceNo: true, status: true, totalAmount: true, paidAmount: true, dueAt: true } },
        },
      }),
    ]);

    const quota = computeRevisionQuota(contracts, project.additionalRevisionsGranted, revisions);
    const openRevision = revisions.find(r => OPEN_REVISION_STATUSES.includes(r.status)) ?? null;
    const canRequestRevision =
      project.clientAcceptedAt === null &&
      project.deliveryStage === ProjectDeliveryStage.DELIVERED_FOR_REVIEW &&
      openRevision === null;

    return {
      project: {
        id: project.id,
        code: project.code,
        name: project.name,
        deliveryStage: project.deliveryStage,
        deliveryRound: project.deliveryRound,
        workStartedAt: project.workStartedAt,
        clientDeliveryDays: project.clientDeliveryDays,
        clientDueAt: project.clientDueAt,
        isTimerPaused: project.timerPausedAt !== null,
        timerPausedAt: project.timerPausedAt,
        totalPausedSeconds: toJsonAmount(project.totalPausedSeconds),
        deliveredAt: project.deliveredAt,
        clientAcceptedAt: project.clientAcceptedAt,
      },
      quota,
      contracts: contracts.map(c => ({ id: c.id, contractNo: c.contractNo, revisions: readContractRevisions(c.planSnapshot) })),
      canRequestRevision,
      nextRevisionIsBillable: canRequestRevision && quota.remaining === 0,
      canAcceptProject:
        project.clientAcceptedAt === null &&
        project.deliveryStage === ProjectDeliveryStage.DELIVERED_FOR_REVIEW &&
        openRevision === null,
      openRevisionId: openRevision?.id ?? null,
      revisions: revisions.map(r => this.serializeRevision(r)),
    };
  }

  async requestRevision(actorId: string, projectId: string, raw: unknown, requestId?: string) {
    const projectForAuth = await this.loadProject(projectId);
    await this.requireRevisionRequester(actorId, projectForAuth);

    const body = asRecord(raw);
    if (typeof body.title !== 'string' || body.title.trim().length < 3 || body.title.length > 200) {
      throw new BadRequestException('INVALID_REVISION_TITLE');
    }
    const title = body.title.trim();
    const description = typeof body.description === 'string' && body.description.trim() ? body.description.trim().slice(0, 5000) : null;
    const items = this.validateRevisionItems(body.items);
    const attachmentAssetIds = this.validateAttachmentIds(body.attachmentAssetIds);
    const acceptExtraCharge = body.acceptExtraCharge === true;

    return this.db.$transaction(async tx => {
      // Serialize concurrent revision requests for the same project (prevents double-consuming quota)
      await tx.$queryRaw`SELECT "id" FROM "projects" WHERE "id" = ${projectId}::uuid FOR UPDATE`;

      const project = await tx.project.findFirst({
        where: { id: projectId, deletedAt: null },
        select: {
          id: true,
          companyId: true,
          deliveryStage: true,
          deliveryRound: true,
          clientAcceptedAt: true,
          additionalRevisionsGranted: true,
        },
      });
      if (!project) throw new NotFoundException('PROJECT_NOT_FOUND');
      if (project.clientAcceptedAt) throw new ConflictException('PROJECT_ALREADY_ACCEPTED');
      if (project.deliveryStage !== ProjectDeliveryStage.DELIVERED_FOR_REVIEW) {
        throw new ConflictException('REVISION_ALLOWED_ONLY_AFTER_DELIVERY');
      }

      const [contracts, existingRequests] = await Promise.all([
        tx.customerContract.findMany({ where: { projectId, status: 'SIGNED' }, select: { status: true, planSnapshot: true } }),
        tx.projectRevisionRequest.findMany({ where: { projectId }, select: { status: true, isBillable: true, sequenceNo: true } }),
      ]);

      if (existingRequests.some(r => OPEN_REVISION_STATUSES.includes(r.status))) {
        throw new ConflictException('REVISION_ALREADY_OPEN');
      }

      if (attachmentAssetIds.length > 0) {
        const assets = await tx.mediaAsset.findMany({
          where: { id: { in: attachmentAssetIds }, companyId: project.companyId, deletedAt: null },
          select: { id: true },
        });
        if (assets.length !== attachmentAssetIds.length) throw new NotFoundException('ATTACHMENT_ASSET_NOT_FOUND');
      }

      const quota = computeRevisionQuota(contracts, project.additionalRevisionsGranted, existingRequests);
      const isBillable = quota.remaining === 0;
      if (isBillable && !acceptExtraCharge) {
        throw new ConflictException({
          code: 'REVISION_QUOTA_EXHAUSTED',
          message: 'REVISION_QUOTA_EXHAUSTED',
          totalAllowance: quota.totalAllowance,
          consumed: quota.consumed,
          hint: 'Resubmit with acceptExtraCharge=true to request a paid extra revision, or ask for a contract addendum.',
        });
      }

      const sequenceNo = existingRequests.reduce((max, r) => Math.max(max, r.sequenceNo), 0) + 1;

      const created = await tx.projectRevisionRequest.create({
        data: {
          companyId: project.companyId,
          projectId,
          sequenceNo,
          deliveryRound: project.deliveryRound,
          title,
          description,
          items: items as Prisma.InputJsonValue,
          attachmentAssetIds,
          isBillable,
          status: isBillable ? RevisionRequestStatus.PENDING_QUOTE : RevisionRequestStatus.REQUESTED,
          requestedById: actorId,
        },
      });

      await tx.project.update({
        where: { id: projectId },
        data: { deliveryStage: ProjectDeliveryStage.REVISION_REQUESTED },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: isBillable ? 'project.revision.extra_requested' : 'project.revision.requested',
          resourceType: 'ProjectRevisionRequest',
          resourceId: created.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { projectId, sequenceNo, isBillable, itemCount: items.length, quotaRemainingBefore: quota.remaining },
        },
      });

      await tx.outboxEvent.create({
        data: {
          aggregateType: 'ProjectRevisionRequest',
          aggregateId: created.id,
          eventType: 'project.revision.requested',
          dedupeKey: `project.revision.requested:${created.id}`,
          payload: { revisionId: created.id, projectId, companyId: project.companyId, sequenceNo, isBillable },
        },
      });

      const quotaAfter = isBillable
        ? { ...quota, billableRevisions: quota.billableRevisions + 1 }
        : { ...quota, consumed: quota.consumed + 1, remaining: quota.remaining - 1 };

      return { revision: this.serializeRevision(created), quota: quotaAfter };
    });
  }

  async cancelRevision(actorId: string, projectId: string, revisionId: string, requestId?: string) {
    const project = await this.loadProject(projectId);
    await this.requireRevisionRequester(actorId, project);
    return this.closeOpenRevision(actorId, revisionId, RevisionRequestStatus.CANCELLED, null, requestId, projectId);
  }

  // =========================================================================
  // 2. Admin: Project Delivery Stage Transitions & Extra Revision Allowance
  // =========================================================================

  async startProjectWork(actorId: string, projectId: string, raw: unknown = {}, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'projects.delivery.manage');
    const body = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
    let explicitDays: number | null = null;
    if (body.clientDeliveryDays !== undefined && body.clientDeliveryDays !== null) {
      if (!Number.isSafeInteger(body.clientDeliveryDays) || (body.clientDeliveryDays as number) < 1 || (body.clientDeliveryDays as number) > 1000) {
        throw new BadRequestException('INVALID_CLIENT_DELIVERY_DAYS');
      }
      explicitDays = body.clientDeliveryDays as number;
    }

    const signedContract = await this.db.customerContract.findFirst({
      where: { projectId, status: 'SIGNED' },
      orderBy: { signedAt: 'desc' },
      select: { planSnapshot: true },
    });
    const snapDays =
      signedContract?.planSnapshot && typeof signedContract.planSnapshot === 'object' && !Array.isArray(signedContract.planSnapshot)
        ? (signedContract.planSnapshot as Record<string, unknown>).deliveryDays
        : null;
    const clientDays =
      explicitDays ??
      (typeof snapDays === 'number' && Number.isSafeInteger(snapDays) && snapDays > 0 ? snapDays : 30);

    const settings = this.deliveryRequests
      ? await this.deliveryRequests.getOrCreateSettings()
      : {
          internalDeadlineMode: InternalDeadlineMode.FIXED_BUFFER_DAYS,
          internalBufferDays: 10,
          internalDeadlineRatioPercent: 67,
          minInternalDays: 1,
        };

    const now = new Date();
    const deadlines = computeProjectDeadlines(clientDays, settings, now);

    return this.transitionProjectStage(actorId, projectId, requestId, project => {
      if (project.deliveryStage === ProjectDeliveryStage.IN_PROGRESS) return null;
      if (project.deliveryStage !== ProjectDeliveryStage.ONBOARDING) {
        throw new ConflictException('PROJECT_WORK_ALREADY_STARTED');
      }
      return {
        deliveryStage: ProjectDeliveryStage.IN_PROGRESS,
        workStartedAt: now,
        clientDeliveryDays: deadlines.clientDeliveryDays,
        internalDeliveryDays: deadlines.internalDeliveryDays,
        clientDueAt: deadlines.clientDueAt,
        internalDueAt: deadlines.internalDueAt,
      };
    }, 'project.delivery.started', {
      clientDeliveryDays: deadlines.clientDeliveryDays,
      internalDeliveryDays: deadlines.internalDeliveryDays,
    });
  }

  async submitProjectForReview(actorId: string, projectId: string, raw: unknown, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'projects.delivery.manage');
    const body = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
    const note = typeof body.note === 'string' && body.note.trim() ? body.note.trim().slice(0, 1000) : null;
    const now = new Date();

    return this.transitionProjectStage(actorId, projectId, requestId, project => {
      if (project.deliveryStage === ProjectDeliveryStage.REVISION_REQUESTED || project.deliveryStage === ProjectDeliveryStage.REVISION_IN_PROGRESS) {
        throw new ConflictException('USE_REVISION_WORKFLOW_FOR_OPEN_REVISION');
      }
      if (project.deliveryStage === ProjectDeliveryStage.DELIVERED_FOR_REVIEW) {
        throw new ConflictException('PROJECT_ALREADY_DELIVERED_FOR_REVIEW');
      }
      if (project.deliveryStage !== ProjectDeliveryStage.IN_PROGRESS && project.deliveryStage !== ProjectDeliveryStage.ONBOARDING) {
        throw new ConflictException('INVALID_PROJECT_DELIVERY_STAGE');
      }
      return {
        deliveryStage: ProjectDeliveryStage.DELIVERED_FOR_REVIEW,
        deliveredAt: now,
        deliveryRound: project.deliveryRound + 1,
      };
    }, 'project.delivery.submitted_for_review', { note });
  }

  async grantAdditionalRevisions(actorId: string, projectId: string, raw: unknown, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'projects.delivery.manage');
    const body = asRecord(raw);
    const additional = body.additionalRevisions;
    if (!Number.isSafeInteger(additional) || (additional as number) < 1 || (additional as number) > 20) {
      throw new BadRequestException('INVALID_ADDITIONAL_REVISIONS');
    }
    const added = additional as number;
    if (typeof body.reason !== 'string' || body.reason.trim().length < 3 || body.reason.length > 1000) {
      throw new BadRequestException('GRANT_REASON_REQUIRED');
    }
    const reason = body.reason.trim();

    return this.db.$transaction(async tx => {
      await tx.$queryRaw`SELECT "id" FROM "projects" WHERE "id" = ${projectId}::uuid FOR UPDATE`;
      const project = await tx.project.findFirst({
        where: { id: projectId, deletedAt: null },
        select: { id: true, companyId: true, additionalRevisionsGranted: true, clientAcceptedAt: true },
      });
      if (!project) throw new NotFoundException('PROJECT_NOT_FOUND');
      if (project.clientAcceptedAt) throw new ConflictException('PROJECT_ALREADY_ACCEPTED');

      const next = project.additionalRevisionsGranted + added;
      if (next > 1000) throw new BadRequestException('ADDITIONAL_REVISIONS_LIMIT_EXCEEDED');

      const updated = await tx.project.update({
        where: { id: projectId },
        data: { additionalRevisionsGranted: next },
        select: { id: true, additionalRevisionsGranted: true },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'project.revisions.allowance_granted',
          resourceType: 'Project',
          resourceId: projectId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          oldValues: { additionalRevisionsGranted: project.additionalRevisionsGranted },
          newValues: { additionalRevisionsGranted: next, added, reason },
        },
      });

      return updated;
    });
  }

  // =========================================================================
  // 3. Admin: Revision Request Workflow (Quote -> Start -> Deliver / Reject)
  // =========================================================================

  async listAdminRevisions(actorId: string, query: { status?: string; projectId?: string; companyId?: string }) {
    await this.authorization.requireSystemPermission(actorId, 'projects.delivery.manage');
    if (query.status !== undefined && !(REVISION_STATUSES as readonly string[]).includes(query.status)) {
      throw new BadRequestException('INVALID_REVISION_STATUS');
    }
    const projectId = this.optionalUuid(query.projectId, 'INVALID_PROJECT_ID');
    const companyId = this.optionalUuid(query.companyId, 'INVALID_COMPANY_ID');

    const items = await this.db.projectRevisionRequest.findMany({
      where: {
        ...(query.status ? { status: query.status as RevisionRequestStatus } : {}),
        ...(projectId ? { projectId } : {}),
        ...(companyId ? { companyId } : {}),
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 200,
      include: {
        project: { select: { id: true, code: true, name: true, deliveryStage: true } },
        invoice: { select: { id: true, invoiceNo: true, status: true, totalAmount: true, paidAmount: true, dueAt: true } },
      },
    });
    return items.map(item => this.serializeRevision(item));
  }

  async quoteExtraRevision(actorId: string, revisionId: string, raw: unknown, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'projects.delivery.manage');
    const body = asRecord(raw);
    const amount = toBigIntAmount(body.amount as bigint | number | string | undefined);
    if (amount === null || amount <= 0n) throw new BadRequestException('INVALID_REVISION_QUOTE_AMOUNT');
    const taxRateBps = body.taxRateBps === undefined ? 0 : body.taxRateBps;
    if (!Number.isSafeInteger(taxRateBps) || (taxRateBps as number) < 0 || (taxRateBps as number) > 10_000) {
      throw new BadRequestException('INVALID_TAX_RATE');
    }
    let dueAt: Date | null = null;
    if (body.dueAt !== undefined && body.dueAt !== null) {
      if (typeof body.dueAt !== 'string' || Number.isNaN(Date.parse(body.dueAt))) throw new BadRequestException('INVALID_DUE_AT');
      dueAt = new Date(body.dueAt);
    }
    const now = new Date();

    return this.db.$transaction(async tx => {
      const revision = await tx.projectRevisionRequest.findUnique({ where: { id: revisionId } });
      if (!revision) throw new NotFoundException('REVISION_REQUEST_NOT_FOUND');
      if (!revision.isBillable || revision.status !== RevisionRequestStatus.PENDING_QUOTE) {
        throw new ConflictException('REVISION_NOT_AWAITING_QUOTE');
      }

      const computed = computeInvoiceTotals([
        {
          description: `Extra revision #${revision.sequenceNo} - ${revision.title}`.slice(0, 300),
          qty: 1,
          unitPrice: amount.toString(),
          taxRateBps,
        },
      ]);

      const billingProfile = await tx.companyBillingProfile.findFirst({
        where: { companyId: revision.companyId, isCurrent: true },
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
          kycStatus: true,
        },
      });

      const invoice = await tx.invoice.create({
        data: {
          invoiceNo: this.generateInvoiceNo(),
          companyId: revision.companyId,
          projectId: revision.projectId,
          billingProfileSnapshot: billingProfile ? (billingProfile as Prisma.InputJsonValue) : undefined,
          status: InvoiceStatus.ISSUED,
          subtotal: computed.subtotal,
          discount: computed.discount,
          taxAmount: computed.taxAmount,
          totalAmount: computed.totalAmount,
          paidAmount: 0n,
          currency: 'IRR',
          dueAt,
          issuedAt: now,
          createdById: actorId,
          lines: { create: computed.lines },
        },
      });

      const updated = await tx.projectRevisionRequest.update({
        where: { id: revisionId },
        data: {
          quotedAmount: computed.totalAmount,
          invoiceId: invoice.id,
          status: RevisionRequestStatus.AWAITING_PAYMENT,
          handledById: actorId,
        },
        include: {
          invoice: { select: { id: true, invoiceNo: true, status: true, totalAmount: true, paidAmount: true, dueAt: true } },
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'project.revision.quoted',
          resourceType: 'ProjectRevisionRequest',
          resourceId: revisionId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { invoiceId: invoice.id, invoiceNo: invoice.invoiceNo, totalAmount: toJsonAmount(computed.totalAmount) },
        },
      });

      await tx.outboxEvent.create({
        data: {
          aggregateType: 'ProjectRevisionRequest',
          aggregateId: revisionId,
          eventType: 'project.revision.quoted',
          dedupeKey: `project.revision.quoted:${revisionId}`,
          payload: {
            revisionId,
            projectId: revision.projectId,
            companyId: revision.companyId,
            invoiceId: invoice.id,
            totalAmount: toJsonAmount(computed.totalAmount),
          },
        },
      });

      return this.serializeRevision(updated);
    });
  }

  async startRevision(actorId: string, revisionId: string, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'projects.delivery.manage');
    const now = new Date();

    return this.db.$transaction(async tx => {
      const revision = await tx.projectRevisionRequest.findUnique({
        where: { id: revisionId },
        include: { invoice: { select: { id: true, status: true, totalAmount: true, paidAmount: true } } },
      });
      if (!revision) throw new NotFoundException('REVISION_REQUEST_NOT_FOUND');
      if (revision.status === RevisionRequestStatus.IN_PROGRESS) {
        return this.serializeRevision(revision);
      }
      if (revision.status === RevisionRequestStatus.PENDING_QUOTE) {
        throw new ConflictException('REVISION_QUOTE_REQUIRED');
      }
      if (revision.status !== RevisionRequestStatus.REQUESTED && revision.status !== RevisionRequestStatus.AWAITING_PAYMENT) {
        throw new ConflictException('REVISION_NOT_STARTABLE');
      }
      if (revision.isBillable) {
        const invoice = revision.invoice;
        if (!invoice || invoice.status !== InvoiceStatus.PAID || invoice.paidAmount < invoice.totalAmount) {
          throw new ConflictException('REVISION_PAYMENT_PENDING');
        }
      }

      const updated = await tx.projectRevisionRequest.update({
        where: { id: revisionId },
        data: { status: RevisionRequestStatus.IN_PROGRESS, startedAt: now, handledById: actorId },
        include: { invoice: { select: { id: true, invoiceNo: true, status: true, totalAmount: true, paidAmount: true, dueAt: true } } },
      });
      await tx.project.update({
        where: { id: revision.projectId },
        data: { deliveryStage: ProjectDeliveryStage.REVISION_IN_PROGRESS },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'project.revision.started',
          resourceType: 'ProjectRevisionRequest',
          resourceId: revisionId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          oldValues: { status: revision.status },
          newValues: { status: RevisionRequestStatus.IN_PROGRESS },
        },
      });

      return this.serializeRevision(updated);
    });
  }

  async deliverRevision(actorId: string, revisionId: string, raw: unknown, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'projects.delivery.manage');
    const body = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
    const staffNote = typeof body.staffNote === 'string' && body.staffNote.trim() ? body.staffNote.trim().slice(0, 2000) : null;
    const now = new Date();

    return this.db.$transaction(async tx => {
      const revision = await tx.projectRevisionRequest.findUnique({ where: { id: revisionId } });
      if (!revision) throw new NotFoundException('REVISION_REQUEST_NOT_FOUND');
      if (revision.status !== RevisionRequestStatus.IN_PROGRESS) {
        throw new ConflictException('REVISION_NOT_IN_PROGRESS');
      }

      const project = await tx.project.findUnique({
        where: { id: revision.projectId },
        select: { deliveryRound: true },
      });
      if (!project) throw new NotFoundException('PROJECT_NOT_FOUND');

      const updated = await tx.projectRevisionRequest.update({
        where: { id: revisionId },
        data: {
          status: RevisionRequestStatus.DELIVERED,
          deliveredAt: now,
          closedAt: now,
          staffNote,
          handledById: actorId,
        },
      });

      await tx.project.update({
        where: { id: revision.projectId },
        data: {
          deliveryStage: ProjectDeliveryStage.DELIVERED_FOR_REVIEW,
          deliveredAt: now,
          deliveryRound: project.deliveryRound + 1,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'project.revision.delivered',
          resourceType: 'ProjectRevisionRequest',
          resourceId: revisionId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { status: RevisionRequestStatus.DELIVERED, deliveryRound: project.deliveryRound + 1, staffNote },
        },
      });

      await tx.outboxEvent.create({
        data: {
          aggregateType: 'ProjectRevisionRequest',
          aggregateId: revisionId,
          eventType: 'project.revision.delivered',
          dedupeKey: `project.revision.delivered:${revisionId}`,
          payload: { revisionId, projectId: revision.projectId, companyId: revision.companyId, deliveredAt: now.toISOString() },
        },
      });

      return this.serializeRevision(updated);
    });
  }

  async rejectRevision(actorId: string, revisionId: string, raw: unknown, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'projects.delivery.manage');
    const body = asRecord(raw);
    if (typeof body.reason !== 'string' || body.reason.trim().length < 3 || body.reason.length > 1000) {
      throw new BadRequestException('REJECTION_REASON_REQUIRED');
    }
    return this.closeOpenRevision(actorId, revisionId, RevisionRequestStatus.REJECTED, body.reason.trim(), requestId);
  }

  // =========================================================================
  // Internal Helpers
  // =========================================================================

  private async closeOpenRevision(
    actorId: string,
    revisionId: string,
    targetStatus: typeof RevisionRequestStatus.CANCELLED | typeof RevisionRequestStatus.REJECTED,
    reason: string | null,
    requestId?: string,
    expectedProjectId?: string,
  ) {
    const now = new Date();
    return this.db.$transaction(async tx => {
      const revision = await tx.projectRevisionRequest.findUnique({
        where: { id: revisionId },
        include: { invoice: { select: { id: true, status: true, paidAmount: true } } },
      });
      if (!revision || (expectedProjectId && revision.projectId !== expectedProjectId)) {
        throw new NotFoundException('REVISION_REQUEST_NOT_FOUND');
      }

      const closable: readonly RevisionRequestStatus[] = [
        RevisionRequestStatus.REQUESTED,
        RevisionRequestStatus.PENDING_QUOTE,
        RevisionRequestStatus.AWAITING_PAYMENT,
      ];
      if (!closable.includes(revision.status)) {
        throw new ConflictException('REVISION_CANNOT_BE_CLOSED_IN_CURRENT_STATUS');
      }

      if (revision.invoice) {
        if (revision.invoice.paidAmount > 0n) {
          throw new ConflictException('REVISION_INVOICE_PAID_USE_REFUND');
        }
        if (revision.invoice.status !== InvoiceStatus.VOID) {
          await tx.invoice.update({
            where: { id: revision.invoice.id },
            data: {
              status: InvoiceStatus.VOID,
              voidedAt: now,
              voidedById: actorId,
              voidReason: `Revision #${revision.sequenceNo} ${targetStatus.toLowerCase()}`,
            },
          });
        }
      }

      const updated = await tx.projectRevisionRequest.update({
        where: { id: revisionId },
        data: {
          status: targetStatus,
          closedAt: now,
          ...(targetStatus === RevisionRequestStatus.REJECTED ? { rejectionReason: reason, handledById: actorId } : {}),
        },
      });

      await tx.project.update({
        where: { id: revision.projectId },
        data: { deliveryStage: ProjectDeliveryStage.DELIVERED_FOR_REVIEW },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: targetStatus === RevisionRequestStatus.REJECTED ? 'project.revision.rejected' : 'project.revision.cancelled',
          resourceType: 'ProjectRevisionRequest',
          resourceId: revisionId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          oldValues: { status: revision.status },
          newValues: { status: targetStatus, reason, invoiceVoided: Boolean(revision.invoice) },
        },
      });

      return this.serializeRevision(updated);
    });
  }

  private async transitionProjectStage(
    actorId: string,
    projectId: string,
    requestId: string | undefined,
    decide: (project: { deliveryStage: ProjectDeliveryStage; deliveryRound: number }) => Prisma.ProjectUpdateInput | null,
    action: string,
    extra: Record<string, unknown> = {},
  ) {
    return this.db.$transaction(async tx => {
      await tx.$queryRaw`SELECT "id" FROM "projects" WHERE "id" = ${projectId}::uuid FOR UPDATE`;
      const project = await tx.project.findFirst({
        where: { id: projectId, deletedAt: null },
        select: { id: true, companyId: true, deliveryStage: true, deliveryRound: true, deliveredAt: true, clientAcceptedAt: true },
      });
      if (!project) throw new NotFoundException('PROJECT_NOT_FOUND');
      if (project.clientAcceptedAt || project.deliveryStage === ProjectDeliveryStage.ACCEPTED) {
        throw new ConflictException('PROJECT_ALREADY_ACCEPTED');
      }

      const data = decide(project);
      if (!data) {
        return { id: project.id, deliveryStage: project.deliveryStage, deliveryRound: project.deliveryRound, deliveredAt: project.deliveredAt, idempotent: true };
      }

      const updated = await tx.project.update({
        where: { id: projectId },
        data,
        select: { id: true, deliveryStage: true, deliveryRound: true, deliveredAt: true },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action,
          resourceType: 'Project',
          resourceId: projectId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          oldValues: { deliveryStage: project.deliveryStage, deliveryRound: project.deliveryRound },
          newValues: { deliveryStage: updated.deliveryStage, deliveryRound: updated.deliveryRound, ...extra },
        },
      });

      await tx.outboxEvent.create({
        data: {
          aggregateType: 'Project',
          aggregateId: projectId,
          eventType: action,
          dedupeKey: `${action}:${projectId}:${updated.deliveryRound}:${Date.now()}`,
          payload: { projectId, companyId: project.companyId, deliveryStage: updated.deliveryStage, deliveryRound: updated.deliveryRound, ...extra },
        },
      });

      return { ...updated, idempotent: false };
    });
  }

  private async loadProject(projectId: string) {
    const project = await this.db.project.findFirst({
      where: { id: projectId, deletedAt: null },
      select: {
        id: true,
        companyId: true,
        code: true,
        name: true,
        deliveryStage: true,
        deliveryRound: true,
        workStartedAt: true,
        clientDeliveryDays: true,
        clientDueAt: true,
        timerPausedAt: true,
        totalPausedSeconds: true,
        deliveredAt: true,
        clientAcceptedAt: true,
        additionalRevisionsGranted: true,
      },
    });
    if (!project) throw new NotFoundException('PROJECT_NOT_FOUND');
    return project;
  }

  private async requireRevisionRequester(actorId: string, project: { id: string; companyId: string }) {
    try {
      await this.authorization.requireProjectPermission(actorId, project.id, 'project.revisions.request');
      return;
    } catch {
      // Fall back to company-level project management
    }
    await this.authorization.requireCompanyPermission(actorId, project.companyId, 'projects.manage');
  }

  private async requireProjectRead(actorId: string, project: { id: string; companyId: string }) {
    for (const check of [
      () => this.authorization.requireProjectPermission(actorId, project.id, 'project.read'),
      () => this.authorization.requireProjectPermission(actorId, project.id, 'project.revisions.request'),
      () => this.authorization.requireCompanyPermission(actorId, project.companyId, 'projects.read'),
    ]) {
      try {
        await check();
        return;
      } catch {
        // Try the next authorization path
      }
    }
    await this.authorization.requireSystemPermission(actorId, 'projects.delivery.manage');
  }

  private validateRevisionItems(raw: unknown): Array<{ title: string; description: string | null; pageUrl: string | null }> {
    if (!Array.isArray(raw) || raw.length < 1 || raw.length > 50) {
      throw new BadRequestException('REVISION_ITEMS_REQUIRED');
    }
    return raw.map(item => {
      const rec = asRecord(item);
      if (typeof rec.title !== 'string' || !rec.title.trim() || rec.title.length > 200) {
        throw new BadRequestException('INVALID_REVISION_ITEM_TITLE');
      }
      let pageUrl: string | null = null;
      if (rec.pageUrl !== undefined && rec.pageUrl !== null && rec.pageUrl !== '') {
        if (typeof rec.pageUrl !== 'string' || !/^https?:\/\//i.test(rec.pageUrl.trim()) || rec.pageUrl.length > 2048) {
          throw new BadRequestException('INVALID_REVISION_ITEM_PAGE_URL');
        }
        pageUrl = rec.pageUrl.trim();
      }
      return {
        title: rec.title.trim(),
        description: typeof rec.description === 'string' && rec.description.trim() ? rec.description.trim().slice(0, 2000) : null,
        pageUrl,
      };
    });
  }

  private validateAttachmentIds(raw: unknown): string[] {
    if (raw === undefined || raw === null) return [];
    if (!Array.isArray(raw) || raw.length > 20 || !raw.every(id => typeof id === 'string' && UUID_RE.test(id))) {
      throw new BadRequestException('INVALID_ATTACHMENT_ASSET_IDS');
    }
    return [...new Set(raw as string[])];
  }

  private optionalUuid(value: unknown, code: string): string | null {
    if (value === undefined || value === null || value === '') return null;
    if (typeof value !== 'string' || !UUID_RE.test(value)) throw new BadRequestException(code);
    return value;
  }

  private generateInvoiceNo(): string {
    const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    return `REV-${datePart}-${randomBytes(3).toString('hex').toUpperCase()}`;
  }

  private serializeRevision<
    T extends {
      quotedAmount: bigint | null;
      invoice?: { totalAmount: bigint; paidAmount: bigint } | null;
    },
  >(revision: T) {
    return {
      ...revision,
      quotedAmount: revision.quotedAmount === null ? null : toJsonAmount(revision.quotedAmount),
      ...(revision.invoice !== undefined
        ? {
            invoice: revision.invoice
              ? {
                  ...revision.invoice,
                  totalAmount: toJsonAmount(revision.invoice.totalAmount),
                  paidAmount: toJsonAmount(revision.invoice.paidAmount),
                }
              : null,
          }
        : {}),
    };
  }
}
