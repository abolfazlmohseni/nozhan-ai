export const BILLING_PERIOD_OPTIONS = [
    { value: "WEEKLY", label: "هفتگی (۷ روزه)" },
    { value: "MONTHLY", label: "ماهانه" },
    { value: "BI_MONTHLY", label: "دوماهه" },
    { value: "QUARTERLY", label: "سه‌ماهه (فصلی)" },
    { value: "SEMI_ANNUAL", label: "شش‌ماهه" },
    { value: "ANNUAL", label: "سالانه" },
    { value: "CUSTOM_DAYS", label: "بازه سفارشی (روز)" },
    { value: "CUSTOM_MONTHS", label: "بازه سفارشی (ماه)" },
] as const;

export type BillingPeriodValue = (typeof BILLING_PERIOD_OPTIONS)[number]["value"];

export function formatBillingPeriod(
    period?: string | null,
    customIntervalValue?: number | null
): string {
    if (!period) return "یک‌باره (غیرتکراری)";
    if (period === "CUSTOM_DAYS") return `هر ${customIntervalValue ?? "?"} روز`;
    if (period === "CUSTOM_MONTHS") return `هر ${customIntervalValue ?? "?"} ماه`;
    return (
        BILLING_PERIOD_OPTIONS.find((o) => o.value === period)?.label ?? period
    );
}

export const BUDGET_PROPOSAL_CATEGORIES = [
    { value: "REPORTAGE", label: "رپورتاژ آگهی" },
    { value: "BACKLINK", label: "بک‌لینک" },
    { value: "AD_CAMPAIGN", label: "کمپین تبلیغاتی" },
    { value: "PLUGIN_OR_THEME", label: "افزونه یا قالب" },
    { value: "CONTENT_PRODUCTION", label: "تولید محتوا" },
    { value: "CUSTOM_ADDON", label: "هزینه جانبی سفارشی" },
] as const;

export const BUDGET_PROPOSAL_STATUS_LABELS: Record<string, string> = {
    DRAFT: "پیش‌نویس",
    AWAITING_CLIENT_APPROVAL: "در انتظار تایید مشتری",
    APPROVED_AWAITING_PAYMENT: "تایید شده (در انتظار پرداخت)",
    PAID_IN_PROGRESS: "پرداخت شده / در حال اجرا",
    COMPLETED: "تکمیل شده",
    REJECTED: "رد شده توسط مشتری",
    CANCELLED: "لغو شده",
};

export const COMMENT_TARGET_TYPES = [
    { value: "ARTICLE", label: "مقالات" },
    { value: "SERVICE", label: "خدمات" },
    { value: "PORTFOLIO", label: "نمونه‌کارها" },
    { value: "TUTORIAL", label: "آموزش‌ها" },
    { value: "CUSTOM", label: "سایر بخش‌ها" },
] as const;

export const COMMENT_STATUS_LABELS: Record<string, string> = {
    PENDING: "در انتظار بررسی",
    APPROVED: "تایید شده",
    REJECTED: "رد شده",
    SPAM: "اسپم",
    HIDDEN: "مخفی شده",
};

export function slugifyLatin(value: string): string {
    return value
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 150);
}
