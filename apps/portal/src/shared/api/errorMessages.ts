import { slugifyLatin } from "../constants/billing";

export const PORTAL_ERROR_MESSAGES: Record<string, string> = {
    // Custom packages & payment milestones
    INVALID_PAYMENT_MILESTONES:
        "تعریف حداقل یک مرحله پرداخت (مایل‌استون) با مجموع دقیقاً ۱۰۰٪ الزامی است.",
    PAYMENT_MILESTONES_MUST_SUM_TO_100:
        "مجموع درصد مراحل پرداخت باید دقیقاً ۱۰۰٪ باشد.",
    INVALID_MILESTONE_CODE:
        "کد انگلیسی هر مرحله پرداخت باید فقط شامل حروف کوچک انگلیسی، عدد و خط تیره باشد.",
    DUPLICATE_MILESTONE_CODE:
        "کد انگلیسی مراحل پرداخت نباید تکراری باشد.",
    INVALID_MILESTONE_TITLE:
        "عنوان هر مرحله پرداخت الزامی است (حداکثر ۱۵۰ کاراکتر).",
    INVALID_MILESTONE_PERCENTAGE:
        "درصد هر مرحله پرداخت باید عدد صحیح بین ۱ تا ۱۰۰ باشد.",
    CUSTOM_PACKAGE_NOT_FOUND:
        "پکیج سفارشی مورد نظر یافت نشد.",
    CUSTOM_PACKAGE_ALREADY_FINALIZED:
        "این پکیج قبلاً نهایی شده و قرارداد آن صادر گردیده است.",
    CUSTOM_PACKAGE_CANCELLED:
        "این پکیج لغو شده و قابل پیکربندی یا نهایی‌سازی نیست.",
    CUSTOM_PACKAGE_NOT_EDITABLE:
        "این پکیج در وضعیت فعلی قابل ویرایش نیست.",
    DISCOUNT_EXCEEDS_SUBTOTAL:
        "مبلغ تخفیف نمی‌تواند بیشتر از جمع کل پکیج باشد.",
    INVALID_DISCOUNT_AMOUNT:
        "مبلغ تخفیف باید عدد صحیح غیرمنفی باشد.",
    INVALID_DELIVERY_DAYS:
        "مدت زمان تحویل باید عدد صحیح بزرگ‌تر از صفر باشد.",
    INVALID_REVISIONS:
        "تعداد اصلاحیه مجاز باید عدد صحیح غیرمنفی باشد.",

    // Workforce & task review
    REJECTION_NOTE_REQUIRED:
        "برای برگشت دادن تسک جهت اصلاح، ثبت دلیل/توضیح الزامی است.",
    TASK_NOT_PENDING_MANAGER_REVIEW:
        "فقط تسک‌هایی که توسط پرسنل ارسال شده‌اند (در انتظار بررسی مدیر) قابل تایید یا برگشت هستند.",
    TASK_NOT_FOUND:
        "تسک مورد نظر یافت نشد.",
    INVALID_REVIEW_DECISION:
        "تصمیم بررسی تسک نامعتبر است.",
    INVALID_ASSIGNEE_STAFF_ID:
        "مسئول انجام تسک نامعتبر است؛ لطفاً از فهرست پرسنل انتخاب کنید.",

    // Plans & subscriptions
    INVALID_BILLING_PERIOD:
        "دوره صورتحساب انتخاب‌شده نامعتبر است.",
    INVALID_CUSTOM_INTERVAL_VALUE:
        "مقدار بازه زمانی سفارشی باید عدد صحیح معتبر باشد (روز: ۱ تا ۳۶۵، ماه: ۱ تا ۶۰).",
    CUSTOM_INTERVAL_ONLY_FOR_CUSTOM_PERIOD:
        "مقدار بازه سفارشی فقط برای دوره‌های سفارشی (روز/ماه) مجاز است.",
    INVALID_GRACE_DAYS:
        "مهلت پرداخت باید عدد صحیح بین ۰ تا ۹۰ روز باشد.",
    INVALID_SUBSCRIPTION_PRICE:
        "مبلغ اشتراک باید عدد صحیح غیرمنفی باشد.",
    INVALID_SUBSCRIPTION_TITLE:
        "عنوان اشتراک الزامی است (حداکثر ۲۰۰ کاراکتر).",
    INVALID_CURRENCY:
        "کد واحد پول باید ۳ تا ۱۰ حرف بزرگ انگلیسی باشد (مثل IRR).",
    INVALID_PRICE:
        "برای پلن با قیمت ثابت یا شروع قیمت، وارد کردن مبلغ الزامی است.",
    INVALID_BILLING_TYPE:
        "نوع قیمت‌گذاری پلن نامعتبر است.",
    INVALID_CATEGORY_ID:
        "شناسه دسته‌بندی انتخاب‌شده نامعتبر است.",
    INVALID_SLUG:
        "نامک انگلیسی (Slug) فقط می‌تواند شامل حروف کوچک انگلیسی، عدد و خط تیره باشد.",
    INVALID_FEATURES:
        "فرمت فهرست ویژگی‌ها نامعتبر است.",
    INVALID_STARTS_AT:
        "تاریخ شروع اشتراک نامعتبر است.",
    COMPANY_NOT_FOUND:
        "شرکت انتخاب‌شده یافت نشد یا غیرفعال است.",
    PROJECT_NOT_FOUND_IN_COMPANY:
        "پروژه انتخاب‌شده در این شرکت یافت نشد.",
    SERVICE_PLAN_NOT_FOUND:
        "پلن خدمت انتخاب‌شده یافت نشد.",

    // Budget proposals & comments
    IRAN_IP_REQUIRED:
        "لطفاً فیلترشکن خود را خاموش کنید؛ این عملیات حساس فقط با آی‌پی ایران مجاز است.",
};

