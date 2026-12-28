import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import type { Prisma } from '../../generated/prisma/client.js';
import {
  AuditSource,
  AuditStatus,
  BudgetProposalCategory,
  BudgetProposalStatus,
  InvoiceStatus,
} from '../../generated/prisma/enums.js';
import { normalizeClientIp } from '../../common/security/iran-ip.ranges.js';
import { toBigIntAmount, toJsonAmount } from '../../common/utils/money.util.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuthorizationService } from '../authorization/authorization.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CATEGORIES = [
  'REPORTAGE',
  'BACKLINK',
  'AD_CAMPAIGN',
  'PLUGIN_OR_THEME',
  'CONTENT_PRODUCTION',
  'CUSTOM_ADDON',
] as const;

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new BadRequestException('INVALID_REQUEST_BODY');
  }
  return value as Record<string, unknown>;
}

function generateDocNo(prefix: string): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  return `${prefix}-${datePart}-${randomBytes(3).toString('hex').toUpperCase()}`;
}

export interface BudgetProposalItem {
  title: string;
  targetSite: string | null;
  description: string | null;
  qty: number;
  unitPrice: number | string;
  lineTotal: number | string;
}

export function computeProposalTotals(rawItems: unknown, taxRateBps = 0): {
  items: BudgetProposalItem[];
  subtotalAmount: bigint;
  taxAmount: bigint;
  totalAmount: bigint;
} {
  if (!Array.isArray(rawItems) || rawItems.length === 0 || rawItems.length > 50) {
    throw new BadRequestException('INVALID_PROPOSAL_ITEMS');
  }
  if (!Number.isSafeInteger(taxRateBps) || taxRateBps < 0 || taxRateBps > 10_000) {
    throw new BadRequestException('INVALID_TAX_RATE_BPS');
  }

  let subtotal = 0n;
  const items: BudgetProposalItem[] = rawItems.map(raw => {
    const rec = asRecord(raw);
    if (typeof rec.title !== 'string' || !rec.title.trim() || rec.title.length > 200) {
      throw new BadRequestException('INVALID_PROPOSAL_ITEM_TITLE');
    }
    const qty = rec.qty === undefined ? 1 : Number(rec.qty);
    if (!Number.isSafeInteger(qty) || qty < 1 || qty > 1000) {
      throw new BadRequestException('INVALID_PROPOSAL_ITEM_QTY');
    }
    const unitPrice = toBigIntAmount(rec.unitPrice as bigint | number | string | undefined);
    if (unitPrice === null || unitPrice < 0n) {
      throw new BadRequestException('INVALID_PROPOSAL_ITEM_PRICE');
    }
    const lineTotal = unitPrice * BigInt(qty);
    subtotal += lineTotal;

    return {
      title: rec.title.trim(),
      targetSite: typeof rec.targetSite === 'string' && rec.targetSite.trim() ? rec.targetSite.trim().slice(0, 250) : null,
      description: typeof rec.description === 'string' && rec.description.trim() ? rec.description.trim().slice(0, 500) : null,
      qty,
      unitPrice: toJsonAmount(unitPrice) ?? 0,
      lineTotal: toJsonAmount(lineTotal) ?? 0,
    };
  });

  const taxAmount = (subtotal * BigInt(taxRateBps)) / 10_000n;
  const totalAmount = subtotal + taxAmount;
  return { items, subtotalAmount: subtotal, taxAmount, totalAmount };
}

@Injectable()
export class BudgetProposalsService {
  constructor(
    private readonly db: PrismaService,
    private readonly access: AuthorizationService,
    @Optional() private readonly notifications?: NotificationsService,
  ) {}

