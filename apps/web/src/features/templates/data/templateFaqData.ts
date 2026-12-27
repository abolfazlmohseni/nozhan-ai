export interface TemplateFaqItem {
    id: string;
    question: string;
    answer: string;
    defaultOpen?: boolean;
}

export interface TemplateFaqSectionData {
    badge: string;
    headingLine1: string;
    headingLine2: string;
    subtitle: string;
    supportCard: {
        title: string;
        description: string;
        targetHref: string;
    };
    items: TemplateFaqItem[];
}

export const TEMPLATE_FAQ_SECTION_DATA: TemplateFaqSectionData = {
    badge: "سوالات متداول",
    headingLine1: "قبل از درخواست، شاید این‌ها",
    headingLine2: "را بخواهید بدانید",
    subtitle: "پاسخ سوال‌های رایج دربارهٔ نصب، سازگاری و پشتیبانی قالب.",
    supportCard: {
        title: "سوال دیگری دارید؟",
        description: "تیم پشتیبانی در ساعات کاری پاسخ‌گوست.",
        targetHref: "#quote-request",
    },
    items: [
        {
            id: "plugins-compatibility",
            question: "آیا قالب با افزونه‌های دیگر سازگار است؟",
            answer:
                "بله؛ قالب روی افزونه‌های پرکاربرد مثل المنتور، ووکامرس و افزونه‌های سئو تست شده و بدون تداخل کار می‌کند.",
            defaultOpen: true,
        },
        {
            id: "color-customization",
            question: "آیا می‌توان رنگ و ظاهر قالب را تغییر داد؟",
            answer:
                "بله؛ رنگ‌بندی، تایپوگرافی، چیدمان بخش‌ها و المان‌های بصری به‌طور کامل قابل شخصی‌سازی و هماهنگ‌سازی با هویت برند شما هستند.",
            defaultOpen: false,
        },
        {
            id: "setup-duration",
            question: "نصب و راه‌اندازی قالب چقدر زمان می‌برد؟",
            answer:
                "نصب اولیه و درون‌ریزی دمو در کوتاه‌ترین زمان انجام می‌شود و زمان نهایی پروژه بسته به میزان شخصی‌سازی و امکانات درخواستی در جلسه مشاوره اعلام می‌گردد.",
            defaultOpen: false,
        },
        {
            id: "post-delivery-support",
            question: "بعد از تحویل، پشتیبانی دارم؟",
            answer:
                "بله؛ پس از تحویل پروژه، تیم پشتیبانی فنی همراه شماست تا در رفع ابهامات، آموزش مدیریت و پایداری سایت کمکتان کند.",
            defaultOpen: false,
        },
        {
            id: "seo-optimization",
            question: "آیا قالب برای سئو بهینه است؟",
            answer:
                "بله؛ ساختار استاندارد هدینگ‌ها، کدنویسی تمیز، سرعت بارگذاری بالا و سازگاری کامل با افزونه‌های سئو زیرساخت مناسبی برای رشد در نتایج جستجو فراهم می‌کند.",
            defaultOpen: false,
        },
    ],
};