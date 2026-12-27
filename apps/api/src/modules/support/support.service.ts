import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import type { Prisma } from '../../generated/prisma/client.js';
import {
  AssetCategory,
  AuditSource,
  AuditStatus,
  InvoiceStatus,
  TicketCategory,
  TicketDepartmentRoutingMode,
  TicketPriority,
  TicketRechargeStatus,
  TicketStatus,
} from '../../generated/prisma/enums.js';
import { normalizeClientIp } from '../../common/security/iran-ip.ranges.js';
import { toJsonAmount } from '../../common/utils/money.util.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuthorizationService } from '../authorization/authorization.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CODE_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const CATEGORIES = ['TECHNICAL', 'BILLING', 'CONTRACT', 'GENERAL'] as const;
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] as const;
const STATUSES = ['OPEN', 'WAITING_FOR_STAFF', 'WAITING_FOR_CLIENT', 'RESOLVED', 'CLOSED'] as const;
const ROUTING_MODES = ['DEPARTMENT_POOL', 'PROJECT_ASSIGNED_ONLY', 'ROLE_RESTRICTED'] as const;

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new BadRequestException('INVALID_REQUEST_BODY');
  }
  return value as Record<string, unknown>;
}

function generateTicketNo(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  return `TKT-${datePart}-${randomBytes(3).toString('hex').toUpperCase()}`;
}

function generateInvoiceNo(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  return `INV-${datePart}-${randomBytes(3).toString('hex').toUpperCase()}`;
}

function addMonths(date: Date, months: number): Date {
  const next = new Date(date.getTime());
  next.setMonth(next.getMonth() + months);
  return next;
}

function startOfUtcMonth(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1, 0, 0, 0, 0));
}

function toStringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
}

export interface StaffVisibilityContext {
  staffId: string | null;
  isSystemAdmin: boolean;
  staffRoleIds: ReadonlySet<string>;
  assignedProjectIds: ReadonlySet<string>;
}

/**
 * Pure server-side visibility rule for support tickets:
 * - System Admin ALWAYS sees all tickets.
 * - Once claimed (`claimedByStaffId !== null`), ONLY the current claimer, department manager,
 *   or an ancestor supervisor of the current claimer can see the ticket & its history.
 *   (Previous agents who transferred the ticket away immediately lose access!)
 * - While unclaimed (`claimedByStaffId === null`), visibility follows the department routing mode.
 */
export function canStaffAccessTicket(
  ctx: StaffVisibilityContext,
  ticket: {
    projectId: string | null;
    claimedByStaffId: string | null;
    department?: {
      routingMode: TicketDepartmentRoutingMode;
      managerStaffId: string | null;
      allowedRoleIds: unknown;
      allowedStaffIds: unknown;
    } | null;
  },
  claimerSupervisorChain: ReadonlySet<string>,
): boolean {
  if (ctx.isSystemAdmin) return true;
  if (!ctx.staffId) return false;

  const isDeptManager = Boolean(ticket.department?.managerStaffId && ticket.department.managerStaffId === ctx.staffId);

  if (ticket.claimedByStaffId) {
    if (ticket.claimedByStaffId === ctx.staffId) return true;
    if (isDeptManager) return true;
    if (claimerSupervisorChain.has(ctx.staffId)) return true;
    return false;
  }

  // Unclaimed queue
  if (isDeptManager) return true;
  const dept = ticket.department;
  if (!dept) return true;

  const allowedStaff = toStringList(dept.allowedStaffIds);
  const allowedRoles = toStringList(dept.allowedRoleIds);
  const matchesStaffOrRole =
    allowedStaff.includes(ctx.staffId) || allowedRoles.some(r => ctx.staffRoleIds.has(r));

  if (dept.routingMode === TicketDepartmentRoutingMode.PROJECT_ASSIGNED_ONLY) {
    return Boolean(ticket.projectId && ctx.assignedProjectIds.has(ticket.projectId));
  }
  if (dept.routingMode === TicketDepartmentRoutingMode.ROLE_RESTRICTED) {
    return matchesStaffOrRole;
  }
  // DEPARTMENT_POOL: if explicit lists are configured, require match; otherwise open to active support staff
  if (allowedStaff.length > 0 || allowedRoles.length > 0) {
    return matchesStaffOrRole;
  }
  return true;
}

@Injectable()
export class SupportService {
  constructor(
    private readonly db: PrismaService,
    private readonly access: AuthorizationService,
    @Optional() private readonly notifications?: NotificationsService,
  ) {}

  // =========================================================================
  // 1. Dynamic Ticket Departments Settings
  // =========================================================================

