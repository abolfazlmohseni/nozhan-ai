export type AboutLogoTrackKey =
    | "wordpress"
    | "custom"
    | "seo"
    | "shop"
    | "instagram";

export interface AboutPartnerLogoItem {
    id: string;
    initial: string;
    name: string;
    track: AboutLogoTrackKey;
    trackLabel: string;
    summary: string;
    avatarGradientClass: string;
    hoverRingClass: string;
}

export interface AboutTrackLegendItem {
    key: AboutLogoTrackKey;
    label: string;
    dotClass: string;
}

export interface AboutAllPartnersSectionData {
    badge: string;
    heading: string;
    subtitle: string;
    morePartnersBadge: string;
    ctaLabel: string;
    ctaHref: string;
    legendItems: AboutTrackLegendItem[];
    logos: AboutPartnerLogoItem[];
}

export const ABOUT_ALL_PARTNERS_SECTION_DATA: AboutAllPartnersSectionData = {
    badge: "همه همکاران",
    heading: "بیش از ۱۰۰ همکاری، یک مسیر مشترک",
    subtitle: "هر لوگو یک مسئله، یک راه‌حل و یک نتیجهٔ واقعی است.",
    morePartnersBadge: "+۸۲۰ همکار دیگر",
    ctaLabel: "مشاهدهٔ همهٔ نمونه‌کارها",
    ctaHref: "/templates",
    legendItems: [
        { key: "wordpress", label: "وردپرسی", dotClass: "bg-cyan-400" },
        { key: "custom", label: "اختصاصی", dotClass: "bg-purple-500" },
        { key: "seo", label: "سئو", dotClass: "bg-emerald-400" },
        { key: "shop", label: "فروشگاهی", dotClass: "bg-pink-500" },
        { key: "instagram", label: "اینستاگرام", dotClass: "bg-amber-400" },
    ],
    logos: [
        // ردیف اول (از راست به چپ در RTL: آریا صنعت، مهرگان، نیلوفر، سلام‌سفر، پارسیان، کافه لميز)
        {
            id: "logo-aria-sanat",
            initial: "آ",
            name: "آریا صنعت",
            track: "wordpress",
            trackLabel: "وردپرسی",
            summary: "طراحی سایت شرکتی، فرم‌های استعلام و بهینه‌سازی ساختار صفحات.",
            avatarGradientClass: "from-sky-400 to-cyan-500",
            hoverRingClass: "hover:border-cyan-400/70 dark:hover:border-cyan-400/45",
        },
        {
            id: "logo-mehrgan",
            initial: "م",
            name: "مهرگان",
            track: "shop",
            trackLabel: "فروشگاهی",
            summary: "توسعه فروشگاه آنلاین با تجربه خرید سریع و افزایش نرخ تبدیل.",
            avatarGradientClass: "from-pink-500 to-rose-500",
            hoverRingClass: "hover:border-pink-400/70 dark:hover:border-pink-400/45",
        },
        {
            id: "logo-niloofar",
            initial: "ن",
            name: "نیلوفر",
            track: "wordpress",
            trackLabel: "وردپرسی",
            summary: "پیاده‌سازی پلتفرم معرفی خدمات کلینیک با تمرکز بر سرعت و سئو.",
            avatarGradientClass: "from-cyan-500 to-blue-600",
            hoverRingClass: "hover:border-cyan-400/70 dark:hover:border-cyan-400/45",
        },
        {
            id: "logo-salam-safar",
            initial: "س",
            name: "سلام‌سفر",
            track: "custom",
            trackLabel: "اختصاصی",
            summary: "طراحی رابط کاربری مدرن برای جستجو و رزرو خدمات سفر.",
            avatarGradientClass: "from-purple-500 to-indigo-600",
            hoverRingClass: "hover:border-purple-400/70 dark:hover:border-purple-400/45",
        },
        {
            id: "logo-parsian",
            initial: "پ",
            name: "پارسیان",
            track: "custom",
            trackLabel: "اختصاصی",
            summary: "معماری فرانت‌اند اختصاصی با داشبورد تعاملی و گزارش‌دهی دقیق.",
            avatarGradientClass: "from-indigo-500 to-purple-600",
            hoverRingClass: "hover:border-purple-400/70 dark:hover:border-purple-400/45",
        },
        {
            id: "logo-cafe-lamiz",
            initial: "ک",
            name: "کافه لميز",
            track: "instagram",
            trackLabel: "اینستاگرام",
            summary: "اتصال کمپین‌های اینستاگرام به منوی دیجیتال و سفارش سریع.",
            avatarGradientClass: "from-amber-400 to-orange-500",
            hoverRingClass: "hover:border-amber-400/70 dark:hover:border-amber-400/45",
        },

        // ردیف دوم (از راست به چپ در RTL: پارسا، گلساران، دانا آموزش، فرش ایرانیان، آتیه تجارت، بنیاد سبز)
        {
            id: "logo-parsa",
            initial: "پ",
            name: "پارسا",
            track: "shop",
            trackLabel: "فروشگاهی",
            summary: "بهینه‌سازی صفحه محصول و سبد خرید برای رشد فروش آنلاین.",
            avatarGradientClass: "from-pink-500 to-rose-500",
            hoverRingClass: "hover:border-pink-400/70 dark:hover:border-pink-400/45",
        },
        {
            id: "logo-golsaran",
            initial: "گ",
            name: "گلساران",
            track: "wordpress",
            trackLabel: "وردپرسی",
            summary: "طراحی پرتال مشاوره و معرفی پروژه‌های ساختمانی با جستجوی روان.",
            avatarGradientClass: "from-sky-400 to-cyan-500",
            hoverRingClass: "hover:border-cyan-400/70 dark:hover:border-cyan-400/45",
        },
        {
            id: "logo-dana-amoozesh",
            initial: "د",
            name: "دانا آموزش",
            track: "wordpress",
            trackLabel: "وردپرسی",
            summary: "سامانه معرفی دوره‌های آموزشی و ثبت‌نام آنلاین کاربران.",
            avatarGradientClass: "from-cyan-500 to-blue-600",
            hoverRingClass: "hover:border-cyan-400/70 dark:hover:border-cyan-400/45",
        },
        {
            id: "logo-farsh-iranian",
            initial: "ف",
            name: "فرش ایرانیان",
            track: "shop",
            trackLabel: "فروشگاهی",
            summary: "بهینه‌سازی سرعت نمایش تصاویر باکیفیت و تجربه خرید دسکتاپ و موبایل.",
            avatarGradientClass: "from-pink-500 to-rose-500",
            hoverRingClass: "hover:border-pink-400/70 dark:hover:border-pink-400/45",
        },
        {
            id: "logo-atieh-tejarat",
            initial: "آ",
            name: "آتیه تجارت",
            track: "seo",
            trackLabel: "سئو",
            summary: "استراتژی سئو تکنیکال و محتوایی برای افزایش ورودی ارگانیک.",
            avatarGradientClass: "from-emerald-500 to-teal-500",
            hoverRingClass: "hover:border-emerald-400/70 dark:hover:border-emerald-400/45",
        },
        {
            id: "logo-bonyad-sabz",
            initial: "پ",
            name: "بنیاد سبز",
            track: "seo",
            trackLabel: "سئو",
            summary: "بهینه‌سازی ساختار صفحات و انتشار گزارش‌های شفاف عملکرد.",
            avatarGradientClass: "from-emerald-500 to-teal-500",
            hoverRingClass: "hover:border-emerald-400/70 dark:hover:border-emerald-400/45",
        },

        // ردیف سوم (از راست به چپ در RTL: رادمان تک، ویرا گالری، تکنوپارت، سپهر درمان، ایمن‌شبکه، نوین حقوق)
        {
            id: "logo-radman-tech",
            initial: "ر",
            name: "رادمان تک",
            track: "custom",
            trackLabel: "اختصاصی",
            summary: "توسعه رابط کاربری ماژولار و سریع با معماری مدرن فرانت‌اند.",
            avatarGradientClass: "from-purple-500 to-indigo-600",
            hoverRingClass: "hover:border-purple-400/70 dark:hover:border-purple-400/45",
        },
        {
            id: "logo-vira-gallery",
            initial: "و",
            name: "ویرا گالری",
            track: "instagram",
            trackLabel: "اینستاگرام",
            summary: "طراحی لندینگ اختصاصی کمپین‌ها و هدایت روان مخاطبان شبکه اجتماعی.",
            avatarGradientClass: "from-amber-400 to-orange-500",
            hoverRingClass: "hover:border-amber-400/70 dark:hover:border-amber-400/45",
        },
        {
            id: "logo-technopart",
            initial: "ت",
            name: "تکنوپارت",
            track: "custom",
            trackLabel: "اختصاصی",
            summary: "پیاده‌سازی سیستم ماژولار مدیریت محتوا و صفحات تخصصی محصول.",
            avatarGradientClass: "from-indigo-500 to-purple-600",
            hoverRingClass: "hover:border-purple-400/70 dark:hover:border-purple-400/45",
        },
        {
            id: "logo-sepehr-darman",
            initial: "س",
            name: "سپهر درمان",
            track: "seo",
            trackLabel: "سئو",
            summary: "ارتقای رتبه عبارات تخصصی سلامت و بهبود نرخ تماس مراجعان.",
            avatarGradientClass: "from-emerald-500 to-teal-500",
            hoverRingClass: "hover:border-emerald-400/70 dark:hover:border-emerald-400/45",
        },
        {
            id: "logo-imen-shabakeh",
            initial: "ا",
            name: "ایمن‌شبکه",
            track: "wordpress",
            trackLabel: "وردپرسی",
            summary: "طراحی وب‌سایت معرفی خدمات زیرساخت و امنیت با ساختار منظم.",
            avatarGradientClass: "from-sky-400 to-cyan-500",
            hoverRingClass: "hover:border-cyan-400/70 dark:hover:border-cyan-400/45",
        },
        {
            id: "logo-novin-hoghoogh",
            initial: "ن",
            name: "نوین حقوق",
            track: "seo",
            trackLabel: "سئو",
            summary: "ساختاردهی محتوای حقوقی، سئوی محلی و فرم مشاوره سریع.",
            avatarGradientClass: "from-emerald-500 to-teal-500",
            hoverRingClass: "hover:border-emerald-400/70 dark:hover:border-emerald-400/45",
        },
    ],
};