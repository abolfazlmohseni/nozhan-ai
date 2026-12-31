export const CONTRACTS_PERMISSIONS = [
  { code: 'contracts.manage', name: 'مدیریت قراردادها و قالب‌های قرارداد', description: 'تعریف قالب‌های قرارداد، تنظیمات مهر و امضا، پارامترهای سفارشی و مدیریت قراردادهای مشتریان.', moduleKey: 'contracts', audience: 'ADMIN' as const, scope: 'SYSTEM' as const, isSensitive: true, isDelegable: false },
  { code: 'project.contracts.read', name: 'مشاهده قراردادهای پروژه', description: 'مشاهده و دانلود قراردادهای مربوط به پروژه مجاز.', moduleKey: 'contracts', audience: 'CUSTOMER' as const, scope: 'PROJECT' as const, isSensitive: true, isDelegable: true },
  { code: 'project.contracts.manage', name: 'ایجاد و مدیریت قرارداد پروژه', description: 'ایجاد قرارداد و ثبت پارامترهای تکمیلی برای پروژه مجاز.', moduleKey: 'contracts', audience: 'CUSTOMER' as const, scope: 'PROJECT' as const, isSensitive: true, isDelegable: true },
] as const;
