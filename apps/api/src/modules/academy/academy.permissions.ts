export const ACADEMY_PERMISSIONS = [
  { code: 'academy.manage', name: 'Manage academy and feature capabilities', description: 'Manage plan/project capabilities, tutorials, training videos, and missing-video alerts.', moduleKey: 'academy', audience: 'ADMIN' as const, scope: 'SYSTEM' as const, isSensitive: false, isDelegable: false },
  { code: 'company.academy.read', name: 'Access company project academy', description: 'Access unlocked training tutorials for authorized company projects.', moduleKey: 'academy', audience: 'CUSTOMER' as const, scope: 'COMPANY' as const, isSensitive: false, isDelegable: true },
  { code: 'project.academy.read', name: 'Access project academy', description: 'Access unlocked training tutorials and record learning progress for a project.', moduleKey: 'academy', audience: 'CUSTOMER' as const, scope: 'PROJECT' as const, isSensitive: false, isDelegable: true },
] as const;
