export type PortfolioFilterKey = "all" | "wordpress" | "custom" | "shop";

export interface PortfolioProjectItem {
    id: string;
    slug?: string;
    title: string;
    category?: string;
    categories: string[];
    tags: string[];
    summary: string;
    description?: string;
    imageUrl?: string;
    liveUrl?: string;
    client?: string;
    year?: string;
    duration?: string;
    challenge?: string;
    solution?: string;
    results?: string[];
    metrics?: Array<{ label: string; value: string }>;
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
        slug: "alborz-corporate",
        title: "سایت شرکتی ساختمانی البرز",
        category: "wordpress",
        categories: ["wordpress"],
        tags: ["Elementor", "WordPress", "ACF Pro"],
        client: "گروه مهندسی و ساختمانی البرز",
        year: "۱۴۰۴",
        duration: "۳ هفته",
        summary:
            "طراحی وب‌سایت شرکتی حرفه‌ای با معرفی پروژه‌های عمرانی، سرعت بالا و مدیریت آسان محتوا.",
        description:
            "طراحی و پیاده‌سازی وب‌سایت جامع برای گروه ساختمانی البرز با تمرکز بر معرفی پروژه‌های انجام‌شده، مستندسازی تصویری مراحل ساخت، سیستم دریافت درخواست مشاوره و امتیاز سرعت بالای ۹۵ در لایت‌هاوس.",
        challenge:
            "مجموعه البرز نیازمند بستری بود که تیم غیرفنی آن بتواند بدون وابستگی به برنامه‌نویس، پروژه‌های جدید عمرانی و گزارش‌های پیشرفت را با ساختار استاندارد سئو منتشر کند.",
        solution:
            "با ترکیب وردپرس بهینه‌سازی‌شده، پست‌تایپ‌های اختصاصی و قالب سبک المنتور، پنل مدیریت فارسی و سریع پیاده‌سازی شد و سیستم کشینگ چندلایه سرعت بارگذاری را به زیر ۱.۲ ثانیه رساند.",
        results: [
            "افزایش ۲.۴ برابری درخواست‌های مشاوره از طریق فرم سایت",
            "کاهش زمان انتشار پروژه‌های جدید از ۲ روز به ۱۰ دقیقه",
            "دستیابی به امتیاز ۹۶ در تست سرعت موبایل Google Lighthouse",
        ],
        metrics: [
            { label: "امتیاز سرعت", value: "96" },
            { label: "زمان بارگذاری", value: "1.1s" },
            { label: "رشد تماس‌ها", value: "+140%" },
        ],
        previewGradientClass:
            "from-cyan-600/85 via-teal-600/80 to-sky-700/85 dark:from-cyan-500/70 dark:via-teal-500/65 dark:to-sky-600/70",
        barGradientClass:
            "from-cyan-600 to-teal-500 dark:from-cyan-400 dark:to-teal-300",
        glowRgba: "rgba(8, 115, 140, 0.24)",
    },
    {
        id: "fashion-store",
        slug: "fashion-store",
        title: "فروشگاه آنلاین مد و پوشاک",
        category: "shop",
        categories: ["custom", "shop"],
        tags: ["Next.js", "Node.js", "Tailwind CSS"],
        client: "برند پوشاک آوینا",
        year: "۱۴۰۴",
        duration: "۶ هفته",
        summary:
            "فروشگاه اینترنتی اختصاصی با فیلتر سریع محصولات، سبد خرید روان و معماری مقیاس‌پذیر.",
        description:
            "فروشگاه اینترنتی اختصاصی با تمرکز بر تجربه خرید موبایل، فیلتر لحظه‌ای بر اساس سایز و رنگ، پرداخت امن آنلاین و پنل انبارداری و سفارش‌های یکپارچه.",
        challenge:
            "فروشگاه قبلی در زمان کمپین‌های تخفیفی دچار افت سرعت و نرخ بالای رها کردن سبد خرید در موبایل بود.",
        solution:
            "معماری مجدد با Next.js App Router، کشینگ هوشمند کاتالوگ، صفحه تسویه‌حساب تک‌مرحله‌ای و بهینه‌سازی تصاویر محصولات باعث تجربه خرید آنی شد.",
        results: [
            "افزایش ۳۸ درصدی نرخ تبدیل سبد خرید در کاربران موبایل",
            "پایداری کامل در ترافیک ۵ برابری کمپین بلک‌فرایدی",
            "رشد ۷۵ درصدی ورودی ارگانیک صفحات دسته‌بندی محصول",
        ],
        metrics: [
            { label: "نرخ تبدیل", value: "+38%" },
            { label: "ترافیک همزمان", value: "5x" },
            { label: "سرعت فیلتر", value: "<120ms" },
        ],
        previewGradientClass:
            "from-indigo-500/85 via-purple-500/80 to-fuchsia-500/85 dark:from-indigo-500/70 dark:via-purple-500/65 dark:to-fuchsia-500/70",
        barGradientClass:
            "from-indigo-600 to-fuchsia-500 dark:from-indigo-400 dark:to-fuchsia-400",
        glowRgba: "rgba(168, 85, 247, 0.24)",
    },
    {
        id: "beauty-clinic",
        slug: "beauty-clinic",
        title: "وب‌سایت کلینیک زیبایی",
        category: "wordpress",
        categories: ["wordpress", "shop"],
        tags: ["WooCommerce", "WordPress", "Booking"],
        client: "کلینیک تخصصی روژان",
        year: "۱۴۰۴",
        duration: "۴ هفته",
        summary:
            "پلتفرم معرفی خدمات تخصصی، مشاوره آنلاین و فروشگاه محصولات مراقبتی با طراحی چشم‌نواز.",
        description:
            "ترکیب وب‌سایت معرفی خدمات کلینیک زیبایی با سیستم رزرو نوبت مشاوره و فروشگاه مکمل‌های مراقبت از پوست بر بستر وردپرس و ووکامرس بهینه‌شده.",
        challenge:
            "مراجعان نیاز داشتند خدمات پزشکی، تعرفه‌های به‌روز و محصولات مراقبتی مرتبط را در یک مسیر ساده بررسی و رزرو کنند.",
        solution:
            "طراحی صفحات اختصاصی برای هر خدمت، اتصال فرم رزرو به پیامک یادآوری و ایجاد فروشگاه یکپارچه ووکامرس با درگاه پرداخت بانکی.",
        results: [
            "افزایش ۲ برابری رزروهای آنلاین نسبت به تماس تلفنی",
            "کاهش ۴۵ درصدی لغو نوبت به کمک یادآوری خودکار",
            "افزایش فروش آنلاین محصولات مراقبتی پوست در ۳ ماه نخست",
        ],
        metrics: [
            { label: "رزرو آنلاین", value: "2x" },
            { label: "کاهش لغو نوبت", value: "-45%" },
            { label: "امتیاز سئو", value: "98" },
        ],
        previewGradientClass:
            "from-amber-600/85 via-rose-500/80 to-pink-600/85 dark:from-amber-500/70 dark:via-rose-500/65 dark:to-pink-500/70",
        barGradientClass:
            "from-amber-600 to-rose-500 dark:from-amber-400 dark:to-rose-400",
        glowRgba: "rgba(244, 63, 94, 0.22)",
    },
    {
        id: "online-learning",
        slug: "online-learning",
        title: "پلتفرم آموزش آنلاین",
        category: "custom",
        categories: ["custom"],
        tags: ["React", "Node.js", "Express.js", "PostgreSQL"],
        client: "آکادمی مهارت دانش‌پژوه",
        year: "۱۴۰۵",
        duration: "۸ هفته",
        summary:
            "سامانه آموزشی تعاملی با دسته‌بندی دوره‌ها، رابط کاربری مدرن و هسته بک‌اند سریع و قابل‌توسعه.",
        description:
            "پلتفرم جامع آموزش آنلاین (LMS) با پنل دانشجو، پنل مدرس، پخش امن ویدیو، آزمون‌های آنلاین و صدور خودکار گواهی‌نامه پایان دوره.",
        challenge:
            "نیاز به یک معماری ماژولار و امن برای میزبانی هزاران دانشجوی همزمان با محافظت از محتوای ویدیویی و کنترل دقیق سطح دسترسی.",
        solution:
            "پیاده‌سازی API اختصاصی با Node.js و PostgreSQL، رابط کاربری مدرن با React و طراحی سیستم مدیریت پیشرفت یادگیری و تیکتینگ داخلی.",
        results: [
            "پشتیبانی پایدار از بیش از ۴,۲۰۰ دانشجوی فعال ماهانه",
            "کاهش ۶۰ درصدی درخواست‌های پشتیبانی با پنل شفاف دانشجو",
            "افزایش ۴۲ درصدی نرخ تکمیل دوره‌ها توسط هنرجویان",
        ],
        metrics: [
            { label: "دانشجوی فعال", value: "4,200+" },
            { label: "آپتایم سامانه", value: "99.9%" },
            { label: "تکمیل دوره", value: "+42%" },
        ],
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