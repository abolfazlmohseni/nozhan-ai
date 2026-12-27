export type ContactSupportChannelKey =
    | "eitaa"
    | "rubika"
    | "telegram"
    | "whatsapp"
    | "instagram";

export interface ContactSupportChannelCard {
    id: string;
    key: ContactSupportChannelKey;
    title: string;
    statusLabel: string;
    handleText: string;
    copyValue: string;
    description: string;
    responseTimeText: string;
    ctaLabel: string;
    href: string;
    featuredFastest?: boolean;
    iconBoxClass: string;
    topGlowClass: string;
    buttonGradientClass: string;
    cardHighlightClass: string;
    glowRgb: string;
}

export interface ContactChannelsSectionData {
    badge: string;
    heading: string;
    subtitle: string;
    liveStatusLabel: string;
    channels: ContactSupportChannelCard[];
}

export const CONTACT_CHANNELS_SECTION_DATA: ContactChannelsSectionData = {
    badge: "راه‌های ارتباطی",
    heading: "هر کجا راحت‌تری، همان‌جا پیام بده",
    subtitle: "روی کانال موردنظر بزن تا مستقیم وارد گفتگو شوی.",
    liveStatusLabel: "تیم پشتیبانی آنلاین است",
    channels: [
        // از راست به چپ در RTL: ایتا، روبیکا، تلگرام، واتساپ، اینستاگرام
        {
            id: "channel-eitaa",
            key: "eitaa",
            title: "ایتا",
            statusLabel: "آنلاین",
            handleText: "@nozhantech",
            copyValue: "@nozhantech",
            description: "کانال خبری و پشتیبانی در پیام‌رسان ایتا.",
            responseTimeText: "پاسخ در ۳۰ دقیقه",
            ctaLabel: "عضویت و گفتگو",
            href: "https://eitaa.com/nozhantech",
            iconBoxClass:
                "bg-gradient-to-br from-amber-400 to-orange-600 text-white shadow-[0_10px_24px_rgba(249,115,22,0.3)]",
            topGlowClass:
                "from-amber-400/20 via-orange-400/10 to-transparent dark:from-orange-500/22 dark:via-amber-500/8 dark:to-transparent",
            buttonGradientClass:
                "from-amber-500 via-orange-500 to-amber-600 text-white shadow-[0_10px_24px_rgba(249,115,22,0.3)]",
            cardHighlightClass:
                "hover:border-orange-400/65 dark:hover:border-orange-400/45",
            glowRgb: "249, 115, 22",
        },
        {
            id: "channel-rubika",
            key: "rubika",
            title: "روبیکا",
            statusLabel: "آنلاین",
            handleText: "@nozhantech",
            copyValue: "@nozhantech",
            description: "کانال و پشتیبانی در پیام‌رسان روبیکا.",
            responseTimeText: "پاسخ در ۳۰ دقیقه",
            ctaLabel: "عضویت و گفتگو",
            href: "https://rubika.ir/nozhantech",
            iconBoxClass:
                "bg-gradient-to-br from-fuchsia-500 to-purple-600 text-white shadow-[0_10px_24px_rgba(168,85,247,0.3)]",
            topGlowClass:
                "from-pink-400/20 via-fuchsia-400/10 to-transparent dark:from-fuchsia-500/22 dark:via-purple-500/8 dark:to-transparent",
            buttonGradientClass:
                "from-pink-500 via-fuchsia-500 to-purple-600 text-white shadow-[0_10px_24px_rgba(217,70,239,0.3)]",
            cardHighlightClass:
                "hover:border-fuchsia-400/65 dark:hover:border-fuchsia-400/45",
            glowRgb: "217, 70, 239",
        },
        {
            id: "channel-telegram",
            key: "telegram",
            title: "تلگرام",
            statusLabel: "آنلاین",
            handleText: "@nozhantech_support",
            copyValue: "@nozhantech_support",
            description: "گفتگوی آنلاین با پشتیبان و دریافت پیش‌فاکتور.",
            responseTimeText: "پاسخ در ۱۰ دقیقه",
            ctaLabel: "شروع گفتگو",
            href: "https://t.me/nozhantech_support",
            iconBoxClass:
                "bg-gradient-to-br from-sky-400 to-blue-600 text-white shadow-[0_10px_24px_rgba(14,165,233,0.3)]",
            topGlowClass:
                "from-sky-400/22 via-cyan-400/10 to-transparent dark:from-sky-500/22 dark:via-blue-500/8 dark:to-transparent",
            buttonGradientClass:
                "from-sky-400 via-sky-500 to-blue-600 text-white shadow-[0_10px_24px_rgba(14,165,233,0.3)]",
            cardHighlightClass:
                "hover:border-sky-400/65 dark:hover:border-sky-400/45",
            glowRgb: "14, 165, 233",
        },
        {
            id: "channel-whatsapp",
            key: "whatsapp",
            title: "واتساپ",
            statusLabel: "آنلاین",
            handleText: "۰۹۱۲ ۱۲۳ ۴۵۶۷",
            copyValue: "09121234567",
            description: "سریع‌ترین راه برای مشاوره و ارسال فایل پروژه.",
            responseTimeText: "پاسخ در ۵ دقیقه",
            ctaLabel: "شروع گفتگو",
            href: "https://wa.me/989121234567",
            featuredFastest: true,
            iconBoxClass:
                "bg-gradient-to-br from-emerald-400 to-green-600 text-white shadow-[0_10px_24px_rgba(16,185,129,0.35)]",
            topGlowClass:
                "from-emerald-400/24 via-teal-400/10 to-transparent dark:from-emerald-500/24 dark:via-teal-500/8 dark:to-transparent",
            buttonGradientClass:
                "from-emerald-400 via-emerald-500 to-teal-600 text-white shadow-[0_10px_24px_rgba(16,185,129,0.35)]",
            cardHighlightClass:
                "border-emerald-400/75 ring-1 ring-emerald-400/35 dark:border-emerald-400/50 dark:ring-emerald-400/25",
            glowRgb: "16, 185, 129",
        },
        {
            id: "channel-instagram",
            key: "instagram",
            title: "اینستاگرام",
            statusLabel: "آنلاین",
            handleText: "@nozhantech",
            copyValue: "@nozhantech",
            description: "نمونه‌کارها و محتوای آموزشی؛ مستقیم دایرکت بده.",
            responseTimeText: "پاسخ در ۲ ساعت",
            ctaLabel: "ارسال دایرکت",
            href: "https://instagram.com/nozhantech",
            iconBoxClass:
                "bg-gradient-to-br from-amber-400 via-pink-500 to-purple-600 text-white shadow-[0_10px_24px_rgba(236,72,153,0.3)]",
            topGlowClass:
                "from-amber-400/20 via-pink-400/10 to-transparent dark:from-pink-500/20 dark:via-purple-500/8 dark:to-transparent",
            buttonGradientClass:
                "from-amber-400 via-pink-500 to-purple-600 text-white shadow-[0_10px_24px_rgba(236,72,153,0.3)]",
            cardHighlightClass:
                "hover:border-pink-400/65 dark:hover:border-pink-400/45",
            glowRgb: "236, 72, 153",
        },
    ],
};
