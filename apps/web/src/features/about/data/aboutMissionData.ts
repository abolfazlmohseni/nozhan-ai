export type AboutMissionIconKey = "target" | "eye" | "users" | "zap";

export interface AboutPrincipleCardItem {
    id: string;
    title: string;
    description: string;
    iconKey: AboutMissionIconKey;
    iconBoxClass: string;
    glowColor: string;
    hoverBorderClass: string;
}

export interface AboutMissionSectionData {
    badge: string;
    heading: string;
    subtitle: string;
    missionCard: {
        label: string;
        quoteTitle: string;
        quoteBody: string;
    };
    principles: [
        AboutPrincipleCardItem,
        AboutPrincipleCardItem,
        AboutPrincipleCardItem,
        AboutPrincipleCardItem,
    ];
}

export const ABOUT_MISSION_SECTION_DATA: AboutMissionSectionData = {
    badge: "مأموریت و ارزش‌ها",
    heading: "چرا مشتری‌ها به ما اعتماد می‌کنند؟",
    subtitle: "چهار اصل که در هر پروژه، از قرارداد تا پشتیبانی، تغییر نمی‌کند.",
    missionCard: {
        label: "مأموریت ما",
        quoteTitle: "هر مشتری باید بداند پولش کجا رفته و نتیجه چه بوده.",
        quoteBody:
            "ما معتقدیم یک سایت خوب فقط زیبا نیست؛ باید قابل‌اندازه‌گیری، قابل‌اعتماد و قابل‌پشتیبانی باشد.",
    },
    principles: [
        {
            id: "measurable-quality",
            title: "کیفیت قابل‌سنجش",
            description:
                "هر تحویل با چک‌لیست QC و معیار پذیرش مشخص تأیید می‌شود.",
            iconKey: "target",
            iconBoxClass:
                "bg-gradient-to-br from-purple-500 to-indigo-600 text-white shadow-[0_8px_20px_rgba(139,92,246,0.32)]",
            glowColor: "rgba(139, 92, 246, 0.22)",
            hoverBorderClass: "hover:border-purple-400/70 dark:hover:border-purple-400/45",
        },
        {
            id: "full-transparency",
            title: "شفافیت کامل",
            description:
                "هزینه، زمان و پیشرفت در پنل مشتری دیده می‌شود؛ بدون سورپرایز.",
            iconKey: "eye",
            iconBoxClass:
                "bg-gradient-to-br from-sky-400 to-cyan-500 text-white shadow-[0_8px_20px_rgba(14,165,233,0.32)]",
            glowColor: "rgba(14, 165, 233, 0.22)",
            hoverBorderClass: "hover:border-sky-400/70 dark:hover:border-sky-400/45",
        },
        {
            id: "real-support",
            title: "پشتیبانی واقعی",
            description:
                "تیکت، ربات بله و تلگرام و پاسخ‌گویی طبق SLA قرارداد.",
            iconKey: "users",
            iconBoxClass:
                "bg-gradient-to-br from-emerald-400 to-teal-500 text-white shadow-[0_8px_20px_rgba(16,185,129,0.32)]",
            glowColor: "rgba(16, 185, 129, 0.22)",
            hoverBorderClass: "hover:border-emerald-400/70 dark:hover:border-emerald-400/45",
        },
        {
            id: "speed-with-precision",
            title: "سرعت با دقت",
            description:
                "ساخت خودکار هاست و وردپرس، بدون کم‌کردن از کیفیت اجرا.",
            iconKey: "zap",
            iconBoxClass:
                "bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-[0_8px_20px_rgba(245,158,11,0.32)]",
            glowColor: "rgba(245, 158, 11, 0.22)",
            hoverBorderClass: "hover:border-amber-400/70 dark:hover:border-amber-400/45",
        },
    ],
};


