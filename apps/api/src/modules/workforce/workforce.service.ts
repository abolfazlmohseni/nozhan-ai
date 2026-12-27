import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import {
  AuditSource,
  AuditStatus,
  ProjectTaskStatus,
  StaffProjectRole,
  TaskReportAction,
} from '../../generated/prisma/enums.js';
import { toJsonAmount } from '../../common/utils/money.util.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuthorizationService } from '../authorization/authorization.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const STAFF_ROLES = [
  'WEB_DESIGNER',
  'DEVELOPER',
  'ACCOUNTANT',
  'SALES',
  'PROJECT_MANAGER',
  'CONTENT_EDITOR',
  'QA',
  'CUSTOM',
] as const;

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new BadRequestException('INVALID_REQUEST_BODY');
  }
  return value as Record<string, unknown>;
}

export interface StaffVisibilityFlags {
  canViewProjectInfo: boolean;
  canViewCustomerContact: boolean;
  canViewFinancialSummary: boolean;
  canViewFinancialAmounts: boolean;
  canManageInvoicesAndPayments: boolean;
  canManageTasks: boolean;
}

export function getRoleDefaultVisibility(role: StaffProjectRole): StaffVisibilityFlags {
  switch (role) {
    case StaffProjectRole.ACCOUNTANT:
      return {
        canViewProjectInfo: true,
        canViewCustomerContact: true,
        canViewFinancialSummary: true,
        canViewFinancialAmounts: true,
        canManageInvoicesAndPayments: true,
        canManageTasks: false,
      };
    case StaffProjectRole.SALES:
      return {
        canViewProjectInfo: true,
        canViewCustomerContact: true,
        canViewFinancialSummary: true, // sees payment progress/status ONLY
        canViewFinancialAmounts: false, // NEVER sees raw amounts or payment details
        canManageInvoicesAndPayments: false,
        canManageTasks: false,
      };
    case StaffProjectRole.PROJECT_MANAGER:
      return {
        canViewProjectInfo: true,
        canViewCustomerContact: true,
        canViewFinancialSummary: true,
        canViewFinancialAmounts: false,
        canManageInvoicesAndPayments: false,
        canManageTasks: true,
      };
    default:
      // WEB_DESIGNER, DEVELOPER, CONTENT_EDITOR, QA, CUSTOM: zero financial visibility by default
      return {
        canViewProjectInfo: true,
        canViewCustomerContact: false,
        canViewFinancialSummary: false,
        canViewFinancialAmounts: false,
        canManageInvoicesAndPayments: false,
        canManageTasks: false,
      };
  }
}

@Injectable()
export class WorkforceService {
  constructor(
    private readonly db: PrismaService,
    private readonly access: AuthorizationService,
    @Optional() private readonly notifications?: NotificationsService,
  ) {}

  // =========================================================================
  // 1. Staff Profile & Project Staff Assignment (Granular Visibility)
  // =========================================================================

