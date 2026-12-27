import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { SmsProviderSelector } from './providers/provider-selector.service.js';
import { isSmsEventKey } from './events/sms-event-registry.js';
import { normalizeIranMobile, maskPhone } from './utils/phone-number.util.js';
import { buildParams } from './utils/sms-params.util.js';
import type { SmsEventInput } from './types/sms-event.types.js';
import type { SendPatternSmsResult } from './types/sms-provider.types.js';
@Injectable()
export class SmsService {
  constructor(private readonly db: PrismaService, private readonly selector: SmsProviderSelector) {}
  async sendEvent(input: SmsEventInput) {
    if (!isSmsEventKey(input.eventKey)) throw new Error('SMS_UNKNOWN_EVENT');
    const { kind, client } = this.selector.select();
    const recipient = normalizeIranMobile(input.recipient);
    const binding = await this.db.smsEventBinding.findUnique({ where: { eventKey: input.eventKey }, include: { sender: true, pattern: { include: { variables: true } } } });
    if (!binding?.isActive || binding.provider !== kind || !binding.sender.isActive || !binding.sender.isAvailable || !binding.pattern.isActive || !binding.pattern.isAvailable || binding.pattern.status !== 'APPROVED') throw new Error('SMS_EVENT_UNAVAILABLE');
    const params = buildParams(input.eventKey, binding.variableMapping, binding.pattern.variables, input.values);
    if (input.requestId !== undefined && !/^[A-Za-z0-9_-]{1,100}$/.test(input.requestId)) throw new Error('SMS_INVALID_REQUEST_ID');
    // This is a correlation identifier, NOT an idempotency key.
    const log = await this.db.smsLog.create({ data: { eventBindingId: binding.id, eventKey: binding.eventKey, provider: kind, senderNumber: binding.sender.phoneNumber, patternCode: binding.pattern.patternCode, recipientMasked: maskPhone(recipient), status: 'PROCESSING', requestId: input.requestId ?? null } });
    let result: SendPatternSmsResult;
    try {
      result = await client.sendPattern({ recipient, sender: binding.sender.phoneNumber, patternCode: binding.pattern.patternCode, params });
    } catch {
      result = { status: 'UNKNOWN', errorCode: 'SMS_UNEXPECTED_ERROR' };
    }
    if ((kind === 'MOCK' && result.status === 'ACCEPTED') || (kind === 'IPPANEL' && result.status === 'SIMULATED')) result = { status: 'UNKNOWN', errorCode: 'SMS_PROVIDER_RESULT_MISMATCH' };
    const messageId = result.providerMessageId;
    if (result.status === 'ACCEPTED' && (!messageId || !/^[1-9][0-9]{0,149}$/.test(messageId))) result = { status: 'UNKNOWN', errorCode: 'SMS_INVALID_MESSAGE_ID' };
    const acceptedAt = result.status === 'ACCEPTED' ? new Date() : null;
    const providerMessageId = result.status === 'ACCEPTED' || result.status === 'SIMULATED' ? result.providerMessageId ?? null : null;
    const errorCode = result.errorCode && /^SMS_[A-Z0-9_]{1,96}$/.test(result.errorCode) ? result.errorCode : null;
    // Never retry the provider call when persistence fails.
    await this.db.smsLog.update({ where: { id: log.id }, data: { status: result.status, providerMessageId, errorCode, acceptedAt } });
    return { logId: log.id, status: result.status, providerMessageId, errorCode };
  }
}
