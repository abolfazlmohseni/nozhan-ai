export const AUDIT_PERMISSIONS = [
  { code: 'audit.read', name: 'مشاهده لاگ فعالیت‌های سیستم', description: 'جستجو، فیلتر و بررسی گزارش فعالیت کاربران و مدیران در کل سامانه.', moduleKey: 'audit', audience: 'ADMIN' as const, scope: 'SYSTEM' as const, isSensitive: true, isDelegable: false },
  { code: 'audit.manage', name: 'مدیریت آرشیو لاگ و تغییر شماره موبایل', description: 'تنظیم سیاست نگهداری و آرشیو لاگ‌ها و تایید درخواست تغییر یک‌باره شماره موبایل مشتریان.', moduleKey: 'audit', audience: 'ADMIN' as const, scope: 'SYSTEM' as const, isSensitive: true, isDelegable: false },
] as const;
