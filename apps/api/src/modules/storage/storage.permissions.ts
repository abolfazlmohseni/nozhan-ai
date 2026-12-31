export const STORAGE_PERMISSIONS = [
  { code: 'storage.manage', name: 'مدیریت سرورهای فایل و قوانین ذخیره‌سازی', description: 'افزودن، تنظیم و تست هاست دانلود، فضای ابری S3 و قوانین مسیریابی و محدودیت حجم فایل‌ها.', moduleKey: 'storage', audience: 'ADMIN' as const, scope: 'SYSTEM' as const, isSensitive: true, isDelegable: false },
  { code: 'storage.upload', name: 'آپلود فایل‌های مدیریتی', description: 'آپلود تصاویر، ویدئوها و فایل‌های مقالات، سایت اصلی و آموزش‌ها.', moduleKey: 'storage', audience: 'ADMIN' as const, scope: 'SYSTEM' as const, isSensitive: false, isDelegable: false },
  { code: 'company.assets.upload', name: 'آپلود مدارک و فایل‌های شرکت', description: 'آپلود مدارک هویتی، فایل‌های فرم پروژه، فیش‌های واریزی و پیوست تیکت‌ها.', moduleKey: 'storage', audience: 'CUSTOMER' as const, scope: 'COMPANY' as const, isSensitive: false, isDelegable: true },
  { code: 'company.assets.read', name: 'مشاهده و دانلود فایل‌های شرکت', description: 'مشاهده و دانلود فایل‌ها و مدارک آپلودشده شرکت.', moduleKey: 'storage', audience: 'CUSTOMER' as const, scope: 'COMPANY' as const, isSensitive: false, isDelegable: true },
] as const;
