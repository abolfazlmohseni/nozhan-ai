import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service.js';
import type { SmsLogQueryDto } from '../dto/sms-log-query.dto.js';
@Injectable()
export class SmsLogsService {
  constructor(private readonly db: PrismaService) {}
  list(query: SmsLogQueryDto = {}) {
    const take = query.take ?? 50;
    if (!Number.isInteger(take) || take < 1 || take > 100) throw new Error('SMS_INVALID_PAGE_SIZE');
    return this.db.smsLog.findMany({ where: query.eventKey ? { eventKey: query.eventKey } : {}, take, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }] });
  }
}
