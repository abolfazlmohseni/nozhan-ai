export type MemberActionType = "website" | "email" | "code";

export interface TeamMemberItem {
    id: string;
    initial: string;
    name: string;
    role: string;
    email: string;
    linkHref: string;
    avatarGradientClass: string;
    ringClass: string;
    glowRgba: string;
}

export interface TestimonialItem {
    id: string;
    author: string;
    role: string;
    initial: string;
    quote: string;
    rating: number;
    featured?: boolean;
    quoteColorClass: string;
    avatarGradientClass: string;
    glowRgba: string;
}

export const TEAM_MEMBERS: TeamMemberItem[] = [
    {
        id: "ali-rezaei",
        initial: "ع",
        name: "علی رضایی",
        role: "مدیرعامل و معمار نرم‌افزار",
        email: "ali@nozhantech.ir",
        linkHref: "/about",
        avatarGradientClass: "from-cyan-400 via-sky-500 to-indigo-600",
        ringClass: "border-cyan-400/50 dark:border-cyan-400/40",
        glowRgba: "rgba(6, 182, 212, 0.24)",
    },
    {
        id: "sara-mohammadi",
        initial: "س",
        name: "سارا محمدی",
        role: "طراح UI/UX",
        email: "sara@nozhantech.ir",
        linkHref: "/#portfolio",
        avatarGradientClass: "from-violet-500 via-purple-500 to-fuchsia-500",
        ringClass: "border-fuchsia-400/50 dark:border-fuchsia-400/40",
        glowRgba: "rgba(217, 70, 239, 0.24)",
    },
    {
        id: "amirhossein-karimi",
        initial: "ا",
        name: "امیرحسین کریمی",
        role: "توسعه‌دهنده فول‌استک",
        email: "amir@nozhantech.ir",
        linkHref: "/services",
        avatarGradientClass: "from-indigo-500 via-blue-500 to-cyan-400",
        ringClass: "border-indigo-400/50 dark:border-indigo-400/40",
        glowRgba: "rgba(99, 102, 241, 0.24)",
    },
    {
        id: "negin-ahmadi",
        initial: "ن",
        name: "نگین احمدی",
        role: "متخصص وردپرس و سئو",
        email: "negin@nozhantech.ir",
        linkHref: "/services",
        avatarGradientClass: "from-amber-400 via-orange-500 to-rose-500",
        ringClass: "border-rose-400/50 dark:border-rose-400/40",
        glowRgba: "rgba(244, 63, 94, 0.24)",
    },
];

export const TESTIMONIALS_LIST: TestimonialItem[] = [
    {
        id: "maryam-hosseini",
        author: "مریم حسینی",
        role: "مدیر فروشگاه آنلاین مد",
        initial: "م",
        quote:
            "بعد از بازطراحی سایت توسط نوژان تک، سرعت چند برابر شد و فروش آنلاین ما رشد چشمگیری داشت. واقعاً راضی هستیم.",
        rating: 5,
        quoteColorClass: "text-indigo-700 dark:text-indigo-400",
        avatarGradientClass: "from-indigo-500 to-violet-500",
        glowRgba: "rgba(99, 102, 241, 0.2)",
    },
    {
        id: "reza-nouri",
        author: "رضا نوری",
        role: "مدیر فنی استارتاپ آموزشی",
        initial: "ر",
        quote:
            "تیمی حرفه‌ای که دقیقاً همان چیزی را که می‌خواستیم تحویل داد؛ با کدنویسی تمیز، سرعت بالا و ارتباط شفاف در تمام مراحل.",
        rating: 5,
        featured: true,
        quoteColorClass: "text-indigo-800 dark:text-sky-400",
        avatarGradientClass: "from-sky-400 to-blue-600",
        glowRgba: "rgba(139, 92, 246, 0.3)",
    },
    {
        id: "dr-kiani",
        author: "دکتر کیانی",
        role: "مدیر کلینیک زیبایی",
        initial: "د",
        quote:
            "وردپرس را آن‌قدر ساده و روان برایمان راه‌اندازی کردند که خودمان به‌راحتی محتوا را مدیریت می‌کنیم. پشتیبانی‌شان هم عالی است.",
        rating: 5,
        quoteColorClass: "text-rose-700 dark:text-rose-400",
        avatarGradientClass: "from-rose-400 to-orange-400",
        glowRgba: "rgba(244, 63, 94, 0.2)",
    },
];