import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IppanelProvider } from './ippanel.provider.js';
import { MockProvider } from './mock.provider.js';
import type { ISmsProvider } from './sms-provider.interface.js';
@Injectable()
export class SmsProviderSelector {
  constructor(private readonly config: ConfigService, private readonly ippanel: IppanelProvider, private readonly mock: MockProvider) {}
  select(): { kind: 'IPPANEL' | 'MOCK'; client: ISmsProvider } {
    const name = this.config.getOrThrow<string>('sms.provider');
    const env = this.config.getOrThrow<string>('app.environment');
    if (name === 'mock' && ['development', 'test'].includes(env)) return { kind: 'MOCK', client: this.mock };
    if (name === 'ippanel' && this.config.getOrThrow<boolean>('sms.enabled')) return { kind: 'IPPANEL', client: this.ippanel };
    throw new Error('SMS_PROVIDER_UNAVAILABLE');
  }
}
