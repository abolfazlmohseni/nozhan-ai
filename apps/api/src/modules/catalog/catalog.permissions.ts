export const CATALOG_PERMISSIONS = [
  { code: 'catalog.manage', name: 'Manage service catalog', description: 'Manage service and plan catalog records.', moduleKey: 'catalog', audience: 'ADMIN' as const, scope: 'SYSTEM' as const, isSensitive: false, isDelegable: false },
] as const;
