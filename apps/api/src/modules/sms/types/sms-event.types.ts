import type { SmsEventKey } from '../events/sms-event-registry.js';
export type { SmsEventKey };
export interface SmsEventInput {
  eventKey: SmsEventKey;
  recipient: string;
  values: Record<string, string>;
  requestId?: string;
}