export function resolvePortalError(err: unknown, fallback: string): string {
    if (err && typeof err === "object") {
        const record = err as { code?: unknown; message?: unknown; status?: unknown };
        if (typeof record.code === "string" && PORTAL_ERROR_MESSAGES[record.code]) {
            return PORTAL_ERROR_MESSAGES[record.code];
        }
        if (typeof record.message === "string") {
            const trimmed = record.message.trim();
            if (PORTAL_ERROR_MESSAGES[trimmed]) {
                return PORTAL_ERROR_MESSAGES[trimmed];
            }
            if (trimmed) return trimmed;
        }
    }
    return fallback;
}

export interface MilestoneDraft {
    code: string;
    title: string;
    percentage: number;
    description?: string;
}

export const MILESTONE_PRESETS: Array<{ label: string; rows: MilestoneDraft[] }> = [
    {
        label: "۵۰ / ۵۰",
        rows: [
            { code: "deposit", title: "پیش‌پرداخت شروع پروژه", percentage: 50 },
            { code: "final", title: "تسویه نهایی هنگام تحویل", percentage: 50 },
        ],
    },
    {
        label: "۴۰ / ۳۰ / ۳۰",
        rows: [
            { code: "deposit", title: "پیش‌پرداخت شروع کار", percentage: 40 },
            { code: "mid", title: "مرحله میانی و دمو", percentage: 30 },
            { code: "final", title: "تحویل و تسویه نهایی", percentage: 30 },
        ],
    },
    {
        label: "۱۰۰٪ یکجا",
        rows: [
            { code: "full", title: "پرداخت کامل در یک مرحله", percentage: 100 },
        ],
    },
];

export function sumMilestones(rows: MilestoneDraft[]): number {
    return rows.reduce((sum, row) => sum + (Number(row.percentage) || 0), 0);
}

export function normalizeExistingMilestones(raw: unknown): MilestoneDraft[] {
    if (!Array.isArray(raw) || raw.length === 0) {
        return MILESTONE_PRESETS[0].rows.map((r) => ({ ...r }));
    }
    const normalized = raw
        .map((item, idx) => {
            if (!item || typeof item !== "object") return null;
            const rec = item as Record<string, unknown>;
            const title = typeof rec.title === "string" && rec.title.trim() ? rec.title.trim() : `مرحله ${idx + 1}`;
            const code = typeof rec.code === "string" && rec.code.trim() ? rec.code.trim() : `step-${idx + 1}`;
            const percentage = Number(rec.percentage);
            return {
                code,
                title,
                percentage: Number.isFinite(percentage) && percentage > 0 ? Math.round(percentage) : 0,
                ...(typeof rec.description === "string" && rec.description.trim()
                    ? { description: rec.description.trim() }
                    : {}),
            } satisfies MilestoneDraft;
        })
        .filter((x): x is MilestoneDraft => x !== null);
    return normalized.length > 0 ? normalized : MILESTONE_PRESETS[0].rows.map((r) => ({ ...r }));
}

export function validateMilestoneDrafts(rows: MilestoneDraft[]): {
    ok: boolean;
    error?: string;
    payload?: Array<{ code: string; title: string; percentage: number; sortOrder: number; description?: string }>;
} {
    if (!Array.isArray(rows) || rows.length === 0) {
        return { ok: false, error: PORTAL_ERROR_MESSAGES.INVALID_PAYMENT_MILESTONES };
    }
    const seen = new Set<string>();
    const payload: Array<{ code: string; title: string; percentage: number; sortOrder: number; description?: string }> = [];
    let sum = 0;

    for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const code = slugifyLatin(row.code || `step-${i + 1}`);
        if (!code) {
            return { ok: false, error: PORTAL_ERROR_MESSAGES.INVALID_MILESTONE_CODE };
        }
        if (seen.has(code)) {
            return { ok: false, error: PORTAL_ERROR_MESSAGES.DUPLICATE_MILESTONE_CODE };
        }
        seen.add(code);

        const title = (row.title ?? "").trim();
        if (!title || title.length > 150) {
            return { ok: false, error: PORTAL_ERROR_MESSAGES.INVALID_MILESTONE_TITLE };
        }

        const pct = Number(row.percentage);
        if (!Number.isSafeInteger(pct) || pct < 1 || pct > 100) {
            return { ok: false, error: PORTAL_ERROR_MESSAGES.INVALID_MILESTONE_PERCENTAGE };
        }
        sum += pct;
        payload.push({
            code,
            title,
            percentage: pct,
            sortOrder: i + 1,
            ...(row.description?.trim() ? { description: row.description.trim() } : {}),
        });
    }

    if (sum !== 100) {
        return { ok: false, error: `مجموع درصد مراحل پرداخت باید دقیقاً ۱۰۰٪ باشد (مجموع فعلی: ${sum}٪).` };
    }

    return { ok: true, payload };
}
