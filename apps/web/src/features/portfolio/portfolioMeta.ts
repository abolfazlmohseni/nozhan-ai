import type { PortfolioProjectItem } from "@/features/marketing/data/portfolioAndPricing";

export type PortfolioLayoutKind = "wordpress" | "custom" | "shop" | "default";

export interface PortfolioCategoryMeta {
    slug: string;
    label: string;
    shortLabel: string;
    eyebrow: string;
    heroTitleLine1: string;
    heroTitleHighlight: string;
    heroTitle: string;
    heroDescription: string;
    seoTitle: string;
    seoDescription: string;
    layout: PortfolioLayoutKind;
    heroImage: string;
    accentTextClass: string;
    accentBorderClass: string;
    accentBgClass: string;
    accentDotClass: string;
    titleGradientClass: string;
    primaryBtnClass: string;
    heroGlowPrimary: string;
    heroGlowSecondary: string;
    spotlightRgba: string;
    ctaBgClass: string;
    scoreSurfaceClass: string;
    heroGradientClass: string;
    marqueeItems: string[];
    highlights: Array<{ title: string; description: string }>;
    metrics: Array<{ label: string; value: string }>;
    scoreRings: Array<{ label: string; score: number; stroke: string; glow: string }>;
    workflow: Array<{ step: string; title: string; description: string }>;
    comparison: Array<{ feature: string; standard: string; nozhan: string }>;
    faqs: Array<{ question: string; answer: string }>;
}

