import { registerAs } from '@nestjs/config';
import { SmsProvider } from '../modules/sms/enums/sms-provider.enum.js';

export default registerAs('sms', () => ({
  enabled: process.env.SMS_ENABLED === 'true',

  provider: process.env.SMS_PROVIDER ?? SmsProvider.MOCK,

  timeoutMs: Number(
    process.env.SMS_TIMEOUT_MS ?? 10000,
  ),

  ippanel: {
    baseUrl: 'https://edge.ippanel.com/v1',

    apiKey: process.env.SMS_API_KEY ?? '',
  },
}));