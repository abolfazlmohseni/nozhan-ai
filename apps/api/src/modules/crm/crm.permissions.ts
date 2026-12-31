export const CRM_PERMISSIONS = [
  { code: 'quote-requests.manage', name: 'مدیریت درخواست‌های مشاوره و استعلام قیمت', description: 'مشاهده، پیگیری و تغییر وضعیت درخواست‌های مشاوره و برآورد قیمت مشتریان.', moduleKey: 'crm', audience: 'ADMIN' as const, scope: 'SYSTEM' as const, isSensitive: true, isDelegable: false },
] as const;
