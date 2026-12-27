export type ServiceIconKey =
    | "code"
    | "ai"
    | "shield"
    | "globe"
    | "monitor"
    | "trending";

export interface ServiceItem {
    id: string;
    title: string;
    shortDescription: string;
    fullDescription: string;
    icon: ServiceIconKey;
    iconBoxLight: string;
    iconBoxDark: string;
    glowRgba: string;
    highlights: string[];
}

export const SERVICES_LIST: ServiceItem[] = [
    {
        id: "web-app",
        title: "توسعه وب و اپلیکیشن",
        shortDescription:
            "وب‌سایت‌ها و اپلیکیشن‌های سریع، واکنش‌گرا و مقیاس‌پذیر با جدیدترین استانداردهای مهندسی نرم‌افزار.",
        fullDescription:
            "طراحی و پیاده‌سازی سامانه‌های تحت وب، داشبوردهای مدیریتی و اپلیکیشن‌های مدرن با Next.js، React، TypeScript و معماری ماژولار با تمرکز بر سرعت و پایداری بلندمدت.",
        icon: "code",
        iconBoxLight: "bg-sky-100/90 text-[#08738C]",
        iconBoxDark: "dark:bg-sky-500/15 dark:text-cyan-300",
        glowRgba: "rgba(14, 165, 233, 0.24)",
        highlights: [
            "معماری ماژولار و قابل توسعه",
            "عملکرد بهینه در موبایل و دسکتاپ",
            "اتصال امن به API و دیتابیس",
        ],
    },
    {
        id: "ai-automation",
        title: "هوش مصنوعی و اتوماسیون",
        shortDescription:
            "مدل‌های هوشمند و جریان‌های کاری خودکار که زمان و هزینه را کاهش می‌دهند و تصمیم‌گیری را دقیق‌تر می‌کنند.",
        fullDescription:
            "یکپارچه‌سازی دستیارهای هوشمند، پردازش خودکار داده‌ها و اتوماسیون فرآیندهای تکراری کسب‌وکار برای افزایش بهره‌وری تیم و کاهش خطای انسانی.",
        icon: "ai",
        iconBoxLight: "bg-cyan-100/90 text-[#08738C]",
        iconBoxDark: "dark:bg-cyan-500/15 dark:text-cyan-300",
        glowRgba: "rgba(6, 182, 212, 0.25)",
        highlights: [
            "خودکارسازی جریان‌های کاری و ارتباطات",
            "پاسخ‌گویی و دستیار هوشمند اختصاصی",
            "کاهش زمان عملیات روزمره تا چند برابر",
        ],
    },
    {
        id: "cloud-security",
        title: "زیرساخت ابری و امنیت",
        shortDescription:
            "معماری ابری پایدار با پایش لحظه‌ای و لایه‌های امنیتی چندگانه برای محافظت از داده‌های شما.",
        fullDescription:
            "استقرار ایمن، تنظیم دسترسی‌ها، بکاپ‌گیری منظم و مانیتورینگ مداوم سرورها و سرویس‌ها تا پروژه شما در اوج ترافیک هم پایدار و امن بماند.",
        icon: "shield",
        iconBoxLight: "bg-indigo-100/90 text-indigo-700",
        iconBoxDark: "dark:bg-indigo-500/15 dark:text-indigo-300",
        glowRgba: "rgba(99, 102, 241, 0.25)",
        highlights: [
            "لایه امنیتی چندمرحله‌ای و ایزوله‌سازی",
            "پایش وضعیت و دسترس‌پذیری پایدار",
            "آماده برای مقیاس‌پذیری بدون قطعی",
        ],
    },
    {
        id: "wordpress",
        title: "سایت‌های وردپرس",
        shortDescription:
            "وب‌سایت‌های شرکتی و فروشگاهی با وردپرس؛ سریع، ایمن و آسان در مدیریت.",
        fullDescription:
            "ساخت قالب و افزونه اختصاصی، پیاده‌سازی فروشگاه‌های حرفه‌ای و بهینه‌سازی پنل مدیریت برای کسب‌وکارهایی که به سرعت تحویل و مدیریت ساده نیاز دارند.",
        icon: "globe",
        iconBoxLight: "bg-purple-100/90 text-purple-700",
        iconBoxDark: "dark:bg-purple-500/15 dark:text-purple-300",
        glowRgba: "rgba(168, 85, 247, 0.24)",
        highlights: [
            "طراحی اختصاصی و بهینه‌شده برای فروش",
            "پنل کاربری روان برای مدیریت محتوا",
            "افزودن قابلیت‌های سفارشی متناسب با بیزینس",
        ],
    },
    {
        id: "ui-ux",
        title: "طراحی UI/UX",
        shortDescription:
            "رابط‌های زیبا و کاربرپسند که بازدیدکننده را به مشتری تبدیل می‌کند.",
        fullDescription:
            "طراحی تجربه کاربری شفاف، دیزاین سیستم یکپارچه و رابط‌های بصری مدرن برای وب و موبایل که هم چشم‌نواز باشد و هم مسیر تبدیل کاربر را ساده کند.",
        icon: "monitor",
        iconBoxLight: "bg-fuchsia-100/90 text-fuchsia-700",
        iconBoxDark: "dark:bg-fuchsia-500/15 dark:text-fuchsia-300",
        glowRgba: "rgba(217, 70, 239, 0.24)",
        highlights: [
            "دیزاین سیستم منظم در حالت روشن و تیره",
            "تمرکز بر خوانایی، سلسله‌مراتب و تبدیل",
            "تحویل دقیق و هماهنگ با کدنویسی فرانت‌اند",
        ],
    },
    {
        id: "seo-speed",
        title: "سئو و بهینه‌سازی سرعت",
        shortDescription:
            "رتبهٔ بهتر در گوگل و بارگذاری فوق‌سریع با بهینه‌سازی فنی و محتوایی.",
        fullDescription:
            "بهبود شاخص‌های سرعت بارگذاری، ساختار فنی صفحات، اسکیماها و استراتژی محتوایی برای جذب ترافیک هدفمند و ماندگار از موتورهای جستجو.",
        icon: "trending",
        iconBoxLight: "bg-violet-100/90 text-violet-700",
        iconBoxDark: "dark:bg-violet-500/15 dark:text-violet-300",
        glowRgba: "rgba(139, 92, 246, 0.24)",
        highlights: [
            "بهینه‌سازی سرعت لود و دارایی‌ها",
            "ساختار سئوی فنی و ایندکس استاندارد",
            "گزارش‌دهی شفاف و قابل اندازه‌گیری",
        ],
    },
];