export const PORTFOLIO_CATEGORY_MAP: Record<string, PortfolioCategoryMeta> = {
    wordpress: {
        slug: "wordpress",
        label: "وردپرس و سایت‌های شرکتی",
        shortLabel: "وردپرس",
        eyebrow: "استودیو طراحی محتوامحور و فوق‌سریع",
        heroTitleLine1: "وب‌سایت‌های وردپرسی",
        heroTitleHighlight: "زیبا، سریع و بی‌دردسر",
        heroTitle: "وب‌سایت‌های وردپرسی زیبا، سریع و بی‌دردسر",
        heroDescription:
            "وب‌سایت‌های شرکتی، کلینیکی و محتوایی ساخته‌شده روی هسته سبک وردپرس با امتیاز سرعت بالای ۹۴، ساختار سئوی فنی دقیق و پنل مدیریت کاملاً فارسی که تیم شما عاشق کار با آن می‌شود.",
        seoTitle: "نمونه‌کارهای طراحی سایت وردپرس | نوژان تک",
        seoDescription:
            "مجموعه پروژه‌های طراحی وب‌سایت وردپرسی، شرکتی و محتوامحور با سرعت بارگذاری بالا، سئوی استاندارد و مدیریت آسان توسط تیم نوژان تک.",
        layout: "wordpress",
        heroImage: "/images/portfolio-wordpress.jpg",
        accentTextClass: "text-teal-700 dark:text-teal-300",
        accentBorderClass: "border-teal-500/25 dark:border-teal-400/25",
        accentBgClass: "bg-teal-500/8 dark:bg-teal-500/10",
        accentDotClass: "bg-teal-500 dark:bg-teal-400",
        titleGradientClass:
            "from-emerald-600 via-teal-500 to-cyan-600 dark:from-emerald-300 dark:via-teal-300 dark:to-cyan-300",
        primaryBtnClass:
            "bg-gradient-to-l from-teal-500 via-emerald-500 to-cyan-500 text-white shadow-[0_12px_30px_rgba(20,184,166,0.3)]",
        heroGlowPrimary: "rgba(20, 184, 166, 0.24)",
        heroGlowSecondary: "rgba(56, 189, 248, 0.18)",
        spotlightRgba: "rgba(20, 184, 166, 0.18)",
        ctaBgClass:
            "bg-gradient-to-bl from-emerald-50/90 via-white to-teal-50/85 dark:from-[#08211f]/90 dark:via-[#0b1322] dark:to-[#0a232e]/90",
        scoreSurfaceClass:
            "border-teal-200/80 bg-gradient-to-l from-emerald-50/70 via-teal-50/60 to-cyan-50/70 dark:border-teal-400/15 dark:from-[#091f1d]/80 dark:via-[#0c1a24]/80 dark:to-[#0a1f29]/80",
        heroGradientClass:
            "from-teal-500/15 via-emerald-500/8 to-transparent dark:from-teal-500/15 dark:via-emerald-500/8 dark:to-transparent",
        marqueeItems: [
            "سرعت لود زیر ۱.۲ ثانیه",
            "طراحی اختصاصی با هسته سبک",
            "پنل مدیریت کاملاً فارسی",
            "سئوی فنی و Schema آماده",
            "امنیت سخت‌سازی‌شده و بکاپ خودکار",
            "ویرایش آسان بدون دانش کدنویسی",
        ],
        highlights: [
            { title: "طراحی کاملاً اختصاصی، نه قالب کپی", description: "هویت بصری برند شما از صفر طراحی می‌شود تا در ذهن مخاطب ماندگار بماند." },
            { title: "سرعت واقعی روی موبایل", description: "کشینگ هوشمند، حذف افزونه‌های سنگین و بهینه‌سازی Core Web Vitals." },
            { title: "مدیریت محتوا در چند دقیقه", description: "تیم شما بدون نیاز به برنامه‌نویس صفحات، مقالات و پروژه‌ها را مدیریت می‌کند." },
        ],
        metrics: [
            { label: "میانگین امتیاز سرعت", value: "95+" },
            { label: "زمان تحویل معمول", value: "۲ تا ۴ هفته" },
            { label: "رشد تماس‌های ورودی", value: "+140%" },
            { label: "سازگاری سئوی فنی", value: "100%" },
        ],
        scoreRings: [
            { label: "سرعت موبایل", score: 95, stroke: "#14b8a6", glow: "rgba(20,184,166,0.45)" },
            { label: "سئوی فنی", score: 100, stroke: "#10b981", glow: "rgba(16,185,129,0.45)" },
            { label: "دسترس‌پذیری", score: 96, stroke: "#06b6d4", glow: "rgba(6,182,212,0.45)" },
            { label: "بهترین شیوه‌ها", score: 98, stroke: "#0ea5e9", glow: "rgba(14,165,233,0.45)" },
        ],
        workflow: [
            { step: "۰۱", title: "استراتژی و معماری محتوا", description: "نقشه سایت، مسیر کاربر و نیازهای سئو پیش از شروع طراحی بسته می‌شود." },
            { step: "۰۲", title: "طراحی بصری اختصاصی", description: "وایرفریم و رابط گرافیکی منطبق با هویت برند شما در دسکتاپ و موبایل." },
            { step: "۰۳", title: "پیاده‌سازی سبک وردپرس", description: "کدنویسی تمیز، فیلدهای اختصاصی و پرهیز از افزونه‌های سنگین و اضافی." },
            { step: "۰۴", title: "تست سرعت، آموزش و لانچ", description: "تنظیم امنیت، کشینگ، آموزش ویدیویی تیم و پشتیبانی پس از راه‌اندازی." },
        ],
        comparison: [
            { feature: "سرعت بارگذاری موبایل", standard: "۴ تا ۷ ثانیه (قالب سنگین)", nozhan: "زیر ۱.۳ ثانیه با هسته بهینه" },
            { feature: "امنیت و به‌روزرسانی", standard: "وابستگی به ده‌ها افزونه متفرقه", nozhan: "سخت‌سازی شده با حداقل افزونه" },
            { feature: "سئوی ساختاریافته", standard: "تنظیمات اولیه بدون اسکیما", nozhan: "ساختار هدینگ و اسکیمای استاندارد" },
            { feature: "آموزش و پشتیبانی", standard: "تحویل فایل و اتمام کار", nozhan: "آموزش تیم + همراهی واقعی پس از لانچ" },
        ],
        faqs: [
            {
                question: "آیا سایت‌های وردپرسی نوژان تک با قالب‌های آماده ساخته می‌شوند؟",
                answer: "خیر؛ ظاهر و چیدمان سایت دقیقاً متناسب با برند و مخاطب شما طراحی می‌شود و تنها از هسته سبک و بهینه برای سرعت و امنیت بالا استفاده می‌کنیم.",
            },
            {
                question: "بعد از تحویل، خودم می‌توانم مطالب و تصاویر را عوض کنم؟",
                answer: "بله، دقیقاً مزیت اصلی این مسیر همین است. پنل مدیریت کاملاً فارسی و ساده در اختیارتان قرار می‌گیرد و آموزش کامل کار با آن داده می‌شود.",
            },
            {
                question: "آیا در آینده می‌توان سایت شرکتی را به فروشگاه تبدیل کرد؟",
                answer: "بله، معماری پروژه‌های وردپرسی ما ماژولار است و هر زمان نیاز باشد می‌توان فروشگاه ووکامرس، رزرو آنلاین یا بخش چندزبانه را اضافه کرد.",
            },
        ],
    },
    custom: {
        slug: "custom",
        label: "کدنویسی اختصاصی و وب‌اپ",
        shortLabel: "کدنویسی اختصاصی",
        eyebrow: "مهندسی نرم‌افزار مقیاس‌پذیر و API-First",
        heroTitleLine1: "سامانه‌ها و وب‌اپ‌های",
        heroTitleHighlight: "اختصاصی برای مقیاس بزرگ",
        heroTitle: "سامانه‌ها و وب‌اپ‌های اختصاصی برای مقیاس بزرگ",
        heroDescription:
            "پلتفرم‌های سفارشی توسعه‌یافته با Next.js، React، TypeScript و Node.js؛ طراحی‌شده برای منطق تجاری خاص، امنیت سازمانی، API اختصاصی و پایداری در اوج ترافیک.",
        seoTitle: "نمونه‌کارهای کدنویسی اختصاصی و وب‌اپ | نوژان تک",
        seoDescription:
            "بررسی پروژه‌های طراحی و توسعه اختصاصی با Next.js، React و Node.js شامل پلتفرم‌های آموزشی، داشبوردهای مدیریتی و سیستم‌های مقیاس‌پذیر.",
        layout: "custom",
        heroImage: "/images/portfolio-custom.jpg",
        accentTextClass: "text-indigo-700 dark:text-cyan-300",
        accentBorderClass: "border-indigo-500/25 dark:border-indigo-400/25",
        accentBgClass: "bg-indigo-500/8 dark:bg-indigo-500/10",
        accentDotClass: "bg-indigo-500 dark:bg-cyan-400",
        titleGradientClass:
            "from-indigo-600 via-blue-600 to-cyan-500 dark:from-indigo-300 dark:via-sky-300 dark:to-cyan-300",
        primaryBtnClass:
            "bg-gradient-to-l from-indigo-500 via-blue-500 to-cyan-400 text-white dark:text-slate-950 shadow-[0_12px_30px_rgba(99,102,241,0.34)]",
        heroGlowPrimary: "rgba(99, 102, 241, 0.28)",
        heroGlowSecondary: "rgba(34, 211, 238, 0.22)",
        spotlightRgba: "rgba(99, 102, 241, 0.2)",
        ctaBgClass:
            "bg-gradient-to-bl from-indigo-50/90 via-white to-sky-50/85 dark:from-[#0c1028]/95 dark:via-[#080d1d] dark:to-[#091c2b]/95",
        scoreSurfaceClass:
            "border-indigo-200/80 bg-gradient-to-l from-indigo-50/70 via-blue-50/60 to-cyan-50/70 dark:border-indigo-400/18 dark:from-[#0e122c]/85 dark:via-[#0b152a]/85 dark:to-[#091e2e]/85",
        heroGradientClass:
            "from-indigo-500/18 via-blue-500/10 to-transparent dark:from-indigo-500/20 dark:via-blue-500/10 dark:to-transparent",
        marqueeItems: [
            "Next.js App Router و SSR",
            "بک‌اند مقیاس‌پذیر Node.js",
            "تایپ‌اسکریپت سرتاسری",
            "معماری API-First و امن",
            "کنترل دسترسی مبتنی بر نقش (RBAC)",
            "پایداری در ترافیک‌های همزمان بالا",
        ],
        highlights: [
            { title: "معماری متناسب با منطق بیزینس", description: "هیچ محدودیتی در قوانین قیمت‌گذاری، پنل‌ها و جریان‌های کاری اختصاصی ندارید." },
            { title: "امنیت در سطح سازمانی", description: "احراز هویت امن، نقش‌بندی دقیق کاربران، رمزنگاری و ثبت گزارش تغییرات." },
            { title: "آماده برای رشد و یکپارچه‌سازی", description: "API تمیز برای اتصال به اپلیکیشن موبایل، CRM، حسابداری و سرویس‌های پرداخت." },
        ],
        metrics: [
            { label: "میانگین آپتایم سامانه‌ها", value: "99.9%" },
            { label: "میانگین پاسخ API", value: "<90ms" },
            { label: "ظرفیت ترافیک کمپین", value: "5x+" },
            { label: "کدنویسی تایپ‌شده", value: "TypeScript" },
        ],
        scoreRings: [
            { label: "عملکرد وب‌اپ", score: 97, stroke: "#6366f1", glow: "rgba(99,102,241,0.5)" },
            { label: "امنیت و کنترل", score: 99, stroke: "#3b82f6", glow: "rgba(59,130,246,0.5)" },
            { label: "مقیاس‌پذیری", score: 98, stroke: "#06b6d4", glow: "rgba(6,182,212,0.5)" },
            { label: "کیفیت معماری", score: 96, stroke: "#8b5cf6", glow: "rgba(139,92,246,0.5)" },
        ],
        workflow: [
            { step: "۰۱", title: "کشف محصول و طراحی معماری", description: "مدل‌سازی دیتابیس، جریان‌های کاربری، امنیت و نقشه API پیش از کدنویسی." },
            { step: "۰۲", title: "طراحی UI/UX و دیزاین سیستم", description: "خلق تجربه کاربری مدرن، کامپوننت‌محور و یکپارچه برای کل سامانه." },
            { step: "۰۳", title: "توسعه چابک و نمایش دمو", description: "پیاده‌سازی اسپرینت‌به‌اسپرینت فرانت‌اند و بک‌اند با گزارش زنده در پنل." },
            { step: "۰۴", title: "تست بار، استقرار و مانیتورینگ", description: "آزمون امنیت و عملکرد، راه‌اندازی روی سرور بهینه و همراهی فنی بلندمدت." },
        ],
        comparison: [
            { feature: "محدودیت امکانات", standard: "وابسته به افزونه و قالب", nozhan: "آزادی کامل در پیاده‌سازی هر سناریو" },
            { feature: "سرعت و ترافیک بالا", standard: "افت سرعت در اوج کمپین", nozhan: "پاسخ آنی و مقیاس‌پذیری افقی" },
            { feature: "اتصال به موبایل و CRM", standard: "نیازمند وصله‌پینه فنی", nozhan: "API استاندارد و آماده توسعه" },
            { feature: "مالکیت و امنیت داده", standard: "محدود به ساختار آماده", nozhan: "کنترل کامل سورس‌کد و دسترسی‌ها" },
        ],
        faqs: [
            {
                question: "چه زمانی باید به‌جای وردپرس سراغ کدنویسی اختصاصی برویم؟",
                answer: "وقتی سامانه دارای پنل‌های کاربری پیچیده، قوانین تجاری اختصاصی، ترافیک بالا یا نیاز به یکپارچگی عمیق با سایر سرویس‌ها و اپلیکیشن موبایل است.",
            },
            {
                question: "سورس‌کد و مالکیت پروژه متعلق به کیست؟",
                answer: "پس از تسویه نهایی، مالکیت کامل پروژه و دسترسی به زیرساخت و مستندات فنی طبق قرارداد به کارفرما تحویل داده می‌شود.",
            },
            {
                question: "آیا امکان توسعه تدریجی پس از نسخه اول (MVP) وجود دارد؟",
                answer: "بله، معماری ماژولار به ما اجازه می‌دهد نسخه اول را سریع‌تر به بازار برسانیم و سپس قابلیت‌های جدید را بدون بازنویسی اضافه کنیم.",
            },
        ],
    },
    shop: {
        slug: "shop",
        label: "فروشگاه‌های اینترنتی",
        shortLabel: "فروشگاهی",
        eyebrow: "طراحی فروشگاه با محوریت نرخ تبدیل و فروش",
        heroTitleLine1: "فروشگاه‌های آنلاین",
        heroTitleHighlight: "ساخته‌شده برای فروش بیشتر",
        heroTitle: "فروشگاه‌های آنلاین ساخته‌شده برای فروش بیشتر",
        heroDescription:
            "فروشگاه‌های اینترنتی ووکامرس و اختصاصی با تمرکز روی تجربه خرید موبایل، فیلتر لحظه‌ای محصولات، تسویه‌حساب تک‌مرحله‌ای، درگاه پرداخت امن و سئوی دسته‌بندی‌ها.",
        seoTitle: "نمونه‌کارهای طراحی فروشگاه اینترنتی | نوژان تک",
        seoDescription:
            "نمونه‌کارهای فروشگاه آنلاین ووکامرس و اختصاصی با تجربه خرید موبایل روان، فیلتر سریع محصولات، سبد خرید بهینه و افزایش نرخ تبدیل.",
        layout: "shop",
        heroImage: "/images/portfolio-shop.jpg",
        accentTextClass: "text-rose-700 dark:text-rose-300",
        accentBorderClass: "border-rose-500/25 dark:border-rose-400/25",
        accentBgClass: "bg-rose-500/8 dark:bg-rose-500/10",
        accentDotClass: "bg-rose-500 dark:bg-rose-400",
        titleGradientClass:
            "from-rose-600 via-pink-500 to-amber-500 dark:from-rose-300 dark:via-pink-300 dark:to-amber-300",
        primaryBtnClass:
            "bg-gradient-to-l from-rose-500 via-pink-500 to-amber-500 text-white shadow-[0_12px_30px_rgba(244,63,94,0.3)]",
        heroGlowPrimary: "rgba(244, 63, 94, 0.24)",
        heroGlowSecondary: "rgba(245, 158, 11, 0.2)",
        spotlightRgba: "rgba(244, 63, 94, 0.18)",
        ctaBgClass:
            "bg-gradient-to-bl from-rose-50/90 via-white to-amber-50/85 dark:from-[#24101a]/92 dark:via-[#120d1a] dark:to-[#241810]/90",
        scoreSurfaceClass:
            "border-rose-200/80 bg-gradient-to-l from-rose-50/75 via-pink-50/60 to-amber-50/70 dark:border-rose-400/18 dark:from-[#22101a]/82 dark:via-[#1a1020]/82 dark:to-[#231810]/82",
        heroGradientClass:
            "from-rose-500/15 via-amber-500/10 to-transparent dark:from-rose-500/16 dark:via-amber-500/8 dark:to-transparent",
        marqueeItems: [
            "تسویه‌حساب تک‌مرحله‌ای سریع",
            "فیلتر آنی رنگ، سایز و موجودی",
            "تجربه خرید Mobile-First",
            "اتصال امن به درگاه بانکی",
            "سئوی صفحات محصول و دسته‌بندی",
            "پایداری در کمپین‌های فروش",
        ],
        highlights: [
            { title: "طراحی برای خرید با یک دست", description: "دکمه‌های خرید، فیلترها و سبد خرید دقیقاً در دسترس کاربر موبایل طراحی می‌شوند." },
            { title: "کاهش سبدهای رهاشده", description: "حذف فیلدهای اضافی و کوتاه کردن مسیر از انتخاب محصول تا پرداخت موفق." },
            { title: "آماده برای فروش کمپینی", description: "زیرساخت بهینه تا در اوج تخفیف‌ها و ترافیک اینستاگرام سایت کند نشود." },
        ],
        metrics: [
            { label: "میانگین رشد نرخ تبدیل", value: "+38%" },
            { label: "سرعت صفحات محصول", value: "<1.2s" },
            { label: "رشد فروش موبایل", value: "2.1x" },
            { label: "درگاه و انبارداری", value: "یکپارچه" },
        ],
        scoreRings: [
            { label: "تجربه خرید موبایل", score: 97, stroke: "#f43f5e", glow: "rgba(244,63,94,0.45)" },
            { label: "سرعت سبد خرید", score: 95, stroke: "#f59e0b", glow: "rgba(245,158,11,0.45)" },
            { label: "سئوی فروشگاه", score: 98, stroke: "#ec4899", glow: "rgba(236,72,153,0.45)" },
            { label: "اعتماد و پرداخت", score: 100, stroke: "#10b981", glow: "rgba(16,185,129,0.45)" },
        ],
        workflow: [
            { step: "۰۱", title: "تحلیل رفتار خریدار", description: "بررسی دسته‌بندی‌ها، نقاط ریزش سبد خرید و مسیر تصمیم‌گیری مشتری." },
            { step: "۰۲", title: "طراحی ویترین و صفحه محصول", description: "نمایش چشم‌نواز عکس‌ها، متغیرها، نظرات و دکمه خرید واضح در موبایل." },
            { step: "۰۳", title: "پیاده‌سازی سبد خرید و درگاه", description: "اتصال به درگاه بانکی، پیامک سفارش، محاسبه ارسال و کد تخفیف." },
            { step: "۰۴", title: "بهینه‌سازی سرعت و لانچ", description: "تست کامل خرید واقعی، فشرده‌سازی تصاویر و آماده‌سازی کمپین فروش." },
        ],
        comparison: [
            { feature: "فرایند تسویه‌حساب", standard: "فرم‌های طولانی چندصفحه‌ای", nozhan: "تسویه سریع و ساده در یک مسیر" },
            { feature: "تجربه کاربری موبایل", standard: "فشرده و سخت برای خرید", nozhan: "Mobile-First واقعی و روان" },
            { feature: "پایداری در زمان حراج", standard: "کندی و خطای دیتابیس", nozhan: "کش هوشمند و آماده ترافیک بالا" },
            { feature: "سئوی محصولات", standard: "URLهای نامرتب و محتوای تکراری", nozhan: "اسکیمای محصول و فیلتر استاندارد" },
        ],
        faqs: [
            {
                question: "برای فروشگاه آنلاین ووکامرس بهتر است یا کدنویسی اختصاصی؟",
                answer: "برای شروع سریع و کاتالوگ‌های استاندارد، ووکامرس بهینه‌شده عالی است؛ اما برای ترافیک بسیار بالا، فیلترهای پیچیده یا مارکت‌پلیس‌ها، Next.js اختصاصی پیشنهاد می‌شود.",
            },
            {
                question: "آیا اتصال به درگاه بانکی، پست و پیامک انجام می‌شود؟",
                answer: "بله، اتصال به درگاه‌های معتبر ایرانی، محاسبه هزینه ارسال، صدور فاکتور و ارسال خودکار پیامک وضعیت سفارش به‌صورت کامل پیاده‌سازی می‌شود.",
            },
            {
                question: "آیا بعد از لانچ می‌توانیم محصولات و تخفیف‌ها را خودمان ثبت کنیم؟",
                answer: "بله، پنل فارسی و کاربردی برای مدیریت موجودی، قیمت، رنگ و سایز و ساخت کدهای تخفیف کمپین در اختیارتان قرار می‌گیرد.",
            },
        ],
    },
};

