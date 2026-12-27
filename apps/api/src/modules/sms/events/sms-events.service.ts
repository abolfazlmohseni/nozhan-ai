import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service.js';
import { SMS_EVENTS, isSmsEventKey } from './sms-event-registry.js';
import { validateMapping } from '../utils/sms-params.util.js';
import type { UpdateEventBindingDto } from '../dto/update-event-binding.dto.js';
@Injectable()
export class SmsEventsService {
  constructor(private readonly db: PrismaService) {}
  registry() { return SMS_EVENTS; }
  list() { return this.db.smsEventBinding.findMany({ include: { sender: true, pattern: true } }); }
  // Internal only. Public use requires authorization and audit integration.
  async save(input: UpdateEventBindingDto) {
    if (!isSmsEventKey(input.eventKey)) throw new Error('SMS_UNKNOWN_EVENT');
    const eventKey = input.eventKey;
    return this.db.$transaction(async tx => {
      const sender = await tx.smsSender.findUniqueOrThrow({ where: { id: input.senderId } });
      const pattern = await tx.smsPattern.findUniqueOrThrow({ where: { id: input.patternId }, include: { variables: true } });
      if (sender.provider !== pattern.provider) throw new Error('SMS_PROVIDER_MISMATCH');
      const variableMapping = validateMapping(eventKey, input.variableMapping, pattern.variables);
      // Configuration changes stay inactive until an audited activation workflow exists.
      const fields = { provider: sender.provider, senderId: sender.id, patternId: pattern.id, variableMapping: { ...variableMapping }, isActive: false };
      return tx.smsEventBinding.upsert({ where: { eventKey }, create: { eventKey, ...fields }, update: fields });
    });
  }
}
