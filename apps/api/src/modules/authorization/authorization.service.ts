import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class AuthorizationService {
  constructor(private readonly db: PrismaService) {}

  async requireSystemPermission(actorId: string, permissionCode: string) {
    const staff = await this.db.staffMember.findUnique({
      where: { userId: actorId },
      select: {
        isActive: true, deletedAt: true, terminatedAt: true,
        roles: {
          where: { scope: 'SYSTEM', AND: [{ OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] }] },
          select: { role: { select: { code: true, isActive: true, deletedAt: true, permissions: { select: { permission: { select: { code: true, isActive: true, deletedAt: true } } } } } } },
        },
      },
    });
    const allowed = staff?.isActive && !staff.deletedAt && !staff.terminatedAt && staff.roles.some(assignment =>
      assignment.role.isActive && !assignment.role.deletedAt && (
        assignment.role.code === 'SYSTEM_ADMIN' || assignment.role.permissions.some(({ permission }) =>
          permission.code === permissionCode && permission.isActive && !permission.deletedAt)));
    if (!allowed) throw new ForbiddenException('SYSTEM_PERMISSION_REQUIRED');
  }

  async getSystemPermissionCodes(actorId: string) {
    const staff = await this.db.staffMember.findUnique({
      where: { userId: actorId },
      select: {
        isActive: true, deletedAt: true, terminatedAt: true,
        roles: {
          where: { scope: 'SYSTEM', AND: [{ OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] }] },
          select: { role: { select: { code: true, isActive: true, deletedAt: true, permissions: { select: { permission: { select: { code: true, isActive: true, deletedAt: true, audience: true, scope: true } } } } } } },
        },
      },
    });
    if (!staff?.isActive || staff.deletedAt || staff.terminatedAt) return [];
    const activeRoles = staff.roles.map(assignment => assignment.role).filter(role => role.isActive && !role.deletedAt);
    if (activeRoles.some(role => role.code === 'SYSTEM_ADMIN')) {
      return this.db.permission.findMany({ where: { audience: 'ADMIN', scope: 'SYSTEM', isActive: true, deletedAt: null }, select: { code: true } }).then(items => items.map(item => item.code));
    }
    return [...new Set(activeRoles.flatMap(role => role.permissions.flatMap(({ permission }) => permission.audience === 'ADMIN' && permission.scope === 'SYSTEM' && permission.isActive && !permission.deletedAt ? [permission.code] : [])))];
  }

  async isSystemAdministrator(actorId: string) {
    const staff = await this.db.staffMember.findUnique({
      where: { userId: actorId },
      select: {
        isActive: true, deletedAt: true, terminatedAt: true,
        roles: { where: { scope: 'SYSTEM', AND: [{ OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] }] }, select: { role: { select: { code: true, isActive: true, deletedAt: true } } } },
      },
    });
    return Boolean(staff?.isActive && !staff.deletedAt && !staff.terminatedAt && staff.roles.some(assignment => assignment.role.code === 'SYSTEM_ADMIN' && assignment.role.isActive && !assignment.role.deletedAt));
  }

  async getCompanyPermissionCodes(actorId: string, companyId: string) {
    const membership = await this.db.companyMember.findFirst({
      where: { userId: actorId, companyId, isActive: true, company: { isActive: true, deletedAt: null } },
      select: {
        roles: {
          where: { scope: 'COMPANY', AND: [{ OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] }] },
          select: { role: { select: {
            isActive: true, deletedAt: true,
            permissions: {
              where: { permission: { is: { audience: 'CUSTOMER', isActive: true, deletedAt: null } } },
              select: { permission: { select: { code: true } } },
            },
          } } },
        },
      },
    });
    return [...new Set((membership?.roles ?? []).flatMap(assignment => assignment.role?.isActive && !assignment.role.deletedAt ? assignment.role.permissions.map(item => item.permission.code) : []))];
  }

  async requireCompanyPermission(actorId: string, companyId: string, permissionCode: string) {
    const codes = await this.getCompanyPermissionCodes(actorId, companyId);
    if (!codes.includes(permissionCode)) throw new ForbiddenException('COMPANY_PERMISSION_REQUIRED');
  }

  async getProjectPermissionCodes(actorId: string, projectId: string) {
    const project = await this.db.project.findFirst({ where: { id: projectId, status: 'ACTIVE', deletedAt: null, company: { isActive: true, deletedAt: null } }, select: { companyId: true } });
    if (!project) return [];
    const companyPermissions = await this.getCompanyPermissionCodes(actorId, project.companyId);
    const membership = await this.db.projectMember.findFirst({
      where: { userId: actorId, projectId, companyId: project.companyId, isActive: true, companyMember: { isActive: true, company: { isActive: true, deletedAt: null } } },
      select: {
        roles: {
          where: { scope: 'PROJECT', AND: [{ OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] }] },
          select: { role: { select: {
            isActive: true, deletedAt: true,
            permissions: {
              where: { permission: { is: { audience: 'CUSTOMER', isActive: true, deletedAt: null } } },
              select: { permission: { select: { code: true } } },
            },
          } } },
        },
      },
    });
    const projectPermissions = (membership?.roles ?? []).flatMap(assignment => assignment.role?.isActive && !assignment.role.deletedAt ? assignment.role.permissions.map(item => item.permission.code) : []);
    const companySectionAccess = [
      ...(companyPermissions.includes('projects.read') ? ['project.read'] : []),
      ...(companyPermissions.includes('projects.members.manage') ? ['project.members.manage'] : []),
      ...(companyPermissions.includes('company.contracts.read') ? ['project.contracts.read'] : []),
      ...(companyPermissions.includes('company.contracts.manage') ? ['project.contracts.manage'] : []),
      ...(companyPermissions.includes('company.billing.read') ? ['project.billing.read'] : []),
      ...(companyPermissions.includes('sites.read') ? ['project.sites.read'] : []),
      ...(companyPermissions.includes('sites.manage') ? ['project.sites.manage'] : []),
      ...(companyPermissions.includes('company.forms.read') ? ['project.forms.read'] : []),
      ...(companyPermissions.includes('company.forms.submit') ? ['project.forms.submit'] : []),
    ];
    return [...new Set([...companyPermissions, ...projectPermissions, ...companySectionAccess])];
  }

  async requireProjectPermission(actorId: string, projectId: string, permissionCode: string) {
    const codes = await this.getProjectPermissionCodes(actorId, projectId);
    if (!codes.includes(permissionCode)) throw new ForbiddenException('PROJECT_PERMISSION_REQUIRED');
  }
}