export function normalizeCategorySlug(raw?: string | null): string {
    return String(raw ?? "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, "-")
        .replace(/^-+|-+$/g, "");
}

export function getCategoryMeta(rawSlug: string): PortfolioCategoryMeta {
    const slug = normalizeCategorySlug(rawSlug) || "custom";
    if (PORTFOLIO_CATEGORY_MAP[slug]) {
        return PORTFOLIO_CATEGORY_MAP[slug];
    }

    const label =
        slug === "corporate"
            ? "سایت‌های شرکتی"
            : slug === "ecommerce"
              ? "فروشگاهی"
              : slug === "seo"
                ? "سئو و بهینه‌سازی"
                : slug === "branding"
                  ? "برندینگ و UI/UX"
                  : slug === "mobile"
                    ? "اپلیکیشن موبایل"
                    : slug;

    const fallback = PORTFOLIO_CATEGORY_MAP.wordpress;
    return {
        ...fallback,
        slug,
        label,
        shortLabel: label,
        eyebrow: "مجموعه پروژه‌های تخصصی",
        heroTitleLine1: "نمونه‌کارهای منتخب",
        heroTitleHighlight: label,
        heroTitle: `نمونه‌کارهای منتخب ${label}`,
        heroDescription: `مجموعه پروژه‌های اجراشده در دسته ${label} توسط تیم نوژان تک با تمرکز بر طراحی چشم‌نواز، سرعت بالا و نتیجه تجاری قابل‌اندازه‌گیری.`,
        seoTitle: `نمونه‌کارهای ${label} | نوژان تک`,
        seoDescription: `مشاهده جزئیات و نتایج پروژه‌های ${label} طراحی‌شده توسط نوژان تک.`,
        layout: "default",
    };
}

export function getPrimaryCategory(project: PortfolioProjectItem): string {
    const raw = project.category || project.categories?.[0] || "custom";
    return normalizeCategorySlug(raw) || "custom";
}

export function getPortfolioDetailHref(project: PortfolioProjectItem): string {
    const category = getPrimaryCategory(project);
    const slug = encodeURIComponent(project.slug || project.id);
    return `/portfolio/${encodeURIComponent(category)}/${slug}`;
}

export function getProjectImageFallback(project: PortfolioProjectItem, layout: PortfolioLayoutKind): string | null {
    if (project.imageUrl && /^https?:\/\//i.test(project.imageUrl)) {
        return project.imageUrl;
    }
    const key = `${project.slug ?? ""} ${project.id ?? ""}`.toLowerCase();
    if (key.includes("alborz")) return "/images/portfolio-wordpress.jpg";
    if (key.includes("fashion")) return "/images/portfolio-shop.jpg";
    if (key.includes("learning")) return "/images/portfolio-custom.jpg";
    if (key.includes("clinic")) return null;
    if (layout === "wordpress") return "/images/portfolio-wordpress.jpg";
    if (layout === "custom") return "/images/portfolio-custom.jpg";
    if (layout === "shop") return "/images/portfolio-shop.jpg";
    return null;
}

export function collectPortfolioCategories(
    projects: PortfolioProjectItem[]
): Array<{ meta: PortfolioCategoryMeta; count: number }> {
    const counts = new Map<string, number>();
    for (const key of ["wordpress", "custom", "shop"]) {
        counts.set(key, 0);
    }

    for (const project of projects) {
        const cats =
            project.categories?.length > 0
                ? project.categories
                : [getPrimaryCategory(project)];
        const seen = new Set<string>();
        for (const rawCat of cats) {
            const c = normalizeCategorySlug(rawCat);
            if (!c || seen.has(c)) continue;
            seen.add(c);
            counts.set(c, (counts.get(c) ?? 0) + 1);
        }
    }

    return Array.from(counts.entries())
        .filter(([, count], idx) => count > 0 || idx < 3)
        .map(([slug, count]) => ({
            meta: getCategoryMeta(slug),
            count,
        }));
}
