export interface TemplateStatItem {
    id: string;
    value: string;
    label: string;
    valueColorClass: string;
}

export interface TemplateDetailItem {
    slug: string;
    breadcrumbParentLabel: string;
    breadcrumbParentHref: string;
    title: string;
    description: string;
    versionLabel: string;
    demoUrl: string;
    demoBadgeLabel: string;
    liveStatusLabel: string;
    badges: Array<{
        id: string;
        label: string;
        variant: "featured" | "woocommerce" | "wordpress";
    }>;
    stats: [TemplateStatItem, TemplateStatItem, TemplateStatItem];
    highlights: string[];
    pricingBox: {
        title: string;
        description: string;
        primaryCtaLabel: string;
        primaryCtaHref: string;
        secondaryCtaLabel: string;
        responseTimeNote: string;
    };
}

export const TEMPLATES_CATALOG: TemplateDetailItem[] = [
    {
        slug: "arta",
        breadcrumbParentLabel: "قالب‌ها",
        breadcrumbParentHref: "/templates",
        title: "قالب فروشگاهی آرتا",
        description:
            "قالب آمادهٔ فروشگاه اینترنتی با طراحی مدرن، راست‌چین کامل و سرعت بالا؛ مناسب پوشاک، لوازم دیجیتال و فروشگاه‌های چندمحصولی.",
        versionLabel: "نسخه ۳.۲.۰",
        demoUrl: "arta.nozchantech.ir/demo",
        demoBadgeLabel: "دمو تعاملی",
        liveStatusLabel: "دمو زنده فعال است",
        badges: [
            { id: "bestseller", label: "★ پرفروش", variant: "featured" },
            { id: "woocommerce", label: "ووکامرس", variant: "woocommerce" },
            { id: "wordpress", label: "وردپرس", variant: "wordpress" },
        ],
        stats: [
            {
                id: "rating",
                value: "۴.۹",
                label: "امتیاز مشتریان",
                valueColorClass: "text-indigo-600 dark:text-indigo-400",
            },
            {
                id: "installs",
                value: "۱۲۰+",
                label: "نصب موفق",
                valueColorClass: "text-[#08738C] dark:text-cyan-400",
            },
            {
                id: "updated",
                value: "۱۴۰۵/۰۸",
                label: "آخرین به‌روزرسانی",
                valueColorClass: "text-purple-600 dark:text-purple-400",
            },
        ],
        highlights: [
            "۱۲ صفحهٔ آماده با طراحی یکپارچه",
            "پشتیبانی کامل از فارسی و راست‌چین",
            "سرعت بالا؛ امتیاز ۹۰+ در گوگل",
            "نصب با یک کلیک از روی دمو زنده",
        ],
        pricingBox: {
            title: "قیمت بر اساس نیاز شما",
            description:
                "هزینهٔ نصب، شخصی‌سازی و آموزش را با توجه به پروژه‌تان برآورد می‌کنیم.",
            primaryCtaLabel: "درخواست قیمت",
            primaryCtaHref: "/#contact",
            secondaryCtaLabel: "مشاهدهٔ دمو زنده",
            responseTimeNote: "پاسخ‌گویی در کمتر از ۲ ساعت کاری",
        },
    },
];

export function getTemplateBySlugFallback(slug?: string): TemplateDetailItem {
    if (!slug) return TEMPLATES_CATALOG[0];
    return (
        TEMPLATES_CATALOG.find((item) => item.slug === slug) ?? TEMPLATES_CATALOG[0]
    );
}