  /**
   * Admin/SEO team creates an extra-budget proposal (e.g. Reportage / Backlinks / Ad Campaign)
   * completely separate from the project contract or monthly retainer fee, and notifies the customer.
   */
  async createProposal(actorId: string, projectId: string, raw: unknown, requestId?: string) {
    await this.requireStaffManage(actorId);
    const body = asRecord(raw);

    if (typeof body.title !== 'string' || !body.title.trim() || body.title.length > 200) {
      throw new BadRequestException('INVALID_PROPOSAL_TITLE');
    }
    const title = body.title.trim();
    const category = body.category === undefined ? BudgetProposalCategory.REPORTAGE : body.category;
    if (typeof category !== 'string' || !(CATEGORIES as readonly string[]).includes(category)) {
      throw new BadRequestException('INVALID_PROPOSAL_CATEGORY');
    }
    const summary = typeof body.summary === 'string' && body.summary.trim() ? body.summary.trim().slice(0, 4000) : null;
    const taxRateBps = body.taxRateBps === undefined ? 0 : Number(body.taxRateBps);
    const computed = computeProposalTotals(body.items, taxRateBps);
    const attachmentAssetIds = this.parseUuidArray(body.attachmentAssetIds, 'INVALID_ATTACHMENT_ASSET_IDS');
    const currency = typeof body.currency === 'string' && /^[A-Z]{3,10}$/.test(body.currency) ? body.currency : 'IRR';

    const res = await this.db.$transaction(async tx => {
      const project = await tx.project.findFirst({
        where: { id: projectId, deletedAt: null },
        select: { id: true, companyId: true, name: true },
      });
      if (!project) throw new NotFoundException('PROJECT_NOT_FOUND');

      const proposal = await tx.projectBudgetProposal.create({
        data: {
          proposalNo: generateDocNo('PRP'),
          companyId: project.companyId,
          projectId: project.id,
          category: category as BudgetProposalCategory,
          title,
          summary,
          items: computed.items as unknown as Prisma.InputJsonValue,
          attachmentAssetIds: attachmentAssetIds as Prisma.InputJsonValue,
          subtotalAmount: computed.subtotalAmount,
          taxRateBps,
          taxAmount: computed.taxAmount,
          totalAmount: computed.totalAmount,
          currency,
          status: BudgetProposalStatus.AWAITING_CLIENT_APPROVAL,
          createdById: actorId,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'billing.budget_proposal.created',
          resourceType: 'ProjectBudgetProposal',
          resourceId: proposal.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: {
            proposalNo: proposal.proposalNo,
            projectId: project.id,
            category,
            totalAmount: toJsonAmount(proposal.totalAmount),
          },
        },
      });

      const members = await tx.projectMember.findMany({
        where: { projectId: project.id, isActive: true },
        select: { userId: true },
      });
      return { proposal, projectName: project.name, customerUserIds: members.map(m => m.userId) };
    });

    if (this.notifications && res.customerUserIds.length > 0) {
      void this.notifications
        .sendToUsers(res.customerUserIds, {
          title: `پروپوزال هزینه جانبی جدید (${res.proposal.proposalNo})`,
          body: `برای پروژه «${res.projectName}» پروپوزال «${res.proposal.title}» ثبت شد. لطفاً در پنل بررسی و تایید کنید.`,
          type: 'BUDGET_PROPOSAL_SENT',
          resourceType: 'ProjectBudgetProposal',
          resourceId: res.proposal.id,
          data: { projectId, proposalId: res.proposal.id },
        })
        .catch(() => undefined);
    }

    return this.serializeProposal(res.proposal);
  }

  async listAdminProposals(actorId: string, projectId: string, status?: string) {
    await this.requireStaffManage(actorId);
    const validStatuses = Object.values(BudgetProposalStatus) as string[];
    const statusFilter = status && validStatuses.includes(status) ? (status as BudgetProposalStatus) : undefined;
    const rows = await this.db.projectBudgetProposal.findMany({
      where: { projectId, ...(statusFilter ? { status: statusFilter } : {}) },
      orderBy: { createdAt: 'desc' },
      include: {
        invoice: { select: { id: true, invoiceNo: true, status: true, totalAmount: true, paidAmount: true } },
      },
    });
    return rows.map(r => this.serializeProposal(r));
  }

