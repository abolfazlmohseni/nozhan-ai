import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { RolesManagementService } from './roles-management.service.js';

describe('RolesManagementService (Admin & Company Reusable Roles)', () => {
  it('blocks non-root admin from delegating permissions they do not hold or admin.roles.manage', async () => {
    const db = {
      permission: {
        findMany: vi.fn().mockResolvedValue([
          { id: 'p-1', code: 'admin.roles.manage', name: 'Manage roles', moduleKey: 'admin', isDelegable: false },
        ]),
      },
    };
    const authz = {
      requireSystemPermission: vi.fn().mockResolvedValue(undefined),
      getSystemPermissionCodes: vi.fn().mockResolvedValue(['catalog.manage']),
      isSystemAdministrator: vi.fn().mockResolvedValue(false),
    };
    const service = new RolesManagementService(db as never, authz as never);

    await expect(
      service.createAdminRole('admin-1', {
        code: 'super-clone',
        name: 'Super Clone',
        permissionCodes: ['admin.roles.manage'],
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('prevents modifying or deleting protected roles (company-owner / system-admin)', async () => {
    const db = {
      role: {
        findFirst: vi.fn().mockResolvedValue({
          id: 'role-owner',
          code: 'company-owner',
          name: 'Company owner',
          isProtected: true,
        }),
      },
    };
    const authz = {
      requireCompanyPermission: vi.fn().mockResolvedValue(undefined),
      requireSystemPermission: vi.fn().mockResolvedValue(undefined),
    };
    const service = new RolesManagementService(db as never, authz as never);

    await expect(
      service.updateCompanyRole('u-1', 'comp-1', 'role-owner', { name: 'Hacked' }),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      service.deleteCompanyRole('u-1', 'comp-1', 'role-owner'),
    ).rejects.toThrow(ForbiddenException);
  });

  it('creates a reusable company role and enforces delegation boundary', async () => {
    const tx = {
      role: {
        findFirst: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue({ id: 'role-acc', code: 'accountant', name: 'حسابدار شرکت', scope: 'COMPANY' }),
      },
      rolePermission: { createMany: vi.fn().mockResolvedValue({ count: 2 }) },
      auditLog: { create: vi.fn().mockResolvedValue({}) },
    };
    const db = {
      permission: {
        findMany: vi.fn().mockResolvedValue([
          { id: 'p-1', code: 'company.billing.read', name: 'Read billing', moduleKey: 'billing' },
          { id: 'p-2', code: 'company.wallet.pay', name: 'Pay wallet', moduleKey: 'billing' },
        ]),
      },
      $transaction: vi.fn(async (cb: (c: typeof tx) => Promise<unknown>) => cb(tx)),
    };
    const authz = {
      requireCompanyPermission: vi.fn().mockResolvedValue(undefined),
      getCompanyPermissionCodes: vi.fn().mockResolvedValue(['company.billing.read', 'company.wallet.pay', 'company.members.manage']),
    };
    const service = new RolesManagementService(db as never, authz as never);

    const created = await service.createCompanyRole('owner-1', 'comp-1', {
      code: 'accountant',
      name: 'حسابدار شرکت',
      permissionCodes: ['company.billing.read', 'company.wallet.pay'],
    });

    expect(created.code).toBe('accountant');
    expect(created.permissions).toHaveLength(2);
    expect(tx.rolePermission.createMany).toHaveBeenCalledTimes(1);
  });
});
