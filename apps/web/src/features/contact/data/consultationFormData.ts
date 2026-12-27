export interface ConsultationTypeOption {
    id: string;
    title: string;
    subtitle: string;
    accentClass: string;
    iconKey: "globe" | "search" | "share" | "cart" | "refresh" | "cpu";
}

export interface ConsultationSelectOption {
    value: string;
    label: string;
}

export interface ConsultationTimelineStep {
    step: number;
    title: string;
    description: string;
}

export interface ConsultationFormSectionData {
    badge: string;
    heading: string;
    subtitle: string;
    submitEndpoint: string;
    consultationTypes: ConsultationTypeOption[];
    industries: ConsultationSelectOption[];
    projectStatuses: ConsultationSelectOption[];
    budgetRanges: string[];
    timelines: string[];
    goals: string[];
    methods: {
        id: "phone" | "video" | "chat" | "in-person";
        label: string;
        iconKey: "phone" | "video" | "message" | "map";
    }[];
    preferredDays: string[];
    timeSlots: string[];
    preferredMessengers: string[];
    timelineSteps: ConsultationTimelineStep[];
    contactInfo: {
        phone: string;
        email: string;
        address: string;
        workingHours: string;
    };
    urgentCard: {
        title: string;
        description: string;
        ctaLabel: string;
        href: string;
    };
    privacyNote: string;
    consentText: string;
}

export const CONSULTATION_FORM_SECTION_DATA: ConsultationFormSectionData = {
    badge: "فرم درخواست مشاوره",
    heading: "بگو چه مشاوره‌ای لازم داری",
    subtitle:
        "هرچه دقیق‌تر بگویی، پیشنهاد بهتری می‌گیری؛ پر کردن فرم حدود ۳ دقیقه زمان می‌برد.",
    submitEndpoint: "/public/contact/consultations",
    consultationTypes: [
        {
            id: "new-website",
            title: "طراحی سایت جدید",
            subtitle: "سایت شرکتی، معرفی یا لندینگ",
            accentClass: "from-cyan-400 to-teal-500",
            iconKey: "globe",
        },
        {
            id: "seo-growth",
            title: "سئو و رشد ترافیک",
            subtitle: "افزایش رتبه و بازدید ارگانیک",
            accentClass: "from-emerald-400 to-teal-600",
            iconKey: "search",
        },
        {
            id: "social-media",
            title: "شبکه‌های اجتماعی",
            subtitle: "اینستاگرام، محتوا و تبلیغات",
            accentClass: "from-pink-500 to-rose-500",
            iconKey: "share",
        },
        {
            id: "ecommerce",
            title: "فروشگاه اینترنتی",
            subtitle: "فروش آنلاین و درگاه پرداخت",
            accentClass: "from-sky-400 to-indigo-600",
            iconKey: "cart",
        },
        {
            id: "redesign",
            title: "بازطراحی سایت فعلی",
            subtitle: "بهبود ظاهر، سرعت و تجربه",
            accentClass: "from-purple-500 to-fuchsia-600",
            iconKey: "refresh",
        },
        {
            id: "tech-consulting",
            title: "مشاوره فنی و فناوری",
            subtitle: "زیرساخت، امنیت و معماری پروژه",
            accentClass: "from-indigo-500 to-blue-600",
            iconKey: "cpu",
        },
    ],
    industries: [
        { value: "", label: "انتخاب کنید..." },
        { value: "retail", label: "خرده‌فروشی و پوشاک" },
        { value: "health", label: "سلامت و کلینیک" },
        { value: "tech", label: "فناوری و نرم‌افزار" },
        { value: "education", label: "آموزش و دوره‌ها" },
        { value: "industrial", label: "صنعت و تولید" },
        { value: "services", label: "خدمات حرفه‌ای" },
    ],
    projectStatuses: [
        { value: "new-idea", label: "سایت جدید می‌خواهم" },
        { value: "existing-redesign", label: "سایت دارم و نیاز به بازطراحی دارد" },
        { value: "migration", label: "انتقال و ارتقای زیرساخت فعلی" },
    ],
    budgetRanges: [
        "هنوز مطمئن نیستم",
        "بیش از ۸۰ میلیون",
        "۴۰ تا ۸۰ میلیون",
        "۲۰ تا ۴۰ میلیون",
        "زیر ۲۰ میلیون",
    ],
    timelines: ["فقط بررسی می‌کنم", "۱ تا ۳ ماه", "تا ۱ ماه", "خیلی فوری"],
    goals: [
        "برندینگ",
        "سرعت و عملکرد",
        "بهبود سئو",
        "بهینه‌سازی",
        "جذب مشتری",
        "افزایش فروش",
    ],
    methods: [
        { id: "phone", label: "تماس تلفنی", iconKey: "phone" },
        { id: "video", label: "تماس تصویری", iconKey: "video" },
        { id: "chat", label: "چت پیام‌رسان", iconKey: "message" },
        { id: "in-person", label: "جلسه حضوری", iconKey: "map" },
    ],
    preferredDays: ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه"],
    timeSlots: ["صبح ۹ تا ۱۲", "ظهر ۱۲ تا ۱۵", "عصر ۱۵ تا ۱۸"],
    preferredMessengers: ["واتساپ", "تلگرام", "ایتا", "روبیکا", "تماس مستقیم"],
    timelineSteps: [
        {
            step: 1,
            title: "تایید درخواست",
            description: "ظرف ۲ ساعت کاری پیامک تأیید می‌گیری.",
        },
        {
            step: 2,
            title: "تماس کارشناس",
            description: "در زمان انتخابی با تو تماس می‌گیریم.",
        },
        {
            step: 3,
            title: "پیشنهاد مکتوب",
            description: "مسیر پیشنهادی و پیش‌فاکتور ارسال می‌شود.",
        },
    ],
    contactInfo: {
        phone: "۰۲۱-۱۲۳۴۵۶۷۸",
        email: "info@nozhantech.ir",
        address: "تهران، خیابان ولیعصر، پلاک ۱۲۳۰",
        workingHours: "شنبه تا پنجشنبه ۹ تا ۱۸",
    },
    urgentCard: {
        title: "مشاوره فوری لازم داری؟",
        description:
            "همین الان در واتساپ پیام بده؛ معمولاً در ۵ دقیقه پاسخ می‌دهیم.",
        ctaLabel: "شروع گفتگو در واتساپ",
        href: "https://wa.me/989121234567",
    },
    privacyNote: "اطلاعات شما محرمانه می‌ماند و برای تبلیغات استفاده نمی‌شود.",
    consentText:
        "با ذخیره اطلاعات برای پیگیری مشاوره موافقم و قوانین حریم خصوصی را می‌پذیرم.",
};
