import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service.js';
import { SmsProviderSelector } from '../providers/provider-selector.service.js';
@Injectable()
export class SmsSendersService {
  constructor(private readonly db: PrismaService, private readonly selector: SmsProviderSelector) {}
  list() { return this.db.smsSender.findMany({ orderBy: { phoneNumber: 'asc' } }); }
  async sync() {
    const { kind, client } = this.selector.select();
    const items = await client.getSenders();
    if (new Set(items.map(i => i.phoneNumber)).size !== items.length) throw new Error('SMS_DUPLICATE_SENDERS');
    const now = new Date();
    await this.db.$transaction(async tx => {
      for (const item of items) {
        if (!item.phoneNumber.trim() || item.phoneNumber.length > 32) throw new Error('SMS_INVALID_SENDER');
        await tx.smsSender.upsert({
          where: { provider_phoneNumber: { provider: kind, phoneNumber: item.phoneNumber } },
          create: { provider: kind, phoneNumber: item.phoneNumber, title: item.title ?? null, isAvailable: item.isAvailable, syncedAt: now },
          update: { isAvailable: item.isAvailable, syncedAt: now },
        });
      }
    });
    return { count: items.length };
  }
}
