const SENSITIVE_KEY_RE =
  /(?:password|passwd|secret|token|otp|code|authorization|cookie|privatekey|secretaccesskey|credentials|apikey)/i;

export const CRITICAL_AUDIT_ACTION_PREFIXES = [
  'user.phone.',
  'user.phone_change.',
  'contract.signed',
  'contract.terminated',
  'invoice.',
  'billing.',
  'wallet.',
  'admin.staff.',
  'storage.backend.',
  'company.member.',
] as const;

export function isCriticalAuditAction(action: string): boolean {
  return CRITICAL_AUDIT_ACTION_PREFIXES.some(prefix => action.startsWith(prefix));
}

export function sanitizeAuditPayload(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) return value;
  if (depth > 4) return '[TRUNCATED]';

  if (typeof value === 'string') {
    return value.length > 400 ? `${value.slice(0, 400)}...[truncated]` : value;
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }
  if (typeof value === 'bigint') {
    return value.toString();
  }
  if (Array.isArray(value)) {
    return value.slice(0, 30).map(item => sanitizeAuditPayload(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    const entries = Object.entries(value as Record<string, unknown>).slice(0, 40);
    for (const [key, val] of entries) {
      if (SENSITIVE_KEY_RE.test(key)) {
        out[key] = '[REDACTED]';
      } else {
        out[key] = sanitizeAuditPayload(val, depth + 1);
      }
    }
    return out;
  }
  return '[UNSUPPORTED]';
}

export function normalizeClientIp(rawIp: string | undefined): string | null {
  if (!rawIp) return null;
  const trimmed = rawIp.trim();
  const stripped = trimmed.startsWith('::ffff:') ? trimmed.slice(7) : trimmed;
  // Basic IPv4 / IPv6 sanity check for PostgreSQL INET column
  if (/^(?:\d{1,3}\.){3}\d{1,3}$/.test(stripped) || /^[0-9a-fA-F:]+$/.test(stripped)) {
    return stripped;
  }
  return null;
}
