export interface QuoteStepItem {
    id: string;
    stepNumber: string;
    title: string;
    description: string;
    badgeGradientClass: string;
}

export interface QuoteServiceOption {
    id: string;
    label: string;
    defaultSelected?: boolean;
}

export interface TemplateQuoteSectionData {
    badge: string;
    headingPrefix: string;
    headingSuffix: string;
    description: string;
    steps: QuoteStepItem[];
    contactChips: {
        phone: string;
        phoneHref: string;
        email: string;
        emailHref: string;
    };
    formTitle: string;
    formSubtitle: string;
    serviceOptions: QuoteServiceOption[];
    privacyNote: string;
    submitLabel: string;
}

export const TEMPLATE_QUOTE_SECTION_DATA: TemplateQuoteSectionData = {
    badge: "درخواست قیمت",
    headingPrefix: "قیمت",
    headingSuffix: "را برای پروژهٔ شما برآورد می‌کنیم",
    description:
        "هر پروژه متفاوت است؛ پس قیمت بر اساس نصب، شخصی‌سازی و آموزش مورد نیاز شما تعیین می‌شود.",
    steps: [
        {
            id: "step-1",
            stepNumber: "۱",
            title: "ارسال درخواست",
            description: "فرم را با نیازهای خود پر کنید.",
            badgeGradientClass: "from-sky-400 to-cyan-500",
        },
        {
            id: "step-2",
            stepNumber: "۲",
            title: "مشاورهٔ رایگان",
            description: "کارشناس ما تماس می‌گیرد و پروژه را بررسی می‌کند.",
            badgeGradientClass: "from-indigo-500 to-blue-600",
        },
        {
            id: "step-3",
            stepNumber: "۳",
            title: "دریافت پیشنهاد قیمت",
            description: "برآورد دقیق هزینه و زمان تحویل برایتان ارسال می‌شود.",
            badgeGradientClass: "from-purple-500 to-indigo-600",
        },
    ],
    contactChips: {
        phone: "۰۲۱-۱۲۳۴۵۶۷۸",
        phoneHref: "tel:02112345678",
        email: "info@nozhantech.ir",
        emailHref: "mailto:info@nozhantech.ir",
    },
    formTitle: "فرم درخواست قیمت",
    formSubtitle: "فرم را پر کنید تا کارشناس ما با شما تماس بگیرد.",
    serviceOptions: [
        {
            id: "ui-customization",
            label: "شخصی‌سازی ظاهر",
            defaultSelected: true,
        },
        {
            id: "payment-gateway",
            label: "اتصال درگاه پرداخت",
            defaultSelected: false,
        },
        {
            id: "admin-training",
            label: "آموزش مدیریت سایت",
            defaultSelected: false,
        },
        {
            id: "install-setup",
            label: "نصب و راه‌اندازی",
            defaultSelected: true,
        },
    ],
    privacyNote: "اطلاعات شما نزد ما محرمانه می‌ماند.",
    submitLabel: "ارسال درخواست قیمت",
};