  async listCustomerProposals(actorId: string, projectId: string) {
    await this.access.requireProjectPermission(actorId, projectId, 'project.read');
    const rows = await this.db.projectBudgetProposal.findMany({
      where: { projectId, status: { not: BudgetProposalStatus.DRAFT } },
      orderBy: { createdAt: 'desc' },
      include: {
        invoice: { select: { id: true, invoiceNo: true, status: true, totalAmount: true, paidAmount: true } },
      },
    });
    return rows.map(r => this.serializeProposal(r));
  }

  /**
   * Customer approves an extra-budget proposal -> atomically generates a separate official Invoice
   * (outside the project contract and monthly subscription) so the customer can pay it immediately.
   */
  async approveProposalByCustomer(
    actorId: string,
    projectId: string,
    proposalId: string,
    raw: unknown,
    ipAddress?: string,
    requestId?: string,
  ) {
    await this.access.requireProjectPermission(actorId, projectId, 'project.read');
    const body = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
    const note = typeof body.note === 'string' && body.note.trim() ? body.note.trim().slice(0, 1000) : null;
    const clientIp = normalizeClientIp(ipAddress);

    const res = await this.db.$transaction(async tx => {
      const proposal = await tx.projectBudgetProposal.findFirst({
        where: { id: proposalId, projectId },
      });
      if (!proposal) throw new NotFoundException('BUDGET_PROPOSAL_NOT_FOUND');
      if (proposal.status !== BudgetProposalStatus.AWAITING_CLIENT_APPROVAL) {
        throw new ConflictException('BUDGET_PROPOSAL_NOT_AWAITING_APPROVAL');
      }

      const billingProfile = await tx.companyBillingProfile.findFirst({
        where: { companyId: proposal.companyId, isCurrent: true },
      });

      const items = Array.isArray(proposal.items) ? (proposal.items as unknown as BudgetProposalItem[]) : [];
      const now = new Date();

      const invoice = await tx.invoice.create({
        data: {
          invoiceNo: generateDocNo('INV'),
          companyId: proposal.companyId,
          projectId: proposal.projectId,
          billingProfileSnapshot: billingProfile ? (billingProfile as unknown as Prisma.InputJsonValue) : undefined,
          status: InvoiceStatus.ISSUED,
          subtotal: proposal.subtotalAmount,
          discount: 0n,
          taxAmount: proposal.taxAmount,
          totalAmount: proposal.totalAmount,
          paidAmount: 0n,
          currency: proposal.currency,
          issuedAt: now,
          createdById: actorId,
          lines: {
            create: items.map((item, idx) => ({
              description: item.targetSite ? `${item.title} (${item.targetSite})` : item.title,
              qty: item.qty,
              unitPrice: BigInt(item.unitPrice),
              discount: 0n,
              taxRateBps: proposal.taxRateBps,
              lineTotal: BigInt(item.lineTotal),
              sortOrder: idx + 1,
            })),
          },
        },
        select: { id: true, invoiceNo: true, status: true, totalAmount: true, paidAmount: true },
      });

      const updated = await tx.projectBudgetProposal.update({
        where: { id: proposal.id },
        data: {
          status: BudgetProposalStatus.APPROVED_AWAITING_PAYMENT,
          invoiceId: invoice.id,
          clientDecidedById: actorId,
          clientDecidedAt: now,
          clientNote: note,
        },
        include: {
          invoice: { select: { id: true, invoiceNo: true, status: true, totalAmount: true, paidAmount: true } },
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'billing.budget_proposal.approved_by_customer',
          resourceType: 'ProjectBudgetProposal',
          resourceId: proposal.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          ipAddress: clientIp,
          newValues: { invoiceId: invoice.id, invoiceNo: invoice.invoiceNo, totalAmount: toJsonAmount(proposal.totalAmount) },
        },
      });

      return { updated, createdById: proposal.createdById };
    });

    if (this.notifications) {
      void this.notifications
        .sendToUser({
          userId: res.createdById,
          title: `مشتری پروپوزال ${res.updated.proposalNo} را تایید کرد`,
          body: `پروپوزال «${res.updated.title}» تایید و فاکتور جداگانه صادر شد.`,
          type: 'BUDGET_PROPOSAL_APPROVED',
          resourceType: 'ProjectBudgetProposal',
          resourceId: proposalId,
        })
        .catch(() => undefined);
    }

    return this.serializeProposal(res.updated);
  }

