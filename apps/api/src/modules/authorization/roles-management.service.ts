import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditSource, AuditStatus } from '../../generated/prisma/enums.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuthorizationService } from './authorization.service.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ROLE_CODE_RE = /^[a-z][a-z0-9-]{1,79}$/;

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new BadRequestException('INVALID_REQUEST_BODY');
  }
  return value as Record<string, unknown>;
}

function parsePermissionCodes(value: unknown): string[] {
  if (!Array.isArray(value) || value.length > 150 || !value.every(code => typeof code === 'string' && code.trim().length > 0)) {
    throw new BadRequestException('INVALID_PERMISSION_CODES');
  }
  const unique = [...new Set(value.map(c => c.trim()))];
  if (unique.length !== value.length) throw new BadRequestException('DUPLICATE_PERMISSION_CODES');
  return unique;
}

function normalizeIranPhone(raw: unknown): string {
  if (typeof raw !== 'string') throw new BadRequestException('INVALID_PHONE');
  const trimmed = raw.trim().replace(/[\s-]/g, '');
  let normalized = trimmed;
  if (normalized.startsWith('+98')) normalized = `0${normalized.slice(3)}`;
  else if (normalized.startsWith('0098')) normalized = `0${normalized.slice(4)}`;
  else if (normalized.startsWith('98') && normalized.length === 12) normalized = `0${normalized.slice(2)}`;
  if (!/^09\d{9}$/.test(normalized)) throw new BadRequestException('INVALID_PHONE');
  return normalized;
}

@Injectable()
export class RolesManagementService {
  constructor(
    private readonly db: PrismaService,
    private readonly authorization: AuthorizationService,
  ) {}

  // =========================================================================
  // 1. Admin Reusable System Roles CRUD (/admin/roles)
  // =========================================================================

  async listAdminRoles(actorId: string) {
    await this.authorization.requireSystemPermission(actorId, 'admin.roles.manage');
    const roles = await this.db.role.findMany({
      where: { scope: 'SYSTEM', companyId: null, projectId: null, deletedAt: null },
      orderBy: [{ isProtected: 'desc' }, { createdAt: 'asc' }],
      include: {
        permissions: { include: { permission: { select: { id: true, code: true, name: true, moduleKey: true } } } },
        _count: { select: { staffAssignments: true } },
      },
    });
    return roles.map(r => ({
      id: r.id,
      code: r.code,
      name: r.name,
      description: r.description,
      scope: r.scope,
      isProtected: r.isProtected,
      isActive: r.isActive,
      assignedStaffCount: r._count.staffAssignments,
      permissions: r.permissions.map(p => p.permission),
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    }));
  }

  async createAdminRole(actorId: string, raw: unknown, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'admin.roles.manage');
    const body = asRecord(raw);
    if (typeof body.code !== 'string' || !ROLE_CODE_RE.test(body.code)) throw new BadRequestException('INVALID_ROLE_CODE');
    if (typeof body.name !== 'string' || !body.name.trim() || body.name.length > 100) throw new BadRequestException('INVALID_ROLE_NAME');
    const description = typeof body.description === 'string' && body.description.trim() ? body.description.trim().slice(0, 500) : null;
    const permissionCodes = parsePermissionCodes(body.permissionCodes);

    const permissions = await this.validateAdminDelegablePermissions(actorId, permissionCodes);

