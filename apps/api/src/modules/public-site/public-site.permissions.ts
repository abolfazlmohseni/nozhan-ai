export const PUBLIC_SITE_PERMISSIONS = [
  {
    code: 'public-content.manage',
    name: 'مدیریت محتوای سایت، وبلاگ و دیدگاه‌ها',
    description: 'ویرایش بخش‌های صفحه اصلی، تنظیمات صفحات، مقالات وبلاگ و مدیریت دیدگاه‌ها.',
    moduleKey: 'public-site',
    audience: 'ADMIN' as const,
    scope: 'SYSTEM' as const,
    isSensitive: false,
    isDelegable: false,
  },
] as const;
