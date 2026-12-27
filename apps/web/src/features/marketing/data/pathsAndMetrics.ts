export interface PathCardData {
    id: "custom" | "wordpress";
    badge: string;
    title: string;
    description: string;
    features: string[];
    tags: string[];
    accentColor: string;
    glowRgba: string;
    cardLightClass: string;
    cardDarkClass: string;
    badgeLightClass: string;
    badgeDarkClass: string;
    titleLightClass: string;
    titleDarkClass: string;
    checkLightClass: string;
    checkDarkClass: string;
}

export interface LighthouseMetricItem {
    id: string;
    label: string;
    score: number;
    strokeColor: string;
    glowColor: string;
}

export const PATH_CARDS: PathCardData[] = [
    {
        id: "custom",
        badge: "قدرت و انعطاف بی‌نهایت",
        title: "کدنویسی اختصاصی",
        description:
            "برای پروژه‌هایی که عملکرد، امنیت، مقیاس‌پذیری بالا و منطق کاملاً سفارشی نیاز دارند؛ از فروشگاه‌های بزرگ تا پلتفرم‌ها و داشبوردها.",
        features: [
            "کدنویسی تمیز، ماژولار و مقیاس‌پذیر",
            "رابط واکنش‌گرا با React و Next.js",
            "بک‌اند اختصاصی با Node.js و Express",
            "امنیت و عملکرد در بالاترین سطح",
        ],
        tags: [
            "HTML",
            "CSS",
            "JavaScript",
            "React",
            "Next.js",
            "Tailwind CSS",
            "Node.js",
            "Express.js",
        ],
        accentColor: "#08738C",
        glowRgba: "rgba(8, 115, 140, 0.22)",
        cardLightClass:
            "border-cyan-200/85 bg-gradient-to-br from-cyan-50/90 via-sky-50/75 to-indigo-100/75",
        cardDarkClass:
            "dark:border-cyan-400/20 dark:bg-gradient-to-br dark:from-[#092330]/90 dark:via-[#0b1829]/90 dark:to-[#0d1428]/90",
        badgeLightClass: "bg-cyan-100/90 text-[#08738C]",
        badgeDarkClass: "dark:bg-cyan-500/15 dark:text-cyan-300",
        titleLightClass: "text-[#08738C]",
        titleDarkClass: "dark:text-cyan-400",
        checkLightClass: "text-[#08738C]",
        checkDarkClass: "dark:text-cyan-400",
    },
    {
        id: "wordpress",
        badge: "سریع و قابل‌مدیریت",
        title: "وردپرس",
        description:
            "برای کسب‌وکارهایی که راه‌اندازی سریع و مدیریت آسان محتوا می‌خواهند؛ سایت شرکتی، فروشگاهی، وبلاگ و پورتال خبری با ظاهری کاملاً اختصاصی.",
        features: [
            "طراحی اختصاصی با المنتور و گوتنبرگ",
            "پنل مدیریت ساده و کاربرپسند",
            "فروشگاه ووکامرس و درگاه پرداخت",
            "بهینه‌سازی سرعت و سئوی پیشرفته",
        ],
        tags: ["قالب اختصاصی", "Elementor", "WooCommerce", "Yoast SEO"],
        accentColor: "#BE185D",
        glowRgba: "rgba(219, 39, 119, 0.22)",
        cardLightClass:
            "border-pink-200/85 bg-gradient-to-br from-rose-50/85 via-pink-50/75 to-purple-100/75",
        cardDarkClass:
            "dark:border-pink-400/20 dark:bg-gradient-to-br dark:from-[#261024]/90 dark:via-[#1b1026]/90 dark:to-[#120e24]/90",
        badgeLightClass: "bg-pink-100/90 text-pink-700",
        badgeDarkClass: "dark:bg-pink-500/15 dark:text-pink-300",
        titleLightClass: "text-pink-700",
        titleDarkClass: "dark:text-pink-400",
        checkLightClass: "text-pink-600",
        checkDarkClass: "dark:text-pink-400",
    },
];

export const LIGHTHOUSE_METRICS: LighthouseMetricItem[] = [
    {
        id: "performance",
        label: "عملکرد",
        score: 99,
        strokeColor: "#08738C",
        glowColor: "rgba(34, 211, 238, 0.35)",
    },
    {
        id: "accessibility",
        label: "دسترسی‌پذیری",
        score: 97,
        strokeColor: "#15803D",
        glowColor: "rgba(74, 222, 128, 0.35)",
    },
    {
        id: "best-practices",
        label: "بهترین روش‌ها",
        score: 98,
        strokeColor: "#6D28D9",
        glowColor: "rgba(167, 139, 250, 0.35)",
    },
    {
        id: "seo",
        label: "سئو",
        score: 99,
        strokeColor: "#BE185D",
        glowColor: "rgba(244, 114, 182, 0.35)",
    },
];