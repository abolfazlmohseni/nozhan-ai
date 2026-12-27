import type { Prisma } from '../../src/generated/prisma/client.js';
import { createInitialAdminRole, ADMIN_ROLE_CODE } from './roles.seed.js';

export async function bootstrapAdmin(tx: Prisma.TransactionClient, phone: string) {
  if (!/^\+989[0-9]{9}$/.test(phone)) throw new Error('BOOTSTRAP_ADMIN_PHONE must be an Iranian mobile in +989XXXXXXXXX format.');
  // Historical append-only marker prevents re-creating a revoked administrator.
  const marker = await tx.auditLog.findFirst({ where: { action: 'system.bootstrap.admin', source: 'SYSTEM', status: 'SUCCESS' } });
  if (marker) return false;
  if (await tx.staffMember.count() || await tx.role.count({ where: { scope: 'SYSTEM', code: ADMIN_ROLE_CODE } })) {
    throw new Error('Bootstrap is only allowed before any staff or reserved role exists.');
  }
  if (await tx.user.findUnique({ where: { phone } })) throw new Error('Existing account cannot be promoted by bootstrap.');
  const role = await createInitialAdminRole(tx);
  const user = await tx.user.create({ data: { phone } });
  const staff = await tx.staffMember.create({ data: { userId: user.id, employeeCode: 'BOOTSTRAP-001', hiredAt: new Date() } });
  await tx.staffRoleAssignment.create({ data: { staffMemberId: staff.id, roleId: role.id, scope: 'SYSTEM' } });
  await tx.auditLog.create({ data: { action: 'system.bootstrap.admin', resourceType: 'User', resourceId: user.id, source: 'SYSTEM', status: 'SUCCESS' } });
  return true;
}
