// Internal callers provide trusted event data; do not expose this as an HTTP endpoint.
export type { SmsEventInput as SendSmsDto } from '../types/sms-event.types.js';
