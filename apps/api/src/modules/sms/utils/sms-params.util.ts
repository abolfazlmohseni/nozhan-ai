import { SMS_EVENTS, type SmsEventKey } from '../events/sms-event-registry.js';
type PatternVariable = { name: string; dataType?: string | null; maxLength?: number | null; isRequired: boolean };
function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
export function validateMapping(eventKey: SmsEventKey, mapping: unknown, variables: PatternVariable[]): Record<string, string> {
  if (!record(mapping)) throw new Error('SMS_INVALID_MAPPING');
  const allowed = new Set<string>(SMS_EVENTS[eventKey]);
  const names = new Set(variables.map(v => v.name));
  const output: Record<string, string> = Object.create(null);
  for (const [key, value] of Object.entries(mapping)) {
    if (!names.has(key) || typeof value !== 'string' || !allowed.has(value) || ['__proto__', 'constructor', 'prototype'].includes(key)) throw new Error('SMS_INVALID_MAPPING');
    output[key] = value;
  }
  for (const v of variables) {
    if (v.isRequired && !Object.hasOwn(output, v.name)) throw new Error('SMS_REQUIRED_MAPPING');
  }
  if (eventKey.startsWith('AUTH_') && !Object.values(output).includes('code')) throw new Error('SMS_OTP_MAPPING_REQUIRED');
  return output;
}
export function buildParams(eventKey: SmsEventKey, mapping: unknown, variables: PatternVariable[], values: Record<string, string>): Record<string, string> {
  const checked = validateMapping(eventKey, mapping, variables);
  const output: Record<string, string> = Object.create(null);
  for (const v of variables) {
    const source = checked[v.name];
    if (source === undefined) continue;
    const value = Object.hasOwn(values, source) ? values[source] : undefined;
    if (typeof value !== 'string' || !value.trim() || value.length > 4096 || (v.maxLength != null && value.length > v.maxLength)) throw new Error('SMS_INVALID_PARAMETER');
    if (['number', 'numeric'].includes(v.dataType?.toLowerCase() ?? '') && !/^[0-9]+$/.test(value)) throw new Error('SMS_INVALID_PARAMETER_TYPE');
    output[v.name] = value;
  }
  return output;
}
