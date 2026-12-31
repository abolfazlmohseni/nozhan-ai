export const AUTHORIZATION_PERMISSIONS = [
  { code: 'admin.roles.manage', name: 'مدیریت نقش‌ها و دسترسی کارمندان', description: 'تعریف نقش‌های سیستمی و تخصیص دسترسی‌ها به کارمندان فعال.', moduleKey: 'authorization', audience: 'ADMIN' as const, scope: 'SYSTEM' as const, isSensitive: true, isDelegable: false },
] as const;
