export interface ServiceThemeData {
    slug: string;
    eyebrow: string;
    accentTextClass: string;
    accentBgClass: string;
    accentBorderClass: string;
    accentDotClass: string;
    titleGradientClass: string;
    primaryBtnClass: string;
    heroGlowPrimary: string;
    heroGlowSecondary: string;
    spotlightRgba: string;
    ctaBgClass: string;
    scoreSurfaceClass: string;
    showcaseImage: string | null;
    marqueeItems: string[];
    metrics: Array<{ label: string; value: string }>;
    scoreRings: Array<{ label: string; score: number; stroke: string; glow: string }>;
    deliverables: Array<{ title: string; description: string }>;
    workflow: Array<{ step: string; title: string; description: string }>;
    faqs: Array<{ question: string; answer: string }>;
}

const DEFAULT_THEME: ServiceThemeData = {
    slug: "default",
    eyebrow: "خدمات تخصصی نوژان تک",
    accentTextClass: "text-[#08738C] dark:text-cyan-300",
    accentBgClass: "bg-cyan-500/10 dark:bg-cyan-500/12",
    accentBorderClass: "border-cyan-500/25 dark:border-cyan-400/25",
    accentDotClass: "bg-cyan-500 dark:bg-cyan-400",
    titleGradientClass: "from-cyan-600 via-indigo-500 to-violet-600 dark:from-cyan-300 dark:via-indigo-300 dark:to-violet-300",
    primaryBtnClass: "bg-gradient-to-l from-violet-400 via-indigo-300 to-cyan-300 text-slate-900 dark:from-violet-500 dark:via-indigo-400 dark:to-cyan-400 dark:text-slate-950",
    heroGlowPrimary: "rgba(34, 211, 238, 0.24)",
    heroGlowSecondary: "rgba(139, 92, 246, 0.2)",
    spotlightRgba: "rgba(34, 211, 238, 0.18)",
    ctaBgClass: "bg-gradient-to-bl from-cyan-50/90 via-white to-indigo-50/85 dark:from-[#0b1f2e]/90 dark:via-[#0d1124]/92 dark:to-[#1a1130]/90",
    scoreSurfaceClass: "border-cyan-200/80 bg-gradient-to-l from-cyan-50/70 via-sky-50/60 to-indigo-50/70 dark:border-cyan-400/15 dark:from-[#0a1f29]/82 dark:via-[#0c1626]/82 dark:to-[#15122b]/82",
    showcaseImage: "/images/portfolio-custom.jpg",
    marqueeItems: [
        "معماری مدرن و مقیاس‌پذیر",
        "سرعت و سئوی استاندارد",
        "امنیت و کنترل دسترسی دقیق",
        "پشتیبانی واقعی پس از تحویل",
        "گزارش‌دهی شفاف در پنل مشتری",
    ],
    metrics: [
        { label: "رضایت مشتریان", value: "98%" },
        { label: "آپتایم سرویس‌ها", value: "99.9%" },
        { label: "سرعت بارگذاری", value: "<1.3s" },
        { label: "تحویل مرحله‌به‌مرحله", value: "100%" },
    ],
    scoreRings: [
        { label: "کیفیت فنی", score: 97, stroke: "#06b6d4", glow: "rgba(6,182,212,0.45)" },
        { label: "سرعت و عملکرد", score: 95, stroke: "#6366f1", glow: "rgba(99,102,241,0.45)" },
        { label: "تجربه کاربری", score: 96, stroke: "#8b5cf6", glow: "rgba(139,92,246,0.45)" },
        { label: "امنیت و پایداری", score: 99, stroke: "#10b981", glow: "rgba(16,185,129,0.45)" },
    ],
    deliverables: [
        { title: "طراحی واکنش‌گرا و اختصاصی", description: "چیدمان یکپارچه در موبایل، تبلت و دسکتاپ با تم روشن و تیره." },
        { title: "معماری تمیز و مستندسازی‌شده", description: "ساختار ماژولار تا توسعه‌های بعدی سریع، کم‌هزینه و بی‌دردسر باشد." },
        { title: "سئو و عملکرد بهینه", description: "رعایت استانداردهای Core Web Vitals، متادیتا و اسکیما از روز اول." },
        { title: "آموزش و پشتیبانی پس از لانچ", description: "همراهی فنی واقعی در کنار شما پس از تحویل نهایی پروژه." },
    ],
    workflow: [
        { step: "۰۱", title: "جلسه کشف و نیازسنجی", description: "بررسی دقیق اهداف تجاری، مخاطبان و اولویت‌های پروژه شما." },
        { step: "۰۲", title: "پیشنهاد معماری و طراحی", description: "تعیین نقشه راه، زمان‌بندی، هزینه شفاف و طراحی پیش‌نمایش بصری." },
        { step: "۰۳", title: "اجرا و گزارش شفاف", description: "پیشرفت اسپرینت‌به‌اسپرینت و امکان بررسی مستقیم خروجی در پنل." },
        { step: "۰۴", title: "آزمون نهایی و راه‌اندازی", description: "تست سرعت، امنیت، سئو و تحویل همراه با آموزش و پشتیبانی." },
    ],
    faqs: [
        {
            question: "هزینه و زمان اجرای این خدمت چگونه محاسبه می‌شود؟",
            answer: "بر اساس محدوده امکانات، طراحی اختصاصی و یکپارچه‌سازی‌های موردنیاز شما برآورد دقیق در پروپوزال شفاف و پیش از شروع قرارداد اعلام می‌شود.",
        },
        {
            question: "آیا امکان پیگیری مراحل کار به‌صورت آنلاین وجود دارد؟",
            answer: "بله، تمام کارفرمایان نوژان تک به پنل اختصاصی مشتریان دسترسی دارند و وضعیت تسک‌ها، قرارداد و فاکتورها را لحظه‌ای می‌بینند.",
        },
        {
            question: "بعد از تحویل پروژه پشتیبانی دارید؟",
            answer: "بله، علاوه بر دوره پشتیبانی اولیه، پکیج‌های پشتیبانی و توسعه ماهانه برای حفظ امنیت، سرعت و رشد مستمر در دسترس است.",
        },
    ],
};

