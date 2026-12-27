export interface ServiceOfferCardItem {
    id: string;
    anchorId: string;
    title: string;
    description: string;
    badge?: string;
    featured?: boolean;
    iconKey: "wordpress" | "custom" | "seo" | "instagram";
    href: string;
    iconBgClass: string;
    glowRgba: string;
}

export interface WhyNozhanStepItem {
    id: string;
    numberLabel: string;
    title: string;
    description: string;
    badgeBgClass: string;
    watermarkColorClass: string;
    glowRgba: string;
}

export const SERVICE_OFFER_CARDS: ServiceOfferCardItem[] = [
    {
        id: "wordpress",
        anchorId: "wordpress",
        title: "طراحی سایت وردپرسی",
        description:
            "راه‌اندازی سایت شرکتی یا فروشگاه قابل‌مدیریت با وردپرس.",
        badge: "محبوب‌ترین",
        featured: true,
        iconKey: "wordpress",
        href: "/#pricing",
        iconBgClass:
            "from-cyan-400 via-sky-500 to-indigo-500 text-slate-950 shadow-cyan-500/25",
        glowRgba: "rgba(34, 211, 238, 0.24)",
    },
    {
        id: "custom-dev",
        anchorId: "custom-dev",
        title: "طراحی سایت اختصاصی",
        description:
            "طراحی و توسعه بر اساس فرایندهای کسب‌وکار، بدون محدودیت قالب آماده.",
        iconKey: "custom",
        href: "/#pricing",
        iconBgClass:
            "from-violet-500 via-indigo-500 to-purple-600 text-white shadow-indigo-500/25",
        glowRgba: "rgba(139, 92, 246, 0.24)",
    },
    {
        id: "seo-speed",
        anchorId: "seo-speed",
        title: "سئو و بهینه‌سازی",
        description:
            "بهبود سئوی فنی و محتوا برای جذب بازدید مرتبط از جست‌وجو.",
        iconKey: "seo",
        href: "/#pricing",
        iconBgClass:
            "from-teal-400 via-cyan-500 to-sky-600 text-slate-950 shadow-teal-500/25",
        glowRgba: "rgba(20, 184, 166, 0.24)",
    },
    {
        id: "instagram",
        anchorId: "instagram",
        title: "مدیریت اینستاگرام",
        description:
            "برنامه‌ریزی محتوا، طراحی پست و ریلز و گزارش عملکرد پیج.",
        iconKey: "instagram",
        href: "/#pricing",
        iconBgClass:
            "from-purple-500 via-fuchsia-500 to-pink-500 text-white shadow-fuchsia-500/25",
        glowRgba: "rgba(217, 70, 239, 0.24)",
    },
];

export const WHY_NOZHAN_STEPS: WhyNozhanStepItem[] = [
    {
        id: "transparent-schedule",
        numberLabel: "01",
        title: "زمان‌بندی و هزینهٔ شفاف",
        description:
            "مراحل، هزینه و موارد تحویلی را پیش از شروع با شما مرور می‌کنیم.",
        badgeBgClass: "bg-cyan-500 text-slate-950",
        watermarkColorClass: "text-cyan-400/20 dark:text-cyan-400/15",
        glowRgba: "rgba(34, 211, 238, 0.2)",
    },
    {
        id: "brand-aligned-ui",
        numberLabel: "02",
        title: "طراحی متناسب با برند",
        description:
            "ظاهر و ساختار سایت را بر اساس هویت برند و نیاز کاربران شما طراحی می‌کنیم.",
        badgeBgClass: "bg-indigo-500 text-white",
        watermarkColorClass: "text-indigo-400/20 dark:text-indigo-400/15",
        glowRgba: "rgba(99, 102, 241, 0.2)",
    },
    {
        id: "speed-technical-seo",
        numberLabel: "03",
        title: "سرعت و سئوی فنی",
        description:
            "به سرعت بارگذاری، نمایش در موبایل و ساختار قابل‌رشد توجه می‌کنیم.",
        badgeBgClass: "bg-teal-500 text-slate-950",
        watermarkColorClass: "text-teal-400/20 dark:text-teal-400/15",
        glowRgba: "rgba(20, 184, 166, 0.2)",
    },
    {
        id: "post-launch-support",
        numberLabel: "04",
        title: "پشتیبانی پس از تحویل",
        description:
            "برای مدیریت سایت آموزش می‌دهیم و مسیر پشتیبانی را مشخص می‌کنیم.",
        badgeBgClass: "bg-pink-500 text-white",
        watermarkColorClass: "text-pink-400/20 dark:text-pink-400/15",
        glowRgba: "rgba(236, 72, 153, 0.2)",
    },
];