import { ForbiddenException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { AuthorizationService } from './authorization.service.js';

describe('AuthorizationService scoped access', () => {
  it('grants only company permissions from the selected company membership', async () => {
    const db = { companyMember: { findFirst: vi.fn().mockResolvedValue({ roles: [{ role: { isActive: true, deletedAt: null, permissions: [{ permission: { code: 'projects.read' } }] } }] }) } };
    const service = new AuthorizationService(db as never);
    await expect(service.requireCompanyPermission('user-1', 'company-1', 'projects.read')).resolves.toBeUndefined();
    expect(db.companyMember.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ userId: 'user-1', companyId: 'company-1' }) }));
  });

  it('does not imply billing or contract access from company project management', async () => {
    const db = {
      project: { findFirst: vi.fn().mockResolvedValue({ companyId: 'company-1' }) },
      companyMember: { findFirst: vi.fn().mockResolvedValue({ roles: [{ role: { isActive: true, deletedAt: null, permissions: [{ permission: { code: 'projects.manage' } }] } }] }) },
      projectMember: { findFirst: vi.fn().mockResolvedValue(null) },
    };
    const service = new AuthorizationService(db as never);
    const permissions = await service.getProjectPermissionCodes('user-1', 'project-1');
    expect(permissions).toContain('projects.manage');
    expect(permissions).not.toContain('project.members.manage');
    expect(permissions).not.toContain('project.billing.read');
    expect(permissions).not.toContain('project.contracts.read');
  });

  it('rejects project permissions outside the selected project roles', async () => {
    const db = {
      project: { findFirst: vi.fn().mockResolvedValue({ companyId: 'company-1' }) },
      companyMember: { findFirst: vi.fn().mockResolvedValue({ roles: [] }) },
      projectMember: { findFirst: vi.fn().mockResolvedValue({ roles: [] }) },
    };
    const service = new AuthorizationService(db as never);
    await expect(service.requireProjectPermission('user-1', 'project-1', 'project.billing.read')).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('maps explicit company-wide section grants to the matching section in its projects', async () => {
    const db = {
      project: { findFirst: vi.fn().mockResolvedValue({ companyId: 'company-1' }) },
      companyMember: { findFirst: vi.fn().mockResolvedValue({ roles: [{ role: { isActive: true, deletedAt: null, permissions: [{ permission: { code: 'company.billing.read' } }] } }] }) },
      projectMember: { findFirst: vi.fn().mockResolvedValue(null) },
    };
    const service = new AuthorizationService(db as never);
    const permissions = await service.getProjectPermissionCodes('user-1', 'project-1');
    expect(permissions).toContain('project.billing.read');
    expect(permissions).not.toContain('project.contracts.read');
  });
});
