export const ACADEMY_PERMISSIONS = [
  { code: 'academy.manage', name: 'مدیریت آموزش‌ها و قابلیت‌ها', description: 'مدیریت قابلیت‌های پلن‌ها و پروژه‌ها، دوره‌ها، ویدئوهای آموزشی و هشدارهای کمبود ویدئو.', moduleKey: 'academy', audience: 'ADMIN' as const, scope: 'SYSTEM' as const, isSensitive: false, isDelegable: false },
  { code: 'company.academy.read', name: 'دسترسی به آموزش‌های پروژه‌های شرکت', description: 'مشاهده آموزش‌های بازشده برای پروژه‌های مجاز شرکت.', moduleKey: 'academy', audience: 'CUSTOMER' as const, scope: 'COMPANY' as const, isSensitive: false, isDelegable: true },
  { code: 'project.academy.read', name: 'دسترسی به آموزش‌های پروژه', description: 'مشاهده آموزش‌های بازشده و ثبت پیشرفت یادگیری برای پروژه.', moduleKey: 'academy', audience: 'CUSTOMER' as const, scope: 'PROJECT' as const, isSensitive: false, isDelegable: true },
] as const;
