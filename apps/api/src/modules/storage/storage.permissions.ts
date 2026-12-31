export const STORAGE_PERMISSIONS = [
  { code: 'storage.manage', name: 'Manage storage backends and routing', description: 'Add, configure, test, and delete storage backends (local, cloud S3, download hosts) and category routing rules.', moduleKey: 'storage', audience: 'ADMIN' as const, scope: 'SYSTEM' as const, isSensitive: true, isDelegable: false },
  { code: 'storage.upload', name: 'Upload admin media assets', description: 'Upload media files for articles, public site, training, and internal operations.', moduleKey: 'storage', audience: 'ADMIN' as const, scope: 'SYSTEM' as const, isSensitive: false, isDelegable: false },
  { code: 'company.assets.upload', name: 'Upload company media assets', description: 'Upload files for authorized company KYC, onboarding, and project documents.', moduleKey: 'storage', audience: 'CUSTOMER' as const, scope: 'COMPANY' as const, isSensitive: false, isDelegable: true },
  { code: 'company.assets.read', name: 'Read company media assets', description: 'View and download authorized company media assets.', moduleKey: 'storage', audience: 'CUSTOMER' as const, scope: 'COMPANY' as const, isSensitive: false, isDelegable: true },
] as const;
