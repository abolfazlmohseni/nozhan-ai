export const BILLING_PERMISSIONS = [
  { code: 'billing.manage', name: 'مدیریت مالی و پرداخت‌ها', description: 'مدیریت فاکتورها، فازبندی پرداخت، روش‌های پرداخت، درگاه بانکی، اشتراک‌ها و پروپوزال‌های بودجه.', moduleKey: 'billing', audience: 'ADMIN' as const, scope: 'SYSTEM' as const, isSensitive: true, isDelegable: false },
  { code: 'project.billing.read', name: 'مشاهده امور مالی پروژه', description: 'مشاهده اقساط، فاکتورها و وضعیت پرداخت‌های پروژه مجاز.', moduleKey: 'billing', audience: 'CUSTOMER' as const, scope: 'PROJECT' as const, isSensitive: true, isDelegable: true },
  { code: 'company.wallet.pay', name: 'پرداخت فاکتور از کیف پول شرکت', description: 'استفاده از موجودی کیف پول شرکت برای تسویه فاکتورها.', moduleKey: 'billing', audience: 'CUSTOMER' as const, scope: 'COMPANY' as const, isSensitive: true, isDelegable: true },
  { code: 'company.billing.pay', name: 'ثبت پرداخت و فیش واریزی شرکت', description: 'مشاهده روش‌های پرداخت مجاز و ارسال فیش واریز بانکی یا کارت‌به‌کارت برای فاکتورها و قراردادها.', moduleKey: 'billing', audience: 'CUSTOMER' as const, scope: 'COMPANY' as const, isSensitive: true, isDelegable: true },
] as const;
