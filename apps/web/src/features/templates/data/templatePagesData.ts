export type TemplatePageIconKey =
    | "home"
    | "grid"
    | "bag"
    | "cart"
    | "user"
    | "file"
    | "mail";

export interface TemplateCalloutPoint {
    id: string;
    label: string;
    positionClass: string;
    connectorDirection: "down" | "right" | "up";
    accentColor: string;
}

export interface TemplateScreenItem {
    id: string;
    title: string;
    subtitle: string;
    iconKey: TemplatePageIconKey;
    layoutVariant: "home" | "shop" | "product" | "checkout" | "account" | "blog" | "contact";
    heroGradientClass: string;
    callouts: [TemplateCalloutPoint, TemplateCalloutPoint, TemplateCalloutPoint];
}

export interface TemplatePagesSectionData {
    badge: string;
    heading: string;
    subtitle: string;
    counterBadge: string;
    extraPagesNote: string;
    defaultSelectedId: string;
    pages: TemplateScreenItem[];
}

export const TEMPLATE_PAGES_SECTION_DATA: TemplatePagesSectionData = {
    badge: "صفحات قالب",
    heading: "۱۲ صفحهٔ آماده، یک طراحی یکپارچه",
    subtitle: "روی هر صفحه کلیک کنید تا پیش‌نمایش آن را ببینید.",
    counterBadge: "۱۲ صفحهٔ آماده",
    extraPagesNote: "+ ۵ صفحهٔ دیگر در بسته‌ٔ قالب",
    defaultSelectedId: "product",
    pages: [
        {
            id: "home",
            title: "صفحهٔ اصلی",
            subtitle: "بنر، دسته‌ها و پرفروش‌ها",
            iconKey: "home",
            layoutVariant: "home",
            heroGradientClass: "from-cyan-400 via-sky-500 to-indigo-600",
            callouts: [
                {
                    id: "home-banner",
                    label: "بنر اصلی تمام‌عرض و فراخوان",
                    positionClass: "-top-3 right-6 sm:right-10",
                    connectorDirection: "down",
                    accentColor: "#38bdf8",
                },
                {
                    id: "home-cats",
                    label: "دسته‌بندی‌های ویژه",
                    positionClass: "top-28 -left-2 sm:-left-4",
                    connectorDirection: "right",
                    accentColor: "#a855f7",
                },
                {
                    id: "home-bestsellers",
                    label: "پرفروش‌ترین محصولات",
                    positionClass: "-bottom-3 left-10 sm:left-16",
                    connectorDirection: "up",
                    accentColor: "#22d3ee",
                },
            ],
        },
        {
            id: "shop",
            title: "فروشگاه و فیلتر",
            subtitle: "فیلتر قیمت، برند و رنگ",
            iconKey: "grid",
            layoutVariant: "shop",
            heroGradientClass: "from-indigo-500 via-purple-500 to-cyan-400",
            callouts: [
                {
                    id: "shop-filter",
                    label: "فیلتر هوشمند قیمت و رنگ",
                    positionClass: "-top-3 right-6 sm:right-10",
                    connectorDirection: "down",
                    accentColor: "#818cf8",
                },
                {
                    id: "shop-sort",
                    label: "مرتب‌سازی سریع و برندها",
                    positionClass: "top-28 -left-2 sm:-left-4",
                    connectorDirection: "right",
                    accentColor: "#38bdf8",
                },
                {
                    id: "shop-grid",
                    label: "چیدمان واکنش‌گرا در موبایل",
                    positionClass: "-bottom-3 left-10 sm:left-16",
                    connectorDirection: "up",
                    accentColor: "#c084fc",
                },
            ],
        },
        {
            id: "product",
            title: "صفحهٔ محصول",
            subtitle: "گالری، نظرات و محصولات مرتبط",
            iconKey: "bag",
            layoutVariant: "product",
            heroGradientClass: "from-purple-500 via-fuchsia-500 to-indigo-500",
            callouts: [
                {
                    id: "prod-gallery",
                    label: "گالری و زوم محصول",
                    positionClass: "-top-3 right-8 sm:right-14",
                    connectorDirection: "down",
                    accentColor: "#38bdf8",
                },
                {
                    id: "prod-reviews",
                    label: "نظرات و امتیاز واقعی",
                    positionClass: "top-24 -left-2 sm:-left-4",
                    connectorDirection: "right",
                    accentColor: "#f59e0b",
                },
                {
                    id: "prod-add-to-cart",
                    label: "افزودن به سبد با یک کلیک",
                    positionClass: "-bottom-3 left-12 sm:left-20",
                    connectorDirection: "up",
                    accentColor: "#38bdf8",
                },
            ],
        },
        {
            id: "cart",
            title: "سبد و پرداخت",
            subtitle: "تسویه سریع، درگاه‌های ایرانی",
            iconKey: "cart",
            layoutVariant: "checkout",
            heroGradientClass: "from-teal-400 via-cyan-500 to-indigo-500",
            callouts: [
                {
                    id: "cart-summary",
                    label: "محاسبهٔ آنی تخفیف و ارسال",
                    positionClass: "-top-3 right-6 sm:right-10",
                    connectorDirection: "down",
                    accentColor: "#14b8a6",
                },
                {
                    id: "cart-gateway",
                    label: "اتصال به درگاه‌های بانکی",
                    positionClass: "top-28 -left-2 sm:-left-4",
                    connectorDirection: "right",
                    accentColor: "#38bdf8",
                },
                {
                    id: "cart-fast",
                    label: "تسویهٔ تک‌مرحله‌ای",
                    positionClass: "-bottom-3 left-10 sm:left-16",
                    connectorDirection: "up",
                    accentColor: "#6366f1",
                },
            ],
        },
        {
            id: "account",
            title: "حساب کاربری",
            subtitle: "سفارش‌ها و علاقه‌مندی‌ها",
            iconKey: "user",
            layoutVariant: "account",
            heroGradientClass: "from-sky-400 via-indigo-500 to-purple-600",
            callouts: [
                {
                    id: "acc-orders",
                    label: "پیگیری وضعیت سفارش‌ها",
                    positionClass: "-top-3 right-6 sm:right-10",
                    connectorDirection: "down",
                    accentColor: "#6366f1",
                },
                {
                    id: "acc-wishlist",
                    label: "لیست علاقه‌مندی‌ها",
                    positionClass: "top-28 -left-2 sm:-left-4",
                    connectorDirection: "right",
                    accentColor: "#ec4899",
                },
                {
                    id: "acc-addresses",
                    label: "مدیریت آدرس‌ها و پروفایل",
                    positionClass: "-bottom-3 left-10 sm:left-16",
                    connectorDirection: "up",
                    accentColor: "#22d3ee",
                },
            ],
        },
        {
            id: "blog",
            title: "وبلاگ",
            subtitle: "مقالات و دسته‌بندی‌ها",
            iconKey: "file",
            layoutVariant: "blog",
            heroGradientClass: "from-indigo-400 via-sky-500 to-teal-400",
            callouts: [
                {
                    id: "blog-featured",
                    label: "مقالات ویژه و آموزشی",
                    positionClass: "-top-3 right-6 sm:right-10",
                    connectorDirection: "down",
                    accentColor: "#0ea5e9",
                },
                {
                    id: "blog-cats",
                    label: "دسته‌بندی موضوعی مطالب",
                    positionClass: "top-28 -left-2 sm:-left-4",
                    connectorDirection: "right",
                    accentColor: "#8b5cf6",
                },
                {
                    id: "blog-seo",
                    label: "ساختار خوانا و سئو شده",
                    positionClass: "-bottom-3 left-10 sm:left-16",
                    connectorDirection: "up",
                    accentColor: "#10b981",
                },
            ],
        },
        {
            id: "contact",
            title: "تماس و درباره ما",
            subtitle: "فرم، نقشه و شعبه‌ها",
            iconKey: "mail",
            layoutVariant: "contact",
            heroGradientClass: "from-purple-500 via-indigo-500 to-cyan-400",
            callouts: [
                {
                    id: "contact-form",
                    label: "فرم ارتباط سریع با پشتیبانی",
                    positionClass: "-top-3 right-6 sm:right-10",
                    connectorDirection: "down",
                    accentColor: "#a855f7",
                },
                {
                    id: "contact-map",
                    label: "موقعیت روی نقشه و شعبه‌ها",
                    positionClass: "top-28 -left-2 sm:-left-4",
                    connectorDirection: "right",
                    accentColor: "#38bdf8",
                },
                {
                    id: "contact-story",
                    label: "معرفی هویت برند و تیم",
                    positionClass: "-bottom-3 left-10 sm:left-16",
                    connectorDirection: "up",
                    accentColor: "#6366f1",
                },
            ],
        },
    ],
};