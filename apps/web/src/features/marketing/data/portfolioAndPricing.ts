export type PortfolioFilterKey = "all" | "wordpress" | "custom" | "shop";

export interface PortfolioProjectItem {
    id: string;
    slug?: string;
    title: string;
    categories: Exclude<PortfolioFilterKey, "all">[];
    tags: string[];
    summary: string;
    previewGradientClass: string;
    barGradientClass: string;
    glowRgba: string;
}

export interface PricingPackageItem {
    id: string;
    title: string;
    priceLead?: string;
    priceValue: string;
    priceTrail?: string;
    badge?: string;
    featured?: boolean;
    features: string[];
    ctaLabel: string;
    href: string;
    glowRgba: string;
}

export const PORTFOLIO_FILTERS: { key: PortfolioFilterKey; label: string }[] = [
    { key: "all", label: "همه" },
    { key: "wordpress", label: "وردپرس" },
    { key: "custom", label: "کدنویسی اختصاصی" },
    { key: "shop", label: "فروشگاهی" },
];

export const PORTFOLIO_PROJECTS: PortfolioProjectItem[] = [
    {
        id: "alborz-corporate",
        title: "سایت شرکتی ساختمانی البرز",
        categories: ["wordpress"],
        tags: ["Elementor", "WordPress"],
        summary:
            "طراحی وب‌سایت شرکتی حرفه‌ای با معرفی پروژه‌های عمرانی، سرعت بالا و مدیریت آسان محتوا.",
        previewGradientClass:
            "from-cyan-600/85 via-teal-600/80 to-sky-700/85 dark:from-cyan-500/70 dark:via-teal-500/65 dark:to-sky-600/70",
        barGradientClass:
            "from-cyan-600 to-teal-500 dark:from-cyan-400 dark:to-teal-300",
        glowRgba: "rgba(8, 115, 140, 0.24)",
    },
    {
        id: "fashion-store",
        title: "فروشگاه آنلاین مد و پوشاک",
        categories: ["custom", "shop"],
        tags: ["Node.js", "Tailwind CSS", "Next.js"],
        summary:
            "فروشگاه اینترنتی اختصاصی با فیلتر سریع محصولات، سبد خرید روان و معماری مقیاس‌پذیر.",
        previewGradientClass:
            "from-indigo-500/85 via-purple-500/80 to-fuchsia-500/85 dark:from-indigo-500/70 dark:via-purple-500/65 dark:to-fuchsia-500/70",
        barGradientClass:
            "from-indigo-600 to-fuchsia-500 dark:from-indigo-400 dark:to-fuchsia-400",
        glowRgba: "rgba(168, 85, 247, 0.24)",
    },
    {
        id: "beauty-clinic",
        title: "وب‌سایت کلینیک زیبایی",
        categories: ["wordpress", "shop"],
        tags: ["WooCommerce", "WordPress"],
        summary:
            "پلتفرم معرفی خدمات تخصصی، مشاوره آنلاین و فروشگاه محصولات مراقبتی با طراحی چشم‌نواز.",
        previewGradientClass:
            "from-amber-600/85 via-rose-500/80 to-pink-600/85 dark:from-amber-500/70 dark:via-rose-500/65 dark:to-pink-500/70",
        barGradientClass:
            "from-amber-600 to-rose-500 dark:from-amber-400 dark:to-rose-400",
        glowRgba: "rgba(244, 63, 94, 0.22)",
    },
    {
        id: "online-learning",
        title: "پلتفرم آموزش آنلاین",
        categories: ["custom"],
        tags: ["Node.js", "Express.js", "React"],
        summary:
            "سامانه آموزشی تعاملی با دسته‌بندی دوره‌ها، رابط کاربری مدرن و هسته بک‌اند سریع و قابل‌توسعه.",
        previewGradientClass:
            "from-violet-600/85 via-indigo-500/80 to-sky-500/85 dark:from-violet-500/70 dark:via-indigo-500/65 dark:to-sky-500/70",
        barGradientClass:
            "from-violet-600 to-sky-500 dark:from-violet-400 dark:to-sky-400",
        glowRgba: "rgba(99, 102, 241, 0.24)",
    },
];

export const PRICING_PACKAGES: PricingPackageItem[] = [
    {
        id: "wordpress-basic",
        title: "وردپرس پایه",
        priceValue: "۸ میلیون",
        priceTrail: "از",
        features: [
            "سایت شرکتی تا ۷ صفحه",
            "قالب شخصی‌سازی‌شده",
            "فرم تماس و نقشه",
            "ریسپانسیو کامل",
            "آموزش مدیریت سایت",
        ],
        ctaLabel: "درخواست مشاوره",
        href: "/contact?package=wordpress-basic",
        glowRgba: "rgba(8, 115, 140, 0.18)",
    },
    {
        id: "wordpress-pro",
        title: "وردپرس حرفه‌ای",
        priceValue: "۲۰ میلیون",
        priceTrail: "از",
        badge: "محبوب‌ترین",
        featured: true,
        features: [
            "طراحی اختصاصی با المنتور",
            "فروشگاه ووکامرس و درگاه پرداخت",
            "سئوی فنی و بهینه‌سازی سرعت",
            "ریسپانسیو کامل",
            "پشتیبانی ۳ ماهه رایگان",
        ],
        ctaLabel: "درخواست مشاوره",
        href: "/contact?package=wordpress-pro",
        glowRgba: "rgba(168, 85, 247, 0.3)",
    },
    {
        id: "custom-code",
        title: "کدنویسی اختصاصی",
        priceValue: "متناسب با پروژه",
        priceTrail: "قیمت",
        features: [
            "طراحی و پیاده‌سازی کاملاً سفارشی",
            "Next.js، React و Tailwind CSS",
            "بک‌اند Node.js و Express",
            "پنل مدیریت و API اختصاصی",
            "پشتیبانی ویژه و مقیاس‌پذیری",
        ],
        ctaLabel: "درخواست مشاوره",
        href: "/contact?package=custom-code",
        glowRgba: "rgba(99, 102, 241, 0.2)",
    },
];