  async listCustomerDepartments() {
    const defaultMaxBytes = await this.getDefaultTicketAttachmentMaxBytes();
    const items = await this.db.ticketDepartment.findMany({
      where: { isActive: true, isVisibleToCustomers: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      select: {
        id: true,
        code: true,
        name: true,
        description: true,
        consumesPlanQuota: true,
        maxAttachmentSizeBytes: true,
        maxAttachmentsPerMessage: true,
        sortOrder: true,
      },
    });
    return items.map(d => ({
      ...d,
      maxAttachmentSizeBytes: toJsonAmount(d.maxAttachmentSizeBytes ?? defaultMaxBytes),
    }));
  }

  async listCompanyMemberVisibleDepartments(actorId: string, companyId: string) {
    const access = await this.resolveCustomerMemberDepartmentAccess(actorId, companyId);
    const defaultMaxBytes = await this.getDefaultTicketAttachmentMaxBytes();
    const items = await this.db.ticketDepartment.findMany({
      where: {
        isActive: true,
        isVisibleToCustomers: true,
        ...(access.restricted ? { id: { in: [...access.allowedDepartmentIds] } } : {}),
      },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      select: {
        id: true,
        code: true,
        name: true,
        description: true,
        consumesPlanQuota: true,
        maxAttachmentSizeBytes: true,
        maxAttachmentsPerMessage: true,
        sortOrder: true,
      },
    });
    return items.map(d => ({
      ...d,
      maxAttachmentSizeBytes: toJsonAmount(d.maxAttachmentSizeBytes ?? defaultMaxBytes),
    }));
  }

  async getCompanyMemberDepartmentAccess(actorId: string, companyId: string, targetUserId: string) {
    await this.access.requireCompanyPermission(actorId, companyId, 'company.members.read');
    const member = await this.db.companyMember.findFirst({
      where: { companyId, userId: targetUserId, isActive: true },
      include: {
        ticketDepartmentAccess: {
          include: { department: { select: { id: true, code: true, name: true } } },
        },
      },
    });
    if (!member) throw new NotFoundException('COMPANY_MEMBER_NOT_FOUND');
    return {
      companyId,
      userId: targetUserId,
      companyMemberId: member.id,
      restrictTicketDepartments: member.restrictTicketDepartments,
      departments: member.ticketDepartmentAccess.map(a => a.department),
    };
  }

  async setCompanyMemberDepartmentAccess(
    actorId: string,
    companyId: string,
    targetUserId: string,
    raw: unknown,
    requestId?: string,
  ) {
    await this.access.requireCompanyPermission(actorId, companyId, 'company.members.manage');
    const body = asRecord(raw);
    const restrictTicketDepartments =
      body.restrictTicketDepartments === undefined ? true : body.restrictTicketDepartments === true;
    const departmentIds = this.parseUuidArray(body.departmentIds, 'INVALID_DEPARTMENT_IDS');

    return this.db.$transaction(async tx => {
      const member = await tx.companyMember.findFirst({
        where: { companyId, userId: targetUserId, isActive: true },
        select: { id: true },
      });
      if (!member) throw new NotFoundException('COMPANY_MEMBER_NOT_FOUND');

      if (departmentIds.length > 0) {
        const found = await tx.ticketDepartment.findMany({
          where: { id: { in: departmentIds }, isActive: true, isVisibleToCustomers: true },
          select: { id: true },
        });
        if (found.length !== departmentIds.length) throw new NotFoundException('DEPARTMENT_NOT_FOUND');
      }

      await tx.companyMember.update({
        where: { id: member.id },
        data: { restrictTicketDepartments },
      });

      await tx.companyMemberDepartmentAccess.deleteMany({ where: { companyMemberId: member.id } });
      if (restrictTicketDepartments && departmentIds.length > 0) {
        await tx.companyMemberDepartmentAccess.createMany({
          data: departmentIds.map(departmentId => ({
            companyId,
            companyMemberId: member.id,
            departmentId,
            grantedById: actorId,
          })),
        });
      }

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'company.member.ticket_departments.updated',
          resourceType: 'CompanyMember',
          resourceId: member.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { companyId, targetUserId, restrictTicketDepartments, departmentIds },
        },
      });

      return {
        companyId,
        userId: targetUserId,
        restrictTicketDepartments,
        departmentIds: restrictTicketDepartments ? departmentIds : [],
      };
    });
  }

  async listAdminDepartments(actorId: string) {
    await this.access.requireSystemPermission(actorId, 'admin.roles.manage');
    const items = await this.db.ticketDepartment.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: {
        managerStaff: {
          select: { id: true, employeeCode: true, specialty: true, user: { select: { firstName: true, lastName: true } } },
        },
        _count: { select: { tickets: true } },
      },
    });
    return items.map(d => ({ ...d, maxAttachmentSizeBytes: toJsonAmount(d.maxAttachmentSizeBytes) }));
  }

  async createDepartment(actorId: string, raw: unknown, requestId?: string) {
    await this.access.requireSystemPermission(actorId, 'admin.roles.manage');
    const body = asRecord(raw);
    if (typeof body.code !== 'string' || !CODE_RE.test(body.code.trim()) || body.code.length > 80) {
      throw new BadRequestException('INVALID_DEPARTMENT_CODE');
    }
    if (typeof body.name !== 'string' || !body.name.trim() || body.name.length > 150) {
      throw new BadRequestException('INVALID_DEPARTMENT_NAME');
    }
    const routingMode = body.routingMode === undefined ? TicketDepartmentRoutingMode.DEPARTMENT_POOL : body.routingMode;
    if (typeof routingMode !== 'string' || !(ROUTING_MODES as readonly string[]).includes(routingMode)) {
      throw new BadRequestException('INVALID_ROUTING_MODE');
    }
    const managerStaffId = this.optionalUuid(body.managerStaffId, 'INVALID_MANAGER_STAFF_ID');
    const allowedRoleIds = this.parseUuidArray(body.allowedRoleIds, 'INVALID_ALLOWED_ROLE_IDS');
    const allowedStaffIds = this.parseUuidArray(body.allowedStaffIds, 'INVALID_ALLOWED_STAFF_IDS');
    const maxAttachmentSizeBytes = this.parseOptionalPositiveBigInt(body.maxAttachmentSizeBytes, 'INVALID_MAX_ATTACHMENT_SIZE');
    const maxAttachmentsPerMessage =
      body.maxAttachmentsPerMessage === undefined
        ? 5
        : Number.isSafeInteger(body.maxAttachmentsPerMessage) &&
            (body.maxAttachmentsPerMessage as number) >= 0 &&
            (body.maxAttachmentsPerMessage as number) <= 20
          ? (body.maxAttachmentsPerMessage as number)
          : (() => { throw new BadRequestException('INVALID_MAX_ATTACHMENTS_PER_MESSAGE'); })();

    try {
      const created = await this.db.ticketDepartment.create({
        data: {
          code: body.code.trim(),
          name: body.name.trim(),
          description: typeof body.description === 'string' && body.description.trim() ? body.description.trim().slice(0, 500) : null,
          routingMode: routingMode as TicketDepartmentRoutingMode,
          managerStaffId,
          allowedRoleIds: allowedRoleIds as Prisma.InputJsonValue,
          allowedStaffIds: allowedStaffIds as Prisma.InputJsonValue,
          consumesPlanQuota: body.consumesPlanQuota === undefined ? true : body.consumesPlanQuota === true,
          maxAttachmentSizeBytes,
          maxAttachmentsPerMessage,
          isVisibleToCustomers: body.isVisibleToCustomers === undefined ? true : body.isVisibleToCustomers === true,
          isActive: body.isActive === undefined ? true : body.isActive === true,
          sortOrder: Number.isSafeInteger(body.sortOrder) ? (body.sortOrder as number) : 0,
        },
      });
      await this.db.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'support.department.created',
          resourceType: 'TicketDepartment',
          resourceId: created.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { code: created.code, name: created.name, routingMode, consumesPlanQuota: created.consumesPlanQuota, maxAttachmentsPerMessage },
        },
      });
      return { ...created, maxAttachmentSizeBytes: toJsonAmount(created.maxAttachmentSizeBytes) };
    } catch (error) {
      if (this.isUnique(error)) throw new ConflictException('DEPARTMENT_CODE_EXISTS');
      throw error;
    }
  }

  async updateDepartment(actorId: string, departmentId: string, raw: unknown, requestId?: string) {
    await this.access.requireSystemPermission(actorId, 'admin.roles.manage');
    const body = asRecord(raw);
    const existing = await this.db.ticketDepartment.findUnique({ where: { id: departmentId } });
    if (!existing) throw new NotFoundException('DEPARTMENT_NOT_FOUND');

    const data: Prisma.TicketDepartmentUncheckedUpdateInput = {};
    if (body.name !== undefined) {
      if (typeof body.name !== 'string' || !body.name.trim() || body.name.length > 150) throw new BadRequestException('INVALID_DEPARTMENT_NAME');
      data.name = body.name.trim();
    }
    if (body.description !== undefined) {
      data.description = typeof body.description === 'string' && body.description.trim() ? body.description.trim().slice(0, 500) : null;
    }
    if (body.routingMode !== undefined) {
      if (typeof body.routingMode !== 'string' || !(ROUTING_MODES as readonly string[]).includes(body.routingMode)) {
        throw new BadRequestException('INVALID_ROUTING_MODE');
      }
      data.routingMode = body.routingMode as TicketDepartmentRoutingMode;
    }
    if (body.managerStaffId !== undefined) data.managerStaffId = this.optionalUuid(body.managerStaffId, 'INVALID_MANAGER_STAFF_ID');
    if (body.allowedRoleIds !== undefined) data.allowedRoleIds = this.parseUuidArray(body.allowedRoleIds, 'INVALID_ALLOWED_ROLE_IDS') as Prisma.InputJsonValue;
    if (body.allowedStaffIds !== undefined) data.allowedStaffIds = this.parseUuidArray(body.allowedStaffIds, 'INVALID_ALLOWED_STAFF_IDS') as Prisma.InputJsonValue;
    if (typeof body.consumesPlanQuota === 'boolean') data.consumesPlanQuota = body.consumesPlanQuota;
    if (body.maxAttachmentSizeBytes !== undefined) {
      data.maxAttachmentSizeBytes = this.parseOptionalPositiveBigInt(body.maxAttachmentSizeBytes, 'INVALID_MAX_ATTACHMENT_SIZE');
    }
    if (body.maxAttachmentsPerMessage !== undefined) {
      if (!Number.isSafeInteger(body.maxAttachmentsPerMessage) || (body.maxAttachmentsPerMessage as number) < 0 || (body.maxAttachmentsPerMessage as number) > 20) {
        throw new BadRequestException('INVALID_MAX_ATTACHMENTS_PER_MESSAGE');
      }
      data.maxAttachmentsPerMessage = body.maxAttachmentsPerMessage as number;
    }
    if (typeof body.isVisibleToCustomers === 'boolean') data.isVisibleToCustomers = body.isVisibleToCustomers;
    if (typeof body.isActive === 'boolean') data.isActive = body.isActive;
    if (Number.isSafeInteger(body.sortOrder)) data.sortOrder = body.sortOrder as number;

    const updated = await this.db.ticketDepartment.update({ where: { id: departmentId }, data });
    await this.db.auditLog.create({
      data: {
        actorId,
        requestId: requestId ?? null,
        action: 'support.department.updated',
        resourceType: 'TicketDepartment',
        resourceId: departmentId,
        source: AuditSource.API,
        status: AuditStatus.SUCCESS,
        newValues: { ...data, maxAttachmentSizeBytes: toJsonAmount(updated.maxAttachmentSizeBytes) } as Prisma.InputJsonValue,
      },
    });
    return { ...updated, maxAttachmentSizeBytes: toJsonAmount(updated.maxAttachmentSizeBytes) };
  }

  // =========================================================================
  // 2. Plan Support Duration, Monthly Ticket Quota & Paid Recharge
  // =========================================================================

  async getProjectSupportQuota(actorId: string, projectId: string) {
    const project = await this.db.project.findFirst({
      where: { id: projectId, deletedAt: null },
      select: { id: true, companyId: true, name: true, clientAcceptedAt: true, createdAt: true },
    });
    if (!project) throw new NotFoundException('PROJECT_NOT_FOUND');

    const isStaff = await this.isAdminOrStaff(actorId);
    if (!isStaff) {
      await this.requireCompanyMember(actorId, project.companyId);
    }

    return this.computeProjectSupportQuota(project);
  }

  async requestTicketQuotaRecharge(actorId: string, projectId: string, raw: unknown, ipAddress?: string, requestId?: string) {
    const project = await this.db.project.findFirst({
      where: { id: projectId, deletedAt: null },
      select: { id: true, companyId: true, name: true, clientAcceptedAt: true, createdAt: true },
    });
    if (!project) throw new NotFoundException('PROJECT_NOT_FOUND');
    await this.requireCompanyMember(actorId, project.companyId);

    const body = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
    const packs = body.packs === undefined ? 1 : Number(body.packs);
    if (!Number.isSafeInteger(packs) || packs < 1 || packs > 20) {
      throw new BadRequestException('INVALID_RECHARGE_PACKS');
    }

    const quota = await this.computeProjectSupportQuota(project);
    if (!quota.isSupportActive) {
      throw new ForbiddenException('SUPPORT_DURATION_EXPIRED');
    }
    if (quota.isUnlimited) {
      throw new ConflictException('PLAN_ALREADY_HAS_UNLIMITED_TICKETS');
    }
    const unitPrice = BigInt(quota.rechargePrice);
    if (unitPrice <= 0n) {
      throw new BadRequestException('TICKET_RECHARGE_PRICE_NOT_CONFIGURED');
    }

    const totalAmount = unitPrice * BigInt(packs);
    const ticketsGranted = quota.rechargePackSize * packs;
    const now = new Date();
    const clientIp = normalizeClientIp(ipAddress);

    return this.db.$transaction(async tx => {
      const invoice = await tx.invoice.create({
        data: {
          invoiceNo: generateInvoiceNo(),
          companyId: project.companyId,
          projectId: project.id,
          status: InvoiceStatus.ISSUED,
          subtotal: totalAmount,
          discount: 0n,
          taxAmount: 0n,
          totalAmount,
          paidAmount: 0n,
          currency: quota.currency,
          issuedAt: now,
          createdById: actorId,
          lines: {
            create: [
              {
                description: `شارژ بسته تیکت پشتیبانی (${ticketsGranted} عدد) - پروژه ${project.name}`,
                qty: packs,
                unitPrice,
                discount: 0n,
                taxRateBps: 0,
                lineTotal: totalAmount,
                sortOrder: 1,
              },
            ],
          },
        },
      });

      const recharge = await tx.ticketQuotaRecharge.create({
        data: {
          companyId: project.companyId,
          projectId: project.id,
          invoiceId: invoice.id,
          ticketsGranted,
          ticketsUsed: 0,
          amount: totalAmount,
          currency: quota.currency,
          status: TicketRechargeStatus.PENDING_PAYMENT,
          requestedById: actorId,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'support.ticket_quota.recharge_requested',
          resourceType: 'TicketQuotaRecharge',
          resourceId: recharge.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          ipAddress: clientIp,
          newValues: { projectId: project.id, packs, ticketsGranted, totalAmount: toJsonAmount(totalAmount), invoiceId: invoice.id },
        },
      });

      return {
        recharge: { ...recharge, amount: toJsonAmount(recharge.amount) },
        invoice: { id: invoice.id, invoiceNo: invoice.invoiceNo, status: invoice.status, totalAmount: toJsonAmount(invoice.totalAmount) },
      };
    });
  }

  async creditTicketQuotaRecharge(actorId: string, rechargeId: string, requestId?: string) {
    await this.access.requireSystemPermission(actorId, 'billing.manage');
    const recharge = await this.db.ticketQuotaRecharge.findUnique({ where: { id: rechargeId } });
    if (!recharge) throw new NotFoundException('TICKET_RECHARGE_NOT_FOUND');
    if (recharge.status === TicketRechargeStatus.CREDITED) {
      return { ...recharge, amount: toJsonAmount(recharge.amount) };
    }

    const updated = await this.db.ticketQuotaRecharge.update({
      where: { id: rechargeId },
      data: { status: TicketRechargeStatus.CREDITED, creditedAt: new Date() },
    });

    await this.db.auditLog.create({
      data: {
        actorId,
        requestId: requestId ?? null,
        action: 'support.ticket_quota.credited',
        resourceType: 'TicketQuotaRecharge',
        resourceId: rechargeId,
        source: AuditSource.API,
        status: AuditStatus.SUCCESS,
        newValues: { projectId: recharge.projectId, ticketsGranted: recharge.ticketsGranted },
      },
    });

    return { ...updated, amount: toJsonAmount(updated.amount) };
  }

  // =========================================================================
  // 3. Ticket Creation, Viewing, Replies & Closing (with Quota + IP + Audit)
  // =========================================================================

  async createCustomerTicket(actorId: string, companyId: string, raw: unknown, ipAddress?: string, requestId?: string) {
    const memberDeptAccess = await this.resolveCustomerMemberDepartmentAccess(actorId, companyId);
    const body = asRecord(raw);

    if (typeof body.subject !== 'string' || body.subject.trim().length < 3 || body.subject.length > 200) {
      throw new BadRequestException('INVALID_TICKET_SUBJECT');
    }
    const subject = body.subject.trim();
    if (typeof body.message !== 'string' || !body.message.trim()) {
      throw new BadRequestException('INVALID_TICKET_MESSAGE');
    }
    const initialMessage = body.message.trim();
    const category = body.category === undefined ? TicketCategory.GENERAL : body.category;
    if (typeof category !== 'string' || !(CATEGORIES as readonly string[]).includes(category)) {
      throw new BadRequestException('INVALID_TICKET_CATEGORY');
    }
    const priority = body.priority === undefined ? TicketPriority.MEDIUM : body.priority;
    if (typeof priority !== 'string' || !(PRIORITIES as readonly string[]).includes(priority)) {
      throw new BadRequestException('INVALID_TICKET_PRIORITY');
    }
    const projectId = this.optionalUuid(body.projectId, 'INVALID_PROJECT_ID');
    const departmentId = this.optionalUuid(body.departmentId, 'INVALID_DEPARTMENT_ID');
    const attachmentAssetIds = this.parseUuidArray(body.attachmentAssetIds, 'INVALID_ATTACHMENT_ASSET_IDS');
    const clientIp = normalizeClientIp(ipAddress);

    if (memberDeptAccess.restricted) {
      if (!departmentId || !memberDeptAccess.allowedDepartmentIds.has(departmentId)) {
        throw new ForbiddenException('DEPARTMENT_ACCESS_DENIED');
      }
    }

    return this.db.$transaction(async tx => {
      let consumesQuota = false;
      let deptMaxBytes: bigint | null = null;
      let deptMaxCount = 5;
      if (departmentId) {
        const dept = await tx.ticketDepartment.findFirst({
          where: { id: departmentId, isActive: true, isVisibleToCustomers: true },
          select: { id: true, consumesPlanQuota: true, maxAttachmentSizeBytes: true, maxAttachmentsPerMessage: true },
        });
        if (!dept) throw new NotFoundException('DEPARTMENT_NOT_FOUND');
        consumesQuota = dept.consumesPlanQuota;
        deptMaxBytes = dept.maxAttachmentSizeBytes;
        deptMaxCount = dept.maxAttachmentsPerMessage;
      } else {
        consumesQuota = category === TicketCategory.TECHNICAL;
      }

      if (attachmentAssetIds.length > 0) {
        await this.validateTicketAttachments(actorId, companyId, false, attachmentAssetIds, deptMaxBytes, deptMaxCount);
      }

      if (projectId) {
        const proj = await tx.project.findFirst({
          where: { id: projectId, companyId, deletedAt: null },
          select: { id: true, companyId: true, name: true, clientAcceptedAt: true, createdAt: true },
        });
        if (!proj) throw new NotFoundException('PROJECT_NOT_FOUND');

        if (consumesQuota) {
          const quota = await this.computeProjectSupportQuota(proj);
          if (!quota.isSupportActive) {
            throw new ForbiddenException({
              code: 'SUPPORT_DURATION_EXPIRED',
              message: 'مدت زمان پشتیبانی پلن شما به پایان رسیده است.',
              supportExpiresAt: quota.supportExpiresAt,
            });
          }
          if (!quota.isUnlimited && quota.remainingMonthlyQuota <= 0) {
            if (quota.bonusCreditsRemaining <= 0) {
              throw new ForbiddenException({
                code: 'TICKET_MONTHLY_QUOTA_EXCEEDED',
                message: 'سقف تیکت ماهانه پلن شما تکمیل شده است. برای ارسال تیکت جدید لطفاً بسته شارژ تیکت تهیه کنید.',
                monthlyLimit: quota.monthlyTicketLimit,
                usedThisMonth: quota.usedThisMonth,
                rechargePackSize: quota.rechargePackSize,
                rechargePrice: quota.rechargePrice,
                currency: quota.currency,
              });
            }
            // Consume 1 bonus credit from oldest credited recharge
            const recharges = await tx.ticketQuotaRecharge.findMany({
              where: { projectId: proj.id, status: TicketRechargeStatus.CREDITED },
              orderBy: { creditedAt: 'asc' },
            });
            const usable = recharges.find(r => r.ticketsUsed < r.ticketsGranted);
            if (!usable) {
              throw new ForbiddenException('TICKET_MONTHLY_QUOTA_EXCEEDED');
            }
            await tx.ticketQuotaRecharge.update({
              where: { id: usable.id },
              data: { ticketsUsed: { increment: 1 } },
            });
          }
        }
      }

      const now = new Date();
      const ticket = await tx.supportTicket.create({
        data: {
          ticketNo: generateTicketNo(),
          companyId,
          projectId,
          departmentId,
          createdByUserId: actorId,
          createdByIp: clientIp,
          consumesQuota: Boolean(projectId && consumesQuota),
          subject,
          category: category as TicketCategory,
          priority: priority as TicketPriority,
          status: TicketStatus.WAITING_FOR_STAFF,
          lastMessageAt: now,
          messages: {
            create: {
              senderUserId: actorId,
              senderIp: clientIp,
              isStaffReply: false,
              isInternal: false,
              body: initialMessage,
              attachmentAssetIds: attachmentAssetIds as Prisma.InputJsonValue,
            },
          },
        },
        include: {
          department: { select: { id: true, code: true, name: true } },
          messages: { orderBy: { createdAt: 'asc' } },
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'support.ticket.created',
          resourceType: 'SupportTicket',
          resourceId: ticket.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          ipAddress: clientIp,
          newValues: { ticketNo: ticket.ticketNo, companyId, projectId, departmentId, category, priority, consumesQuota: ticket.consumesQuota },
        },
      });

      return ticket;
    });
  }

  async listCompanyTickets(actorId: string, companyId: string) {
    const access = await this.resolveCustomerMemberDepartmentAccess(actorId, companyId);
    return this.db.supportTicket.findMany({
      where: {
        companyId,
        ...(access.restricted ? { departmentId: { in: [...access.allowedDepartmentIds] } } : {}),
      },
      orderBy: { lastMessageAt: 'desc' },
      include: {
        department: { select: { id: true, code: true, name: true } },
        project: { select: { id: true, name: true, code: true } },
        _count: { select: { messages: { where: { isInternal: false } } } },
      },
    });
  }

  async getTicket(actorId: string, ticketId: string) {
    const staffCtx = await this.resolveStaffVisibilityContext(actorId);
    const isStaff = staffCtx.isSystemAdmin || Boolean(staffCtx.staffId);

    const ticket = await this.db.supportTicket.findUnique({
      where: { id: ticketId },
      include: {
        company: { select: { id: true, name: true } },
        project: { select: { id: true, name: true, code: true } },
        department: {
          select: {
            id: true,
            code: true,
            name: true,
            routingMode: true,
            managerStaffId: true,
            allowedRoleIds: true,
            allowedStaffIds: true,
          },
        },
        assignedStaff: {
          select: { id: true, employeeCode: true, specialty: true, user: { select: { firstName: true, lastName: true } } },
        },
        claimedByStaff: {
          select: { id: true, employeeCode: true, specialty: true, user: { select: { firstName: true, lastName: true } } },
        },
        transfers: {
          orderBy: { createdAt: 'desc' },
          include: {
            fromStaff: { select: { id: true, employeeCode: true } },
            toStaff: { select: { id: true, employeeCode: true } },
          },
        },
        messages: {
          where: isStaff ? {} : { isInternal: false },
          orderBy: { createdAt: 'asc' },
          include: { senderUser: { select: { id: true, firstName: true, lastName: true } } },
        },
      },
    });
    if (!ticket) throw new NotFoundException('TICKET_NOT_FOUND');

    if (isStaff) {
      const supervisors = await this.getSupervisorChain(ticket.claimedByStaffId);
      if (!canStaffAccessTicket(staffCtx, ticket, supervisors)) {
        throw new ForbiddenException('TICKET_CLAIMED_BY_ANOTHER_AGENT');
      }
    } else {
      const access = await this.resolveCustomerMemberDepartmentAccess(actorId, ticket.companyId);
      if (access.restricted && (!ticket.departmentId || !access.allowedDepartmentIds.has(ticket.departmentId))) {
        throw new ForbiddenException('DEPARTMENT_ACCESS_DENIED');
      }
    }

    return ticket;
  }

  // =========================================================================
  // 4. Staff Claim, Exclusive Queue & Ticket Transfer
  // =========================================================================

  async claimTicket(actorId: string, ticketId: string, ipAddress?: string, requestId?: string) {
    const staffCtx = await this.resolveStaffVisibilityContext(actorId);
    if (!staffCtx.staffId) throw new ForbiddenException('ACTIVE_STAFF_MEMBER_REQUIRED');

    const ticket = await this.db.supportTicket.findUnique({
      where: { id: ticketId },
      include: { department: true },
    });
    if (!ticket) throw new NotFoundException('TICKET_NOT_FOUND');
    if (ticket.status === TicketStatus.CLOSED) throw new ConflictException('TICKET_IS_CLOSED');

    const supervisors = await this.getSupervisorChain(ticket.claimedByStaffId);
    if (!canStaffAccessTicket(staffCtx, ticket, supervisors)) {
      throw new ForbiddenException('DEPARTMENT_ACCESS_DENIED');
    }

    const now = new Date();
    const clientIp = normalizeClientIp(ipAddress);

    // Atomic first-come-first-served claim lock
    const claimed = await this.db.supportTicket.updateMany({
      where: { id: ticketId, claimedByStaffId: null },
      data: {
        claimedByStaffId: staffCtx.staffId,
        assignedStaffId: staffCtx.staffId,
        claimedAt: now,
      },
    });
    if (!claimed.count) {
      throw new ConflictException('TICKET_ALREADY_CLAIMED');
    }

    await this.db.auditLog.create({
      data: {
        actorId,
        requestId: requestId ?? null,
        action: 'support.ticket.claimed',
        resourceType: 'SupportTicket',
        resourceId: ticketId,
        source: AuditSource.API,
        status: AuditStatus.SUCCESS,
        ipAddress: clientIp,
        newValues: { claimedByStaffId: staffCtx.staffId },
      },
    });

    return this.db.supportTicket.findUniqueOrThrow({ where: { id: ticketId } });
  }

  /**
   * Transfers a ticket to another staff member.
   * Immediately revokes access from the previous agent (unless they are System Admin / Dept Manager / Supervisor of the new agent).
   */
  async transferTicket(actorId: string, ticketId: string, raw: unknown, ipAddress?: string, requestId?: string) {
    const staffCtx = await this.resolveStaffVisibilityContext(actorId);
    if (!staffCtx.isSystemAdmin && !staffCtx.staffId) throw new ForbiddenException('STAFF_REQUIRED');

    const body = asRecord(raw);
    if (typeof body.targetStaffId !== 'string' || !UUID_RE.test(body.targetStaffId)) {
      throw new BadRequestException('INVALID_TARGET_STAFF_ID');
    }
    const targetStaffId = body.targetStaffId;
    const targetDepartmentId = this.optionalUuid(body.targetDepartmentId, 'INVALID_DEPARTMENT_ID');
    const reason = typeof body.reason === 'string' && body.reason.trim() ? body.reason.trim().slice(0, 500) : null;
    const clientIp = normalizeClientIp(ipAddress);

    const ticket = await this.db.supportTicket.findUnique({
      where: { id: ticketId },
      include: { department: true },
    });
    if (!ticket) throw new NotFoundException('TICKET_NOT_FOUND');

    const supervisors = await this.getSupervisorChain(ticket.claimedByStaffId);
    if (!canStaffAccessTicket(staffCtx, ticket, supervisors)) {
      throw new ForbiddenException('TICKET_TRANSFER_DENIED');
    }

    const targetStaff = await this.db.staffMember.findFirst({
      where: { id: targetStaffId, isActive: true, deletedAt: null },
      select: { id: true, userId: true },
    });
    if (!targetStaff) throw new NotFoundException('TARGET_STAFF_NOT_FOUND');

    const updated = await this.db.$transaction(async tx => {
      const saved = await tx.supportTicket.update({
        where: { id: ticketId },
        data: {
          claimedByStaffId: targetStaffId,
          assignedStaffId: targetStaffId,
          claimedAt: new Date(),
          ...(targetDepartmentId ? { departmentId: targetDepartmentId } : {}),
        },
      });

      await tx.ticketTransferLog.create({
        data: {
          ticketId,
          fromStaffId: ticket.claimedByStaffId,
          toStaffId: targetStaffId,
          transferredByUserId: actorId,
          reason,
          ipAddress: clientIp,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'support.ticket.transferred',
          resourceType: 'SupportTicket',
          resourceId: ticketId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          ipAddress: clientIp,
          oldValues: { claimedByStaffId: ticket.claimedByStaffId, departmentId: ticket.departmentId },
          newValues: { claimedByStaffId: targetStaffId, departmentId: saved.departmentId, reason },
        },
      });

      return saved;
    });

    if (this.notifications) {
      void this.notifications
        .sendToUser({
          userId: targetStaff.userId,
          title: `انتقال تیکت ${ticket.ticketNo} به شما`,
          body: `تیکت «${ticket.subject}» به شما منتقل شد.${reason ? ` دلیل: ${reason}` : ''}`,
          type: 'SUPPORT_TICKET_TRANSFERRED',
          resourceType: 'SupportTicket',
          resourceId: ticketId,
        })
        .catch(() => undefined);
    }

    return updated;
  }

  async postMessage(actorId: string, ticketId: string, raw: unknown, asStaff: boolean, ipAddress?: string, requestId?: string) {
    const body = asRecord(raw);
    if (typeof body.message !== 'string' || !body.message.trim()) {
      throw new BadRequestException('INVALID_TICKET_MESSAGE');
    }
    const replyBody = body.message.trim();
    const attachmentAssetIds = this.parseUuidArray(body.attachmentAssetIds, 'INVALID_ATTACHMENT_ASSET_IDS');
    const isInternal = asStaff && body.isInternal === true;
    const clientIp = normalizeClientIp(ipAddress);

    const ticket = await this.db.supportTicket.findUnique({
      where: { id: ticketId },
      include: { department: true },
    });
    if (!ticket) throw new NotFoundException('TICKET_NOT_FOUND');
    if (ticket.status === TicketStatus.CLOSED) throw new ConflictException('TICKET_IS_CLOSED');

    let autoClaimStaffId: string | null = null;
    if (asStaff) {
      const staffCtx = await this.resolveStaffVisibilityContext(actorId);
      if (!staffCtx.isSystemAdmin && !staffCtx.staffId) throw new ForbiddenException('STAFF_REQUIRED');
      const supervisors = await this.getSupervisorChain(ticket.claimedByStaffId);
      if (!canStaffAccessTicket(staffCtx, ticket, supervisors)) {
        throw new ForbiddenException('TICKET_CLAIMED_BY_ANOTHER_AGENT');
      }
      if (!ticket.claimedByStaffId && staffCtx.staffId && !isInternal) {
        autoClaimStaffId = staffCtx.staffId;
      }
    } else {
      const access = await this.resolveCustomerMemberDepartmentAccess(actorId, ticket.companyId);
      if (access.restricted && (!ticket.departmentId || !access.allowedDepartmentIds.has(ticket.departmentId))) {
        throw new ForbiddenException('DEPARTMENT_ACCESS_DENIED');
      }
    }

    if (attachmentAssetIds.length > 0) {
      await this.validateTicketAttachments(
        actorId,
        ticket.companyId,
        asStaff,
        attachmentAssetIds,
        ticket.department?.maxAttachmentSizeBytes ?? null,
        ticket.department?.maxAttachmentsPerMessage ?? 5,
      );
    }

    const now = new Date();
    const nextStatus = isInternal
      ? ticket.status
      : asStaff
        ? TicketStatus.WAITING_FOR_CLIENT
        : TicketStatus.WAITING_FOR_STAFF;

    const msg = await this.db.$transaction(async tx => {
      const created = await tx.supportTicketMessage.create({
        data: {
          ticketId,
          senderUserId: actorId,
          senderIp: clientIp,
          isStaffReply: asStaff,
          isInternal,
          body: replyBody,
          attachmentAssetIds: attachmentAssetIds as Prisma.InputJsonValue,
        },
      });

      await tx.supportTicket.update({
        where: { id: ticketId },
        data: {
          status: nextStatus,
          lastMessageAt: now,
          ...(autoClaimStaffId ? { claimedByStaffId: autoClaimStaffId, assignedStaffId: autoClaimStaffId, claimedAt: now } : {}),
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: asStaff ? 'support.ticket.staff_replied' : 'support.ticket.customer_replied',
          resourceType: 'SupportTicket',
          resourceId: ticketId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          ipAddress: clientIp,
          newValues: { status: nextStatus, isInternal, autoClaimStaffId },
        },
      });

      return created;
    });

    if (this.notifications && asStaff && !isInternal) {
      void this.notifications
        .sendToUser({
          userId: ticket.createdByUserId,
          title: `پاسخ جدید به تیکت ${ticket.ticketNo}`,
          body: `تیم پشتیبانی به تیکت «${ticket.subject}» پاسخ داد.`,
          type: 'SUPPORT_TICKET_REPLIED',
          resourceType: 'SupportTicket',
          resourceId: ticketId,
        })
        .catch(() => undefined);
    }

    return msg;
  }

  async closeTicket(actorId: string, ticketId: string, ipAddress?: string, requestId?: string) {
    const ticket = await this.db.supportTicket.findUnique({
      where: { id: ticketId },
      include: { department: true },
    });
    if (!ticket) throw new NotFoundException('TICKET_NOT_FOUND');

    const staffCtx = await this.resolveStaffVisibilityContext(actorId);
    const isStaff = staffCtx.isSystemAdmin || Boolean(staffCtx.staffId);
    if (isStaff) {
      const supervisors = await this.getSupervisorChain(ticket.claimedByStaffId);
      if (!canStaffAccessTicket(staffCtx, ticket, supervisors)) {
        throw new ForbiddenException('TICKET_CLAIMED_BY_ANOTHER_AGENT');
      }
    } else {
      await this.requireCompanyMember(actorId, ticket.companyId);
    }

    const now = new Date();
    const updated = await this.db.supportTicket.update({
      where: { id: ticketId },
      data: { status: TicketStatus.CLOSED, closedAt: now },
    });

    await this.db.auditLog.create({
      data: {
        actorId,
        requestId: requestId ?? null,
        action: 'support.ticket.closed',
        resourceType: 'SupportTicket',
        resourceId: ticketId,
        source: AuditSource.API,
        status: AuditStatus.SUCCESS,
        ipAddress: normalizeClientIp(ipAddress),
      },
    });
    return updated;
  }

  async listAdminTickets(
    actorId: string,
    query: { status?: string; priority?: string; category?: string; departmentId?: string; assignedStaffId?: string; unclaimedOnly?: string },
  ) {
    const staffCtx = await this.resolveStaffVisibilityContext(actorId);
    if (!staffCtx.isSystemAdmin && !staffCtx.staffId) throw new ForbiddenException('STAFF_REQUIRED');

    const where: Prisma.SupportTicketWhereInput = {
      ...(query.status && (STATUSES as readonly string[]).includes(query.status) ? { status: query.status as TicketStatus } : {}),
      ...(query.priority && (PRIORITIES as readonly string[]).includes(query.priority) ? { priority: query.priority as TicketPriority } : {}),
      ...(query.category && (CATEGORIES as readonly string[]).includes(query.category) ? { category: query.category as TicketCategory } : {}),
      ...(query.departmentId && UUID_RE.test(query.departmentId) ? { departmentId: query.departmentId } : {}),
      ...(query.assignedStaffId && UUID_RE.test(query.assignedStaffId) ? { assignedStaffId: query.assignedStaffId } : {}),
      ...(query.unclaimedOnly === 'true' ? { claimedByStaffId: null } : {}),
    };

    const tickets = await this.db.supportTicket.findMany({
      where,
      orderBy: [{ priority: 'desc' }, { lastMessageAt: 'desc' }],
      include: {
        company: { select: { id: true, name: true } },
        project: { select: { id: true, name: true, code: true } },
        department: {
          select: {
            id: true,
            code: true,
            name: true,
            routingMode: true,
            managerStaffId: true,
            allowedRoleIds: true,
            allowedStaffIds: true,
          },
        },
        claimedByStaff: { select: { id: true, employeeCode: true, specialty: true } },
        assignedStaff: { select: { id: true, employeeCode: true, specialty: true } },
        _count: { select: { messages: true } },
      },
    });

    if (staffCtx.isSystemAdmin) return tickets;

    // Strictly filter out tickets claimed by other agents (unless caller is dept manager or supervisor of claimer)
    const supervisorCache = new Map<string, Set<string>>();
    const visible: typeof tickets = [];
    for (const ticket of tickets) {
      let chain = new Set<string>();
      if (ticket.claimedByStaffId) {
        const cached = supervisorCache.get(ticket.claimedByStaffId);
        if (cached) chain = cached;
        else {
          chain = await this.getSupervisorChain(ticket.claimedByStaffId);
          supervisorCache.set(ticket.claimedByStaffId, chain);
        }
      }
      if (canStaffAccessTicket(staffCtx, ticket, chain)) {
        visible.push(ticket);
      }
    }
    return visible;
  }

  async updateAdminTicket(actorId: string, ticketId: string, raw: unknown, ipAddress?: string, requestId?: string) {
    const staffCtx = await this.resolveStaffVisibilityContext(actorId);
    if (!staffCtx.isSystemAdmin && !staffCtx.staffId) throw new ForbiddenException('STAFF_REQUIRED');
    const body = asRecord(raw);

    const existing = await this.db.supportTicket.findUnique({
      where: { id: ticketId },
      include: { department: true },
    });
    if (!existing) throw new NotFoundException('TICKET_NOT_FOUND');

    const supervisors = await this.getSupervisorChain(existing.claimedByStaffId);
    if (!canStaffAccessTicket(staffCtx, existing, supervisors)) {
      throw new ForbiddenException('TICKET_CLAIMED_BY_ANOTHER_AGENT');
    }

    const data: Prisma.SupportTicketUncheckedUpdateInput = {};
    if (body.status !== undefined) {
      if (typeof body.status !== 'string' || !(STATUSES as readonly string[]).includes(body.status)) {
        throw new BadRequestException('INVALID_TICKET_STATUS');
      }
      data.status = body.status as TicketStatus;
      if (body.status === TicketStatus.RESOLVED) data.resolvedAt = new Date();
      if (body.status === TicketStatus.CLOSED) data.closedAt = new Date();
    }
    if (body.priority !== undefined) {
      if (typeof body.priority !== 'string' || !(PRIORITIES as readonly string[]).includes(body.priority)) {
        throw new BadRequestException('INVALID_TICKET_PRIORITY');
      }
      data.priority = body.priority as TicketPriority;
    }
    if (body.departmentId !== undefined) {
      data.departmentId = this.optionalUuid(body.departmentId, 'INVALID_DEPARTMENT_ID');
    }

    const updated = await this.db.supportTicket.update({ where: { id: ticketId }, data });
    await this.db.auditLog.create({
      data: {
        actorId,
        requestId: requestId ?? null,
        action: 'support.ticket.updated',
        resourceType: 'SupportTicket',
        resourceId: ticketId,
        source: AuditSource.API,
        status: AuditStatus.SUCCESS,
        ipAddress: normalizeClientIp(ipAddress),
        newValues: data as Prisma.InputJsonValue,
      },
    });
    return updated;
  }

  // =========================================================================
  // Helpers
  // =========================================================================

  private async computeProjectSupportQuota(project: {
    id: string;
    companyId: string;
    clientAcceptedAt: Date | null;
    createdAt: Date;
  }) {
    const latestContract = await this.db.customerContract.findFirst({
      where: { projectId: project.id, status: 'SIGNED' },
      orderBy: { signedAt: 'desc' },
      include: {
        servicePlan: {
          select: {
            id: true,
            name: true,
            supportDurationMonths: true,
            monthlyTicketLimit: true,
            ticketRechargePrice: true,
            ticketRechargePackSize: true,
            currency: true,
          },
        },
      },
    });

    const plan = latestContract?.servicePlan;
    const supportDurationMonths = plan?.supportDurationMonths ?? 6;
    const monthlyTicketLimit = plan ? plan.monthlyTicketLimit : null;
    const isUnlimited = monthlyTicketLimit === null;
    const rechargePrice = toJsonAmount(plan?.ticketRechargePrice ?? 0n) ?? 0;
    const rechargePackSize = plan?.ticketRechargePackSize ?? 5;
    const currency = plan?.currency ?? 'IRR';

    const supportStartsAt = project.clientAcceptedAt ?? latestContract?.signedAt ?? project.createdAt;
    const supportExpiresAt = addMonths(supportStartsAt, supportDurationMonths);
    const now = new Date();
    const isSupportActive = supportDurationMonths > 0 && now <= supportExpiresAt;

    const monthStart = startOfUtcMonth(now);
    const usedThisMonth = await this.db.supportTicket.count({
      where: {
        projectId: project.id,
        consumesQuota: true,
        createdAt: { gte: monthStart },
      },
    });

    const creditedRecharges = await this.db.ticketQuotaRecharge.findMany({
      where: { projectId: project.id, status: TicketRechargeStatus.CREDITED },
      select: { ticketsGranted: true, ticketsUsed: true },
    });
    const bonusCreditsRemaining = creditedRecharges.reduce(
      (sum, r) => sum + Math.max(0, r.ticketsGranted - r.ticketsUsed),
      0,
    );

    const remainingMonthlyQuota =
      monthlyTicketLimit === null ? null : Math.max(0, monthlyTicketLimit - usedThisMonth);

    return {
      projectId: project.id,
      planName: plan?.name ?? null,
      supportDurationMonths,
      supportStartsAt,
      supportExpiresAt,
      isSupportActive,
      monthlyTicketLimit,
      isUnlimited,
      usedThisMonth,
      remainingMonthlyQuota: remainingMonthlyQuota ?? 0,
      bonusCreditsRemaining,
      rechargePackSize,
      rechargePrice,
      currency,
    };
  }

  private async resolveStaffVisibilityContext(userId: string): Promise<StaffVisibilityContext> {
    const isSystemAdmin = await this.access.isSystemAdministrator(userId);
    const staff = await this.db.staffMember.findFirst({
      where: { userId, isActive: true, deletedAt: null },
      select: {
        id: true,
        roles: { select: { roleId: true } },
        projectAssignments: { where: { isActive: true }, select: { projectId: true } },
      },
    });

    return {
      staffId: staff?.id ?? null,
      isSystemAdmin,
      staffRoleIds: new Set(staff?.roles.map(r => r.roleId) ?? []),
      assignedProjectIds: new Set(staff?.projectAssignments.map(a => a.projectId) ?? []),
    };
  }

  private async getSupervisorChain(staffId: string | null): Promise<Set<string>> {
    const chain = new Set<string>();
    let cursor = staffId;
    let guard = 0;
    while (cursor && guard < 10) {
      guard++;
      const row = await this.db.staffMember.findUnique({
        where: { id: cursor },
        select: { supervisorStaffId: true },
      });
      if (!row?.supervisorStaffId || chain.has(row.supervisorStaffId)) break;
      chain.add(row.supervisorStaffId);
      cursor = row.supervisorStaffId;
    }
    return chain;
  }

  private async requireCompanyMember(userId: string, companyId: string) {
    const member = await this.db.companyMember.findFirst({
      where: { userId, companyId, isActive: true },
      select: { id: true },
    });
    if (!member) throw new ForbiddenException('COMPANY_MEMBERSHIP_REQUIRED');
  }

  private async resolveCustomerMemberDepartmentAccess(userId: string, companyId: string) {
    const member = await this.db.companyMember.findFirst({
      where: { userId, companyId, isActive: true },
      include: { ticketDepartmentAccess: { select: { departmentId: true } } },
    });
    if (!member) throw new ForbiddenException('COMPANY_MEMBERSHIP_REQUIRED');

    if (!member.restrictTicketDepartments) {
      return { restricted: false, allowedDepartmentIds: new Set<string>() };
    }
    try {
      await this.access.requireCompanyPermission(userId, companyId, 'company.members.manage');
      return { restricted: false, allowedDepartmentIds: new Set<string>() };
    } catch {
      return {
        restricted: true,
        allowedDepartmentIds: new Set(member.ticketDepartmentAccess.map(a => a.departmentId)),
      };
    }
  }

  private async getDefaultTicketAttachmentMaxBytes(): Promise<bigint> {
    const rule = await this.db.storageRoutingRule.findUnique({
      where: { category: AssetCategory.TICKET_ATTACHMENT },
      select: { maxFileSizeBytes: true },
    });
    return rule?.maxFileSizeBytes ?? BigInt(10 * 1024 * 1024);
  }

  private async validateTicketAttachments(
    actorId: string,
    companyId: string,
    isStaff: boolean,
    assetIds: string[],
    deptMaxBytes: bigint | null,
    deptMaxCount: number,
  ) {
    if (assetIds.length > deptMaxCount) {
      throw new BadRequestException('TOO_MANY_TICKET_ATTACHMENTS');
    }
    const maxBytes = deptMaxBytes ?? (await this.getDefaultTicketAttachmentMaxBytes());
    const assets = await this.db.mediaAsset.findMany({
      where: { id: { in: assetIds }, deletedAt: null },
      select: { id: true, companyId: true, uploadedById: true, storedSizeBytes: true },
    });
    if (assets.length !== assetIds.length) {
      throw new NotFoundException('ATTACHMENT_ASSET_NOT_FOUND');
    }
    for (const asset of assets) {
      if (!isStaff && asset.companyId !== companyId && asset.uploadedById !== actorId) {
        throw new ForbiddenException('ATTACHMENT_ACCESS_DENIED');
      }
      if (asset.storedSizeBytes > maxBytes) {
        throw new BadRequestException({
          code: 'TICKET_ATTACHMENT_EXCEEDS_MAX_SIZE',
          message: 'حجم فایل پیوست بیشتر از حد مجاز تعیین‌شده برای تیکت است.',
          maxAttachmentSizeBytes: toJsonAmount(maxBytes),
        });
      }
    }
  }

  private parseOptionalPositiveBigInt(value: unknown, code: string): bigint | null {
    if (value === undefined || value === null || value === '') return null;
    if (typeof value === 'bigint') {
      if (value <= 0n) throw new BadRequestException(code);
      return value;
    }
    if (typeof value === 'number') {
      if (!Number.isSafeInteger(value) || value <= 0) throw new BadRequestException(code);
      return BigInt(value);
    }
    if (typeof value === 'string' && /^\d+$/.test(value.trim())) {
      const n = BigInt(value.trim());
      if (n <= 0n) throw new BadRequestException(code);
      return n;
    }
    throw new BadRequestException(code);
  }

  private async isAdminOrStaff(userId: string): Promise<boolean> {
    const staff = await this.db.staffMember.findFirst({
      where: { userId, isActive: true, deletedAt: null },
      select: { id: true },
    });
    if (staff) return true;
    return this.access.isSystemAdministrator(userId);
  }

  private optionalUuid(value: unknown, code: string): string | null {
    if (value === undefined || value === null || value === '') return null;
    if (typeof value !== 'string' || !UUID_RE.test(value)) throw new BadRequestException(code);
    return value;
  }

  private parseUuidArray(value: unknown, code: string): string[] {
    if (value === undefined || value === null) return [];
    if (!Array.isArray(value) || value.length > 50 || !value.every(id => typeof id === 'string' && UUID_RE.test(id))) {
      throw new BadRequestException(code);
    }
    return [...new Set(value as string[])];
  }

  private isUnique(error: unknown): boolean {
    return !!error && typeof error === 'object' && 'code' in error && error.code === 'P2002';
  }
}