  async listStaffDirectory(actorId: string) {
    await this.access.requireSystemPermission(actorId, 'admin.roles.manage');
    return this.db.staffMember.findMany({
      where: { deletedAt: null },
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { id: true, firstName: true, lastName: true, phone: true, email: true } },
        supervisor: { select: { id: true, employeeCode: true, specialty: true } },
        roles: { select: { role: { select: { id: true, code: true, name: true } } } },
        _count: {
          select: {
            projectAssignments: { where: { isActive: true } },
            companyAssignments: { where: { isActive: true } },
            assignedTasks: true,
          },
        },
      },
    });
  }

  /**
   * Onboard/create a new internal staff member by phone (auto-creates User if needed)
   * and optionally assigns reusable SYSTEM roles immediately.
   */
  async createStaffMember(actorId: string, raw: unknown, requestId?: string) {
    await this.access.requireSystemPermission(actorId, 'admin.roles.manage');
    const body = asRecord(raw);

    if (typeof body.phone !== 'string') throw new BadRequestException('INVALID_PHONE');
    let phone = body.phone.trim().replace(/[\s-]/g, '');
    if (phone.startsWith('+98')) phone = `0${phone.slice(3)}`;
    else if (phone.startsWith('0098')) phone = `0${phone.slice(4)}`;
    else if (phone.startsWith('98') && phone.length === 12) phone = `0${phone.slice(2)}`;
    if (!/^09\d{9}$/.test(phone)) throw new BadRequestException('INVALID_PHONE');

    const employeeCode =
      typeof body.employeeCode === 'string' && body.employeeCode.trim()
        ? body.employeeCode.trim().slice(0, 50)
        : `EMP-${Date.now().toString().slice(-6)}`;
    const firstName = typeof body.firstName === 'string' && body.firstName.trim() ? body.firstName.trim().slice(0, 100) : undefined;
    const lastName = typeof body.lastName === 'string' && body.lastName.trim() ? body.lastName.trim().slice(0, 100) : undefined;
    const email = typeof body.email === 'string' && body.email.trim() ? body.email.trim().slice(0, 254) : undefined;
    const specialty = typeof body.specialty === 'string' && body.specialty.trim() ? body.specialty.trim().slice(0, 100) : null;
    const supervisorStaffId =
      body.supervisorStaffId === undefined || body.supervisorStaffId === null || body.supervisorStaffId === ''
        ? null
        : typeof body.supervisorStaffId === 'string' && UUID_RE.test(body.supervisorStaffId)
          ? body.supervisorStaffId
          : (() => { throw new BadRequestException('INVALID_SUPERVISOR_STAFF_ID'); })();
    const roleIds = this.parseUuidArray(body.roleIds, 'INVALID_ROLE_IDS');

    return this.db.$transaction(async tx => {
      const user = await tx.user.upsert({
        where: { phone },
        create: { phone, firstName, lastName, email },
        update: { ...(firstName ? { firstName } : {}), ...(lastName ? { lastName } : {}) },
      });

      const existingStaff = await tx.staffMember.findUnique({ where: { userId: user.id }, select: { id: true, deletedAt: true } });
      if (existingStaff && !existingStaff.deletedAt) {
        throw new ConflictException('STAFF_MEMBER_ALREADY_EXISTS');
      }

      const staff = existingStaff
        ? await tx.staffMember.update({
            where: { id: existingStaff.id },
            data: { employeeCode, specialty, supervisorStaffId, isActive: true, deletedAt: null, terminatedAt: null },
          })
        : await tx.staffMember.create({
            data: {
              userId: user.id,
              employeeCode,
              specialty,
              supervisorStaffId,
              isActive: true,
              hiredAt: new Date(),
            },
          });

      if (roleIds.length > 0) {
        const validRoles = await tx.role.findMany({
          where: { id: { in: roleIds }, scope: 'SYSTEM', companyId: null, projectId: null, isActive: true, isProtected: false, deletedAt: null },
          select: { id: true },
        });
        if (validRoles.length !== roleIds.length) throw new NotFoundException('ROLE_NOT_FOUND');
        await tx.staffRoleAssignment.createMany({
          data: validRoles.map(r => ({ staffMemberId: staff.id, roleId: r.id, scope: 'SYSTEM', assignedById: actorId })),
          skipDuplicates: true,
        });
      }

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'workforce.staff.created',
          resourceType: 'StaffMember',
          resourceId: staff.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { userId: user.id, phone, employeeCode, specialty, roleIds },
        },
      });

      return { ...staff, user: { id: user.id, phone: user.phone, firstName: user.firstName, lastName: user.lastName } };
    });
  }

  // =========================================================================
  // 1b. Company-Level Staff Assignment (e.g. Accountant for ONE Specific Company)
  // =========================================================================

  async listCompanyStaff(actorId: string, companyId: string) {
    await this.access.requireSystemPermission(actorId, 'companies.manage');
    return this.db.companyStaffAssignment.findMany({
      where: { companyId, isActive: true },
      orderBy: { createdAt: 'asc' },
      include: {
        staffMember: {
          include: { user: { select: { id: true, firstName: true, lastName: true, phone: true } } },
        },
      },
    });
  }

  async assignStaffToCompany(actorId: string, companyId: string, raw: unknown, requestId?: string) {
    await this.access.requireSystemPermission(actorId, 'companies.manage');
    const body = asRecord(raw);
    if (typeof body.staffMemberId !== 'string' || !UUID_RE.test(body.staffMemberId)) {
      throw new BadRequestException('INVALID_STAFF_MEMBER_ID');
    }
    const role = body.role === undefined ? StaffProjectRole.ACCOUNTANT : body.role;
    if (typeof role !== 'string' || !(STAFF_ROLES as readonly string[]).includes(role)) {
      throw new BadRequestException('INVALID_STAFF_PROJECT_ROLE');
    }
    const defaults = getRoleDefaultVisibility(role as StaffProjectRole);
    const customRoleTitle = typeof body.customRoleTitle === 'string' && body.customRoleTitle.trim() ? body.customRoleTitle.trim().slice(0, 120) : null;

    const flags = {
      canViewCompanyInfo: typeof body.canViewCompanyInfo === 'boolean' ? body.canViewCompanyInfo : true,
      canViewAllCompanyProjects: typeof body.canViewAllCompanyProjects === 'boolean' ? body.canViewAllCompanyProjects : role === StaffProjectRole.PROJECT_MANAGER || role === StaffProjectRole.SALES,
      canViewCustomerContact: typeof body.canViewCustomerContact === 'boolean' ? body.canViewCustomerContact : defaults.canViewCustomerContact,
      canViewFinancialSummary: typeof body.canViewFinancialSummary === 'boolean' ? body.canViewFinancialSummary : defaults.canViewFinancialSummary,
      canViewFinancialAmounts: typeof body.canViewFinancialAmounts === 'boolean' ? body.canViewFinancialAmounts : defaults.canViewFinancialAmounts,
      canManageInvoicesAndPayments: typeof body.canManageInvoicesAndPayments === 'boolean' ? body.canManageInvoicesAndPayments : defaults.canManageInvoicesAndPayments,
      canManageContracts: typeof body.canManageContracts === 'boolean' ? body.canManageContracts : role === StaffProjectRole.ACCOUNTANT || role === StaffProjectRole.SALES,
      canManageTasks: typeof body.canManageTasks === 'boolean' ? body.canManageTasks : defaults.canManageTasks,
    };

    return this.db.$transaction(async tx => {
      const company = await tx.company.findFirst({ where: { id: companyId, deletedAt: null }, select: { id: true, name: true } });
      if (!company) throw new NotFoundException('COMPANY_NOT_FOUND');

      const staff = await tx.staffMember.findFirst({ where: { id: body.staffMemberId as string, isActive: true, deletedAt: null }, select: { id: true } });
      if (!staff) throw new NotFoundException('STAFF_MEMBER_NOT_FOUND');

      const saved = await tx.companyStaffAssignment.upsert({
        where: { companyId_staffMemberId: { companyId, staffMemberId: staff.id } },
        create: {
          companyId,
          staffMemberId: staff.id,
          role: role as StaffProjectRole,
          customRoleTitle,
          ...flags,
          isActive: true,
          assignedById: actorId,
        },
        update: {
          role: role as StaffProjectRole,
          customRoleTitle,
          ...flags,
          isActive: true,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'workforce.company_staff.assigned',
          resourceType: 'CompanyStaffAssignment',
          resourceId: saved.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { companyId, staffMemberId: staff.id, role, ...flags },
        },
      });

      return saved;
    });
  }

  async removeStaffFromCompany(actorId: string, companyId: string, staffMemberId: string, requestId?: string) {
    await this.access.requireSystemPermission(actorId, 'companies.manage');
    const res = await this.db.companyStaffAssignment.updateMany({
      where: { companyId, staffMemberId, isActive: true },
      data: { isActive: false },
    });
    if (!res.count) throw new NotFoundException('COMPANY_STAFF_ASSIGNMENT_NOT_FOUND');
    await this.db.auditLog.create({
      data: {
        actorId,
        requestId: requestId ?? null,
        action: 'workforce.company_staff.removed',
        resourceType: 'CompanyStaffAssignment',
        resourceId: `${companyId}:${staffMemberId}`,
        source: AuditSource.API,
        status: AuditStatus.SUCCESS,
      },
    });
    return { companyId, staffMemberId, removed: true };
  }

  async getStaffCompanyWorkspace(actorId: string, companyId: string) {
    const staff = await this.requireActiveStaff(actorId);
    const assignment = await this.db.companyStaffAssignment.findFirst({
      where: { companyId, staffMemberId: staff.id, isActive: true },
    });
    if (!assignment) throw new ForbiddenException('NOT_ASSIGNED_TO_COMPANY');

    const company = await this.db.company.findFirst({
      where: { id: companyId, deletedAt: null },
      include: {
        members: { where: { isActive: true }, take: 10, select: { user: { select: { firstName: true, lastName: true, phone: true, email: true } } } },
        projects: { where: { deletedAt: null }, select: { id: true, name: true, code: true, status: true, deliveryStage: true } },
        invoices: { where: { status: { not: 'VOID' } }, orderBy: { createdAt: 'desc' }, select: { id: true, invoiceNo: true, status: true, totalAmount: true, paidAmount: true, currency: true, dueAt: true } },
      },
    });
    if (!company) throw new NotFoundException('COMPANY_NOT_FOUND');

    const response: Record<string, unknown> = {
      assignment: {
        role: assignment.role,
        customRoleTitle: assignment.customRoleTitle,
        canViewCompanyInfo: assignment.canViewCompanyInfo,
        canViewAllCompanyProjects: assignment.canViewAllCompanyProjects,
        canViewCustomerContact: assignment.canViewCustomerContact,
        canViewFinancialSummary: assignment.canViewFinancialSummary,
        canViewFinancialAmounts: assignment.canViewFinancialAmounts,
        canManageInvoicesAndPayments: assignment.canManageInvoicesAndPayments,
        canManageContracts: assignment.canManageContracts,
      },
    };

    if (assignment.canViewCompanyInfo) {
      response.company = { id: company.id, name: company.name, customerType: company.customerType, industry: company.industry };
    }
    if (assignment.canViewCustomerContact) {
      response.customerContacts = company.members.map(m => m.user);
    }
    if (assignment.canViewAllCompanyProjects) {
      response.projects = company.projects;
    }
    if (assignment.canViewFinancialSummary || assignment.canViewFinancialAmounts || assignment.canManageInvoicesAndPayments) {
      response.financialSummary = {
        invoiceCount: company.invoices.length,
        paidInvoiceCount: company.invoices.filter(i => i.status === 'PAID').length,
      };
    }
    if (assignment.canViewFinancialAmounts || assignment.canManageInvoicesAndPayments) {
      response.invoices = company.invoices.map(inv => ({
        ...inv,
        totalAmount: toJsonAmount(inv.totalAmount),
        paidAmount: toJsonAmount(inv.paidAmount),
      }));
    }

    return response;
  }

  async updateStaffSpecialty(actorId: string, staffMemberId: string, raw: unknown) {
    await this.access.requireSystemPermission(actorId, 'admin.roles.manage');
    const body = asRecord(raw);
    const data: Prisma.StaffMemberUncheckedUpdateInput = {};
    if (body.specialty !== undefined) {
      data.specialty = typeof body.specialty === 'string' && body.specialty.trim() ? body.specialty.trim().slice(0, 100) : null;
    }
    if (body.supervisorStaffId !== undefined) {
      if (body.supervisorStaffId === null || body.supervisorStaffId === '') {
        data.supervisorStaffId = null;
      } else if (typeof body.supervisorStaffId === 'string' && UUID_RE.test(body.supervisorStaffId)) {
        if (body.supervisorStaffId === staffMemberId) throw new BadRequestException('CANNOT_SUPERVISE_SELF');
        data.supervisorStaffId = body.supervisorStaffId;
      } else {
        throw new BadRequestException('INVALID_SUPERVISOR_STAFF_ID');
      }
    }
    const existing = await this.db.staffMember.findFirst({ where: { id: staffMemberId, deletedAt: null }, select: { id: true } });
    if (!existing) throw new NotFoundException('STAFF_MEMBER_NOT_FOUND');
    return this.db.staffMember.update({ where: { id: staffMemberId }, data });
  }

  async listProjectStaff(actorId: string, projectId: string) {
    await this.requireTaskManagerOrAdmin(actorId, projectId);
    return this.db.projectStaffAssignment.findMany({
      where: { projectId, isActive: true },
      orderBy: { createdAt: 'asc' },
      include: {
        staffMember: {
          include: { user: { select: { id: true, firstName: true, lastName: true, phone: true } } },
        },
        reportsToStaff: { select: { id: true, employeeCode: true, specialty: true } },
      },
    });
  }

  async assignStaffToProject(actorId: string, projectId: string, raw: unknown, requestId?: string) {
    await this.requireTaskManagerOrAdmin(actorId, projectId);
    const body = asRecord(raw);
    if (typeof body.staffMemberId !== 'string' || !UUID_RE.test(body.staffMemberId)) {
      throw new BadRequestException('INVALID_STAFF_MEMBER_ID');
    }
    const role = body.role === undefined ? StaffProjectRole.DEVELOPER : body.role;
    if (typeof role !== 'string' || !(STAFF_ROLES as readonly string[]).includes(role)) {
      throw new BadRequestException('INVALID_STAFF_PROJECT_ROLE');
    }
    const defaults = getRoleDefaultVisibility(role as StaffProjectRole);
    const flags: StaffVisibilityFlags = {
      canViewProjectInfo: typeof body.canViewProjectInfo === 'boolean' ? body.canViewProjectInfo : defaults.canViewProjectInfo,
      canViewCustomerContact: typeof body.canViewCustomerContact === 'boolean' ? body.canViewCustomerContact : defaults.canViewCustomerContact,
      canViewFinancialSummary: typeof body.canViewFinancialSummary === 'boolean' ? body.canViewFinancialSummary : defaults.canViewFinancialSummary,
      canViewFinancialAmounts: typeof body.canViewFinancialAmounts === 'boolean' ? body.canViewFinancialAmounts : defaults.canViewFinancialAmounts,
      canManageInvoicesAndPayments: typeof body.canManageInvoicesAndPayments === 'boolean' ? body.canManageInvoicesAndPayments : defaults.canManageInvoicesAndPayments,
      canManageTasks: typeof body.canManageTasks === 'boolean' ? body.canManageTasks : defaults.canManageTasks,
    };
    const reportsToStaffId =
      body.reportsToStaffId === undefined || body.reportsToStaffId === null || body.reportsToStaffId === ''
        ? null
        : typeof body.reportsToStaffId === 'string' && UUID_RE.test(body.reportsToStaffId)
          ? body.reportsToStaffId
          : (() => { throw new BadRequestException('INVALID_REPORTS_TO_STAFF_ID'); })();

    const customRoleTitle =
      typeof body.customRoleTitle === 'string' && body.customRoleTitle.trim()
        ? body.customRoleTitle.trim().slice(0, 120)
        : null;

    const assignment = await this.db.$transaction(async tx => {
      const project = await tx.project.findFirst({ where: { id: projectId, deletedAt: null }, select: { id: true, companyId: true, name: true } });
      if (!project) throw new NotFoundException('PROJECT_NOT_FOUND');

      const staff = await tx.staffMember.findFirst({
        where: { id: body.staffMemberId as string, isActive: true, deletedAt: null },
        select: { id: true, userId: true },
      });
      if (!staff) throw new NotFoundException('STAFF_MEMBER_NOT_FOUND');

      const saved = await tx.projectStaffAssignment.upsert({
        where: { projectId_staffMemberId: { projectId, staffMemberId: staff.id } },
        create: {
          companyId: project.companyId,
          projectId,
          staffMemberId: staff.id,
          role: role as StaffProjectRole,
          customRoleTitle,
          reportsToStaffId,
          ...flags,
          isActive: true,
          assignedById: actorId,
        },
        update: {
          role: role as StaffProjectRole,
          customRoleTitle,
          reportsToStaffId,
          ...flags,
          isActive: true,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'workforce.project_staff.assigned',
          resourceType: 'ProjectStaffAssignment',
          resourceId: saved.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { projectId, staffMemberId: staff.id, role, ...flags },
        },
      });

      return { saved, staffUserId: staff.userId, projectName: project.name };
    });

    if (this.notifications) {
      void this.notifications
        .sendToUser({
          userId: assignment.staffUserId,
          title: 'تخصیص به پروژه جدید',
          body: `شما با نقش ${role} به پروژه «${assignment.projectName}» اضافه شدید.`,
          type: 'PROJECT_STAFF_ASSIGNED',
          resourceType: 'Project',
          resourceId: projectId,
        })
        .catch(() => undefined);
    }

    return assignment.saved;
  }

  /**
   * Returns strictly filtered project workspace data based on the staff member's
   * ProjectStaffAssignment flags (e.g. tech never sees amounts; sales sees payment progress without amounts; accountant sees full billing).
   */
  async getStaffProjectWorkspace(actorId: string, projectId: string) {
    const staff = await this.requireActiveStaff(actorId);
    const assignment = await this.db.projectStaffAssignment.findFirst({
      where: { projectId, staffMemberId: staff.id, isActive: true },
    });
    if (!assignment) throw new ForbiddenException('NOT_ASSIGNED_TO_PROJECT');

    const project = await this.db.project.findFirst({
      where: { id: projectId, deletedAt: null },
      include: {
        company: {
          select: {
            id: true,
            name: true,
            customerType: true,
            industry: true,
            members: {
              where: { isActive: true },
              take: 5,
              select: { user: { select: { firstName: true, lastName: true, phone: true, email: true } } },
            },
          },
        },
        customerContracts: {
          where: { status: { not: 'TERMINATED' } },
          select: {
            id: true,
            contractNo: true,
            status: true,
            totalAmount: true,
            currency: true,
            payments: { select: { id: true, milestoneCode: true, title: true, status: true, amount: true, paidAt: true } },
          },
        },
        invoices: {
          where: { status: { not: 'VOID' } },
          select: { id: true, invoiceNo: true, status: true, totalAmount: true, paidAmount: true, currency: true, dueAt: true },
        },
      },
    });
    if (!project) throw new NotFoundException('PROJECT_NOT_FOUND');

    const response: Record<string, unknown> = {
      assignment: {
        role: assignment.role,
        customRoleTitle: assignment.customRoleTitle,
        canViewProjectInfo: assignment.canViewProjectInfo,
        canViewCustomerContact: assignment.canViewCustomerContact,
        canViewFinancialSummary: assignment.canViewFinancialSummary,
        canViewFinancialAmounts: assignment.canViewFinancialAmounts,
        canManageInvoicesAndPayments: assignment.canManageInvoicesAndPayments,
        canManageTasks: assignment.canManageTasks,
      },
    };

    if (assignment.canViewProjectInfo) {
      response.project = {
        id: project.id,
        name: project.name,
        code: project.code,
        industry: project.industry,
        deliveryStage: project.deliveryStage,
        internalDeliveryDays: project.internalDeliveryDays,
        internalDueAt: project.internalDueAt,
        companyName: project.company.name,
        customerType: project.company.customerType,
      };
    }

    if (assignment.canViewCustomerContact) {
      response.customerContacts = project.company.members.map(m => m.user);
    }

    // Financial progress summary (NO amounts!) — ideal for Sales
    if (assignment.canViewFinancialSummary || assignment.canViewFinancialAmounts || assignment.canManageInvoicesAndPayments) {
      const allPayments = project.customerContracts.flatMap(c => c.payments);
      const paidPayments = allPayments.filter(p => p.status === 'PAID');
      response.financialSummary = {
        contractStatuses: project.customerContracts.map(c => ({ contractNo: c.contractNo, status: c.status })),
        totalInstallments: allPayments.length,
        paidInstallments: paidPayments.length,
        paymentProgressPercent: allPayments.length > 0 ? Math.round((paidPayments.length / allPayments.length) * 100) : 0,
        invoiceCount: project.invoices.length,
        paidInvoiceCount: project.invoices.filter(i => i.status === 'PAID').length,
      };
    }

    // Full monetary amounts & payment details — ONLY for Accountant / explicitly granted staff
    if (assignment.canViewFinancialAmounts || assignment.canManageInvoicesAndPayments) {
      response.financialDetails = {
        contracts: project.customerContracts.map(c => ({
          id: c.id,
          contractNo: c.contractNo,
          status: c.status,
          totalAmount: toJsonAmount(c.totalAmount),
          currency: c.currency,
          payments: c.payments.map(p => ({
            ...p,
            amount: toJsonAmount(p.amount),
          })),
        })),
        invoices: project.invoices.map(inv => ({
          ...inv,
          totalAmount: toJsonAmount(inv.totalAmount),
          paidAmount: toJsonAmount(inv.paidAmount),
        })),
      };
    }

    return response;
  }

  // =========================================================================
  // 2. Sequential Task Creation, Single-Active-Task Lock & Revision Priority
  // =========================================================================

  async createProjectTask(actorId: string, projectId: string, raw: unknown, requestId?: string) {
    await this.requireTaskManagerOrAdmin(actorId, projectId);
    const body = asRecord(raw);

    if (typeof body.assigneeStaffId !== 'string' || !UUID_RE.test(body.assigneeStaffId)) {
      throw new BadRequestException('INVALID_ASSIGNEE_STAFF_ID');
    }
    if (typeof body.title !== 'string' || !body.title.trim() || body.title.length > 200) {
      throw new BadRequestException('INVALID_TASK_TITLE');
    }
    const title = body.title.trim();
    const description = typeof body.description === 'string' && body.description.trim() ? body.description.trim() : null;
    const notifyClientAfterApproval = body.notifyClientAfterApproval === true;
    const allowClientRevision = body.allowClientRevision === undefined ? true : body.allowClientRevision === true;
    const attachmentAssetIds = this.parseUuidArray(body.attachmentAssetIds, 'INVALID_ATTACHMENT_ASSET_IDS');
    let dueAt: Date | null = null;
    if (body.dueAt !== undefined && body.dueAt !== null && body.dueAt !== '') {
      if (typeof body.dueAt !== 'string') throw new BadRequestException('INVALID_DUE_AT');
      dueAt = new Date(body.dueAt);
      if (Number.isNaN(dueAt.getTime())) throw new BadRequestException('INVALID_DUE_AT');
    }

    const created = await this.db.$transaction(async tx => {
      const project = await tx.project.findFirst({ where: { id: projectId, deletedAt: null }, select: { id: true, companyId: true, name: true } });
      if (!project) throw new NotFoundException('PROJECT_NOT_FOUND');

      const assignee = await tx.staffMember.findFirst({
        where: { id: body.assigneeStaffId as string, isActive: true, deletedAt: null },
        select: { id: true, userId: true },
      });
      if (!assignee) throw new NotFoundException('STAFF_MEMBER_NOT_FOUND');

      let sequenceOrder: number;
      if (body.sequenceOrder !== undefined) {
        if (!Number.isSafeInteger(body.sequenceOrder) || (body.sequenceOrder as number) < 1) {
          throw new BadRequestException('INVALID_SEQUENCE_ORDER');
        }
        sequenceOrder = body.sequenceOrder as number;
      } else {
        const last = await tx.projectTask.findFirst({
          where: { projectId, assigneeStaffId: assignee.id },
          orderBy: { sequenceOrder: 'desc' },
          select: { sequenceOrder: true },
        });
        sequenceOrder = (last?.sequenceOrder ?? 0) + 1;
      }

      const task = await tx.projectTask.create({
        data: {
          companyId: project.companyId,
          projectId,
          assigneeStaffId: assignee.id,
          assignedByUserId: actorId,
          sequenceOrder,
          title,
          description,
          attachmentAssetIds: attachmentAssetIds as Prisma.InputJsonValue,
          notifyClientAfterApproval,
          allowClientRevision,
          status: ProjectTaskStatus.QUEUED,
          dueAt,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'workforce.task.created',
          resourceType: 'ProjectTask',
          resourceId: task.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { projectId, assigneeStaffId: assignee.id, sequenceOrder, title: task.title, notifyClientAfterApproval },
        },
      });

      return { task, assigneeUserId: assignee.userId, projectName: project.name };
    });

    if (this.notifications) {
      void this.notifications
        .sendToUser({
          userId: created.assigneeUserId,
          title: 'وظیفه جدید در صف شما ثبت شد',
          body: `وظیفه «${created.task.title}» در پروژه «${created.projectName}» به صف شما اضافه شد.`,
          type: 'TASK_ASSIGNED',
          resourceType: 'ProjectTask',
          resourceId: created.task.id,
        })
        .catch(() => undefined);
    }

    return created.task;
  }

  async listProjectTasksForManager(actorId: string, projectId: string) {
    await this.requireTaskManagerOrAdmin(actorId, projectId);
    return this.db.projectTask.findMany({
      where: { projectId },
      orderBy: [{ sequenceOrder: 'asc' }, { createdAt: 'asc' }],
      include: {
        assigneeStaff: {
          select: {
            id: true,
            employeeCode: true,
            specialty: true,
            user: { select: { firstName: true, lastName: true } },
          },
        },
        reports: { orderBy: { createdAt: 'desc' }, take: 5 },
      },
    });
  }

  /**
   * Employee's personal task queue:
   * - Masks `description` and `attachmentAssetIds` of all QUEUED tasks whenever the employee
   *   already has an active IN_PROGRESS task OR pending revision tasks!
   * - Clearly exposes `activeTask`, `pendingRevisionTasks`, and `canStartNewQueuedTask`.
   */
  async listMyStaffTasks(actorId: string) {
    const staff = await this.requireActiveStaff(actorId);
    const tasks = await this.db.projectTask.findMany({
      where: { assigneeStaffId: staff.id, status: { not: ProjectTaskStatus.CANCELLED } },
      orderBy: [{ sequenceOrder: 'asc' }, { createdAt: 'asc' }],
      include: {
        project: { select: { id: true, name: true, code: true, internalDueAt: true } },
        reports: { orderBy: { createdAt: 'desc' }, take: 5 },
      },
    });

    const activeTask = tasks.find(t => t.status === ProjectTaskStatus.IN_PROGRESS) ?? null;
    const pendingRevisions = tasks.filter(
      t => t.status === ProjectTaskStatus.CLIENT_REVISION_REQUESTED || t.status === ProjectTaskStatus.MANAGER_CHANGES_REQUESTED,
    );

    const earliestQueuedByProject = new Map<string, string>();
    for (const t of tasks) {
      if (t.status === ProjectTaskStatus.QUEUED && !earliestQueuedByProject.has(t.projectId)) {
        earliestQueuedByProject.set(t.projectId, t.id);
      }
    }

    const sanitized = tasks.map(task => {
      const isQueued = task.status === ProjectTaskStatus.QUEUED;
      const isRevision =
        task.status === ProjectTaskStatus.CLIENT_REVISION_REQUESTED ||
        task.status === ProjectTaskStatus.MANAGER_CHANGES_REQUESTED;

      let isLocked = false;
      let lockReason: string | null = null;

      if (isQueued) {
        if (activeTask) {
          isLocked = true;
          lockReason = 'COMPLETE_ACTIVE_TASK_FIRST';
        } else if (pendingRevisions.length > 0) {
          isLocked = true;
          lockReason = 'REVISION_TASK_MUST_BE_COMPLETED_FIRST';
        } else if (earliestQueuedByProject.get(task.projectId) !== task.id) {
          isLocked = true;
          lockReason = 'MUST_FOLLOW_TASK_SEQUENCE_ORDER';
        }
      } else if (isRevision && activeTask) {
        isLocked = true;
        lockReason = 'SUBMIT_CURRENT_ACTIVE_TASK_BEFORE_STARTING_REVISION';
      }

      // Strictly hide description & attachments of locked QUEUED tasks so employee focuses ONLY on current work
      const hideDetails = isQueued && isLocked;

      return {
        ...task,
        description: hideDetails ? null : task.description,
        attachmentAssetIds: hideDetails ? [] : task.attachmentAssetIds,
        isLocked,
        lockReason,
      };
    });

    return {
      staffMemberId: staff.id,
      hasActiveTask: Boolean(activeTask),
      activeTaskId: activeTask?.id ?? null,
      pendingRevisionCount: pendingRevisions.length,
      canStartNewQueuedTask: !activeTask && pendingRevisions.length === 0,
      tasks: sanitized,
    };
  }

  /**
   * Starts a task for the logged-in employee with strict server-side invariants:
   * 1. At most ONE IN_PROGRESS task at a time.
   * 2. If ANY CLIENT_REVISION_REQUESTED or MANAGER_CHANGES_REQUESTED task exists, employee
   *    CANNOT start a QUEUED task — they must start and submit the revision task first.
   * 3. QUEUED tasks on a project must be started in strict sequenceOrder.
   */
  async startStaffTask(actorId: string, taskId: string, requestId?: string) {
    const staff = await this.requireActiveStaff(actorId);

    return this.db.$transaction(async tx => {
      const task = await tx.projectTask.findUnique({ where: { id: taskId } });
      if (!task) throw new NotFoundException('TASK_NOT_FOUND');
      if (task.assigneeStaffId !== staff.id) throw new ForbiddenException('TASK_NOT_ASSIGNED_TO_YOU');

      const allowedStartStatuses: ProjectTaskStatus[] = [
        ProjectTaskStatus.QUEUED,
        ProjectTaskStatus.CLIENT_REVISION_REQUESTED,
        ProjectTaskStatus.MANAGER_CHANGES_REQUESTED,
      ];
      if (!allowedStartStatuses.includes(task.status)) {
        throw new ConflictException('TASK_CANNOT_BE_STARTED_IN_CURRENT_STATUS');
      }

      // Rule 1: Only ONE active IN_PROGRESS task allowed per employee
      const currentActive = await tx.projectTask.findFirst({
        where: { assigneeStaffId: staff.id, status: ProjectTaskStatus.IN_PROGRESS },
        select: { id: true, title: true },
      });
      if (currentActive) {
        throw new ConflictException('ACTIVE_TASK_ALREADY_IN_PROGRESS');
      }

      // Rule 2: If trying to start a QUEUED task while any revision task is pending -> BLOCK!
      if (task.status === ProjectTaskStatus.QUEUED) {
        const pendingRevision = await tx.projectTask.findFirst({
          where: {
            assigneeStaffId: staff.id,
            status: { in: [ProjectTaskStatus.CLIENT_REVISION_REQUESTED, ProjectTaskStatus.MANAGER_CHANGES_REQUESTED] },
          },
          select: { id: true, title: true },
        });
        if (pendingRevision) {
          throw new ConflictException('REVISION_TASK_MUST_BE_COMPLETED_FIRST');
        }

        // Rule 3: Must start earliest QUEUED task in sequenceOrder for that project
        const earlierQueued = await tx.projectTask.findFirst({
          where: {
            projectId: task.projectId,
            assigneeStaffId: staff.id,
            status: ProjectTaskStatus.QUEUED,
            sequenceOrder: { lt: task.sequenceOrder },
          },
          select: { id: true },
        });
        if (earlierQueued) {
          throw new ConflictException('MUST_FOLLOW_TASK_SEQUENCE_ORDER');
        }
      }

      const updated = await tx.projectTask.update({
        where: { id: taskId },
        data: {
          status: ProjectTaskStatus.IN_PROGRESS,
          startedAt: task.startedAt ?? new Date(),
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'workforce.task.started',
          resourceType: 'ProjectTask',
          resourceId: taskId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          oldValues: { status: task.status },
          newValues: { status: updated.status },
        },
      });

      return updated;
    });
  }

  /**
   * Employee submits report for their currently IN_PROGRESS task -> moves to PENDING_MANAGER_REVIEW.
   * This frees their single active slot so they can take a pending revision task (or next queued task if no revisions).
   */
  async submitStaffTaskReport(actorId: string, taskId: string, raw: unknown, requestId?: string) {
    const staff = await this.requireActiveStaff(actorId);
    const body = asRecord(raw);
    const note = typeof body.note === 'string' && body.note.trim() ? body.note.trim() : null;
    if (!note) throw new BadRequestException('SUBMISSION_REPORT_NOTE_REQUIRED');
    const attachmentAssetIds = this.parseUuidArray(body.attachmentAssetIds, 'INVALID_ATTACHMENT_ASSET_IDS');

    const result = await this.db.$transaction(async tx => {
      const task = await tx.projectTask.findUnique({ where: { id: taskId } });
      if (!task) throw new NotFoundException('TASK_NOT_FOUND');
      if (task.assigneeStaffId !== staff.id) throw new ForbiddenException('TASK_NOT_ASSIGNED_TO_YOU');
      if (task.status !== ProjectTaskStatus.IN_PROGRESS) {
        throw new ConflictException('ONLY_IN_PROGRESS_TASK_CAN_BE_SUBMITTED');
      }

      const now = new Date();
      const updated = await tx.projectTask.update({
        where: { id: taskId },
        data: {
          status: ProjectTaskStatus.PENDING_MANAGER_REVIEW,
          submittedAt: now,
          latestSubmissionNote: note,
          latestSubmissionAssetIds: attachmentAssetIds as Prisma.InputJsonValue,
        },
      });

      await tx.projectTaskReport.create({
        data: {
          taskId,
          actorUserId: actorId,
          action: TaskReportAction.SUBMITTED_FOR_REVIEW,
          note,
          attachmentAssetIds: attachmentAssetIds as Prisma.InputJsonValue,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'workforce.task.submitted_for_review',
          resourceType: 'ProjectTask',
          resourceId: taskId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { status: updated.status },
        },
      });

      return { updated, assignedByUserId: task.assignedByUserId };
    });

    if (this.notifications) {
      void this.notifications
        .sendToUser({
          userId: result.assignedByUserId,
          title: 'گزارش انجام وظیفه آماده تایید مدیر',
          body: `وظیفه «${result.updated.title}» گزارش شد و منتظر بررسی شماست.`,
          type: 'TASK_SUBMITTED_FOR_MANAGER_REVIEW',
          resourceType: 'ProjectTask',
          resourceId: taskId,
        })
        .catch(() => undefined);
    }

    return result.updated;
  }

  /**
   * Manager reviews a submitted task:
   * - APPROVE + notifyClientAfterApproval=true  -> AWAITING_CLIENT_REVIEW + notifies customer!
   * - APPROVE + notifyClientAfterApproval=false -> APPROVED_COMPLETED (internal only, customer NOT notified!)
   * - REJECT                                    -> MANAGER_CHANGES_REQUESTED + notifies employee!
   */
  async reviewTaskByManager(actorId: string, taskId: string, raw: unknown, requestId?: string) {
    const body = asRecord(raw);
    const decision = body.decision;
    if (decision !== 'APPROVE' && decision !== 'REJECT') {
      throw new BadRequestException('INVALID_REVIEW_DECISION');
    }
    const note = typeof body.note === 'string' && body.note.trim() ? body.note.trim() : null;
    if (decision === 'REJECT' && !note) {
      throw new BadRequestException('REJECTION_NOTE_REQUIRED');
    }

    const existing = await this.db.projectTask.findUnique({ where: { id: taskId } });
    if (!existing) throw new NotFoundException('TASK_NOT_FOUND');
    await this.requireTaskManagerOrAdmin(actorId, existing.projectId);

    if (existing.status !== ProjectTaskStatus.PENDING_MANAGER_REVIEW) {
      throw new ConflictException('TASK_NOT_PENDING_MANAGER_REVIEW');
    }

    const notifyClient =
      typeof body.notifyClientAfterApproval === 'boolean'
        ? body.notifyClientAfterApproval
        : existing.notifyClientAfterApproval;

    const nextStatus =
      decision === 'REJECT'
        ? ProjectTaskStatus.MANAGER_CHANGES_REQUESTED
        : notifyClient
          ? ProjectTaskStatus.AWAITING_CLIENT_REVIEW
          : ProjectTaskStatus.APPROVED_COMPLETED;

    const now = new Date();
    const res = await this.db.$transaction(async tx => {
      const updated = await tx.projectTask.update({
        where: { id: taskId },
        data: {
          status: nextStatus,
          notifyClientAfterApproval: notifyClient,
          managerReviewedAt: now,
          completedAt: nextStatus === ProjectTaskStatus.APPROVED_COMPLETED ? now : null,
          latestFeedbackNote: note,
        },
        include: { assigneeStaff: { select: { userId: true } } },
      });

      await tx.projectTaskReport.create({
        data: {
          taskId,
          actorUserId: actorId,
          action: decision === 'APPROVE' ? TaskReportAction.MANAGER_APPROVED : TaskReportAction.MANAGER_REJECTED,
          note,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: decision === 'APPROVE' ? 'workforce.task.manager_approved' : 'workforce.task.manager_rejected',
          resourceType: 'ProjectTask',
          resourceId: taskId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { status: nextStatus, notifyClientAfterApproval: notifyClient },
        },
      });

      const customerMembers =
        nextStatus === ProjectTaskStatus.AWAITING_CLIENT_REVIEW
          ? await tx.projectMember.findMany({
              where: { projectId: existing.projectId, isActive: true },
              select: { userId: true },
            })
          : [];

      return { updated, customerUserIds: customerMembers.map(m => m.userId) };
    });

    if (this.notifications) {
      if (decision === 'REJECT') {
        void this.notifications
          .sendToUser({
            userId: res.updated.assigneeStaff.userId,
            title: 'نیاز به اصلاح روی وظیفه شما',
            body: `مدیر روی وظیفه «${res.updated.title}» درخواست اصلاح ثبت کرد: ${note ?? ''}`,
            type: 'TASK_MANAGER_REJECTED',
            resourceType: 'ProjectTask',
            resourceId: taskId,
          })
          .catch(() => undefined);
      } else if (nextStatus === ProjectTaskStatus.AWAITING_CLIENT_REVIEW && res.customerUserIds.length > 0) {
        void this.notifications
          .sendToUsers(res.customerUserIds, {
            title: 'بخش جدید پروژه آماده بررسی شماست',
            body: `«${res.updated.title}» تکمیل و تایید شد. لطفاً در پنل بررسی کرده و تایید یا درخواست اصلاحیه ثبت کنید.`,
            type: 'TASK_READY_FOR_CLIENT_REVIEW',
            resourceType: 'ProjectTask',
            resourceId: taskId,
            data: { projectId: existing.projectId, taskId },
          })
          .catch(() => undefined);
      }
    }

    return res.updated;
  }

  // =========================================================================
  // 3. Customer Review & Task-Level Revision Requests
  // =========================================================================

  async listClientVisibleTasks(actorId: string, projectId: string) {
    await this.access.requireProjectPermission(actorId, projectId, 'project.read');
    return this.db.projectTask.findMany({
      where: {
        projectId,
        notifyClientAfterApproval: true,
        status: {
          in: [
            ProjectTaskStatus.AWAITING_CLIENT_REVIEW,
            ProjectTaskStatus.CLIENT_REVISION_REQUESTED,
            ProjectTaskStatus.APPROVED_COMPLETED,
          ],
        },
      },
      orderBy: [{ sequenceOrder: 'asc' }, { updatedAt: 'desc' }],
      select: {
        id: true,
        sequenceOrder: true,
        title: true,
        status: true,
        allowClientRevision: true,
        revisionCount: true,
        latestSubmissionNote: true,
        latestSubmissionAssetIds: true,
        latestFeedbackNote: true,
        managerReviewedAt: true,
        clientReviewedAt: true,
        completedAt: true,
      },
    });
  }

  async approveClientTask(actorId: string, projectId: string, taskId: string, raw: unknown, requestId?: string) {
    await this.access.requireProjectPermission(actorId, projectId, 'project.read');
    const body = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
    const note = typeof body.note === 'string' && body.note.trim() ? body.note.trim() : null;

    const now = new Date();
    const updated = await this.db.$transaction(async tx => {
      const task = await tx.projectTask.findFirst({
        where: { id: taskId, projectId, notifyClientAfterApproval: true },
        include: { assigneeStaff: { select: { userId: true } } },
      });
      if (!task) throw new NotFoundException('CLIENT_TASK_NOT_FOUND');
      if (task.status !== ProjectTaskStatus.AWAITING_CLIENT_REVIEW) {
        throw new ConflictException('TASK_NOT_AWAITING_CLIENT_REVIEW');
      }

      const saved = await tx.projectTask.update({
        where: { id: taskId },
        data: {
          status: ProjectTaskStatus.APPROVED_COMPLETED,
          clientReviewedAt: now,
          completedAt: now,
          latestFeedbackNote: note,
        },
      });

      await tx.projectTaskReport.create({
        data: { taskId, actorUserId: actorId, action: TaskReportAction.CLIENT_APPROVED, note },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'workforce.task.client_approved',
          resourceType: 'ProjectTask',
          resourceId: taskId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { status: saved.status },
        },
      });

      return { saved, assigneeUserId: task.assigneeStaff.userId, managerUserId: task.assignedByUserId };
    });

    if (this.notifications) {
      void this.notifications
        .sendToUsers([updated.assigneeUserId, updated.managerUserId], {
          title: 'مشتری تحویل وظیفه را تایید کرد',
          body: `وظیفه «${updated.saved.title}» توسط مشتری تایید نهایی شد.`,
          type: 'TASK_CLIENT_APPROVED',
          resourceType: 'ProjectTask',
          resourceId: taskId,
        })
        .catch(() => undefined);
    }

    return updated.saved;
  }

  async requestClientTaskRevision(actorId: string, projectId: string, taskId: string, raw: unknown, requestId?: string) {
    await this.access.requireProjectPermission(actorId, projectId, 'project.read');
    const body = asRecord(raw);
    const note = typeof body.note === 'string' && body.note.trim() ? body.note.trim() : null;
    if (!note) throw new BadRequestException('REVISION_NOTE_REQUIRED');
    const attachmentAssetIds = this.parseUuidArray(body.attachmentAssetIds, 'INVALID_ATTACHMENT_ASSET_IDS');

    const now = new Date();
    const res = await this.db.$transaction(async tx => {
      const task = await tx.projectTask.findFirst({
        where: { id: taskId, projectId, notifyClientAfterApproval: true },
        include: { assigneeStaff: { select: { userId: true } } },
      });
      if (!task) throw new NotFoundException('CLIENT_TASK_NOT_FOUND');
      if (!task.allowClientRevision) throw new ForbiddenException('CLIENT_REVISION_NOT_ALLOWED_ON_TASK');
      if (task.status !== ProjectTaskStatus.AWAITING_CLIENT_REVIEW) {
        throw new ConflictException('TASK_NOT_AWAITING_CLIENT_REVIEW');
      }

      const saved = await tx.projectTask.update({
        where: { id: taskId },
        data: {
          status: ProjectTaskStatus.CLIENT_REVISION_REQUESTED,
          revisionCount: { increment: 1 },
          clientReviewedAt: now,
          latestFeedbackNote: note,
        },
      });

      await tx.projectTaskReport.create({
        data: {
          taskId,
          actorUserId: actorId,
          action: TaskReportAction.CLIENT_REQUESTED_REVISION,
          note,
          attachmentAssetIds: attachmentAssetIds as Prisma.InputJsonValue,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'workforce.task.client_revision_requested',
          resourceType: 'ProjectTask',
          resourceId: taskId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { status: saved.status, revisionCount: saved.revisionCount },
        },
      });

      return { saved, assigneeUserId: task.assigneeStaff.userId, managerUserId: task.assignedByUserId };
    });

    if (this.notifications) {
      void this.notifications
        .sendToUsers([res.assigneeUserId, res.managerUserId], {
          title: 'درخواست اصلاحیه مشتری روی وظیفه',
          body: `مشتری روی «${res.saved.title}» اصلاحیه ثبت کرد. کارمند پس از ثبت کار فعلی باید ابتدا این اصلاحیه را انجام دهد.`,
          type: 'TASK_CLIENT_REVISION_REQUESTED',
          resourceType: 'ProjectTask',
          resourceId: taskId,
          data: { projectId, taskId },
        })
        .catch(() => undefined);
    }

    return res.saved;
  }

  // =========================================================================
  // Helpers
  // =========================================================================

  private async requireActiveStaff(userId: string) {
    const staff = await this.db.staffMember.findFirst({
      where: { userId, isActive: true, deletedAt: null },
      select: { id: true, userId: true, employeeCode: true, specialty: true },
    });
    if (!staff) throw new ForbiddenException('ACTIVE_STAFF_MEMBER_REQUIRED');
    return staff;
  }

  private async requireTaskManagerOrAdmin(userId: string, projectId: string) {
    try {
      await this.access.requireSystemPermission(userId, 'projects.delivery.manage');
      return;
    } catch {
      // Fall back to project-level staff supervisor with canManageTasks=true
    }
    const staff = await this.db.staffMember.findFirst({
      where: { userId, isActive: true, deletedAt: null },
      select: { id: true },
    });
    if (staff) {
      const assignment = await this.db.projectStaffAssignment.findFirst({
        where: { projectId, staffMemberId: staff.id, isActive: true, canManageTasks: true },
        select: { id: true },
      });
      if (assignment) return;
    }
    throw new ForbiddenException('TASK_MANAGEMENT_PERMISSION_REQUIRED');
  }

  private parseUuidArray(value: unknown, code: string): string[] {
    if (value === undefined || value === null) return [];
    if (!Array.isArray(value) || value.length > 30 || !value.every(id => typeof id === 'string' && UUID_RE.test(id))) {
      throw new BadRequestException(code);
    }
    return [...new Set(value as string[])];
  }
}
