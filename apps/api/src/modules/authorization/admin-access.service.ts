import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuthorizationService } from './authorization.service.js';

@Injectable()
export class AdminAccessService {
  constructor(private readonly db: PrismaService, private readonly authorization: AuthorizationService) {}

  async getStaffAccess(actorId: string, userId: string) {
    await this.authorization.requireSystemPermission(actorId, 'admin.roles.manage');
    const staff = await this.db.staffMember.findUnique({
      where: { userId },
      select: {
        id: true, isActive: true, deletedAt: true, terminatedAt: true,
        roles: {
          where: { scope: 'SYSTEM' },
          select: { role: { select: {
            id: true, code: true, name: true, isActive: true,
            permissions: { select: { permission: { select: { code: true, name: true } } } },
          } } },
        },
      },
    });
    if (!staff) throw new NotFoundException('STAFF_MEMBER_NOT_FOUND');
    return staff;
  }

  async setStaffAccess(actorId: string, userId: string, raw: unknown) {
    await this.authorization.requireSystemPermission(actorId, 'admin.roles.manage');
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new BadRequestException('INVALID_STAFF_ACCESS');
    const body = raw as Record<string, unknown>;
    if (typeof body.name !== 'string' || !body.name.trim() || body.name.length > 100 || !Array.isArray(body.permissionCodes) || body.permissionCodes.length > 100 || !body.permissionCodes.every(code => typeof code === 'string') || new Set(body.permissionCodes).size !== body.permissionCodes.length) throw new BadRequestException('INVALID_STAFF_ACCESS');
    const staff = await this.db.staffMember.findUnique({ where: { userId }, select: { id: true, isActive: true, deletedAt: true, terminatedAt: true } });
    if (!staff || !staff.isActive || staff.deletedAt || staff.terminatedAt) throw new NotFoundException('ACTIVE_STAFF_MEMBER_NOT_FOUND');
    const actorPermissions = await this.authorization.getSystemPermissionCodes(actorId);
    const isRoot = await this.authorization.isSystemAdministrator(actorId);
    const permissions = await this.db.permission.findMany({ where: { code: { in: body.permissionCodes as string[] }, scope: 'SYSTEM', audience: 'ADMIN', isActive: true, deletedAt: null }, select: { id: true, code: true, isDelegable: true } });
    if (permissions.length !== body.permissionCodes.length || permissions.some(permission => permission.code === 'admin.roles.manage' || (!isRoot && (!permission.isDelegable || !actorPermissions.includes(permission.code))))) throw new BadRequestException('ADMIN_PERMISSION_DELEGATION_DENIED');
    const roleCode = `staff-${userId}`;
    const existingRole = await this.db.role.findFirst({ where: { scope: 'SYSTEM', companyId: null, projectId: null, code: roleCode }, select: { id: true } });
    const role = existingRole
      ? await this.db.role.update({ where: { id: existingRole.id }, data: { name: body.name.trim(), isActive: true, deletedAt: null } })
      : await this.db.role.create({ data: { scope: 'SYSTEM', code: roleCode, name: body.name.trim(), createdById: actorId } });
    await this.db.$transaction(async tx => {
      await tx.rolePermission.deleteMany({ where: { roleId: role.id, scope: 'SYSTEM' } });
      if (permissions.length) await tx.rolePermission.createMany({ data: permissions.map(permission => ({ roleId: role.id, permissionId: permission.id, scope: 'SYSTEM' })) });
      await tx.staffRoleAssignment.upsert({ where: { staffMemberId_roleId: { staffMemberId: staff.id, roleId: role.id } }, create: { staffMemberId: staff.id, roleId: role.id, scope: 'SYSTEM', assignedById: actorId }, update: { assignedById: actorId, expiresAt: null } });
    });
    return { staffMemberId: staff.id, role: { id: role.id, code: role.code, name: role.name }, permissions: body.permissionCodes };
  }
}
