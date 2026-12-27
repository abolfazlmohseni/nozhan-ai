import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { AccessManagementService } from './access-management.service.js';

describe('AccessManagementService delegation', () => {
  it('rejects a company permission the acting user does not hold', async () => {
    const db = { permission: { findMany: vi.fn().mockResolvedValue([{ id: 'permission-1', code: 'projects.manage' }]) } };
    const authorization = {
      requireCompanyPermission: vi.fn().mockResolvedValue(undefined),
      getCompanyPermissionCodes: vi.fn().mockResolvedValue(['company.members.manage', 'projects.read']),
    };
    const service = new AccessManagementService(db as never, authorization as never);
    await expect(service.grantCompanyAccess('actor-1', 'company-1', {
      phone: '09123456789', code: 'manager', name: 'Manager', permissionCodes: ['projects.manage'],
    })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('revokes only the removed company context and records an audit log without affecting other companies', async () => {
    const projectMemberUpdateMany = vi.fn().mockResolvedValue({ count: 1 });
    const companyMemberUpdate = vi.fn().mockResolvedValue({});
    const userSessionUpdateMany = vi.fn().mockResolvedValue({ count: 1 });
    const auditLogCreate = vi.fn().mockResolvedValue({});
    const tx = {
      projectMember: { updateMany: projectMemberUpdateMany },
      companyMember: { update: companyMemberUpdate },
      userSession: { updateMany: userSessionUpdateMany },
      auditLog: { create: auditLogCreate },
    };
    const db = {
      companyMember: {
        findUnique: vi.fn().mockResolvedValue({ id: 'cm-1', roles: [{ role: { isProtected: false } }] }),
      },
      $transaction: vi.fn(async (cb: (t: typeof tx) => unknown) => cb(tx)),
    };
    const authorization = { requireCompanyPermission: vi.fn().mockResolvedValue(undefined) };

    const service = new AccessManagementService(db as never, authorization as never);
    const result = await service.removeCompanyMember('owner-1', 'company-a', 'user-2');

    expect(result).toEqual({ companyMemberId: 'cm-1', removed: true });
    expect(userSessionUpdateMany).toHaveBeenCalledWith({
      where: { userId: 'user-2', activeCompanyId: 'company-a', revokedAt: null },
      data: { activeCompanyId: null, activeProjectId: null },
    });
    expect(companyMemberUpdate).toHaveBeenCalledWith({
      where: { id: 'cm-1' },
      data: { isActive: false, authzVersion: { increment: 1 } },
    });
    expect(auditLogCreate).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ action: 'company.member.removed' }),
    }));
  });
});
