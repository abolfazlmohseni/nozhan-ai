import { apiRequest, setInMemoryAccessToken } from "@/lib/api/client";
import { ApiClientError } from "@/lib/api/types";

export type OtpChannel = "sms" | "telegram" | "bale";

export interface SendOtpResponse {
    ok: boolean;
    expiresInSeconds: number;
    channel: OtpChannel;
    code?: string;
    message?: string;
    requestId?: string;
}

export interface VerifyOtpResponse {
    ok: boolean;
    redirectTo?: string;
    accessToken?: string;
    code?: string;
    message?: string;
    requestId?: string;
}

const AUTH_ERROR_MESSAGES: Record<string, string> = {
    AUTH_OTP_RESEND_TOO_SOON:
        "کد تأیید به‌تازگی برای این شماره ارسال شده است. اگر پیامک را دریافت کرده‌اید، همان کد را وارد کنید.",
    AUTH_OTP_INVALID: "کد تأیید واردشده اشتباه است. لطفاً ارقام را دوباره بررسی کنید.",
    AUTH_OTP_EXPIRED: "اعتبار این کد به پایان رسیده است؛ لطفاً کد جدید دریافت کنید.",
    AUTH_OTP_TOO_MANY_ATTEMPTS:
        "تعداد تلاش‌های ناموفق بیش از حد مجاز بوده است. لطفاً پس از چند دقیقه دوباره تلاش کنید.",
    AUTH_RATE_LIMITED:
        "درخواست‌های شما بیش از حد مجاز است. لطفاً کمی صبر کنید و دوباره امتحان کنید.",
    AUTH_INVALID_PHONE: "شمارهٔ موبایل واردشده معتبر نیست.",
    AUTH_SMS_FAILED: "ارسال پیامک موقتاً با مشکل مواجه شد. چند لحظه بعد دوباره تلاش کنید.",
    IRAN_IP_REQUIRED:
        "لطفاً فیلترشکن خود را خاموش کنید؛ ورود فقط با آی‌پی ایران مجاز است.",
    REQUEST_TIMEOUT:
        "پاسخ سرور کمی طولانی شد؛ ممکن است پیامک ارسال شده باشد. چند لحظه صبر کنید و در صورت دریافت پیامک، گزینه «کد پیامک‌شده را دارم» را بزنید.",
    NETWORK_ERROR: "ارتباط با سرور برقرار نشد؛ لطفاً اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.",
};

function resolveAuthErrorMessage(err: ApiClientError, fallback: string): string {
    if (err.code && AUTH_ERROR_MESSAGES[err.code]) {
        return AUTH_ERROR_MESSAGES[err.code];
    }
    if (err.message && AUTH_ERROR_MESSAGES[err.message]) {
        return AUTH_ERROR_MESSAGES[err.message];
    }
    if (err.status === 429) {
        return AUTH_ERROR_MESSAGES.AUTH_RATE_LIMITED;
    }
    // Avoid exposing raw uppercase internal codes directly to users
    if (err.message && !/^[A-Z0-9_]+$/.test(err.message.trim())) {
        return err.message;
    }
    return fallback;
}

function toEnglishDigits(input: string): string {
    return input
        .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776))
        .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632));
}

/**
 * خروجی را به‌صورت ۱۰ رقم بدون صفر ابتدایی برمی‌گرداند (مثلاً `9123456789`).
 */
export function normalizeIranMobile(raw: string): string {
    let digits = toEnglishDigits(raw).replace(/\D/g, "");

    if (digits.startsWith("0098")) {
        digits = digits.slice(4);
    } else if (digits.startsWith("98") && digits.length >= 12) {
        digits = digits.slice(2);
    }

    if (digits.startsWith("0")) {
        digits = digits.slice(1);
    }

    return digits.slice(0, 10);
}

export function isValidIranMobile(digitsWithoutZero: string): boolean {
    return /^9\d{9}$/.test(digitsWithoutZero);
}

export function formatMobileForDisplay(digitsWithoutZero: string): string {
    const clean = normalizeIranMobile(digitsWithoutZero);
    if (clean.length <= 3) return clean;
    if (clean.length <= 6) return `${clean.slice(0, 3)} ${clean.slice(3)}`;
    return `${clean.slice(0, 3)} ${clean.slice(3, 6)} ${clean.slice(6)}`;
}

export async function sendLoginOtp(
    mobileWithoutZero: string,
    channel: OtpChannel = "sms"
): Promise<SendOtpResponse> {
    const normalized = normalizeIranMobile(mobileWithoutZero);
    const phone = `0${normalized}`;

    try {
        const res = await apiRequest<Partial<SendOtpResponse>>("/auth/otp/request", {
            method: "POST",
            body: { phone },
            skipAuth: true,
            timeoutMs: 30000,
        });

        return {
            ok: res.data?.ok ?? true,
            expiresInSeconds: res.data?.expiresInSeconds ?? 102,
            channel: res.data?.channel ?? channel,
            message: res.data?.message,
            requestId: res.requestId,
        };
    } catch (err) {
        if (err instanceof ApiClientError) {
            return {
                ok: false,
                expiresInSeconds: 0,
                channel,
                code: err.code,
                message: resolveAuthErrorMessage(err, "ارسال کد تأیید ناموفق بود."),
                requestId: err.status >= 500 ? err.requestId : undefined,
            };
        }

        return {
            ok: false,
            expiresInSeconds: 0,
            channel,
            code: "NETWORK_ERROR",
            message: AUTH_ERROR_MESSAGES.NETWORK_ERROR,
        };
    }
}

export async function verifyLoginOtp(
    mobileWithoutZero: string,
    code: string
): Promise<VerifyOtpResponse> {
    const normalized = normalizeIranMobile(mobileWithoutZero);
    const phone = `0${normalized}`;

    try {
        const res = await apiRequest<Partial<VerifyOtpResponse>>("/auth/otp/verify", {
            method: "POST",
            body: { phone, code: toEnglishDigits(code).replace(/\D/g, "") },
            skipAuth: true,
            timeoutMs: 20000,
        });

        if (res.data?.accessToken) {
            setInMemoryAccessToken(res.data.accessToken);
        }

        return {
            ok: res.data?.ok ?? true,
            redirectTo: res.data?.redirectTo ?? "/",
            accessToken: res.data?.accessToken,
            message: res.data?.message,
            requestId: res.requestId,
        };
    } catch (err) {
        if (err instanceof ApiClientError) {
            return {
                ok: false,
                code: err.code,
                message: resolveAuthErrorMessage(
                    err,
                    "کد واردشده صحیح نیست یا منقضی شده است."
                ),
                requestId: err.status >= 500 ? err.requestId : undefined,
            };
        }

        return {
            ok: false,
            code: "NETWORK_ERROR",
            message: AUTH_ERROR_MESSAGES.NETWORK_ERROR,
        };
    }
}
