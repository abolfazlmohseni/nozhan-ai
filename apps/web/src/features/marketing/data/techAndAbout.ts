export interface TechBadgeItem {
    id: string;
    label: string;
    dotColor: string;
    glowColor: string;
    highlightKey?: "stack" | "cms" | "design" | "speed";
}

export interface StatItem {
    id: string;
    value: number;
    prefix?: string;
    suffix?: string;
    label: string;
    accentClass: string;
    ltr?: boolean;
}

export interface AboutFeatureItem {
    id: string;
    text: string;
}

export const TECH_BADGES: TechBadgeItem[] = [
    {
        id: "wordpress",
        label: "WordPress",
        dotColor: "#0EA5E9",
        glowColor: "rgba(14, 165, 233, 0.35)",
        highlightKey: "cms",
    },
    {
        id: "html5",
        label: "HTML5",
        dotColor: "#F97316",
        glowColor: "rgba(249, 115, 22, 0.35)",
    },
    {
        id: "css3",
        label: "CSS3",
        dotColor: "#3B82F6",
        glowColor: "rgba(59, 130, 246, 0.35)",
        highlightKey: "design",
    },
    {
        id: "javascript",
        label: "JavaScript",
        dotColor: "#EAB308",
        glowColor: "rgba(234, 179, 8, 0.35)",
    },
    {
        id: "react",
        label: "React",
        dotColor: "#06B6D4",
        glowColor: "rgba(6, 182, 212, 0.38)",
        highlightKey: "stack",
    },
    {
        id: "nextjs",
        label: "Next.js",
        dotColor: "#6366F1",
        glowColor: "rgba(99, 102, 241, 0.38)",
        highlightKey: "stack",
    },
    {
        id: "tailwindcss",
        label: "Tailwind CSS",
        dotColor: "#0284C7",
        glowColor: "rgba(2, 132, 199, 0.35)",
        highlightKey: "design",
    },
    {
        id: "nodejs",
        label: "Node.js",
        dotColor: "#22C55E",
        glowColor: "rgba(34, 197, 94, 0.35)",
        highlightKey: "stack",
    },
    {
        id: "expressjs",
        label: "Express.js",
        dotColor: "#94A3B8",
        glowColor: "rgba(148, 163, 184, 0.35)",
    },
];

export const STATS_ITEMS: StatItem[] = [
    {
        id: "projects",
        value: 120,
        prefix: "+",
        label: "پروژه موفق",
        accentClass: "text-indigo-500 dark:text-indigo-400",
    },
    {
        id: "satisfaction",
        value: 98,
        suffix: "%",
        label: "رضایت مشتریان",
        accentClass: "text-[#08738C] dark:text-cyan-400",
    },
    {
        id: "support",
        value: 24,
        suffix: "/۷",
        label: "پشتیبانی",
        accentClass: "text-sky-600 dark:text-sky-400",
        ltr: true,
    },
    {
        id: "experience",
        value: 5,
        suffix: "+",
        label: "سال تجربه",
        accentClass: "text-violet-600 dark:text-violet-400",
    },
];

export const ABOUT_FEATURES: AboutFeatureItem[] = [
    { id: "custom-ui", text: "طراحی کاملاً اختصاصی، نه قالب آماده" },
    { id: "speed-seo", text: "سرعت بالا و سئوی فنی از همان روز اول" },
    { id: "security-support", text: "امنیت، پشتیبانی و به‌روزرسانی مستمر" },
    { id: "on-time", text: "تحویل به‌موقع، شفاف و بدون غافلگیری" },
];