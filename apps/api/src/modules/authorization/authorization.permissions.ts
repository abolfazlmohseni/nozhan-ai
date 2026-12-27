export const AUTHORIZATION_PERMISSIONS = [
  { code: 'admin.roles.manage', name: 'Manage staff permissions', description: 'Assign system permissions to active staff accounts.', moduleKey: 'authorization', audience: 'ADMIN' as const, scope: 'SYSTEM' as const, isSensitive: true, isDelegable: false },
] as const;
