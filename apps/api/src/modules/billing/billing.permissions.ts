export const BILLING_PERMISSIONS = [
  { code: 'billing.manage', name: 'Manage billing', description: 'Configure payment milestones and payment gateway settings.', moduleKey: 'billing', audience: 'ADMIN' as const, scope: 'SYSTEM' as const, isSensitive: true, isDelegable: false },
  { code: 'project.billing.read', name: 'View project billing', description: 'View payment schedules and statuses for an authorized project.', moduleKey: 'billing', audience: 'CUSTOMER' as const, scope: 'PROJECT' as const, isSensitive: true, isDelegable: true },
  { code: 'company.wallet.pay', name: 'Pay invoices from company wallet', description: 'Use company wallet balance to pay company invoices.', moduleKey: 'billing', audience: 'CUSTOMER' as const, scope: 'COMPANY' as const, isSensitive: true, isDelegable: true },
  { code: 'company.billing.pay', name: 'Submit company payments', description: 'View allowed payment methods and submit offline payment receipts for company invoices or contracts.', moduleKey: 'billing', audience: 'CUSTOMER' as const, scope: 'COMPANY' as const, isSensitive: true, isDelegable: true },
] as const;
