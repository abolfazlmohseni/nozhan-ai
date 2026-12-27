export const CONTRACTS_PERMISSIONS = [
  { code: 'contracts.manage', name: 'Manage contract templates', description: 'Create and publish versioned service plan contract templates.', moduleKey: 'contracts', audience: 'ADMIN' as const, scope: 'SYSTEM' as const, isSensitive: true, isDelegable: false },
  { code: 'project.contracts.read', name: 'View project contracts', description: 'View contracts belonging to an authorized project.', moduleKey: 'contracts', audience: 'CUSTOMER' as const, scope: 'PROJECT' as const, isSensitive: true, isDelegable: true },
  { code: 'project.contracts.manage', name: 'Create project contracts', description: 'Create customer contracts for an authorized project.', moduleKey: 'contracts', audience: 'CUSTOMER' as const, scope: 'PROJECT' as const, isSensitive: true, isDelegable: true },
] as const;