    return this.db.$transaction(async tx => {
      const existing = await tx.role.findFirst({
        where: { scope: 'SYSTEM', companyId: null, projectId: null, code: body.code as string, deletedAt: null },
        select: { id: true },
      });
      if (existing) throw new ConflictException('ROLE_CODE_EXISTS');

      const role = await tx.role.create({
        data: {
          scope: 'SYSTEM',
          code: body.code as string,
          name: (body.name as string).trim(),
          description,
          isProtected: false,
          isActive: true,
          createdById: actorId,
        },
      });

      if (permissions.length > 0) {
        await tx.rolePermission.createMany({
          data: permissions.map(p => ({ roleId: role.id, permissionId: p.id, scope: 'SYSTEM' })),
        });
      }

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'admin.role.created',
          resourceType: 'Role',
          resourceId: role.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { code: role.code, name: role.name, permissionCodes },
        },
      });

      return { ...role, permissions };
    });
  }

  async updateAdminRole(actorId: string, roleId: string, raw: unknown, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'admin.roles.manage');
    const body = asRecord(raw);

    const role = await this.db.role.findFirst({
      where: { id: roleId, scope: 'SYSTEM', companyId: null, projectId: null, deletedAt: null },
    });
    if (!role) throw new NotFoundException('ROLE_NOT_FOUND');
    if (role.isProtected) throw new ForbiddenException('PROTECTED_ROLE_CANNOT_BE_MODIFIED');

    const name = body.name !== undefined
      ? typeof body.name === 'string' && body.name.trim() && body.name.length <= 100
        ? body.name.trim()
        : (() => { throw new BadRequestException('INVALID_ROLE_NAME'); })()
      : undefined;
    const description = body.description !== undefined
      ? typeof body.description === 'string' && body.description.trim()
        ? body.description.trim().slice(0, 500)
        : null
      : undefined;
    const permissionCodes = body.permissionCodes !== undefined ? parsePermissionCodes(body.permissionCodes) : undefined;
    const permissions = permissionCodes !== undefined
      ? await this.validateAdminDelegablePermissions(actorId, permissionCodes)
      : undefined;

    return this.db.$transaction(async tx => {
      const updated = await tx.role.update({
        where: { id: roleId },
        data: {
          ...(name !== undefined ? { name } : {}),
          ...(description !== undefined ? { description } : {}),
        },
      });

      if (permissions !== undefined) {
        await tx.rolePermission.deleteMany({ where: { roleId, scope: 'SYSTEM' } });
        if (permissions.length > 0) {
          await tx.rolePermission.createMany({
            data: permissions.map(p => ({ roleId, permissionId: p.id, scope: 'SYSTEM' })),
          });
        }
      }

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'admin.role.updated',
          resourceType: 'Role',
          resourceId: roleId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { name: updated.name, permissionCodes },
        },
      });

      const currentPerms = await tx.rolePermission.findMany({
        where: { roleId },
        include: { permission: { select: { id: true, code: true, name: true, moduleKey: true } } },
      });
      return { ...updated, permissions: currentPerms.map(p => p.permission) };
    });
  }

  async deleteAdminRole(actorId: string, roleId: string, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'admin.roles.manage');
    const role = await this.db.role.findFirst({
      where: { id: roleId, scope: 'SYSTEM', companyId: null, projectId: null, deletedAt: null },
    });
    if (!role) throw new NotFoundException('ROLE_NOT_FOUND');
    if (role.isProtected) throw new ForbiddenException('PROTECTED_ROLE_CANNOT_BE_DELETED');

    await this.db.$transaction(async tx => {
      await tx.staffRoleAssignment.deleteMany({ where: { roleId } });
      await tx.role.update({ where: { id: roleId }, data: { isActive: false, deletedAt: new Date() } });
      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'admin.role.deleted',
          resourceType: 'Role',
          resourceId: roleId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
        },
      });
    });

    return { id: roleId, deleted: true };
  }

  async assignAdminRoleToStaff(actorId: string, roleId: string, raw: unknown, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'admin.roles.manage');
    const body = asRecord(raw);
    if (typeof body.staffMemberId !== 'string' || !UUID_RE.test(body.staffMemberId)) {
      throw new BadRequestException('INVALID_STAFF_MEMBER_ID');
    }
    const staffMemberId = body.staffMemberId;

    const role = await this.db.role.findFirst({
      where: { id: roleId, scope: 'SYSTEM', companyId: null, projectId: null, isActive: true, deletedAt: null },
    });
    if (!role) throw new NotFoundException('ROLE_NOT_FOUND');

    const staff = await this.db.staffMember.findFirst({
      where: { id: staffMemberId, isActive: true, deletedAt: null },
      select: { id: true },
    });
    if (!staff) throw new NotFoundException('ACTIVE_STAFF_MEMBER_NOT_FOUND');

    await this.db.$transaction(async tx => {
      await tx.staffRoleAssignment.upsert({
        where: { staffMemberId_roleId: { staffMemberId, roleId } },
        create: { staffMemberId, roleId, scope: 'SYSTEM', assignedById: actorId },
        update: { assignedById: actorId, expiresAt: null },
      });
      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'admin.role.assigned_to_staff',
          resourceType: 'Role',
          resourceId: roleId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { staffMemberId, roleCode: role.code },
        },
      });
    });

    return { roleId, staffMemberId, assigned: true };
  }

  async revokeAdminRoleFromStaff(actorId: string, roleId: string, staffMemberId: string, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'admin.roles.manage');
    const res = await this.db.staffRoleAssignment.deleteMany({ where: { roleId, staffMemberId } });
    if (!res.count) throw new NotFoundException('STAFF_ROLE_ASSIGNMENT_NOT_FOUND');

    await this.db.auditLog.create({
      data: {
        actorId,
        requestId: requestId ?? null,
        action: 'admin.role.revoked_from_staff',
        resourceType: 'Role',
        resourceId: roleId,
        source: AuditSource.API,
        status: AuditStatus.SUCCESS,
        newValues: { staffMemberId },
      },
    });
    return { roleId, staffMemberId, revoked: true };
  }

  // =========================================================================
  // 2. Customer Company Reusable Roles CRUD (/companies/:companyId/roles)
  // =========================================================================

  async listCompanyRoles(actorId: string, companyId: string) {
    await this.authorization.requireCompanyPermission(actorId, companyId, 'company.members.read');
    const roles = await this.db.role.findMany({
      where: { companyId, scope: 'COMPANY', deletedAt: null },
      orderBy: [{ isProtected: 'desc' }, { createdAt: 'asc' }],
      include: {
        permissions: { include: { permission: { select: { id: true, code: true, name: true, moduleKey: true } } } },
        _count: { select: { companyAssignments: true } },
      },
    });
    return roles.map(r => ({
      id: r.id,
      code: r.code,
      name: r.name,
      description: r.description,
      scope: r.scope,
      isProtected: r.isProtected,
      isActive: r.isActive,
      assignedMemberCount: r._count.companyAssignments,
      permissions: r.permissions.map(p => p.permission),
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    }));
  }

  async createCompanyRole(actorId: string, companyId: string, raw: unknown, requestId?: string) {
    await this.authorization.requireCompanyPermission(actorId, companyId, 'company.members.manage');
    const body = asRecord(raw);
    if (typeof body.code !== 'string' || !ROLE_CODE_RE.test(body.code)) throw new BadRequestException('INVALID_ROLE_CODE');
    if (typeof body.name !== 'string' || !body.name.trim() || body.name.length > 100) throw new BadRequestException('INVALID_ROLE_NAME');
    const description = typeof body.description === 'string' && body.description.trim() ? body.description.trim().slice(0, 500) : null;
    const permissionCodes = parsePermissionCodes(body.permissionCodes);

    const permissions = await this.validateCompanyDelegablePermissions(actorId, companyId, permissionCodes);

    return this.db.$transaction(async tx => {
      const existing = await tx.role.findFirst({
        where: { companyId, scope: 'COMPANY', code: body.code as string, deletedAt: null },
        select: { id: true },
      });
      if (existing) throw new ConflictException('ROLE_CODE_EXISTS');

      const role = await tx.role.create({
        data: {
          companyId,
          scope: 'COMPANY',
          code: body.code as string,
          name: (body.name as string).trim(),
          description,
          isProtected: false,
          isActive: true,
          createdById: actorId,
        },
      });

      if (permissions.length > 0) {
        await tx.rolePermission.createMany({
          data: permissions.map(p => ({ roleId: role.id, permissionId: p.id, scope: 'COMPANY' })),
        });
      }

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'company.role.created',
          resourceType: 'Role',
          resourceId: role.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { companyId, code: role.code, name: role.name, permissionCodes },
        },
      });

      return { ...role, permissions };
    });
  }

  async updateCompanyRole(actorId: string, companyId: string, roleId: string, raw: unknown, requestId?: string) {
    await this.authorization.requireCompanyPermission(actorId, companyId, 'company.members.manage');
    const body = asRecord(raw);

    const role = await this.db.role.findFirst({
      where: { id: roleId, companyId, scope: 'COMPANY', deletedAt: null },
    });
    if (!role) throw new NotFoundException('ROLE_NOT_FOUND');
    if (role.isProtected) throw new ForbiddenException('PROTECTED_ROLE_CANNOT_BE_MODIFIED');

    const name = body.name !== undefined
      ? typeof body.name === 'string' && body.name.trim() && body.name.length <= 100
        ? body.name.trim()
        : (() => { throw new BadRequestException('INVALID_ROLE_NAME'); })()
      : undefined;
    const description = body.description !== undefined
      ? typeof body.description === 'string' && body.description.trim()
        ? body.description.trim().slice(0, 500)
        : null
      : undefined;
    const permissionCodes = body.permissionCodes !== undefined ? parsePermissionCodes(body.permissionCodes) : undefined;
    const permissions = permissionCodes !== undefined
      ? await this.validateCompanyDelegablePermissions(actorId, companyId, permissionCodes)
      : undefined;

    return this.db.$transaction(async tx => {
      const updated = await tx.role.update({
        where: { id: roleId },
        data: {
          ...(name !== undefined ? { name } : {}),
          ...(description !== undefined ? { description } : {}),
        },
      });

      if (permissions !== undefined) {
        await tx.rolePermission.deleteMany({ where: { roleId, scope: 'COMPANY' } });
        if (permissions.length > 0) {
          await tx.rolePermission.createMany({
            data: permissions.map(p => ({ roleId, permissionId: p.id, scope: 'COMPANY' })),
          });
        }
        // Bump authzVersion for members holding this role
        const holders = await tx.companyRoleAssignment.findMany({ where: { roleId }, select: { companyMemberId: true } });
        if (holders.length > 0) {
          await tx.companyMember.updateMany({
            where: { id: { in: holders.map(h => h.companyMemberId) } },
            data: { authzVersion: { increment: 1 } },
          });
        }
      }

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'company.role.updated',
          resourceType: 'Role',
          resourceId: roleId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { companyId, name: updated.name, permissionCodes },
        },
      });

      const currentPerms = await tx.rolePermission.findMany({
        where: { roleId },
        include: { permission: { select: { id: true, code: true, name: true, moduleKey: true } } },
      });
      return { ...updated, permissions: currentPerms.map(p => p.permission) };
    });
  }

  async deleteCompanyRole(actorId: string, companyId: string, roleId: string, requestId?: string) {
    await this.authorization.requireCompanyPermission(actorId, companyId, 'company.members.manage');
    const role = await this.db.role.findFirst({
      where: { id: roleId, companyId, scope: 'COMPANY', deletedAt: null },
    });
    if (!role) throw new NotFoundException('ROLE_NOT_FOUND');
    if (role.isProtected) throw new ForbiddenException('PROTECTED_ROLE_CANNOT_BE_DELETED');

    await this.db.$transaction(async tx => {
      await tx.companyRoleAssignment.deleteMany({ where: { roleId, companyId } });
      await tx.role.update({ where: { id: roleId }, data: { isActive: false, deletedAt: new Date() } });
      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'company.role.deleted',
          resourceType: 'Role',
          resourceId: roleId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { companyId },
        },
      });
    });

    return { id: roleId, deleted: true };
  }

  async assignCompanyRoleToMember(actorId: string, companyId: string, roleId: string, raw: unknown, requestId?: string) {
    await this.authorization.requireCompanyPermission(actorId, companyId, 'company.members.manage');
    const body = asRecord(raw);

    const role = await this.db.role.findFirst({
      where: { id: roleId, companyId, scope: 'COMPANY', isActive: true, deletedAt: null },
      include: { permissions: { include: { permission: { select: { code: true } } } } },
    });
    if (!role) throw new NotFoundException('ROLE_NOT_FOUND');
    if (role.isProtected) throw new ForbiddenException('PROTECTED_ROLE_ASSIGNMENT_RESTRICTED');

    // Ensure caller holds all permissions inside this role
    const rolePermCodes = role.permissions.map(p => p.permission.code);
    await this.validateCompanyDelegablePermissions(actorId, companyId, rolePermCodes);

    let userId: string;
    if (typeof body.userId === 'string' && UUID_RE.test(body.userId)) {
      const u = await this.db.user.findUnique({ where: { id: body.userId }, select: { id: true } });
      if (!u) throw new NotFoundException('USER_NOT_FOUND');
      userId = u.id;
    } else if (body.phone !== undefined) {
      const phone = normalizeIranPhone(body.phone);
      const u = await this.db.user.upsert({ where: { phone }, create: { phone }, update: {}, select: { id: true } });
      userId = u.id;
    } else {
      throw new BadRequestException('USER_ID_OR_PHONE_REQUIRED');
    }

    return this.db.$transaction(async tx => {
      const member = await tx.companyMember.upsert({
        where: { userId_companyId: { userId, companyId } },
        create: { userId, companyId },
        update: { isActive: true, authzVersion: { increment: 1 } },
      });

      await tx.companyRoleAssignment.upsert({
        where: { companyMemberId_roleId: { companyMemberId: member.id, roleId } },
        create: { companyMemberId: member.id, companyId, roleId, scope: 'COMPANY', assignedById: actorId },
        update: { assignedById: actorId, expiresAt: null },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'company.role.assigned_to_member',
          resourceType: 'Role',
          resourceId: roleId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { companyId, userId, companyMemberId: member.id, roleCode: role.code },
        },
      });

      return { companyId, roleId, userId, companyMemberId: member.id, assigned: true };
    });
  }

  // =========================================================================
  // Helpers
  // =========================================================================

  private async validateAdminDelegablePermissions(actorId: string, permissionCodes: string[]) {
    const actorPermissions = await this.authorization.getSystemPermissionCodes(actorId);
    const isRoot = await this.authorization.isSystemAdministrator(actorId);
    const permissions = await this.db.permission.findMany({
      where: { code: { in: permissionCodes }, scope: 'SYSTEM', audience: 'ADMIN', isActive: true, deletedAt: null },
      select: { id: true, code: true, name: true, moduleKey: true, isDelegable: true },
    });
    if (
      permissions.length !== permissionCodes.length ||
      permissions.some(p => p.code === 'admin.roles.manage' || (!isRoot && (!p.isDelegable || !actorPermissions.includes(p.code))))
    ) {
      throw new BadRequestException('ADMIN_PERMISSION_DELEGATION_DENIED');
    }
    return permissions;
  }

  private async validateCompanyDelegablePermissions(actorId: string, companyId: string, permissionCodes: string[]) {
    if (permissionCodes.length === 0) return [];
    const allowed = await this.authorization.getCompanyPermissionCodes(actorId, companyId);
    const permissions = await this.db.permission.findMany({
      where: { code: { in: permissionCodes }, scope: 'COMPANY', audience: 'CUSTOMER', isActive: true, isDelegable: true, deletedAt: null },
      select: { id: true, code: true, name: true, moduleKey: true },
    });
    if (permissions.length !== permissionCodes.length || permissionCodes.some(code => !allowed.includes(code))) {
      throw new BadRequestException('PERMISSION_DELEGATION_EXCEEDS_ACTOR_ACCESS');
    }
    return permissions;
  }
}
