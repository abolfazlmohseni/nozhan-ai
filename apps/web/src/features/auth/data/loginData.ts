export interface LoginFeaturePill {
    id: string;
    label: string;
    positionClass: string;
    accentClass: string;
}

export interface LoginSecurityItem {
    id: string;
    title: string;
    iconKey: "shield" | "key" | "fingerprint";
}

export const LOGIN_HERO_CONTENT = {
    badge: "پنل مشتریان نوژان تک",
    titleLine1: "همه‌ٔ پروژه‌هایتان",
    titleLine2: "در یک نگاه، با یک کد",
    description:
        "پروژه‌ها، تیکت‌ها، فاکتورها و سایت‌هایتان را بدون رمز عبور و فقط با شمارهٔ موبایل مدیریت کنید.",
};

export const LOGIN_FLOATING_BADGES: LoginFeaturePill[] = [
    {
        id: "delivered-projects",
        label: "+۱۲۰۰ پروژه تحویل‌شده",
        positionClass: "top-2 right-2 sm:right-6",
        accentClass: "bg-purple-500 text-white",
    },
    {
        id: "one-time-login",
        label: "ورود امن با کد یک‌بارمصرف",
        positionClass: "top-28 -left-2 sm:-left-4",
        accentClass: "bg-emerald-500 text-white",
    },
    {
        id: "client-satisfaction",
        label: "رضایت ۹۸٪ مشتریان",
        positionClass: "bottom-2 left-8 sm:left-14",
        accentClass: "bg-amber-400 text-slate-950",
    },
];

export const LOGIN_SECURITY_ITEMS: LoginSecurityItem[] = [
    {
        id: "protected-session",
        title: "نشست محافظت‌شده",
        iconKey: "shield",
    },
    {
        id: "six-digit-otp",
        title: "کد ۶ رقمی یک‌بارمصرف",
        iconKey: "key",
    },
    {
        id: "passwordless-login",
        title: "ورود بدون رمز عبور",
        iconKey: "fingerprint",
    },
];

export const LOGIN_FOOTER_LINKS = [
    { label: "مشکل در ورود؟ پشتیبانی", href: "/#contact" },
    { label: "حریم خصوصی", href: "/privacy" },
    { label: "شرایط خدمات", href: "/terms" },
];