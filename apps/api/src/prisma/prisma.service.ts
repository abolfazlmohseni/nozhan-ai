import {
  Injectable,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';
import { PrismaClient } from '../generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor(configService: ConfigService) {
    const connectionString =
      configService.getOrThrow<string>('database.url');
    const max = configService.get<number>('DB_POOL_MAX') ?? 10;
    const idleTimeoutMillis = configService.get<number>('DB_POOL_IDLE_TIMEOUT_MS') ?? 30_000;
    const connectionTimeoutMillis = configService.get<number>('DB_POOL_CONNECTION_TIMEOUT_MS') ?? 5_000;

    const adapter = new PrismaPg({
      connectionString,
      max,
      idleTimeoutMillis,
      connectionTimeoutMillis,
    });

    super({ adapter });
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.$connect();
    } catch {
      console.warn('[AI Studio] Database not connected — mock/offline mode');
    }
  }

  async onModuleDestroy(): Promise<void> {
    try {
      await this.$disconnect();
    } catch {
      // ignore disconnect errors when DB was never connected
    }
  }
}
