export interface AboutTeamAvatarItem {
    id: string;
    initial: string;
    roleLabel: string;
    badgeGradientClass: string;
}

export interface AboutStatCardItem {
    id: string;
    value: string;
    label: string;
    variant: "primary-gradient" | "standard" | "team-card";
    valueColorClass: string;
    parallaxDepth: number;
    positionClass: string;
    teamAvatars?: AboutTeamAvatarItem[];
}

export interface AboutTrustBadgeItem {
    id: string;
    label: string;
}

export interface AboutHeroSectionData {
    badge: string;
    headingLine1: string;
    headingLine2: string;
    description: string;
    primaryCta: {
        label: string;
        href: string;
    };
    secondaryCta: {
        label: string;
        href: string;
    };
    trustBadges: AboutTrustBadgeItem[];
    statCards: [
        AboutStatCardItem,
        AboutStatCardItem,
        AboutStatCardItem,
        AboutStatCardItem,
    ];
}

export const ABOUT_HERO_SECTION_DATA: AboutHeroSectionData = {
    badge: "دربارهٔ نوژان تک",
    headingLine1: "ما سایت نمی‌سازیم؛",
    headingLine2: "نتیجه‌ٔ قابل‌اندازه‌گیری می‌سازیم",
    description:
        "نوژان تک مجموعه‌ای از طراحان، توسعه‌دهندگان و متخصصان سئوست که از سایت شرکتی تا پلتفرم اختصاصی، هر پروژه را با شرح مسئله، مسیر راه‌حل و خروجی واقعی تحویل می‌دهد.",
    primaryCta: {
        label: "شروع پروژهٔ شما",
        href: "/#contact",
    },
    secondaryCta: {
        label: "مشاهدهٔ نمونه‌کارها",
        href: "/templates",
    },
    trustBadges: [
        { id: "documented-delivery", label: "تحویل مستند" },
        { id: "sla-support", label: "پشتیبانی با SLA" },
        { id: "monthly-report", label: "گزارش ماهانهٔ واقعی" },
    ],
    statCards: [
        {
            id: "delivered-projects",
            value: "+120",
            label: "پروژهٔ تحویل‌شده",
            variant: "primary-gradient",
            valueColorClass: "text-slate-900 dark:text-slate-950",
            parallaxDepth: 16,
            positionClass: "top-0 left-2 sm:left-4 w-44 sm:w-52",
        },
        {
            id: "client-satisfaction",
            value: "98%",
            label: "رضایت مشتریان",
            variant: "standard",
            valueColorClass: "text-indigo-600 dark:text-indigo-400",
            parallaxDepth: 11,
            positionClass: "top-14 right-0 sm:right-2 w-40 sm:w-44",
        },
        {
            id: "specialist-team",
            value: "تیم 24 نفره‌ٔ متخصص",
            label: "طراح، توسعه‌دهنده، سئوکار و پشتیبان",
            variant: "team-card",
            valueColorClass: "text-slate-900 dark:text-white",
            parallaxDepth: 18,
            positionClass: "bottom-6 left-0 sm:left-2 w-48 sm:w-56",
            teamAvatars: [
                {
                    id: "avatar-s",
                    initial: "س",
                    roleLabel: "سئو، بهینه‌سازی و پشتیبانی",
                    badgeGradientClass: "from-cyan-400 to-sky-500",
                },
                {
                    id: "avatar-a",
                    initial: "ع",
                    roleLabel: "طراحی محصول و تجربهٔ کاربری",
                    badgeGradientClass: "from-purple-400 to-indigo-500",
                },
                {
                    id: "avatar-m",
                    initial: "م",
                    roleLabel: "معماری سیستم و بک‌اند",
                    badgeGradientClass: "from-pink-400 to-rose-500",
                },
                {
                    id: "avatar-n",
                    initial: "ن",
                    roleLabel: "توسعه‌دهندهٔ فرانت‌اند و رابط کاربری",
                    badgeGradientClass: "from-emerald-400 to-teal-500",
                },
            ],
        },
        {
            id: "experience-years",
            value: "8 سال",
            label: "تجربهٔ تخصصی",
            variant: "standard",
            valueColorClass: "text-sky-700 dark:text-sky-300",
            parallaxDepth: 13,
            positionClass: "bottom-0 right-2 sm:right-6 w-36 sm:w-40",
        },
    ],
};