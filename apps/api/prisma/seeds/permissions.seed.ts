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
import { STORAGE_PERMISSIONS } from '../../src/modules/storage/storage.permissions.js';
import { ACADEMY_PERMISSIONS } from '../../src/modules/academy/academy.permissions.js';
import { AUDIT_PERMISSIONS } from '../../src/modules/audit/audit.permissions.js';
import { AUTHORIZATION_PERMISSIONS } from '../../src/modules/authorization/authorization.permissions.js';

// Add each module's permission catalogue here as it is implemented.
export async function seedPermissions(tx: Prisma.TransactionClient) {
  let created = 0;
  for (const definition of [...SMS_PERMISSIONS, ...PUBLIC_SITE_PERMISSIONS, ...CONTRACTS_PERMISSIONS, ...BILLING_PERMISSIONS, ...CATALOG_PERMISSIONS, ...CRM_PERMISSIONS, ...COMPANIES_PERMISSIONS, ...PROJECTS_PERMISSIONS, ...SITES_PERMISSIONS, ...FORMS_PERMISSIONS, ...STORAGE_PERMISSIONS, ...ACADEMY_PERMISSIONS, ...AUDIT_PERMISSIONS, ...AUTHORIZATION_PERMISSIONS]) {
    const existing = await tx.permission.findUnique({ where: { code: definition.code } });
    if (existing) {
      if (existing.scope !== definition.scope || existing.audience !== definition.audience || existing.moduleKey !== definition.moduleKey || existing.isSensitive !== definition.isSensitive || existing.isDelegable !== definition.isDelegable) {
        throw new Error(`Permission policy mismatch: ${definition.code}`);
      }
      const nextDesc = 'description' in definition ? definition.description : existing.description;
      if (existing.name !== definition.name || existing.description !== nextDesc) {
        await tx.permission.update({
          where: { code: definition.code },
          data: { name: definition.name, description: nextDesc },
        });
      }
      continue; // Preserve disabled/deleted permissions while syncing localized labels.
    }
    await tx.permission.create({ data: { ...definition } });
    created++;
  }
  return created;
}