  async rejectProposalByCustomer(
    actorId: string,
    projectId: string,
    proposalId: string,
    raw: unknown,
    ipAddress?: string,
    requestId?: string,
  ) {
    await this.access.requireProjectPermission(actorId, projectId, 'project.read');
    const body = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
    const note = typeof body.note === 'string' && body.note.trim() ? body.note.trim().slice(0, 1000) : null;

    const proposal = await this.db.projectBudgetProposal.findFirst({ where: { id: proposalId, projectId } });
    if (!proposal) throw new NotFoundException('BUDGET_PROPOSAL_NOT_FOUND');
    if (proposal.status !== BudgetProposalStatus.AWAITING_CLIENT_APPROVAL) {
      throw new ConflictException('BUDGET_PROPOSAL_NOT_AWAITING_APPROVAL');
    }

    const updated = await this.db.projectBudgetProposal.update({
      where: { id: proposal.id },
      data: {
        status: BudgetProposalStatus.REJECTED,
        clientDecidedById: actorId,
        clientDecidedAt: new Date(),
        clientNote: note,
      },
    });

    await this.db.auditLog.create({
      data: {
        actorId,
        requestId: requestId ?? null,
        action: 'billing.budget_proposal.rejected_by_customer',
        resourceType: 'ProjectBudgetProposal',
        resourceId: proposal.id,
        source: AuditSource.API,
        status: AuditStatus.SUCCESS,
        ipAddress: normalizeClientIp(ipAddress),
        newValues: { note },
      },
    });

    return this.serializeProposal(updated);
  }

  async markProposalPaidAndInProgress(actorId: string, proposalId: string, requestId?: string) {
    await this.requireStaffManage(actorId);
    const proposal = await this.db.projectBudgetProposal.findUnique({
      where: { id: proposalId },
      include: { invoice: { select: { id: true, status: true } } },
    });
    if (!proposal) throw new NotFoundException('BUDGET_PROPOSAL_NOT_FOUND');
    if (proposal.status !== BudgetProposalStatus.APPROVED_AWAITING_PAYMENT) {
      throw new ConflictException('BUDGET_PROPOSAL_NOT_AWAITING_PAYMENT');
    }

    const updated = await this.db.projectBudgetProposal.update({
      where: { id: proposalId },
      data: { status: BudgetProposalStatus.PAID_IN_PROGRESS },
    });

    await this.db.auditLog.create({
      data: {
        actorId,
        requestId: requestId ?? null,
        action: 'billing.budget_proposal.marked_in_progress',
        resourceType: 'ProjectBudgetProposal',
        resourceId: proposalId,
        source: AuditSource.API,
        status: AuditStatus.SUCCESS,
      },
    });
    return this.serializeProposal(updated);
  }

