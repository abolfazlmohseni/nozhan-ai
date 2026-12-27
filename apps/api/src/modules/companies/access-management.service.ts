import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { AuditSource, AuditStatus, CustomerType } from '../../generated/prisma/enums.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuthorizationService } from '../authorization/authorization.service.js';

const INDUSTRY_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function bodyRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new BadRequestException('INVALID_REQUEST_BODY');
  return value as Record<string, unknown>;
}

function validateRoleInput(value: unknown) {
  const body = bodyRecord(value);
  if (typeof body.code !== 'string' || !/^[a-z][a-z0-9-]{1,79}$/.test(body.code) || typeof body.name !== 'string' || !body.name.trim() || body.name.length > 100 || !Array.isArray(body.permissionCodes) || body.permissionCodes.length > 100 || !body.permissionCodes.every(code => typeof code === 'string') || new Set(body.permissionCodes).size !== body.permissionCodes.length) throw new BadRequestException('INVALID_ROLE_ACCESS');
  return { code: body.code, name: body.name.trim(), permissionCodes: body.permissionCodes as string[] };
}

@Injectable()
export class AccessManagementService {
  constructor(private readonly db: PrismaService, private readonly authorization: AuthorizationService) {}

  async createCompany(actorId: string, raw: unknown) {
    await this.authorization.requireSystemPermission(actorId, 'companies.manage');
    const body = bodyRecord(raw);
    if (typeof body.name !== 'string' || !body.name.trim() || body.name.length > 200) throw new BadRequestException('INVALID_COMPANY_NAME');
    const companyName = body.name.trim();
    const phone = this.normalizePhone(body.ownerPhone);
    const customerType = body.customerType === undefined ? CustomerType.INDIVIDUAL : body.customerType;
    if (customerType !== CustomerType.INDIVIDUAL && customerType !== CustomerType.ORGANIZATION) {
      throw new BadRequestException('INVALID_CUSTOMER_TYPE');
    }
    let industry: string | null = null;
    if (body.industry !== undefined && body.industry !== null && body.industry !== '') {
      if (typeof body.industry !== 'string' || body.industry.length > 100 || !INDUSTRY_RE.test(body.industry.trim())) {
        throw new BadRequestException('INVALID_INDUSTRY');
      }
      industry = body.industry.trim();
    }
    const ownerPermissionCodes = ['company.members.read', 'company.members.manage', 'company.contracts.read', 'company.contracts.manage', 'company.billing.read', 'company.wallet.pay', 'company.billing.pay', 'company.billing_profile.read', 'company.billing_profile.manage', 'company.forms.read', 'company.forms.submit', 'company.assets.upload', 'company.assets.read', 'company.academy.read', 'projects.read', 'projects.manage', 'projects.members.manage', 'sites.read', 'sites.manage'];
    const ownerPermissions = await this.db.permission.findMany({ where: { code: { in: ownerPermissionCodes }, audience: 'CUSTOMER', scope: 'COMPANY', isActive: true, isDelegable: true, deletedAt: null }, select: { id: true } });
    if (ownerPermissions.length !== ownerPermissionCodes.length) throw new ConflictException('COMPANY_PERMISSION_CATALOG_INCOMPLETE');
    return this.db.$transaction(async tx => {
      const company = await tx.company.create({ data: { name: companyName, customerType, industry } });
      const user = await tx.user.upsert({ where: { phone }, create: { phone }, update: {} });
      const member = await tx.companyMember.create({ data: { userId: user.id, companyId: company.id } });
      const role = await tx.role.create({ data: { companyId: company.id, scope: 'COMPANY', code: 'company-owner', name: 'Company owner', isProtected: true, createdById: actorId } });
      await tx.rolePermission.createMany({ data: ownerPermissions.map(permission => ({ roleId: role.id, permissionId: permission.id, scope: 'COMPANY' })) });
      await tx.companyRoleAssignment.create({ data: { companyMemberId: member.id, companyId: company.id, roleId: role.id, scope: 'COMPANY', assignedById: actorId } });
      return { company, owner: { userId: user.id, phone, phoneVerified: Boolean(user.phoneVerifiedAt) }, role: { id: role.id, code: role.code, name: role.name } };
    });
  }

