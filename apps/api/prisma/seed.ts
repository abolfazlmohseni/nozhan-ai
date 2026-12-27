import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { runSeeds } from './seeds/index.js';

async function main(): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is missing.');
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length === 1 && args[0] !== '--bootstrap-admin')) throw new Error('Unsupported seed argument.');
  const bootstrap = args[0] === '--bootstrap-admin';
  const phone = bootstrap ? process.env.BOOTSTRAP_ADMIN_PHONE : undefined;
  if (bootstrap && (!phone || !/^\+989[0-9]{9}$/.test(phone))) throw new Error('Valid BOOTSTRAP_ADMIN_PHONE required.');
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  try {
    const result = await runSeeds(prisma, phone);
    console.log('Seed completed:', result);
  } finally {
    await prisma.$disconnect();
  }
}

void main().catch(() => {
  // Never print connection strings, phone numbers or raw database errors.
  console.error('Seed failed. Check database connectivity, migrations and bootstrap prerequisites.');
  process.exitCode = 1;
});
