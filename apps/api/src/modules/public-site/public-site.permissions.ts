export const PUBLIC_SITE_PERMISSIONS = [
  {
    code: 'public-content.manage',
    name: 'Manage public website content',
    description: 'Create and publish public website content.',
    moduleKey: 'public-site',
    audience: 'ADMIN' as const,
    scope: 'SYSTEM' as const,
    isSensitive: false,
    isDelegable: false,
  },
] as const;
