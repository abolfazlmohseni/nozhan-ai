export const SMS_EVENTS = {
  AUTH_LOGIN: ['code'],
  AUTH_REGISTER: ['code'],
  AUTH_VERIFY_PHONE: ['code'],
  AUTH_CHANGE_PHONE: ['code'],
  AUTH_STEP_UP: ['code'],
  PROJECT_STATUS_CHANGED: ['customerName', 'projectName', 'projectStatus'],
  PROJECT_CLIENT_INFO_REMINDER: ['customerName', 'projectName', 'requestTitle'],
  TICKET_REPLIED: ['customerName', 'ticketNumber'],
} as const;

export type SmsEventKey = keyof typeof SMS_EVENTS;
export function isSmsEventKey(value: string): value is SmsEventKey {
  return Object.hasOwn(SMS_EVENTS, value);
}
