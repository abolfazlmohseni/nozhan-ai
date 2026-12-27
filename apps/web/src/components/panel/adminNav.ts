import {
    Activity,
    ClipboardCheck,
    CreditCard,
    Database,
    FileSignature,
    HardDrive,
    LayoutDashboard,
    MessageSquareMore,
    ShieldAlert,
} from "lucide-react";

export const ADMIN_NAV = [
    { label: "مرکز مدیریت", href: "/panel/admin", icon: LayoutDashboard },
    { label: "درخواست‌های مشاوره", href: "/panel/admin/quotes", icon: MessageSquareMore },
    { label: "مالی و اشتراک‌ها", href: "/panel/admin/billing", icon: CreditCard },
    { label: "قراردادها و قالب‌ها", href: "/panel/admin/contracts", icon: FileSignature },
    { label: "تحویل و اصلاحات", href: "/panel/admin/projects", icon: ClipboardCheck },
    { label: "ذخیره‌سازی و فایل‌ها", href: "/panel/admin/storage", icon: HardDrive },
    { label: "پیامک و رویدادها", href: "/panel/admin/sms", icon: Activity },
    { label: "ممیزی و امنیت", href: "/panel/admin/audit", icon: ShieldAlert },
    { label: "کاتالوگ و آکادمی", href: "/panel/admin/catalog", icon: Database },
];
