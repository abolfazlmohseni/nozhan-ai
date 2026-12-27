import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service.js';
import { SmsProviderSelector } from '../providers/provider-selector.service.js';
@Injectable()
export class SmsPatternsService {
  constructor(private readonly db: PrismaService, private readonly selector: SmsProviderSelector) {}
  list() { return this.db.smsPattern.findMany({ include: { variables: true }, orderBy: { patternCode: 'asc' } }); }
  async sync() {
    const { kind, client } = this.selector.select();
    const items = await client.getPatterns();
    if (new Set(items.map(i => i.patternCode)).size !== items.length) throw new Error('SMS_DUPLICATE_PATTERNS');
    const now = new Date();
    await this.db.$transaction(async tx => {
      for (const item of items) {
        const fields = { content: item.content, status: item.status, providerStatus: item.providerStatus ?? null, isAvailable: true, syncedAt: now };
        const pattern = await tx.smsPattern.upsert({
          where: { provider_patternCode: { provider: kind, patternCode: item.patternCode } },
          create: { provider: kind, patternCode: item.patternCode, title: item.title ?? null, ...fields },
          update: fields,
        });
        const old = await tx.smsPatternVariable.findMany({ where: { patternId: pattern.id } });
        const signature = (v: { name: string; dataType?: string | null; maxLength?: number | null; isRequired: boolean }) => JSON.stringify([v.name, v.dataType ?? null, v.maxLength ?? null, v.isRequired]);
        const changed = JSON.stringify(old.map(signature).sort()) !== JSON.stringify(item.variables.map(signature).sort());
        if (changed || item.status !== 'APPROVED') await tx.smsEventBinding.updateMany({ where: { patternId: pattern.id }, data: { isActive: false } });
        await tx.smsPatternVariable.deleteMany({ where: { patternId: pattern.id, name: { notIn: item.variables.map(v => v.name) } } });
        for (const v of item.variables) {
          const fields = { dataType: v.dataType ?? null, maxLength: v.maxLength ?? null, isRequired: v.isRequired };
          await tx.smsPatternVariable.upsert({ where: { patternId_name: { patternId: pattern.id, name: v.name } }, create: { patternId: pattern.id, name: v.name, ...fields }, update: fields });
        }
      }
    });
    return { count: items.length };
  }
}
