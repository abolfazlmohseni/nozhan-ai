export type AboutPartnerCategoryKey =
    | "wordpress"
    | "custom-nextjs"
    | "seo-growth"
    | "ecommerce"
    | "instagram"
    | "security-support";

export interface AboutPartnerProjectCard {
    id: string;
    initial: string;
    name: string;
    categoryLabel: string;
    metricBadge: string;
    summary: string;
    href: string;
    avatarBgClass: string;
    accentBarClass: string;
    glowRgb: string;
}

export interface AboutPartnerCategoryItem {
    key: AboutPartnerCategoryKey;
    title: string;
    countLabel: string;
    allProjectsLabel: string;
    allProjectsHref: string;
    iconBgClass: string;
    projects: AboutPartnerProjectCard[];
}

export interface AboutPartnersSectionData {
    badge: string;
    heading: string;
    subtitle: string;
    sidebarTitle: string;
    defaultCategoryKey: AboutPartnerCategoryKey;
    categories: AboutPartnerCategoryItem[];
}

export const ABOUT_PARTNERS_SECTION_DATA: AboutPartnersSectionData = {
    badge: "همکاران ما",
    heading: "با چه کسانی کار کرده‌ایم؟",
    subtitle:
        "دسته را انتخاب کنید تا همکاری‌ها، نتیجه‌ها و پروژه‌های همان حوزه را ببینید.",
    sidebarTitle: "دسته‌بندی همکاری‌ها",
    defaultCategoryKey: "wordpress",
    categories: [
        {
            key: "wordpress",
            title: "وردپرسی",
            countLabel: "۴۲ پروژه",
            allProjectsLabel: "همه پروژه‌های وردپرسی",
            allProjectsHref: "/templates?category=wordpress",
            iconBgClass: "bg-slate-900 text-white dark:bg-white dark:text-slate-950",
            projects: [
                {
                    id: "wp-aria-sanat",
                    initial: "آ",
                    name: "آریا صنعت",
                    categoryLabel: "سایت شرکتی",
                    metricBadge: "↑ +۶۰٪ درخواست مشاوره",
                    summary:
                        "طراحی و پیاده‌سازی وب‌سایت شرکتی چندزبانه، فرم‌های استعلام دقیق و بهینه‌سازی مسیر دریافت لید.",
                    href: "/templates/arta",
                    avatarBgClass: "from-sky-400 to-cyan-500",
                    accentBarClass: "from-cyan-400 to-sky-500",
                    glowRgb: "56, 189, 248",
                },
                {
                    id: "wp-mehrgan",
                    initial: "م",
                    name: "مهرگان",
                    categoryLabel: "فروشگاه آنلاین",
                    metricBadge: "↑ ۲.۳x رشد فروش",
                    summary:
                        "توسعه فروشگاه وردپرس و ووکامرس با فیلتر سریع محصولات، سبد خرید بهینه و افزایش نرخ تبدیل.",
                    href: "/templates/arta",
                    avatarBgClass: "from-pink-500 to-rose-500",
                    accentBarClass: "from-pink-500 to-rose-400",
                    glowRgb: "236, 72, 153",
                },
                {
                    id: "wp-niloofar",
                    initial: "ن",
                    name: "نیلوفر",
                    categoryLabel: "کلینیک زیبایی",
                    metricBadge: "↑ رتبه ۱ گوگل در ۳ ماه",
                    summary:
                        "ساختار سئومحور صفحات خدمات، گالری قبل و بعد تعاملی و رزرو آنلاین نوبت کلینیک.",
                    href: "/templates/arta",
                    avatarBgClass: "from-emerald-500 to-teal-500",
                    accentBarClass: "from-emerald-400 to-teal-500",
                    glowRgb: "16, 185, 129",
                },
                {
                    id: "wp-golsaran",
                    initial: "گ",
                    name: "گلساران",
                    categoryLabel: "املاک و مشاور",
                    metricBadge: "↑ +۱۴۰٪ ترافیک ارگانیک",
                    summary:
                        "پلتفرم معرفی پروژه‌های ساختمانی و مشاوره املاک با جستجوی منطقه‌ای و صفحات معرفی جامع.",
                    href: "/templates/arta",
                    avatarBgClass: "from-purple-500 to-indigo-600",
                    accentBarClass: "from-purple-500 to-indigo-500",
                    glowRgb: "139, 92, 246",
                },
                {
                    id: "wp-dana-amoozesh",
                    initial: "د",
                    name: "دانا آموزش",
                    categoryLabel: "آموزشی",
                    metricBadge: "↑ ۱.۲x ثبت‌نام آنلاین",
                    summary:
                        "سامانه معرفی دوره‌ها، مسیر یادگیری دانشجویان و ثبت‌نام سریع با تجربه کاربری روان در موبایل.",
                    href: "/templates/arta",
                    avatarBgClass: "from-amber-400 to-orange-500",
                    accentBarClass: "from-amber-400 to-orange-500",
                    glowRgb: "245, 158, 11",
                },
                {
                    id: "wp-farsh-iranian",
                    initial: "ف",
                    name: "فرش ایرانیان",
                    categoryLabel: "فروشگاه آنلاین",
                    metricBadge: "↑ -۴۰٪ زمان بارگذاری",
                    summary:
                        "بهینه‌سازی سرعت بارگذاری تصاویر با وضوح بالا، کش هوشمند و تجربه خرید روان برای مشتریان.",
                    href: "/templates/arta",
                    avatarBgClass: "from-cyan-500 to-blue-600",
                    accentBarClass: "from-cyan-400 to-blue-500",
                    glowRgb: "14, 165, 233",
                },
            ],
        },
        {
            key: "custom-nextjs",
            title: "اختصاصی (Next.js)",
            countLabel: "۱۸ پروژه",
            allProjectsLabel: "همه پروژه‌های اختصاصی",
            allProjectsHref: "/services",
            iconBgClass:
                "bg-gradient-to-br from-purple-500 to-indigo-600 text-white",
            projects: [
                {
                    id: "nx-nova-cloud",
                    initial: "ن",
                    name: "نوا کلود",
                    categoryLabel: "داشبورد و پنل سازمانی",
                    metricBadge: "↑ -۵۵٪ زمان پاسخ‌گویی UI",
                    summary:
                        "پیاده‌سازی رابط کاربری ماژولار با Next.js و TypeScript همراه با نمودارهای زنده و کنترل دسترسی.",
                    href: "/services",
                    avatarBgClass: "from-indigo-500 to-purple-600",
                    accentBarClass: "from-indigo-400 to-purple-500",
                    glowRgb: "99, 102, 241",
                },
                {
                    id: "nx-rayan-pay",
                    initial: "ر",
                    name: "رایان پی",
                    categoryLabel: "فین‌تک و پرداخت",
                    metricBadge: "↑ +۸۵٪ تکمیل تراکنش",
                    summary:
                        "طراحی جریان پرداخت چندمرحله‌ای با اعتبارسنجی لحظه‌ای و گزارش‌گیری شفاف برای کسب‌وکارها.",
                    href: "/services",
                    avatarBgClass: "from-cyan-400 to-blue-600",
                    accentBarClass: "from-cyan-400 to-blue-500",
                    glowRgb: "56, 189, 248",
                },
                {
                    id: "nx-kian-logistics",
                    initial: "ک",
                    name: "کیان لجستیک",
                    categoryLabel: "سامانه پیگیری مرسوله",
                    metricBadge: "↑ +۷۰٪ کاهش تماس پشتیبانی",
                    summary:
                        "پرتال رهگیری لحظه‌ای ارسال‌ها و مدیریت ناوگان با رابط سریع و واکنش‌گرا در دسکتاپ و موبایل.",
                    href: "/services",
                    avatarBgClass: "from-emerald-500 to-teal-600",
                    accentBarClass: "from-emerald-400 to-teal-500",
                    glowRgb: "16, 185, 129",
                },
                {
                    id: "nx-sepanta-ai",
                    initial: "س",
                    name: "سپنتا هوش",
                    categoryLabel: "پلتفرم SaaS",
                    metricBadge: "↑ ۳.۱x افزایش فعال‌سازی",
                    summary:
                        "طراحی لندینگ تعاملی، آن‌بوردینگ مرحله‌به‌مرحله و تنظیمات حساب کاربری با تم روشن و تاریک.",
                    href: "/services",
                    avatarBgClass: "from-fuchsia-500 to-purple-600",
                    accentBarClass: "from-fuchsia-400 to-purple-500",
                    glowRgb: "217, 70, 239",
                },
                {
                    id: "nx-barad-med",
                    initial: "ب",
                    name: "باراد مدیکال",
                    categoryLabel: "سامانه نوبت‌دهی و پرونده",
                    metricBadge: "↑ +۹۰٪ رزرو آنلاین",
                    summary:
                        "سیستم مدیریت نوبت و سوابق مراجعان با معماری لایه‌بندی‌شده و امنیت بالای داده‌ها.",
                    href: "/services",
                    avatarBgClass: "from-sky-500 to-indigo-500",
                    accentBarClass: "from-sky-400 to-indigo-500",
                    glowRgb: "14, 165, 233",
                },
                {
                    id: "nx-taha-market",
                    initial: "ت",
                    name: "طاها مارکت",
                    categoryLabel: "بازارگاه چندفروشندگی",
                    metricBadge: "↑ +۶۵٪ نرخ بازگشت خریدار",
                    summary:
                        "معماری فرانت‌اند سریع برای صفحات محصول، مقایسه هوشمند و سبد خرید یکپارچه.",
                    href: "/services",
                    avatarBgClass: "from-amber-400 to-orange-500",
                    accentBarClass: "from-amber-400 to-orange-500",
                    glowRgb: "245, 158, 11",
                },
            ],
        },
        {
            key: "seo-growth",
            title: "سئو و رشد",
            countLabel: "۳۵ پروژه",
            allProjectsLabel: "همه پروژه‌های سئو و رشد",
            allProjectsHref: "/services",
            iconBgClass:
                "bg-gradient-to-br from-emerald-400 to-teal-600 text-white",
            projects: [
                {
                    id: "seo-mehr-dental",
                    initial: "م",
                    name: "مهر دندان",
                    categoryLabel: "خدمات تخصصی سلامت",
                    metricBadge: "↑ رتبه ۱ در ۱۲ عبارت اصلی",
                    summary:
                        "بازطراحی معماری لینک‌سازی داخلی، تولید محتوای هدفمند و بهینه‌سازی سرعت صفحه.",
                    href: "/services",
                    avatarBgClass: "from-emerald-500 to-teal-500",
                    accentBarClass: "from-emerald-400 to-teal-500",
                    glowRgb: "16, 185, 129",
                },
                {
                    id: "seo-pars-tool",
                    initial: "پ",
                    name: "پارس ابزار",
                    categoryLabel: "تجهیزات صنعتی",
                    metricBadge: "↑ +۱۸۵٪ ورودی ارگانیک",
                    summary:
                        "تحلیل کلمات کلیدی خریدمحور، بهینه‌سازی صفحات دسته‌بندی و گزارش‌دهی ماهانه شفاف.",
                    href: "/services",
                    avatarBgClass: "from-cyan-500 to-blue-600",
                    accentBarClass: "from-cyan-400 to-blue-500",
                    glowRgb: "14, 165, 233",
                },
                {
                    id: "seo-roya-decor",
                    initial: "ر",
                    name: "رویا دکور",
                    categoryLabel: "دکوراسیون داخلی",
                    metricBadge: "↑ +۹۵٪ سرنخ فروش",
                    summary:
                        "بهینه‌سازی تصاویر، اسکیمای محصول و ساختار لندینگ‌های تخصصی برای جذب مشتری آماده خرید.",
                    href: "/services",
                    avatarBgClass: "from-purple-500 to-indigo-600",
                    accentBarClass: "from-purple-500 to-indigo-500",
                    glowRgb: "139, 92, 246",
                },
                {
                    id: "seo-kasra-bimeh",
                    initial: "ک",
                    name: "کسرا بیمه",
                    categoryLabel: "خدمات مشاوره بیمه",
                    metricBadge: "↑ +۱۲۰٪ استعلام آنلاین",
                    summary:
                        "ساخت صفحات مقایسه شفاف و پاسخ‌گو به سوالات پرتکرار کاربران با رشد پایدار ورودی گوگل.",
                    href: "/services",
                    avatarBgClass: "from-pink-500 to-rose-500",
                    accentBarClass: "from-pink-500 to-rose-400",
                    glowRgb: "236, 72, 153",
                },
                {
                    id: "seo-arman-pack",
                    initial: "آ",
                    name: "آرمان پک",
                    categoryLabel: "صنایع بسته‌بندی",
                    metricBadge: "↑ +۱۱۰٪ تماس مستقیم",
                    summary:
                        "اصلاح خطاهای ایندکس، بهبود Core Web Vitals و افزایش دیده شدن در جستجوهای منطقه‌ای.",
                    href: "/services",
                    avatarBgClass: "from-amber-400 to-orange-500",
                    accentBarClass: "from-amber-400 to-orange-500",
                    glowRgb: "245, 158, 11",
                },
                {
                    id: "seo-sadaf-tour",
                    initial: "ص",
                    name: "صدف گشت",
                    categoryLabel: "گردشگری و سفر",
                    metricBadge: "↑ ۲.۱x رزرو تور",
                    summary:
                        "بهینه‌سازی صفحات مقاصد و تورها با ساختار داده دقیق و گزارش‌گیری مستمر عملکرد.",
                    href: "/services",
                    avatarBgClass: "from-sky-400 to-cyan-500",
                    accentBarClass: "from-cyan-400 to-sky-500",
                    glowRgb: "56, 189, 248",
                },
            ],
        },
        {
            key: "ecommerce",
            title: "فروشگاهی",
            countLabel: "۲۴ پروژه",
            allProjectsLabel: "همه پروژه‌های فروشگاهی",
            allProjectsHref: "/templates?category=shop",
            iconBgClass:
                "bg-gradient-to-br from-pink-500 to-rose-600 text-white",
            projects: [
                {
                    id: "shop-lavin-mode",
                    initial: "ل",
                    name: "لاوین مد",
                    categoryLabel: "پوشاک و استایل",
                    metricBadge: "↑ +۷۸٪ میانگین سبد خرید",
                    summary:
                        "طراحی صفحه محصول مدرن، راهنمای سایز تعاملی و پیشنهاد مکمل هوشمند برای افزایش سفارش.",
                    href: "/templates/arta",
                    avatarBgClass: "from-pink-500 to-rose-500",
                    accentBarClass: "from-pink-500 to-rose-400",
                    glowRgb: "236, 72, 153",
                },
                {
                    id: "shop-zarrin-home",
                    initial: "ز",
                    name: "زرین هوم",
                    categoryLabel: "لوازم خانگی",
                    metricBadge: "↑ +۶۴٪ تکمیل خرید",
                    summary:
                        "کاهش مراحل تسویه‌حساب، نمایش شفاف شرایط ارسال و افزایش اعتماد خریداران جدید.",
                    href: "/templates/arta",
                    avatarBgClass: "from-amber-400 to-orange-500",
                    accentBarClass: "from-amber-400 to-orange-500",
                    glowRgb: "245, 158, 11",
                },
                {
                    id: "shop-bamdad-sport",
                    initial: "ب",
                    name: "بامداد اسپرت",
                    categoryLabel: "تجهیزات ورزشی",
                    metricBadge: "↑ ۲.۴x فروش فصلی",
                    summary:
                        "فیلتر حرفه‌ای بر اساس ورزش و سطح کاربرد، مقایسه سریع کالاها و سرعت بالای موبایل.",
                    href: "/templates/arta",
                    avatarBgClass: "from-cyan-400 to-sky-500",
                    accentBarClass: "from-cyan-400 to-sky-500",
                    glowRgb: "56, 189, 248",
                },
                {
                    id: "shop-ghazal-perfume",
                    initial: "غ",
                    name: "غزال عطر",
                    categoryLabel: "عطر و رایحه",
                    metricBadge: "↑ +۹۲٪ خرید تکراری",
                    summary:
                        "معرفی نت‌های بویایی، بسته‌بندی هدیه و تجربه بصری چشم‌نواز در حالت روشن و تاریک.",
                    href: "/templates/arta",
                    avatarBgClass: "from-purple-500 to-indigo-600",
                    accentBarClass: "from-purple-500 to-indigo-500",
                    glowRgb: "139, 92, 246",
                },
                {
                    id: "shop-kavir-coffee",
                    initial: "ک",
                    name: "کافه کویر",
                    categoryLabel: "قهوه و مواد غذایی",
                    metricBadge: "↑ -۳۵٪ نرخ رها کردن سبد",
                    summary:
                        "ساده‌سازی انتخاب وزن و درجه آسیاب، اشتراک خرید دوره‌ای و نمایش فوری موجودی.",
                    href: "/templates/arta",
                    avatarBgClass: "from-emerald-500 to-teal-500",
                    accentBarClass: "from-emerald-400 to-teal-500",
                    glowRgb: "16, 185, 129",
                },
                {
                    id: "shop-setareh-kids",
                    initial: "س",
                    name: "ستاره کودک",
                    categoryLabel: "سیسمونی و اسباب‌بازی",
                    metricBadge: "↑ +۸۵٪ رضایت خرید",
                    summary:
                        "دسته‌بندی سنی واضح، بج‌های ایمنی و کیفیت و تجربه خرید سریع برای والدین.",
                    href: "/templates/arta",
                    avatarBgClass: "from-sky-500 to-indigo-500",
                    accentBarClass: "from-sky-400 to-indigo-500",
                    glowRgb: "14, 165, 233",
                },
            ],
        },
        {
            key: "instagram",
            title: "اینستاگرام",
            countLabel: "۱۱ پروژه",
            allProjectsLabel: "همه پروژه‌های اینستاگرام",
            allProjectsHref: "/services",
            iconBgClass:
                "bg-gradient-to-br from-amber-400 to-orange-500 text-white",
            projects: [
                {
                    id: "ig-honar-khaneh",
                    initial: "ه",
                    name: "هنر خانه",
                    categoryLabel: "برندینگ محتوایی",
                    metricBadge: "↑ +۱۵۰٪ تبدیل فالوور به مشتری",
                    summary:
                        "طراحی لندینگ‌های اختصاصی کمپین‌های اینستاگرام و اتصال مستقیم استوری‌ها به صفحات محصول.",
                    href: "/services",
                    avatarBgClass: "from-amber-400 to-orange-500",
                    accentBarClass: "from-amber-400 to-orange-500",
                    glowRgb: "245, 158, 11",
                },
                {
                    id: "ig-mahoor-style",
                    initial: "م",
                    name: "ماهور استایل",
                    categoryLabel: "فروشگاه شبکه‌های اجتماعی",
                    metricBadge: "↑ ۲.۲x ثبت سفارش مستقیم",
                    summary:
                        "ساخت لینک‌باایو و صفحات کالکشن فوق‌سریع مخصوص کاربران موبایل ورودی از اینستاگرام.",
                    href: "/services",
                    avatarBgClass: "from-pink-500 to-rose-500",
                    accentBarClass: "from-pink-500 to-rose-400",
                    glowRgb: "236, 72, 153",
                },
                {
                    id: "ig-parvaz-studio",
                    initial: "پ",
                    name: "پرواز استودیو",
                    categoryLabel: "تولید محتوای ویدیویی",
                    metricBadge: "↑ +۹۸٪ درخواست پروژه",
                    summary:
                        "ارائه نمونه کارهای ویدیویی و تعرفه شفاف برای جذب برندهای نیازمند محتوای کوتاه.",
                    href: "/services",
                    avatarBgClass: "from-purple-500 to-indigo-600",
                    accentBarClass: "from-purple-500 to-indigo-500",
                    glowRgb: "139, 92, 246",
                },
                {
                    id: "ig-nil-skin",
                    initial: "ن",
                    name: "نیل اسکین",
                    categoryLabel: "مراقبت پوست",
                    metricBadge: "↑ +۸۰٪ مشاوره آنلاین",
                    summary:
                        "فرم تشخیص نیاز پوستی و هدایت هوشمند کاربران اینستاگرام به روتین مناسب.",
                    href: "/services",
                    avatarBgClass: "from-cyan-400 to-sky-500",
                    accentBarClass: "from-cyan-400 to-sky-500",
                    glowRgb: "56, 189, 248",
                },
                {
                    id: "ig-bahar-kitchen",
                    initial: "ب",
                    name: "بهار کیچن",
                    categoryLabel: "رسپی و محصولات آشپزخانه",
                    metricBadge: "↑ +۱۳۰٪ ذخیره و اشتراک",
                    summary:
                        "صفحات دستور پخت تعاملی متصل به ابزار و مواد اولیه مرتبط با کمترین کلیک.",
                    href: "/services",
                    avatarBgClass: "from-emerald-500 to-teal-500",
                    accentBarClass: "from-emerald-400 to-teal-500",
                    glowRgb: "16, 185, 129",
                },
                {
                    id: "ig-almas-jewel",
                    initial: "ا",
                    name: "الماس گالری",
                    categoryLabel: "زیورآلات دست‌ساز",
                    metricBadge: "↑ +۷۵٪ سفارش اختصاصی",
                    summary:
                        "گالری باکیفیت و فرم سفارش سفارشی با پیش‌نمایش شفاف زمان ساخت و تحویل.",
                    href: "/services",
                    avatarBgClass: "from-sky-500 to-indigo-500",
                    accentBarClass: "from-sky-400 to-indigo-500",
                    glowRgb: "14, 165, 233",
                },
            ],
        },
        {
            key: "security-support",
            title: "امنیت و پشتیبانی",
            countLabel: "۱۶ پروژه",
            allProjectsLabel: "همه پروژه‌های امنیت و پشتیبانی",
            allProjectsHref: "/services",
            iconBgClass:
                "bg-gradient-to-br from-cyan-400 to-sky-600 text-white",
            projects: [
                {
                    id: "sec-omid-bank-partner",
                    initial: "ا",
                    name: "امید سامانه",
                    categoryLabel: "زیرساخت و نگهداری",
                    metricBadge: "↑ ۹۹.۹۸٪ آپ‌تایم پایدار",
                    summary:
                        "پایش مستمر سرور، بکاپ‌گیری خودکار چندلایه و رفع سریع باگ‌ها طبق قرارداد SLA.",
                    href: "/services",
                    avatarBgClass: "from-cyan-400 to-sky-500",
                    accentBarClass: "from-cyan-400 to-sky-500",
                    glowRgb: "56, 189, 248",
                },
                {
                    id: "sec-dorsa-shop",
                    initial: "د",
                    name: "درسا شاپ",
                    categoryLabel: "امنیت فروشگاه آنلاین",
                    metricBadge: "↑ صفر مورد نفوذ در ۱۲ ماه",
                    summary:
                        "سخت‌سازی دسترسی‌ها، محافظت از فرم‌ها و به‌روزرسانی امن هسته و افزونه‌ها بدون قطعی.",
                    href: "/services",
                    avatarBgClass: "from-emerald-500 to-teal-500",
                    accentBarClass: "from-emerald-400 to-teal-500",
                    glowRgb: "16, 185, 129",
                },
                {
                    id: "sec-hoor-travel",
                    initial: "ح",
                    name: "حور سفر",
                    categoryLabel: "پشتیبانی فنی ۲۴/۷",
                    metricBadge: "↑ < ۱۵ دقیقه پاسخ‌گویی",
                    summary:
                        "پشتیبانی عملیاتی در ایام پیک فروش، مانیتورینگ خطاها و بهینه‌سازی مداوم سرعت.",
                    href: "/services",
                    avatarBgClass: "from-purple-500 to-indigo-600",
                    accentBarClass: "from-purple-500 to-indigo-500",
                    glowRgb: "139, 92, 246",
                },
                {
                    id: "sec-arian-med",
                    initial: "آ",
                    name: "آریان سلامت",
                    categoryLabel: "حفاظت از داده‌ها",
                    metricBadge: "↑ +۱۰۰٪ پوشش بکاپ روزانه",
                    summary:
                        "پیکربندی سیاست‌های امنیتی، محدودسازی درخواست‌های مشکوک و بازیابی سریع.",
                    href: "/services",
                    avatarBgClass: "from-pink-500 to-rose-500",
                    accentBarClass: "from-pink-500 to-rose-400",
                    glowRgb: "236, 72, 153",
                },
                {
                    id: "sec-noor-group",
                    initial: "ن",
                    name: "گروه نور",
                    categoryLabel: "پشتیبانی چندپروژه",
                    metricBadge: "↑ ۹۹٪ تیکت حل‌شده در SLA",
                    summary:
                        "مدیریت یکپارچه تیکت‌ها، گزارش ماهانه وضعیت سلامت سیستم و ارتقای دوره‌ای.",
                    href: "/services",
                    avatarBgClass: "from-amber-400 to-orange-500",
                    accentBarClass: "from-amber-400 to-orange-500",
                    glowRgb: "245, 158, 11",
                },
                {
                    id: "sec-sam-tech",
                    initial: "س",
                    name: "سام تک",
                    categoryLabel: "بهینه‌سازی زیرساخت",
                    metricBadge: "↑ -۴۸٪ مصرف منابع سرور",
                    summary:
                        "تیونینگ کش، پاکسازی دیتابیس و پایدارسازی عملکرد در زمان اوج ترافیک.",
                    href: "/services",
                    avatarBgClass: "from-sky-500 to-indigo-500",
                    accentBarClass: "from-sky-400 to-indigo-500",
                    glowRgb: "14, 165, 233",
                },
            ],
        },
    ],
};