export const SERVICE_THEME_MAP: Record<string, Partial<ServiceThemeData>> = {
    wordpress: {
        eyebrow: "طراحی سایت وردپرسی اختصاصی و سبک",
        accentTextClass: "text-teal-700 dark:text-teal-300",
        accentBgClass: "bg-teal-500/10 dark:bg-teal-500/12",
        accentBorderClass: "border-teal-500/25 dark:border-teal-400/25",
        accentDotClass: "bg-teal-500 dark:bg-teal-400",
        titleGradientClass: "from-emerald-600 via-teal-500 to-cyan-600 dark:from-emerald-300 dark:via-teal-300 dark:to-cyan-300",
        primaryBtnClass: "bg-gradient-to-l from-teal-500 via-emerald-500 to-cyan-500 text-white shadow-[0_12px_30px_rgba(20,184,166,0.3)]",
        heroGlowPrimary: "rgba(20, 184, 166, 0.25)",
        heroGlowSecondary: "rgba(56, 189, 248, 0.18)",
        spotlightRgba: "rgba(20, 184, 166, 0.18)",
        ctaBgClass: "bg-gradient-to-bl from-emerald-50/90 via-white to-teal-50/85 dark:from-[#08211f]/90 dark:via-[#0b1322] dark:to-[#0a232e]/90",
        scoreSurfaceClass: "border-teal-200/80 bg-gradient-to-l from-emerald-50/70 via-teal-50/60 to-cyan-50/70 dark:border-teal-400/15 dark:from-[#091f1d]/80 dark:via-[#0c1a24]/80 dark:to-[#0a1f29]/80",
        showcaseImage: "/images/portfolio-wordpress.jpg",
        metrics: [
            { label: "امتیاز سرعت موبایل", value: "95+" },
            { label: "مدت تحویل معمول", value: "۲ تا ۴ هفته" },
            { label: "سهولت مدیریت", value: "100%" },
            { label: "سئوی فنی آماده", value: "Schema" },
        ],
    },
    "web-app": {
        eyebrow: "مهندسی نرم‌افزار اختصاصی با Next.js و Node.js",
        accentTextClass: "text-indigo-700 dark:text-cyan-300",
        accentBgClass: "bg-indigo-500/10 dark:bg-indigo-500/15",
        accentBorderClass: "border-indigo-500/25 dark:border-indigo-400/25",
        accentDotClass: "bg-indigo-500 dark:bg-cyan-400",
        titleGradientClass: "from-indigo-600 via-blue-600 to-cyan-500 dark:from-indigo-300 dark:via-sky-300 dark:to-cyan-300",
        primaryBtnClass: "bg-gradient-to-l from-indigo-500 via-blue-500 to-cyan-400 text-white dark:text-slate-950 shadow-[0_12px_30px_rgba(99,102,241,0.34)]",
        heroGlowPrimary: "rgba(99, 102, 241, 0.28)",
        heroGlowSecondary: "rgba(34, 211, 238, 0.22)",
        spotlightRgba: "rgba(99, 102, 241, 0.2)",
        ctaBgClass: "bg-gradient-to-bl from-indigo-50/90 via-white to-sky-50/85 dark:from-[#0c1028]/95 dark:via-[#080d1d] dark:to-[#091c2b]/95",
        scoreSurfaceClass: "border-indigo-200/80 bg-gradient-to-l from-indigo-50/70 via-blue-50/60 to-cyan-50/70 dark:border-indigo-400/18 dark:from-[#0e122c]/85 dark:via-[#0b152a]/85 dark:to-[#091e2e]/85",
        showcaseImage: "/images/portfolio-custom.jpg",
    },
    "ui-ux": {
        eyebrow: "طراحی تجربه کاربری و دیزاین سیستم مدرن",
        accentTextClass: "text-fuchsia-700 dark:text-fuchsia-300",
        accentBgClass: "bg-fuchsia-500/10 dark:bg-fuchsia-500/12",
        accentBorderClass: "border-fuchsia-500/25 dark:border-fuchsia-400/25",
        accentDotClass: "bg-fuchsia-500 dark:bg-fuchsia-400",
        titleGradientClass: "from-fuchsia-600 via-pink-500 to-rose-500 dark:from-fuchsia-300 dark:via-pink-300 dark:to-rose-300",
        primaryBtnClass: "bg-gradient-to-l from-fuchsia-500 via-pink-500 to-rose-500 text-white shadow-[0_12px_30px_rgba(217,70,239,0.28)]",
        heroGlowPrimary: "rgba(217, 70, 239, 0.25)",
        heroGlowSecondary: "rgba(244, 63, 94, 0.18)",
        spotlightRgba: "rgba(217, 70, 239, 0.18)",
        ctaBgClass: "bg-gradient-to-bl from-fuchsia-50/90 via-white to-rose-50/85 dark:from-[#210f26]/92 dark:via-[#120d1f] dark:to-[#24101a]/90",
        scoreSurfaceClass: "border-fuchsia-200/80 bg-gradient-to-l from-fuchsia-50/70 via-pink-50/60 to-rose-50/70 dark:border-fuchsia-400/18 dark:from-[#201026]/82 dark:via-[#1a1022]/82 dark:to-[#24101a]/82",
        showcaseImage: "/images/portfolio-shop.jpg",
    },
    "seo-speed": {
        eyebrow: "رشد ارگانیک و بهینه‌سازی Core Web Vitals",
        accentTextClass: "text-emerald-700 dark:text-emerald-300",
        accentBgClass: "bg-emerald-500/10 dark:bg-emerald-500/12",
        accentBorderClass: "border-emerald-500/25 dark:border-emerald-400/25",
        accentDotClass: "bg-emerald-500 dark:bg-emerald-400",
        titleGradientClass: "from-emerald-600 via-teal-500 to-amber-500 dark:from-emerald-300 dark:via-teal-300 dark:to-amber-300",
        primaryBtnClass: "bg-gradient-to-l from-emerald-500 via-teal-500 to-cyan-500 text-white shadow-[0_12px_30px_rgba(16,185,129,0.28)]",
        heroGlowPrimary: "rgba(16, 185, 129, 0.25)",
        heroGlowSecondary: "rgba(245, 158, 11, 0.16)",
        spotlightRgba: "rgba(16, 185, 129, 0.18)",
        ctaBgClass: "bg-gradient-to-bl from-emerald-50/90 via-white to-amber-50/80 dark:from-[#092118]/90 dark:via-[#0b1320] dark:to-[#1f1a0d]/88",
        scoreSurfaceClass: "border-emerald-200/80 bg-gradient-to-l from-emerald-50/75 via-teal-50/60 to-amber-50/65 dark:border-emerald-400/18 dark:from-[#091f17]/82 dark:via-[#0b1a20]/82 dark:to-[#1c180e]/82",
        showcaseImage: "/images/portfolio-wordpress.jpg",
    },
    "ai-automation": {
        eyebrow: "هوش مصنوعی کاربردی و اتوماسیون فرآیندهای کسب‌وکار",
        accentTextClass: "text-cyan-700 dark:text-cyan-300",
        accentBgClass: "bg-cyan-500/10 dark:bg-cyan-500/12",
        accentBorderClass: "border-cyan-500/25 dark:border-cyan-400/25",
        accentDotClass: "bg-cyan-500 dark:bg-cyan-400",
        titleGradientClass: "from-cyan-600 via-sky-500 to-indigo-600 dark:from-cyan-300 dark:via-sky-300 dark:to-indigo-300",
        primaryBtnClass: "bg-gradient-to-l from-cyan-400 via-sky-400 to-indigo-500 text-slate-950 shadow-[0_12px_30px_rgba(34,211,238,0.28)]",
        heroGlowPrimary: "rgba(6, 182, 212, 0.28)",
        heroGlowSecondary: "rgba(99, 102, 241, 0.22)",
        spotlightRgba: "rgba(6, 182, 212, 0.2)",
        ctaBgClass: "bg-gradient-to-bl from-cyan-50/90 via-white to-sky-50/85 dark:from-[#081f28]/92 dark:via-[#0a1024] dark:to-[#101630]/90",
        scoreSurfaceClass: "border-cyan-200/80 bg-gradient-to-l from-cyan-50/75 via-sky-50/60 to-indigo-50/70 dark:border-cyan-400/18 dark:from-[#081e28]/82 dark:via-[#0a1628]/82 dark:to-[#111530]/82",
        showcaseImage: "/images/portfolio-custom.jpg",
    },
    "cloud-security": {
        eyebrow: "زیرساخت ابری پایدار، پایش لحظه‌ای و امنیت چندلایه",
        accentTextClass: "text-violet-700 dark:text-violet-300",
        accentBgClass: "bg-violet-500/10 dark:bg-violet-500/12",
        accentBorderClass: "border-violet-500/25 dark:border-violet-400/25",
        accentDotClass: "bg-violet-500 dark:bg-violet-400",
        titleGradientClass: "from-violet-600 via-indigo-500 to-sky-500 dark:from-violet-300 dark:via-indigo-300 dark:to-sky-300",
        primaryBtnClass: "bg-gradient-to-l from-violet-500 via-indigo-500 to-sky-500 text-white shadow-[0_12px_30px_rgba(139,92,246,0.3)]",
        heroGlowPrimary: "rgba(139, 92, 246, 0.28)",
        heroGlowSecondary: "rgba(14, 165, 233, 0.2)",
        spotlightRgba: "rgba(139, 92, 246, 0.2)",
        ctaBgClass: "bg-gradient-to-bl from-violet-50/90 via-white to-indigo-50/85 dark:from-[#170f2b]/92 dark:via-[#0c1024] dark:to-[#0a1b2e]/90",
        scoreSurfaceClass: "border-violet-200/80 bg-gradient-to-l from-violet-50/75 via-indigo-50/60 to-sky-50/70 dark:border-violet-400/18 dark:from-[#160f2a]/82 dark:via-[#0f142a]/82 dark:to-[#0a1b2e]/82",
        showcaseImage: "/images/portfolio-custom.jpg",
    },
};

export function getServiceTheme(slug: string): ServiceThemeData {
    const key = slug.toLowerCase().trim();
    const override = SERVICE_THEME_MAP[key] ?? {};
    return {
        ...DEFAULT_THEME,
        ...override,
        slug: key,
    };
}
