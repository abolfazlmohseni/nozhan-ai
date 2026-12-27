export interface CompatibilityRowItem {
    id: string;
    toolName: string;
    testedVersion: string;
    statusLabel: string;
    isCompatible: boolean;
}

export interface TestedPlatformBadge {
    id: string;
    label: string;
}

export interface TemplateCompatibilitySectionData {
    badge: string;
    heading: string;
    subtitle: string;
    certificate: {
        percentageText: string;
        percentageLabel: string;
        title: string;
        lastTestLabel: string;
        platformsTitle: string;
        platforms: TestedPlatformBadge[];
    };
    rows: CompatibilityRowItem[];
}

export const TEMPLATE_COMPATIBILITY_DATA: TemplateCompatibilitySectionData = {
    badge: "سازگاری و نیازمندی‌ها",
    heading: "سازگار با ابزارهایی که می‌شناسید",
    subtitle: "همه‌ٔ نسخه‌ها روی آخرین به‌روزرسانی‌ها تست شده‌اند.",
    certificate: {
        percentageText: "۱۰۰٪",
        percentageLabel: "سازگاری",
        title: "گواهی تست سازگاری",
        lastTestLabel: "آخرین تست کامل: ۱۴۰۵/۰۸/۱۵",
        platformsTitle: "تست‌شده روی",
        platforms: [
            { id: "chrome", label: "Chrome" },
            { id: "safari", label: "Safari" },
            { id: "firefox", label: "Firefox" },
            { id: "edge", label: "Edge" },
            { id: "android", label: "Android" },
            { id: "ios", label: "iOS" },
        ],
    },
    rows: [
        {
            id: "wordpress",
            toolName: "وردپرس",
            testedVersion: "۶.۴ تا ۶.۸",
            statusLabel: "سازگار",
            isCompatible: true,
        },
        {
            id: "woocommerce",
            toolName: "ووکامرس",
            testedVersion: "۸.x و ۹.x",
            statusLabel: "سازگار",
            isCompatible: true,
        },
        {
            id: "elementor",
            toolName: "المنتور",
            testedVersion: "۳.۲۰ به بالا",
            statusLabel: "سازگار",
            isCompatible: true,
        },
        {
            id: "gutenberg",
            toolName: "ویرایشگر گوتنبرگ",
            testedVersion: "پشتیبانی کامل",
            statusLabel: "سازگار",
            isCompatible: true,
        },
        {
            id: "rtl-persian",
            toolName: "راست‌چین و فونت فارسی",
            testedVersion: "پیش‌فرض",
            statusLabel: "سازگار",
            isCompatible: true,
        },
        {
            id: "jalali-calendar",
            toolName: "تقویم شمسی",
            testedVersion: "داخلی",
            statusLabel: "سازگار",
            isCompatible: true,
        },
        {
            id: "iran-gateways",
            toolName: "درگاه‌های پرداخت ایرانی",
            testedVersion: "زرین‌پال، پی‌پینگ، سامان",
            statusLabel: "سازگار",
            isCompatible: true,
        },
        {
            id: "php",
            toolName: "PHP",
            testedVersion: "۷.۴ تا ۸.۳",
            statusLabel: "سازگار",
            isCompatible: true,
        },
    ],
};