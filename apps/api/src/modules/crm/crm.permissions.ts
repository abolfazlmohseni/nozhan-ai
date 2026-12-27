export const CRM_PERMISSIONS = [
  { code: 'quote-requests.manage', name: 'Manage quote requests', description: 'View and update customer quote requests.', moduleKey: 'crm', audience: 'ADMIN' as const, scope: 'SYSTEM' as const, isSensitive: true, isDelegable: false },
] as const;
