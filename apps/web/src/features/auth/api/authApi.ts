import { apiRequest, setInMemoryAccessToken } from "@/lib/api/client";
import { ApiClientError } from "@/lib/api/types";

export type OtpChannel = "sms" | "telegram" | "bale";

export interface SendOtpResponse {
    ok: boolean;
    expiresInSeconds: number;
    channel: OtpChannel;
    message?: string;
    requestId?: string;
}

export interface VerifyOtpResponse {
    ok: boolean;
    redirectTo?: string;
    accessToken?: string;
    message?: string;
    requestId?: string;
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
                message: err.message || "ارسال کد تأیید ناموفق بود.",
                requestId: err.requestId,
            };
        }

        return {
            ok: false,
            expiresInSeconds: 0,
            channel,
            message: "ارتباط با سرور برقرار نشد؛ دوباره تلاش کنید.",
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
            body: { phone, code },
            skipAuth: true,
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
                message: err.message || "کد واردشده صحیح نیست یا منقضی شده است.",
                requestId: err.requestId,
            };
        }

        return {
            ok: false,
            message: "ارتباط با سرور برقرار نشد؛ دوباره تلاش کنید.",
        };
    }
}
