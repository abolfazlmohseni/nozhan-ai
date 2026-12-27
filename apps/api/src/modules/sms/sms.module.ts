import { Module } from '@nestjs/common';
import { IppanelProvider } from './providers/ippanel.provider.js';
import { MockProvider } from './providers/mock.provider.js';
import { SmsProviderSelector } from './providers/provider-selector.service.js';
import { SmsService } from './sms.service.js';
import { SmsSendersService } from './senders/sms-senders.service.js';
import { SmsPatternsService } from './patterns/sms-patterns.service.js';
import { SmsEventsService } from './events/sms-events.service.js';
import { SmsLogsService } from './logs/sms-logs.service.js';

@Module({
  providers: [
    IppanelProvider,
    MockProvider,
    SmsProviderSelector,
    SmsService,
    SmsSendersService,
    SmsPatternsService,
    SmsEventsService,
    SmsLogsService,
  ],
  exports: [SmsService, SmsSendersService, SmsPatternsService, SmsEventsService, SmsLogsService],
})
export class SmsModule {}