  async listCompanyMembers(actorId: string, companyId: string) {
    await this.authorization.requireCompanyPermission(actorId, companyId, 'company.members.read');
    return this.db.companyMember.findMany({ where: { companyId, isActive: true }, orderBy: { createdAt: 'asc' }, select: { id: true, isActive: true, user: { select: { id: true, phone: true, firstName: true, lastName: true, phoneVerifiedAt: true } }, roles: { where: { scope: 'COMPANY' }, select: { role: { select: { id: true, code: true, name: true, permissions: { select: { permission: { select: { code: true } } } } } } } } } });
  }

  async listProjects(actorId: string, companyId: string) {
    await this.authorization.requireCompanyPermission(actorId, companyId, 'projects.read');
    return this.db.project.findMany({ where: { companyId, status: 'ACTIVE', deletedAt: null }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], select: { id: true, companyId: true, name: true, code: true, industry: true, status: true, createdAt: true } });
  }

  async createProject(actorId: string, companyId: string, raw: unknown) {
    await this.authorization.requireCompanyPermission(actorId, companyId, 'projects.manage');
    const body = bodyRecord(raw);
    if (typeof body.name !== 'string' || !body.name.trim() || body.name.length > 150 || typeof body.code !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(body.code)) throw new BadRequestException('INVALID_PROJECT');
    const projectName = body.name.trim();
    const projectCode = body.code;
    let industry: string | null = null;
    if (body.industry !== undefined && body.industry !== null && body.industry !== '') {
      if (typeof body.industry !== 'string' || body.industry.length > 100 || !INDUSTRY_RE.test(body.industry.trim())) {
        throw new BadRequestException('INVALID_INDUSTRY');
      }
      industry = body.industry.trim();
    }
    try {
      return await this.db.$transaction(async tx => {
        const project = await tx.project.create({ data: { companyId, name: projectName, code: projectCode, industry, createdById: actorId } });
        const projectMember = await tx.projectMember.create({ data: { userId: actorId, companyId, projectId: project.id } });
        const permissions = await tx.permission.findMany({ where: { code: { in: ['project.read', 'project.members.manage', 'project.contracts.manage', 'project.sites.read', 'project.sites.manage', 'project.forms.read', 'project.forms.submit', 'project.academy.read', 'project.acceptance.submit', 'project.revisions.request'] }, scope: 'PROJECT', audience: 'CUSTOMER', isActive: true, deletedAt: null }, select: { id: true } });
        if (permissions.length !== 10) throw new ConflictException('PROJECT_PERMISSION_CATALOG_INCOMPLETE');
        const ownerRole = await tx.role.create({ data: { companyId, projectId: project.id, scope: 'PROJECT', code: 'project-owner', name: 'Project owner', isProtected: true, createdById: actorId } });
        await tx.rolePermission.createMany({ data: permissions.map(permission => ({ roleId: ownerRole.id, permissionId: permission.id, scope: 'PROJECT' })) });
        await tx.projectRoleAssignment.create({ data: { projectMemberId: projectMember.id, projectId: project.id, companyId, roleId: ownerRole.id, scope: 'PROJECT', assignedById: actorId } });
        return project;
      });
    }
    catch (error) { if (this.isUniqueViolation(error)) throw new ConflictException('PROJECT_CODE_EXISTS'); throw error; }
  }

  async grantCompanyAccess(actorId: string, companyId: string, raw: unknown) {
    await this.authorization.requireCompanyPermission(actorId, companyId, 'company.members.manage');
    const input = validateRoleInput(raw);
    const allowed = await this.authorization.getCompanyPermissionCodes(actorId, companyId);
    const definitions = await this.db.permission.findMany({ where: { code: { in: input.permissionCodes }, scope: 'COMPANY', audience: 'CUSTOMER', isActive: true, isDelegable: true, deletedAt: null }, select: { id: true, code: true } });
    if (definitions.length !== input.permissionCodes.length || input.permissionCodes.some(code => !allowed.includes(code))) throw new BadRequestException('PERMISSION_DELEGATION_EXCEEDS_ACTOR_ACCESS');
    const body = bodyRecord(raw);
    const phone = this.normalizePhone(body.phone);
    const user = await this.db.user.upsert({ where: { phone }, create: { phone }, update: {} });
    const member = await this.db.companyMember.upsert({ where: { userId_companyId: { userId: user.id, companyId } }, create: { userId: user.id, companyId }, update: { isActive: true } });
    const roleCode = `${input.code}-${user.id.slice(0, 8)}`;
    const role = await this.db.role.upsert({ where: { companyId_scope_code: { companyId, scope: 'COMPANY', code: roleCode } }, create: { companyId, scope: 'COMPANY', code: roleCode, name: input.name, createdById: actorId }, update: { name: input.name, isActive: true, deletedAt: null } });
    await this.db.$transaction(async tx => {
      await tx.rolePermission.deleteMany({ where: { roleId: role.id, scope: 'COMPANY' } });
      if (definitions.length) await tx.rolePermission.createMany({ data: definitions.map(permission => ({ roleId: role.id, permissionId: permission.id, scope: 'COMPANY' })) });
      await tx.companyRoleAssignment.upsert({ where: { companyMemberId_roleId: { companyMemberId: member.id, roleId: role.id } }, create: { companyMemberId: member.id, companyId, roleId: role.id, scope: 'COMPANY', assignedById: actorId }, update: { assignedById: actorId, expiresAt: null } });
      await tx.companyMember.update({ where: { id: member.id }, data: { authzVersion: { increment: 1 } } });
      await tx.auditLog.create({
        data: {
          actorId,
          action: 'company.member.access_granted',
          resourceType: 'CompanyMember',
          resourceId: member.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { companyId, userId: user.id, roleId: role.id, permissionCodes: input.permissionCodes },
        },
      });
    });
    return { companyMemberId: member.id, userId: user.id, phone, phoneVerified: Boolean(user.phoneVerifiedAt), role: { id: role.id, code: role.code, name: role.name }, permissions: input.permissionCodes };
  }

  async revokeCompanyAccess(actorId: string, companyId: string, userId: string, roleId: string) {
    await this.authorization.requireCompanyPermission(actorId, companyId, 'company.members.manage');
    const [member, role] = await Promise.all([
      this.db.companyMember.findUnique({ where: { userId_companyId: { userId, companyId } }, select: { id: true } }),
      this.db.role.findFirst({ where: { id: roleId, companyId, scope: 'COMPANY' }, select: { id: true, isProtected: true } }),
    ]);
    if (!member || !role) throw new NotFoundException('COMPANY_ROLE_ASSIGNMENT_NOT_FOUND');
    if (role.isProtected) throw new ConflictException('PROTECTED_ROLE_CANNOT_BE_REVOKED');
    const revokedCount = await this.db.$transaction(async tx => {
      const result = await tx.companyRoleAssignment.deleteMany({ where: { companyMemberId: member.id, roleId } });
      if (!result.count) return 0;
      await tx.companyMember.update({ where: { id: member.id }, data: { authzVersion: { increment: 1 } } });
      await tx.auditLog.create({
        data: {
          actorId,
          action: 'company.member.role_revoked',
          resourceType: 'CompanyMember',
          resourceId: member.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          oldValues: { companyId, userId, roleId },
        },
      });
      return result.count;
    });
    if (!revokedCount) throw new NotFoundException('COMPANY_ROLE_ASSIGNMENT_NOT_FOUND');
    return { companyMemberId: member.id, roleId, revoked: true };
  }

  async removeCompanyMember(actorId: string, companyId: string, userId: string) {
    await this.authorization.requireCompanyPermission(actorId, companyId, 'company.members.manage');
    const member = await this.db.companyMember.findUnique({ where: { userId_companyId: { userId, companyId } }, select: { id: true, roles: { select: { role: { select: { isProtected: true } } } } } });
    if (!member) throw new NotFoundException('COMPANY_MEMBER_NOT_FOUND');
    if (member.roles.some(assignment => assignment.role.isProtected)) throw new ConflictException('PROTECTED_MEMBER_CANNOT_BE_REMOVED');
    await this.db.$transaction(async tx => {
      await tx.projectMember.updateMany({ where: { userId, companyId }, data: { isActive: false } });
      await tx.companyMember.update({ where: { id: member.id }, data: { isActive: false, authzVersion: { increment: 1 } } });
      await tx.userSession.updateMany({
        where: { userId, activeCompanyId: companyId, revokedAt: null },
        data: { activeCompanyId: null, activeProjectId: null },
      });
      await tx.auditLog.create({
        data: {
          actorId,
          action: 'company.member.removed',
          resourceType: 'CompanyMember',
          resourceId: member.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          oldValues: { companyId, userId, isActive: true },
          newValues: { companyId, userId, isActive: false },
        },
      });
    });
    return { companyMemberId: member.id, removed: true };
  }

  async listProjectMembers(actorId: string, projectId: string) {
    await this.authorization.requireProjectPermission(actorId, projectId, 'project.members.manage');
    return this.db.projectMember.findMany({ where: { projectId, isActive: true }, orderBy: { createdAt: 'asc' }, select: { id: true, companyMember: { select: { user: { select: { id: true, phone: true, firstName: true, lastName: true, phoneVerifiedAt: true } } } }, roles: { where: { scope: 'PROJECT' }, select: { role: { select: { id: true, code: true, name: true, permissions: { select: { permission: { select: { code: true } } } } } } } } } });
  }

  async grantProjectAccess(actorId: string, projectId: string, raw: unknown) {
    await this.authorization.requireProjectPermission(actorId, projectId, 'project.members.manage');
    const input = validateRoleInput(raw);
    const project = await this.db.project.findFirst({ where: { id: projectId, status: 'ACTIVE', deletedAt: null }, select: { companyId: true } });
    if (!project) throw new NotFoundException('PROJECT_NOT_FOUND');
    const allowed = await this.authorization.getProjectPermissionCodes(actorId, projectId);
    const definitions = await this.db.permission.findMany({ where: { code: { in: input.permissionCodes }, scope: 'PROJECT', audience: 'CUSTOMER', isActive: true, isDelegable: true, deletedAt: null }, select: { id: true, code: true } });
    if (definitions.length !== input.permissionCodes.length || input.permissionCodes.some(code => !allowed.includes(code))) throw new BadRequestException('PERMISSION_DELEGATION_EXCEEDS_ACTOR_ACCESS');
    const phone = this.normalizePhone(bodyRecord(raw).phone);
    const user = await this.db.user.upsert({ where: { phone }, create: { phone }, update: {} });
    const companyMember = await this.db.companyMember.upsert({ where: { userId_companyId: { userId: user.id, companyId: project.companyId } }, create: { userId: user.id, companyId: project.companyId }, update: { isActive: true } });
    const member = await this.db.projectMember.upsert({ where: { userId_projectId: { userId: user.id, projectId } }, create: { userId: user.id, projectId, companyId: project.companyId }, update: { isActive: true } });
    const roleCode = `${input.code}-${user.id.slice(0, 8)}`;
    const role = await this.db.role.upsert({ where: { projectId_code: { projectId, code: roleCode } }, create: { companyId: project.companyId, projectId, scope: 'PROJECT', code: roleCode, name: input.name, createdById: actorId }, update: { name: input.name, isActive: true, deletedAt: null } });
    await this.db.$transaction(async tx => {
      await tx.rolePermission.deleteMany({ where: { roleId: role.id, scope: 'PROJECT' } });
      if (definitions.length) await tx.rolePermission.createMany({ data: definitions.map(permission => ({ roleId: role.id, permissionId: permission.id, scope: 'PROJECT' })) });
      await tx.projectRoleAssignment.upsert({ where: { projectMemberId_roleId: { projectMemberId: member.id, roleId: role.id } }, create: { projectMemberId: member.id, projectId, companyId: project.companyId, roleId: role.id, scope: 'PROJECT', assignedById: actorId }, update: { assignedById: actorId, expiresAt: null } });
    });
    return { companyMemberId: companyMember.id, projectMemberId: member.id, userId: user.id, phone, phoneVerified: Boolean(user.phoneVerifiedAt), role: { id: role.id, code: role.code, name: role.name }, permissions: input.permissionCodes };
  }

  async revokeProjectAccess(actorId: string, projectId: string, userId: string, roleId: string) {
    await this.authorization.requireProjectPermission(actorId, projectId, 'project.members.manage');
    const [member, role] = await Promise.all([
      this.db.projectMember.findUnique({ where: { userId_projectId: { userId, projectId } }, select: { id: true } }),
      this.db.role.findFirst({ where: { id: roleId, projectId, scope: 'PROJECT' }, select: { id: true, isProtected: true } }),
    ]);
    if (!member || !role) throw new NotFoundException('PROJECT_ROLE_ASSIGNMENT_NOT_FOUND');
    if (role.isProtected) throw new ConflictException('PROTECTED_ROLE_CANNOT_BE_REVOKED');
    const result = await this.db.projectRoleAssignment.deleteMany({ where: { projectMemberId: member.id, roleId } });
    if (!result.count) throw new NotFoundException('PROJECT_ROLE_ASSIGNMENT_NOT_FOUND');
    return { projectMemberId: member.id, roleId, revoked: true };
  }

  async removeProjectMember(actorId: string, projectId: string, userId: string) {
    await this.authorization.requireProjectPermission(actorId, projectId, 'project.members.manage');
    const member = await this.db.projectMember.findUnique({ where: { userId_projectId: { userId, projectId } }, select: { id: true, companyId: true, roles: { select: { role: { select: { isProtected: true } } } } } });
    if (!member) throw new NotFoundException('PROJECT_MEMBER_NOT_FOUND');
    if (member.roles.some(assignment => assignment.role.isProtected)) throw new ConflictException('PROTECTED_MEMBER_CANNOT_BE_REMOVED');
    await this.db.$transaction(async tx => {
      await tx.projectMember.update({ where: { id: member.id }, data: { isActive: false } });
      await tx.userSession.updateMany({
        where: { userId, activeProjectId: projectId, revokedAt: null },
        data: { activeProjectId: null },
      });
      await tx.auditLog.create({
        data: {
          actorId,
          action: 'project.member.removed',
          resourceType: 'ProjectMember',
          resourceId: member.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          oldValues: { companyId: member.companyId, projectId, userId, isActive: true },
          newValues: { companyId: member.companyId, projectId, userId, isActive: false },
        },
      });
    });
    return { projectMemberId: member.id, removed: true };
  }

  private normalizePhone(value: unknown) {
    if (typeof value !== 'string') throw new BadRequestException('INVALID_MEMBER_PHONE');
    const phone = value.trim();
    if (/^09\d{9}$/.test(phone)) return `+98${phone.slice(1)}`;
    if (/^\+989\d{9}$/.test(phone)) return phone;
    if (/^989\d{9}$/.test(phone)) return `+${phone}`;
    throw new BadRequestException('INVALID_MEMBER_PHONE');
  }

  private isUniqueViolation(error: unknown) { return typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002'; }
}
