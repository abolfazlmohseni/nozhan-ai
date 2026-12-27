import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { SmsProviderException } from '../exceptions/sms-provider.exception.js';
import type { ISmsProvider } from './sms-provider.interface.js';
import type { SendPatternSmsInput, SendPatternSmsResult, SmsProviderSender, SmsProviderPattern } from '../types/sms-provider.types.js';
@Injectable()
export class MockProvider implements ISmsProvider {
  constructor(private readonly config: ConfigService) {}
  private ensureAllowed(): void {
    if (!['development', 'test'].includes(this.config.getOrThrow<string>('app.environment')) || this.config.getOrThrow<string>('sms.provider') !== 'mock') throw new SmsProviderException('SMS_MOCK_NOT_ALLOWED', 'Mock provider not allowed');
  }
  async getSenders(): Promise<SmsProviderSender[]> { this.ensureAllowed(); return [{ phoneNumber: '+980000000001', title: 'Mock Sender', isAvailable: true }]; }
  async getPatterns(): Promise<SmsProviderPattern[]> {
    this.ensureAllowed();
    return [
      { patternCode: 'mock_auth_otp', title: 'Authentication OTP', content: 'Your verification code is %code%', status: 'APPROVED', providerStatus: 'MOCK_APPROVED', variables: [{ name: 'code', dataType: 'number', maxLength: 8, isRequired: true }] },
      { patternCode: 'mock_project_status', title: 'Project Status Changed', content: '%name%, project %project% is now %status%', status: 'APPROVED', providerStatus: 'MOCK_APPROVED', variables: ['name', 'project', 'status'].map(name => ({ name, dataType: 'string', maxLength: name === 'project' ? 150 : 100, isRequired: true })) },
      { patternCode: 'mock_ticket_reply', title: 'Ticket Reply', content: '%name%, ticket %ticket% has a reply', status: 'APPROVED', providerStatus: 'MOCK_APPROVED', variables: ['name', 'ticket'].map(name => ({ name, dataType: 'string', maxLength: name === 'ticket' ? 50 : 100, isRequired: true })) },
    ];
  }
  async getPattern(patternCode: string): Promise<SmsProviderPattern> { const pattern = (await this.getPatterns()).find(p => p.patternCode === patternCode); if (!pattern) throw new SmsProviderException('SMS_PATTERN_NOT_FOUND', 'Mock pattern not found'); return pattern; }
  async sendPattern(input: SendPatternSmsInput): Promise<SendPatternSmsResult> {
    this.ensureAllowed();
    if (!/^\+989\d{9}$/.test(input.recipient)) return { status: 'FAILED', errorCode: 'SMS_INVALID_INPUT' };
    if (!(await this.getSenders()).some(s => s.phoneNumber === input.sender && s.isAvailable)) return { status: 'FAILED', errorCode: 'SMS_SENDER_NOT_FOUND' };
    const pattern = (await this.getPatterns()).find(p => p.patternCode === input.patternCode);
    if (!pattern) return { status: 'FAILED', errorCode: 'SMS_PATTERN_NOT_FOUND' };
    if (Object.keys(input.params).some(k => !pattern.variables.some(v => v.name === k))) return { status: 'FAILED', errorCode: 'SMS_UNKNOWN_PARAMETER' };
    for (const v of pattern.variables) {
      const value = Object.hasOwn(input.params, v.name) ? input.params[v.name] : undefined;
      if (v.isRequired && (typeof value !== 'string' || !value.trim())) return { status: 'FAILED', errorCode: 'SMS_REQUIRED_PARAMETER' };
      if (typeof value === 'string' && v.maxLength !== undefined && value.length > v.maxLength) return { status: 'FAILED', errorCode: 'SMS_PARAMETER_TOO_LONG' };
      if (typeof value === 'string' && v.dataType === 'number' && !/^\d+$/.test(value)) return { status: 'FAILED', errorCode: 'SMS_INVALID_PARAMETER_TYPE' };
    }
    return { status: 'SIMULATED', providerMessageId: `mock-${randomUUID()}` };
  }
}
