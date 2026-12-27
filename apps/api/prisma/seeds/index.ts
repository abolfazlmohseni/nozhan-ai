import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { seedPermissions } from './permissions.seed.js';
import { bootstrapAdmin } from './admin.seed.js';
import { seedDefaultForms } from './forms.seed.js';
import { seedDefaultStorage } from './storage.seed.js';
import { seedDefaultPaymentMethods } from './payment-methods.seed.js';

export async function runSeeds(prisma: PrismaClient, phone?: string) {
  return prisma.$transaction(async tx => {
    // Serialize concurrent executions of this seed within this database.
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(731914, 1)::text AS locked`;
    const createdPermissions = await seedPermissions(tx);
    const adminCreated = phone === undefined ? false : await bootstrapAdmin(tx, phone);
    const createdForms = await seedDefaultForms(tx);
    const storageSeed = await seedDefaultStorage(tx);
    const createdPaymentMethods = await seedDefaultPaymentMethods(tx);
    return { createdPermissions, adminCreated, createdForms, ...storageSeed, createdPaymentMethods };
  }, { isolationLevel: 'ReadCommitted', timeout: 30000, maxWait: 10000 });
}
