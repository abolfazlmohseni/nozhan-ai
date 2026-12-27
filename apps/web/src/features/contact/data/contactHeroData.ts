export type ContactChannelKey =
    | "whatsapp"
    | "telegram"
    | "instagram"
    | "bale"
    | "eitaa";

export interface ContactChannelNode {
    key: ContactChannelKey;
    label: string;
    handleOrUrl: string;
    sampleMessage: string;
    replyPreview: string;
    iconBgClass: string;
    glowRgb: string;
    positionClass: string;
    floatDelayClass: string;
}

export interface ContactTrustPill {
    id: string;
    label: string;
    iconKey: "clock" | "zap" | "sparkles";
}

export interface ContactHeroSectionData {
    badge: string;
    headingLine1: string;
    headingHighlight: string;
    description: string;
    trustPills: ContactTrustPill[];
    phoneDisplay: string;
    phoneRaw: string;
    primaryCtaLabel: string;
    primaryCtaHref: string;
    brandInitial: string;
    userBubbleText: string;
    teamBubbleText: string;
    channels: ContactChannelNode[];
}

export const CONTACT_HERO_SECTION_DATA: ContactHeroSectionData = {
    badge: "تماس با ما",
    headingLine1: "بیایید دربارهٔ پروژهٔ شما",
    headingHighlight: "حرف بزنیم",
    description:
        "از پیام‌رسان محبوبت پیام بده یا فرم مشاوره را پر کن؛ کارشناس ما پروژه‌ات را بررسی می‌کند و بهترین مسیر را پیشنهاد می‌دهد.",
    trustPills: [
        {
            id: "working-hours",
            label: "شنبه تا پنجشنبه ۹ تا ۱۸",
            iconKey: "clock",
        },
        {
            id: "fast-reply",
            label: "پاسخ‌گویی زیر ۲ ساعت",
            iconKey: "zap",
        },
        {
            id: "free-consult",
            label: "مشاورهٔ اولیه رایگان",
            iconKey: "sparkles",
        },
    ],
    phoneDisplay: "۰۲۱-۱۲۳۴۵۶۷۸",
    phoneRaw: "02112345678",
    primaryCtaLabel: "درخواست مشاوره",
    primaryCtaHref: "#consultation-form",
    brandInitial: "N",
    userBubbleText: "سلام! برای فروشگاه اینترنتی‌ام مشاوره می‌خواستم ✨",
    teamBubbleText: "سلام، خوش اومدید! کی براتون مناسبه تماس بگیریم؟",
    channels: [
        {
            key: "whatsapp",
            label: "واتساپ",
            handleOrUrl: "https://wa.me/989120000000",
            sampleMessage: "سلام! برای راه‌اندازی فروشگاه آنلاین نیاز به مشاوره دارم.",
            replyPreview: "در واتساپ زیر ۲ ساعت پاسخ‌گوی شما هستیم.",
            iconBgClass: "from-emerald-400 to-green-600 text-white",
            glowRgb: "34, 197, 94",
            positionClass: "top-6 right-4 sm:top-7 sm:right-6",
            floatDelayClass: "[animation-delay:0ms]",
        },
        {
            key: "instagram",
            label: "اینستاگرام",
            handleOrUrl: "https://instagram.com",
            sampleMessage: "سلام! از پیج اومدم، می‌خواستم درباره طراحی سایت اختصاصی بدونم.",
            replyPreview: "دایرکت اینستاگرام روزانه و سریع بررسی می‌شود.",
            iconBgClass: "from-amber-400 via-pink-500 to-purple-600 text-white",
            glowRgb: "236, 72, 153",
            positionClass: "top-24 left-12 sm:top-24 sm:left-16",
            floatDelayClass: "[animation-delay:400ms]",
        },
        {
            key: "eitaa",
            label: "ایتا و بله",
            handleOrUrl: "https://eitaa.com",
            sampleMessage: "سلام! امکان دریافت برآورد زمان و هزینه پروژه هست؟",
            replyPreview: "در پیام‌رسان‌های داخلی هم در کنار شما هستیم.",
            iconBgClass: "from-orange-400 to-amber-600 text-white",
            glowRgb: "249, 115, 22",
            positionClass: "top-[46%] left-6 sm:left-8",
            floatDelayClass: "[animation-delay:750ms]",
        },
        {
            key: "telegram",
            label: "تلگرام",
            handleOrUrl: "https://t.me",
            sampleMessage: "سلام! فایل نیازمندی‌های پروژه‌ام رو براتون ارسال می‌کنم.",
            replyPreview: "پشتیبانی تلگرام برای تبادل سریع فایل و جزئیات فنی.",
            iconBgClass: "from-sky-400 to-blue-600 text-white",
            glowRgb: "56, 189, 248",
            positionClass: "bottom-20 right-4 sm:bottom-20 sm:right-6",
            floatDelayClass: "[animation-delay:250ms]",
        },
        {
            key: "bale",
            label: "پیام‌رسان بله",
            handleOrUrl: "https://ble.ir",
            sampleMessage: "سلام! برای پشتیبانی و نگهداری سایت فعلی‌مون سوال داشتم.",
            replyPreview: "ارتباط مستقیم با تیم پشتیبانی از طریق بله.",
            iconBgClass: "from-fuchsia-500 to-purple-600 text-white",
            glowRgb: "192, 38, 211",
            positionClass: "bottom-12 left-28 sm:bottom-12 sm:left-32",
            floatDelayClass: "[animation-delay:600ms]",
        },
    ],
};