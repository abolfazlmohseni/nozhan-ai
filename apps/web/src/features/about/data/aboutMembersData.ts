export interface AboutTeamMemberItem {
    id: string;
    name: string;
    role: string;
    badgeLabel: string;
    bio: string;
    initial: string;
    featured: boolean;
    skills: string[];
    email: string;
    profileHref: string;
    avatarGradientClass: string;
    badgeStyleClass: string;
    glowRgb: string;
}

export interface AboutHiringBannerData {
    title: string;
    subtitle: string;
    ctaLabel: string;
    ctaHref: string;
}

export interface AboutMembersSectionData {
    badge: string;
    heading: string;
    subtitle: string;
    placeholderNotice: string;
    photoPlaceholderLabel: string;
    members: AboutTeamMemberItem[];
    hiringBanner: AboutHiringBannerData;
}

export const ABOUT_MEMBERS_SECTION_DATA: AboutMembersSectionData = {
    badge: "افراد تیم",
    heading: "با تیم نوژان تک آشنا شوید",
    subtitle: "کسانی که پروژهٔ شما را طراحی، اجرا و پشتیبانی می‌کنند.",
    placeholderNotice:
        "نام‌ها و تصاویر نمونه هستند؛ با اطلاعات واقعی تیم جایگزین می‌شوند.",
    photoPlaceholderLabel: "جایگاه عکس",
    members: [
        // ۲ کارت شاخص ردیف اول (از راست به چپ در RTL: امیرحسین کاظمی، سارا محمدی)
        {
            id: "member-amirhossein-kazemi",
            name: "امیرحسین کاظمی",
            role: "مدیرعامل و بنیان‌گذار",
            badgeLabel: "مدیرعامل و بنیان‌گذار",
            bio: "بیش از ۸ سال تجربه در طراحی و توسعهٔ وب؛ مسئول چشم‌انداز محصول و رابطهٔ مستقیم با مشتریان کلیدی.",
            initial: "ا",
            featured: true,
            skills: ["وردپرس", "مدیریت پروژه", "راهبرد محصول"],
            email: "amir@nozhantech.ir",
            profileHref: "/#contact",
            avatarGradientClass: "from-sky-400 via-cyan-400 to-blue-500",
            badgeStyleClass:
                "bg-cyan-500/12 text-cyan-700 border-cyan-500/25 dark:bg-cyan-500/15 dark:text-cyan-300 dark:border-cyan-400/30",
            glowRgb: "56, 189, 248",
        },
        {
            id: "member-sara-mohammadi",
            name: "سارا محمدی",
            role: "مدیر فنی",
            badgeLabel: "مدیر فنی",
            bio: "معمار زیرساخت و سامانهٔ داخلی نوژان تک؛ مسئول امنیت، پایداری و کیفیت تحویل فنی.",
            initial: "س",
            featured: true,
            skills: ["زیرساخت", "امنیت", "Next.js"],
            email: "sara@nozhantech.ir",
            profileHref: "/services",
            avatarGradientClass: "from-purple-500 via-indigo-500 to-violet-600",
            badgeStyleClass:
                "bg-purple-500/12 text-purple-700 border-purple-500/25 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-400/30",
            glowRgb: "139, 92, 246",
        },

        // ردیف دوم (۴ کارت از راست به چپ در RTL: نیلوفر رضایی، مهدی احمدی، الهام صادقی، رضا کریمی)
        {
            id: "member-niloofar-rezaei",
            name: "نیلوفر رضایی",
            role: "طراح ارشد UI/UX",
            badgeLabel: "طراحی",
            bio: "طراحی دیزاین سیستم، رابط‌های کاربری واکنش‌گرا و تجربهٔ روان در دو تم روشن و تاریک.",
            initial: "ن",
            featured: false,
            skills: ["طراحی RTL", "Figma"],
            email: "niloofar@nozhantech.ir",
            profileHref: "/services",
            avatarGradientClass: "from-sky-400 to-cyan-500",
            badgeStyleClass:
                "bg-cyan-500/10 text-cyan-700 border-cyan-500/20 dark:bg-cyan-500/15 dark:text-cyan-300 dark:border-cyan-400/25",
            glowRgb: "56, 189, 248",
        },
        {
            id: "member-mahdi-ahmadi",
            name: "مهدی احمدی",
            role: "توسعه‌دهندهٔ ارشد Next.js",
            badgeLabel: "توسعه",
            bio: "توسعهٔ کامپوننت‌های ماژولار، بهینه‌سازی عملکرد فرانت‌اند و یکپارچه‌سازی سرویس‌ها.",
            initial: "م",
            featured: false,
            skills: ["Next.js", "Node.js"],
            email: "mahdi@nozhantech.ir",
            profileHref: "/services",
            avatarGradientClass: "from-purple-500 to-indigo-600",
            badgeStyleClass:
                "bg-purple-500/10 text-purple-700 border-purple-500/20 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-400/25",
            glowRgb: "139, 92, 246",
        },
        {
            id: "member-elham-sadeghi",
            name: "الهام صادقی",
            role: "متخصص سئوی فنی",
            badgeLabel: "سئو",
            bio: "ممیزی سئوی تکنیکال، پیاده‌سازی داده‌های ساختاریافته و ارتقای شاخص‌های سلامت سایت.",
            initial: "ا",
            featured: false,
            skills: ["اسکیما", "سئوی فنی"],
            email: "elham@nozhantech.ir",
            profileHref: "/services",
            avatarGradientClass: "from-emerald-400 to-teal-500",
            badgeStyleClass:
                "bg-emerald-500/10 text-emerald-700 border-emerald-500/20 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/25",
            glowRgb: "16, 185, 129",
        },
        {
            id: "member-reza-karimi",
            name: "رضا کریمی",
            role: "مدیر پشتیبانی",
            badgeLabel: "پشتیبانی",
            bio: "مدیریت صف تیکت‌ها، پایش تعهدات SLA و همراهی سریع با مشتریان پس از تحویل پروژه.",
            initial: "ر",
            featured: false,
            skills: ["تیکت", "SLA"],
            email: "reza.k@nozhantech.ir",
            profileHref: "/#contact",
            avatarGradientClass: "from-pink-500 to-rose-500",
            badgeStyleClass:
                "bg-pink-500/10 text-pink-700 border-pink-500/20 dark:bg-pink-500/15 dark:text-pink-300 dark:border-pink-400/25",
            glowRgb: "236, 72, 153",
        },

        // ردیف سوم (۴ کارت از راست به چپ در RTL: پریسا نظری، علی موسوی، ساناز جعفری، کامران یزدانی)
        {
            id: "member-parisa-nazari",
            name: "پریسا نظری",
            role: "توسعه‌دهندهٔ وردپرس",
            badgeLabel: "توسعه",
            bio: "ساخت قالب‌ها و افزونه‌های سفارشی وردپرس و ووکامرس با تمرکز بر سرعت و نگهداری آسان.",
            initial: "پ",
            featured: false,
            skills: ["ووکامرس", "Elementor"],
            email: "parisa@nozhantech.ir",
            profileHref: "/templates",
            avatarGradientClass: "from-purple-500 to-indigo-600",
            badgeStyleClass:
                "bg-purple-500/10 text-purple-700 border-purple-500/20 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-400/25",
            glowRgb: "139, 92, 246",
        },
        {
            id: "member-ali-moosavi",
            name: "علی موسوی",
            role: "مدیر پروژه",
            badgeLabel: "عملیات",
            bio: "هماهنگی زمان‌بندی فازها، شفافیت وضعیت پیشرفت و تایید چک‌لیست کنترل کیفیت هر تحویل.",
            initial: "ع",
            featured: false,
            skills: ["تحویل", "QC"],
            email: "ali@nozhantech.ir",
            profileHref: "/#contact",
            avatarGradientClass: "from-amber-400 to-orange-500",
            badgeStyleClass:
                "bg-amber-500/10 text-amber-700 border-amber-500/20 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/25",
            glowRgb: "245, 158, 11",
        },
        {
            id: "member-sanaz-jafari",
            name: "ساناز جعفری",
            role: "طراح محتوا و کپی‌رایتر",
            badgeLabel: "سئو",
            bio: "نگارش پیام‌های شفاف و متقاعدکننده برای صفحات فرود، معرفی خدمات و گزارش‌های رشد.",
            initial: "س",
            featured: false,
            skills: ["کپی‌رایتینگ", "محتوا"],
            email: "sanaz@nozhantech.ir",
            profileHref: "/services",
            avatarGradientClass: "from-emerald-400 to-teal-500",
            badgeStyleClass:
                "bg-emerald-500/10 text-emerald-700 border-emerald-500/20 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/25",
            glowRgb: "16, 185, 129",
        },
        {
            id: "member-kamran-yazdani",
            name: "کامران یزدانی",
            role: "مدیر زیرساخت",
            badgeLabel: "توسعه",
            bio: "پیکربندی محیط‌های میزبانی، بکاپ‌گیری خودکار و حفظ پایداری سرویس‌ها در ترافیک بالا.",
            initial: "ک",
            featured: false,
            skills: ["بکاپ", "سرور"],
            email: "kamran@nozhantech.ir",
            profileHref: "/services",
            avatarGradientClass: "from-indigo-500 to-purple-600",
            badgeStyleClass:
                "bg-purple-500/10 text-purple-700 border-purple-500/20 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-400/25",
            glowRgb: "139, 92, 246",
        },
    ],
    hiringBanner: {
        title: "می‌خواهید بخشی از تیم نوژان تک باشید؟",
        subtitle:
            "اگر عاشق ساخت پروژه‌های قابل‌اندازه‌گیری هستید، رزومه‌تان را برایمان بفرستید.",
        ctaLabel: "مشاهدهٔ موقعیت‌های شغلی",
        ctaHref: "/#contact",
    },
};