  /**
   * Admin/SEO team submits the final execution report (e.g. published reportage URLs & screenshots)
   * and notifies the customer via In-App + Push Notification.
   */
  async completeProposalWithReport(actorId: string, proposalId: string, raw: unknown, requestId?: string) {
    await this.requireStaffManage(actorId);
    const body = asRecord(raw);
    if (typeof body.executionReportText !== 'string' || !body.executionReportText.trim()) {
      throw new BadRequestException('EXECUTION_REPORT_TEXT_REQUIRED');
    }
    const reportText = body.executionReportText.trim();
    const attachmentAssetIds = this.parseUuidArray(body.executionAttachmentAssetIds, 'INVALID_ATTACHMENT_ASSET_IDS');

    const links: Array<{ title: string; url: string }> = [];
    if (body.executionLinks !== undefined) {
      if (!Array.isArray(body.executionLinks) || body.executionLinks.length > 100) {
        throw new BadRequestException('INVALID_EXECUTION_LINKS');
      }
      for (const item of body.executionLinks) {
        const rec = asRecord(item);
        if (typeof rec.url !== 'string' || !/^https?:\/\//i.test(rec.url.trim())) {
          throw new BadRequestException('INVALID_EXECUTION_LINK_URL');
        }
        links.push({
          title: typeof rec.title === 'string' && rec.title.trim() ? rec.title.trim().slice(0, 200) : rec.url.trim(),
          url: rec.url.trim().slice(0, 2048),
        });
      }
    }

    const res = await this.db.$transaction(async tx => {
      const proposal = await tx.projectBudgetProposal.findUnique({ where: { id: proposalId } });
      if (!proposal) throw new NotFoundException('BUDGET_PROPOSAL_NOT_FOUND');
      if (
        proposal.status !== BudgetProposalStatus.PAID_IN_PROGRESS &&
        proposal.status !== BudgetProposalStatus.APPROVED_AWAITING_PAYMENT
      ) {
        throw new ConflictException('BUDGET_PROPOSAL_CANNOT_BE_COMPLETED_IN_CURRENT_STATUS');
      }

      const updated = await tx.projectBudgetProposal.update({
        where: { id: proposalId },
        data: {
          status: BudgetProposalStatus.COMPLETED,
          executionReportText: reportText,
          executionLinks: links as unknown as Prisma.InputJsonValue,
          executionAttachmentAssetIds: attachmentAssetIds as Prisma.InputJsonValue,
          completedById: actorId,
          completedAt: new Date(),
        },
        include: {
          invoice: { select: { id: true, invoiceNo: true, status: true, totalAmount: true, paidAmount: true } },
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'billing.budget_proposal.completed_with_report',
          resourceType: 'ProjectBudgetProposal',
          resourceId: proposalId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { linkCount: links.length, attachmentCount: attachmentAssetIds.length },
        },
      });

      const members = await tx.projectMember.findMany({
        where: { projectId: proposal.projectId, isActive: true },
        select: { userId: true },
      });

      return { updated, customerUserIds: members.map(m => m.userId) };
    });

    if (this.notifications && res.customerUserIds.length > 0) {
      void this.notifications
        .sendToUsers(res.customerUserIds, {
          title: `گزارش اجرای ${res.updated.title} منتشر شد`,
          body: `پروپوزال ${res.updated.proposalNo} با موفقیت اجرا شد. لینک‌ها و گزارش نهایی در پنل قابل مشاهده است.`,
          type: 'BUDGET_PROPOSAL_COMPLETED',
          resourceType: 'ProjectBudgetProposal',
          resourceId: proposalId,
          data: { projectId: res.updated.projectId, proposalId },
        })
        .catch(() => undefined);
    }

    return this.serializeProposal(res.updated);
  }

  private async requireStaffManage(actorId: string) {
    try {
      await this.access.requireSystemPermission(actorId, 'billing.manage');
    } catch {
      await this.access.requireSystemPermission(actorId, 'projects.delivery.manage');
    }
  }

  private parseUuidArray(value: unknown, code: string): string[] {
    if (value === undefined || value === null) return [];
    if (!Array.isArray(value) || value.length > 30 || !value.every(id => typeof id === 'string' && UUID_RE.test(id))) {
      throw new BadRequestException(code);
    }
    return [...new Set(value as string[])];
  }

  private serializeProposal<
    T extends {
      subtotalAmount: bigint;
      taxAmount: bigint;
      totalAmount: bigint;
      invoice?: { totalAmount: bigint; paidAmount: bigint; [k: string]: unknown } | null;
    },
  >(proposal: T) {
    return {
      ...proposal,
      subtotalAmount: toJsonAmount(proposal.subtotalAmount),
      taxAmount: toJsonAmount(proposal.taxAmount),
      totalAmount: toJsonAmount(proposal.totalAmount),
      ...(proposal.invoice
        ? {
            invoice: {
              ...proposal.invoice,
              totalAmount: toJsonAmount(proposal.invoice.totalAmount),
              paidAmount: toJsonAmount(proposal.invoice.paidAmount),
            },
          }
        : {}),
    };
  }
}
