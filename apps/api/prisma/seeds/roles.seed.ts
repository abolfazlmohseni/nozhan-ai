import type { Prisma } from '../../src/generated/prisma/client.js';
import { SMS_PERMISSIONS } from '../../src/modules/sms/sms.permissions.js';
import { PUBLIC_SITE_PERMISSIONS } from '../../src/modules/public-site/public-site.permissions.js';
import { CONTRACTS_PERMISSIONS } from '../../src/modules/contracts/contracts.permissions.js';
import { BILLING_PERMISSIONS } from '../../src/modules/billing/billing.permissions.js';
import { CATALOG_PERMISSIONS } from '../../src/modules/catalog/catalog.permissions.js';
import { CRM_PERMISSIONS } from '../../src/modules/crm/crm.permissions.js';
import { COMPANIES_PERMISSIONS } from '../../src/modules/companies/companies.permissions.js';
import { PROJECTS_PERMISSIONS } from '../../src/modules/projects/projects.permissions.js';
import { SITES_PERMISSIONS } from '../../src/modules/sites/sites.permissions.js';
import { FORMS_PERMISSIONS } from '../../src/modules/forms/forms.permissions.js';
import { AUTHORIZATION_PERMISSIONS } from '../../src/modules/authorization/authorization.permissions.js';

export const ADMIN_ROLE_CODE = 'SYSTEM_ADMIN';

export async function createInitialAdminRole(tx: Prisma.TransactionClient) {
  const existing = await tx.role.findFirst({ where: { scope: 'SYSTEM', code: ADMIN_ROLE_CODE } });
  if (existing) throw new Error('Reserved administrator role already exists; bootstrap refused.');
  const role = await tx.role.create({ data: {
    code: ADMIN_ROLE_CODE, name: 'System administrator', scope: 'SYSTEM',
    isProtected: true, isDefault: false,
  } });
  const adminPermissionCodes = [...SMS_PERMISSIONS, ...PUBLIC_SITE_PERMISSIONS, ...CONTRACTS_PERMISSIONS, ...BILLING_PERMISSIONS, ...CATALOG_PERMISSIONS, ...CRM_PERMISSIONS, ...COMPANIES_PERMISSIONS, ...PROJECTS_PERMISSIONS, ...SITES_PERMISSIONS, ...FORMS_PERMISSIONS, ...AUTHORIZATION_PERMISSIONS].filter(permission => permission.audience === 'ADMIN').map(permission => permission.code);
  const permissions = await tx.permission.findMany({ where: {
    code: { in: adminPermissionCodes }, scope: 'SYSTEM', isActive: true, deletedAt: null,
  } });
  if (permissions.length !== adminPermissionCodes.length) throw new Error('Initial permission catalogue is incomplete or disabled.');
  await tx.rolePermission.createMany({ data: permissions.map(p => ({ roleId: role.id, permissionId: p.id, scope: 'SYSTEM' })) });
  return role;
}
