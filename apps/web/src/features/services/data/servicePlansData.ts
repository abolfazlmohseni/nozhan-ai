export type ServiceCategoryKey = "wordpress" | "custom" | "seo" | "instagram";

export interface ServicePlanCardItem {
    id: string;
    tier: "economy" | "standard" | "pro";
    title: string;
    topPill?: string;
    tagLabel: string;
    subtitle: string;
    priceAmount: string;
    pricePrefix: string;
    features: string[];
    priceBasis: string;
    featured?: boolean;
    topAccentClass: string;
    priceColorClass: string;
    glowRgba: string;
}

export interface ServiceCategoryTabItem {
    key: ServiceCategoryKey;
    label: string;
    subHeading: string;
    plans: [ServicePlanCardItem, ServicePlanCardItem, ServicePlanCardItem];
}

export const SERVICE_CATEGORY_TABS: ServiceCategoryTabItem[] = [
    {
        key: "wordpress",
        label: "وردپرس",
        subHeading: "سایت وردپرسی با پنل مدیریت آسان",
        plans: [
            {
                id: "wp-economy",
                tier: "economy",
                title: "اقتصادی",
                tagLabel: "شروع ساده",
                subtitle: "برای معرفی کسب‌وکار",
                priceAmount: "۸ میلیون تومان",
                pricePrefix: "از",
                features: [
                    "سایت شرکتی تا ۷ صفحه",
                    "شخصی‌سازی قالب و نمایش در موبایل",
                    "فرم تماس و نقشه",
                    "آموزش مدیریت سایت",
                ],
                priceBasis: "مبنای قیمت: هر پروژه",
                topAccentClass: "from-cyan-400 to-teal-500",
                priceColorClass: "text-teal-700 dark:text-cyan-400",
                glowRgba: "rgba(34, 211, 238, 0.2)",
            },
            {
                id: "wp-standard",
                tier: "standard",
                title: "متوسط",
                topPill: "★ پرفروش‌ترین",
                tagLabel: "پیشنهاد ما",
                subtitle: "برای برندهایی که به طراحی متمایز نیاز دارند",
                priceAmount: "۱۴ میلیون تومان",
                pricePrefix: "از",
                features: [
                    "طراحی صفحات با المنتور",
                    "صفحهٔ فرود و فرم پیشرفته",
                    "سئوی فنی پایه و بهینه‌سازی سرعت",
                    "آموزش و یک ماه پشتیبانی",
                ],
                priceBasis: "مبنای قیمت: هر پروژه",
                featured: true,
                topAccentClass: "from-indigo-500 via-purple-500 to-cyan-400",
                priceColorClass: "text-purple-700 dark:text-purple-400",
                glowRgba: "rgba(139, 92, 246, 0.28)",
            },
            {
                id: "wp-pro",
                tier: "pro",
                title: "حرفه‌ای",
                tagLabel: "امکانات بیشتر",
                subtitle: "برای راه‌اندازی فروشگاه",
                priceAmount: "۲۰ میلیون تومان",
                pricePrefix: "از",
                features: [
                    "فروشگاه ووکامرس و درگاه پرداخت",
                    "طراحی اختصاصی با المنتور",
                    "سئوی فنی و بهینه‌سازی سرعت",
                    "آموزش و سه ماه پشتیبانی",
                ],
                priceBasis: "مبنای قیمت: هر پروژه",
                topAccentClass: "from-purple-500 via-fuchsia-500 to-pink-500",
                priceColorClass: "text-teal-700 dark:text-cyan-400",
                glowRgba: "rgba(217, 70, 239, 0.22)",
            },
        ],
    },
    {
        key: "custom",
        label: "اختصاصی",
        subHeading: "توسعه نرم‌افزار متناسب با فرایندهای کسب‌وکار",
        plans: [
            {
                id: "custom-economy",
                tier: "economy",
                title: "اقتصادی",
                tagLabel: "شروع ساده",
                subtitle: "برای یک سایت یا صفحه فرود سفارشی",
                priceAmount: "۳۰ میلیون تومان",
                pricePrefix: "از",
                features: [
                    "طراحی رابط اختصاصی",
                    "توسعه واکنش‌گرا با Next.js",
                    "فرم تماس با درخواست",
                    "استقرار و تحویل مستند",
                ],
                priceBasis: "مبنای قیمت: هر پروژه",
                topAccentClass: "from-cyan-400 to-sky-500",
                priceColorClass: "text-teal-700 dark:text-cyan-400",
                glowRgba: "rgba(34, 211, 238, 0.2)",
            },
            {
                id: "custom-standard",
                tier: "standard",
                title: "متوسط",
                topPill: "★ پرفروش‌ترین",
                tagLabel: "پیشنهاد ما",
                subtitle: "برای سایتی که تیم شما مدیریت کند",
                priceAmount: "۵۵ میلیون تومان",
                pricePrefix: "از",
                features: [
                    "طراحی تجربه و رابط کاربری",
                    "پنل مدیریت محتوا",
                    "اتصال به سرویس‌های بیرونی",
                    "تست و پشتیبانی پس از انتشار",
                ],
                priceBasis: "مبنای قیمت: هر پروژه",
                featured: true,
                topAccentClass: "from-indigo-500 via-purple-500 to-cyan-400",
                priceColorClass: "text-purple-700 dark:text-purple-400",
                glowRgba: "rgba(139, 92, 246, 0.28)",
            },
            {
                id: "custom-pro",
                tier: "pro",
                title: "حرفه‌ای",
                tagLabel: "امکانات بیشتر",
                subtitle: "برای یک سامانه سفارشی",
                priceAmount: "۹۰ میلیون تومان",
                pricePrefix: "از",
                features: [
                    "تحلیل فرایندهای کسب‌وکار",
                    "بک‌اند و API اختصاصی",
                    "سطوح دسترسی و پنل مدیریت",
                    "تست استقرار و مستندات فنی",
                ],
                priceBasis: "مبنای قیمت: هر پروژه",
                topAccentClass: "from-purple-500 via-fuchsia-500 to-pink-500",
                priceColorClass: "text-teal-700 dark:text-cyan-400",
                glowRgba: "rgba(217, 70, 239, 0.22)",
            },
        ],
    },
    {
        key: "seo",
        label: "سئو",
        subHeading: "بهبود دیده‌شدن در نتایج جست‌وجو",
        plans: [
            {
                id: "seo-economy",
                tier: "economy",
                title: "اقتصادی",
                tagLabel: "شروع ساده",
                subtitle: "برای رفع مشکلات پایه سایت",
                priceAmount: "۶ میلیون تومان",
                pricePrefix: "از",
                features: [
                    "ممیزی فنی و تعیین اولویت‌ها",
                    "تحقیق کلمات کلیدی اولیه",
                    "بهینه‌سازی صفحات اصلی",
                    "گزارش عملکرد ماهانه",
                ],
                priceBasis: "مبنای قیمت: ماهانه",
                topAccentClass: "from-cyan-400 to-teal-500",
                priceColorClass: "text-teal-700 dark:text-cyan-400",
                glowRgba: "rgba(20, 184, 166, 0.2)",
            },
            {
                id: "seo-standard",
                tier: "standard",
                title: "متوسط",
                topPill: "★ پرفروش‌ترین",
                tagLabel: "پیشنهاد ما",
                subtitle: "برای رشد پیوسته ترافیک هدفمند",
                priceAmount: "۱۰ میلیون تومان",
                pricePrefix: "از",
                features: [
                    "نقشه کلمات و برنامه محتوا",
                    "بهینه‌سازی داخلی و لینک‌سازی داخلی",
                    "پایش خطاهای سرچ کنسول",
                    "گزارش و جلسه ماهانه",
                ],
                priceBasis: "مبنای قیمت: ماهانه",
                featured: true,
                topAccentClass: "from-indigo-500 via-purple-500 to-cyan-400",
                priceColorClass: "text-purple-700 dark:text-purple-400",
                glowRgba: "rgba(139, 92, 246, 0.28)",
            },
            {
                id: "seo-pro",
                tier: "pro",
                title: "حرفه‌ای",
                tagLabel: "امکانات بیشتر",
                subtitle: "برای سایت‌های محتوایی یا فروشگاهی",
                priceAmount: "۱۶ میلیون تومان",
                pricePrefix: "از",
                features: [
                    "استراتژی محتوا و تحلیل رقبا",
                    "بهینه‌سازی صفحات دسته و محصول",
                    "پایش مداوم سئوی فنی",
                    "گزارش تفصیلی و برنامه بهبود",
                ],
                priceBasis: "مبنای قیمت: ماهانه",
                topAccentClass: "from-purple-500 via-fuchsia-500 to-pink-500",
                priceColorClass: "text-teal-700 dark:text-cyan-400",
                glowRgba: "rgba(217, 70, 239, 0.22)",
            },
        ],
    },
    {
        key: "instagram",
        label: "اینستاگرام",
        subHeading: "تولید و مدیریت محتوا برای پیج کسب‌وکار",
        plans: [
            {
                id: "ig-economy",
                tier: "economy",
                title: "اقتصادی",
                tagLabel: "شروع ساده",
                subtitle: "برای شروع انتشار منظم",
                priceAmount: "۵ میلیون تومان",
                pricePrefix: "از",
                features: [
                    "تقویم محتوایی ماهانه",
                    "طراحی ۸ پست",
                    "کپشن و راهنمای انتشار",
                    "گزارش پایه عملکرد",
                ],
                priceBasis: "مبنای قیمت: ماهانه",
                topAccentClass: "from-cyan-400 to-teal-500",
                priceColorClass: "text-teal-700 dark:text-cyan-400",
                glowRgba: "rgba(34, 211, 238, 0.2)",
            },
            {
                id: "ig-standard",
                tier: "standard",
                title: "متوسط",
                topPill: "★ پرفروش‌ترین",
                tagLabel: "پیشنهاد ما",
                subtitle: "برای تنوع در قالب‌های محتوا",
                priceAmount: "۹ میلیون تومان",
                pricePrefix: "از",
                features: [
                    "۱۲ پست و ۶ ریلز",
                    "طراحی قالب استوری",
                    "برنامه‌ریزی و زمان‌بندی انتشار",
                    "گزارش و پیشنهاد ماه بعد",
                ],
                priceBasis: "مبنای قیمت: ماهانه",
                featured: true,
                topAccentClass: "from-indigo-500 via-purple-500 to-cyan-400",
                priceColorClass: "text-purple-700 dark:text-purple-400",
                glowRgba: "rgba(139, 92, 246, 0.28)",
            },
            {
                id: "ig-pro",
                tier: "pro",
                title: "حرفه‌ای",
                tagLabel: "امکانات بیشتر",
                subtitle: "برای مدیریت پیوسته پیج",
                priceAmount: "۱۵ میلیون تومان",
                pricePrefix: "از",
                features: [
                    "۱۶ پست و ۸ ریلز",
                    "تقویم استوری و کمپین",
                    "مدیریت کامنت و تعاملات",
                    "تحلیل عملکرد و جلسه ماهانه",
                ],
                priceBasis: "مبنای قیمت: ماهانه",
                topAccentClass: "from-purple-500 via-fuchsia-500 to-pink-500",
                priceColorClass: "text-teal-700 dark:text-cyan-400",
                glowRgba: "rgba(217, 70, 239, 0.22)",
            },
        ],
    },
];