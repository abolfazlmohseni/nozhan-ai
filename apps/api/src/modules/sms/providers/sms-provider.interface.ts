import type { SendPatternSmsInput, SendPatternSmsResult, SmsProviderSender, SmsProviderPattern } from '../types/sms-provider.types.js';
export interface ISmsProvider {
  sendPattern(input: SendPatternSmsInput): Promise<SendPatternSmsResult>;
  getSenders(): Promise<SmsProviderSender[]>;
  getPatterns(): Promise<SmsProviderPattern[]>;
  getPattern(patternCode: string): Promise<SmsProviderPattern>;
}
