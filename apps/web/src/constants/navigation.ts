export interface NavSubItem {
    label: string;
    description: string;
    href: string;
    accentColor: string;
    iconKey: "layers" | "globe" | "code" | "shop" | "ai" | "monitor" | "trending" | "shield";
}

export interface NavItem {
    label: string;
    href: string;
    children?: NavSubItem[];
}

export const NAV_ITEMS: NavItem[] = [
    { label: "خانه", href: "/" },
    {
        label: "خدمات",
        href: "/services",
        children: [
            {
                label: "همه خدمات و پلن‌ها",
                description: "آشنایی کامل با سرویس‌ها و پکیج‌های نوژان تک",
                href: "/services",
                accentColor: "text-[#08738C] dark:text-cyan-300",
                iconKey: "layers",
            },
            {
                label: "توسعه وب و اپلیکیشن",
                description: "Next.js، React و معماری اختصاصی مقیاس‌پذیر",
                href: "/services/web-app",
                accentColor: "text-indigo-600 dark:text-indigo-300",
                iconKey: "code",
            },
            {
                label: "سایت‌های وردپرس",
                description: "شرکتی و فروشگاهی با سرعت بالا و مدیریت ساده",
                href: "/services/wordpress",
                accentColor: "text-teal-600 dark:text-teal-300",
                iconKey: "globe",
            },
            {
                label: "هوش مصنوعی و اتوماسیون",
                description: "دستیارهای هوشمند و خودکارسازی فرآیندها",
                href: "/services/ai-automation",
                accentColor: "text-cyan-600 dark:text-cyan-300",
                iconKey: "ai",
            },
            {
                label: "طراحی UI/UX",
                description: "تجربه کاربری چشم‌نواز و سیستم طراحی مدرن",
                href: "/services/ui-ux",
                accentColor: "text-fuchsia-600 dark:text-fuchsia-300",
                iconKey: "monitor",
            },
            {
                label: "سئو و بهینه‌سازی سرعت",
                description: "رتبه بهتر در گوگل و امتیاز Lighthouse بالا",
                href: "/services/seo-speed",
                accentColor: "text-emerald-600 dark:text-emerald-300",
                iconKey: "trending",
            },
            {
                label: "زیرساخت ابری و امنیت",
                description: "پایداری بالا، پایش لحظه‌ای و امنیت چندلایه",
                href: "/services/cloud-security",
                accentColor: "text-violet-600 dark:text-violet-300",
                iconKey: "shield",
            },
        ],
    },
    {
        label: "نمونه‌کارها",
        href: "/portfolio",
        children: [
            {
                label: "همه نمونه‌کارها",
                description: "مرور کامل پروژه‌های اجراشده و مطالعات موردی",
                href: "/portfolio",
                accentColor: "text-[#08738C] dark:text-cyan-300",
                iconKey: "layers",
            },
            {
                label: "وردپرس و سایت‌های شرکتی",
                description: "سایت‌های سریع، محتوامحور و آماده سئو",
                href: "/portfolio/wordpress",
                accentColor: "text-teal-600 dark:text-teal-300",
                iconKey: "globe",
            },
            {
                label: "کدنویسی اختصاصی و وب‌اپ",
                description: "پلتفرم‌های سفارشی Next.js و Node.js",
                href: "/portfolio/custom",
                accentColor: "text-indigo-600 dark:text-indigo-300",
                iconKey: "code",
            },
            {
                label: "فروشگاه‌های اینترنتی",
                description: "تجربه خرید روان با تمرکز بر نرخ تبدیل",
                href: "/portfolio/shop",
                accentColor: "text-rose-600 dark:text-rose-300",
                iconKey: "shop",
            },
        ],
    },
    { label: "درباره ما", href: "/about" },
    { label: "تماس با ما", href: "/contact" },
];

export const LOGIN_CTA = {
    label: "ورود به پنل",
    href: "/login",
};

export const PRIMARY_CTA = {
    label: "شروع پروژه",
    href: "/contact?start=1",
};