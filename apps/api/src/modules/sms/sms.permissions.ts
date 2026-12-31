export const SMS_PERMISSIONS = [
  { code: 'sms.senders.read', name: 'مشاهده خطوط پیامکی', description: 'مشاهده فهرست شماره‌ها و خطوط ارسال پیامک.', moduleKey: 'sms', audience: 'ADMIN', scope: 'SYSTEM', isSensitive: false, isDelegable: false },
  { code: 'sms.senders.manage', name: 'مدیریت خطوط پیامکی', description: 'همگام‌سازی و مدیریت خطوط ارسال پیامک.', moduleKey: 'sms', audience: 'ADMIN', scope: 'SYSTEM', isSensitive: true, isDelegable: false },
  { code: 'sms.patterns.read', name: 'مشاهده پترن‌های پیامکی', description: 'مشاهده الگوها و پترن‌های تاییدشده پیامک.', moduleKey: 'sms', audience: 'ADMIN', scope: 'SYSTEM', isSensitive: false, isDelegable: false },
  { code: 'sms.patterns.sync', name: 'همگام‌سازی پترن‌های پیامکی', description: 'دریافت و بروزرسانی خودکار پترن‌ها از پنل پیامک.', moduleKey: 'sms', audience: 'ADMIN', scope: 'SYSTEM', isSensitive: true, isDelegable: false },
  { code: 'sms.events.read', name: 'مشاهده اتصال رویدادهای پیامکی', description: 'مشاهده نگاشت رویدادهای سیستم به پترن‌های پیامکی.', moduleKey: 'sms', audience: 'ADMIN', scope: 'SYSTEM', isSensitive: false, isDelegable: false },
  { code: 'sms.events.manage', name: 'مدیریت اتصال رویدادهای پیامکی', description: 'تنظیم و فعال‌سازی پترن پیامک برای رویدادهای سیستم.', moduleKey: 'sms', audience: 'ADMIN', scope: 'SYSTEM', isSensitive: true, isDelegable: false },
  { code: 'sms.logs.read', name: 'مشاهده گزارش ارسال پیامک‌ها', description: 'بررسی وضعیت تحویل و خطاهای پیامک‌های ارسال‌شده.', moduleKey: 'sms', audience: 'ADMIN', scope: 'SYSTEM', isSensitive: true, isDelegable: false },
] as const;
