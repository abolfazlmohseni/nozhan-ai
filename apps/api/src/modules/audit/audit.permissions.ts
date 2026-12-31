export const AUDIT_PERMISSIONS = [
  { code: 'audit.read', name: 'Read system audit logs', description: 'Search, filter, and inspect system-wide user and admin activity logs.', moduleKey: 'audit', audience: 'ADMIN' as const, scope: 'SYSTEM' as const, isSensitive: true, isDelegable: false },
  { code: 'audit.manage', name: 'Manage audit retention and phone changes', description: 'Configure log retention/archiving, run cold archive-and-prune jobs, and approve one-time customer phone changes.', moduleKey: 'audit', audience: 'ADMIN' as const, scope: 'SYSTEM' as const, isSensitive: true, isDelegable: false },
] as const;
