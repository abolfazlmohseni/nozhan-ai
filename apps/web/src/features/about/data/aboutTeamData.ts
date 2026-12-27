export type AboutTeamIconKey = "code" | "pen" | "lifebuoy" | "search";

export interface AboutTeamUnitCard {
    id: string;
    title: string;
    skillsSummary: string;
    headcountLabel: string;
    iconKey: AboutTeamIconKey;
    responsibilities: string;
    iconBoxClass: string;
    badgeClass: string;
    accentLineClass: string;
    glowRgb: string;
}

export interface AboutTeamCommitmentItem {
    id: string;
    label: string;
    checkBoxClass: string;
    checkIconClass: string;
}

export interface AboutTeamSectionData {
    badge: string;
    heading: string;
    description: string;
    commitments: AboutTeamCommitmentItem[];
    units: [
        AboutTeamUnitCard,
        AboutTeamUnitCard,
        AboutTeamUnitCard,
        AboutTeamUnitCard,
    ];
}

export const ABOUT_TEAM_SECTION_DATA: AboutTeamSectionData = {
    badge: "تیم نوژان تک",
    heading: "آدم‌هایی که پشت هر پروژه‌اند",
    description:
        "تیم ما ترکیبی از طراح، توسعه‌دهنده، سئوکار و پشتیبان است که در یک مسیر مشترک کار می‌کنند: از اولین تماس تا تمدید و پشتیبانی. هر پروژه یک مسئول مشخص دارد و هیچ مرحله‌ای بدون تأیید کنترل کیفیت تحویل نمی‌شود.",
    commitments: [
        {
            id: "single-owner",
            label: "هر پروژه یک مسئول پاسخ‌گو دارد",
            checkBoxClass:
                "bg-emerald-500/12 border-emerald-500/25 dark:bg-emerald-500/15 dark:border-emerald-400/25",
            checkIconClass: "text-emerald-600 dark:text-emerald-400",
        },
        {
            id: "independent-qc",
            label: "تحویل فقط پس از کنترل کیفیت مستقل",
            checkBoxClass:
                "bg-cyan-500/12 border-cyan-500/25 dark:bg-cyan-500/15 dark:border-cyan-400/25",
            checkIconClass: "text-cyan-600 dark:text-cyan-400",
        },
        {
            id: "weekly-learning",
            label: "یادگیری مداوم و آموزش داخلی هفتگی",
            checkBoxClass:
                "bg-purple-500/12 border-purple-500/25 dark:bg-purple-500/15 dark:border-purple-400/25",
            checkIconClass: "text-purple-600 dark:text-purple-400",
        },
    ],
    units: [
        {
            id: "dev-infra",
            title: "توسعه و زیرساخت",
            skillsSummary: "وردپرس · Next.js · Node · زیرساخت",
            headcountLabel: "۹ نفر",
            iconKey: "code",
            responsibilities:
                "معماری فرانت‌اند و بک‌اند، توسعه ماژولار وردپرس و Next.js، اتوماسیون استقرار و پایداری سرور.",
            iconBoxClass:
                "bg-gradient-to-br from-purple-500 to-indigo-600 text-white shadow-[0_8px_20px_rgba(139,92,246,0.3)]",
            badgeClass:
                "bg-purple-500/10 text-purple-700 border-purple-500/20 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-400/25",
            accentLineClass: "from-purple-500 via-indigo-500 to-cyan-400",
            glowRgb: "139, 92, 246",
        },
        {
            id: "design-ux",
            title: "طراحی و تجربه کاربری",
            skillsSummary: "برند · UI · UX",
            headcountLabel: "۷ نفر",
            iconKey: "pen",
            responsibilities:
                "طراحی سیستم‌های بصری دو تم روشن و تاریک، جریان‌های کاربری تبدیل‌محور و دیزاین سیستم ماژولار.",
            iconBoxClass:
                "bg-gradient-to-br from-sky-400 to-cyan-500 text-white shadow-[0_8px_20px_rgba(14,165,233,0.3)]",
            badgeClass:
                "bg-cyan-500/10 text-cyan-700 border-cyan-500/20 dark:bg-cyan-500/15 dark:text-cyan-300 dark:border-cyan-400/25",
            accentLineClass: "from-cyan-400 via-sky-500 to-indigo-500",
            glowRgb: "56, 189, 248",
        },
        {
            id: "support-ops",
            title: "پشتیبانی و عملیات",
            skillsSummary: "تیکت · QC · تحویل",
            headcountLabel: "۴ نفر",
            iconKey: "lifebuoy",
            responsibilities:
                "کنترل کیفیت مستقل پیش از تحویل، پاسخ‌گویی به تیکت‌ها طبق SLA و پایش مستمر سلامت پروژه‌ها.",
            iconBoxClass:
                "bg-gradient-to-br from-pink-500 to-rose-600 text-white shadow-[0_8px_20px_rgba(236,72,153,0.3)]",
            badgeClass:
                "bg-pink-500/10 text-pink-700 border-pink-500/20 dark:bg-pink-500/15 dark:text-pink-300 dark:border-pink-400/25",
            accentLineClass: "from-pink-500 via-rose-500 to-amber-400",
            glowRgb: "236, 72, 153",
        },
        {
            id: "seo-content",
            title: "سئو و محتوا",
            skillsSummary: "سئوی فنی · تولید محتوا",
            headcountLabel: "۴ نفر",
            iconKey: "search",
            responsibilities:
                "ساختار سئوی تکنیکال، بهینه‌سازی سرعت و ایندکس صفحات و تدوین محتوای هدفمند برای رشد ارگانیک.",
            iconBoxClass:
                "bg-gradient-to-br from-emerald-400 to-teal-600 text-white shadow-[0_8px_20px_rgba(16,185,129,0.3)]",
            badgeClass:
                "bg-emerald-500/10 text-emerald-700 border-emerald-500/20 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/25",
            accentLineClass: "from-emerald-400 via-teal-500 to-cyan-400",
            glowRgb: "16, 185, 129",
        },
    ],
};