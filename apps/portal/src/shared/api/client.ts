import { env } from "../config/env";
export { extractItems } from "../security/url";

export interface ApiErrorEnvelope {
    code?: string;
    message?: string;
    fieldErrors?: Array<{ field: string; code: string }>;
    requestId?: string;
}

export class ApiError extends Error {
    status: number;
    code?: string;
    requestId?: string;
    data?: unknown;

    constructor(
        message: string,
        status: number,
        data?: unknown,
        code?: string,
        requestId?: string
    ) {
        super(message);
        this.name = "ApiError";
        this.status = status;
        this.data = data;
        this.code = code;
        this.requestId = requestId;
    }
}

// Access token lives strictly in JS memory (never localStorage / sessionStorage).
let memoryToken: string | null = null;
let onUnauthorizedHandler: (() => void) | null = null;

export function setPortalToken(token: string | null): void {
    memoryToken = token && token.trim() ? token.trim() : null;
}

export function getPortalToken(): string | null {
    return memoryToken;
}

export function registerUnauthorizedHandler(fn: (() => void) | null): void {
    onUnauthorizedHandler = fn;
}

function makeRequestId(): string {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
        return crypto.randomUUID();
    }
    return `req_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export interface PortalRequestOptions extends RequestInit {
    query?: Record<string, string | number | boolean | undefined | null>;
    timeoutMs?: number;
}

export async function portalApi<T>(
    path: string,
    init: PortalRequestOptions = {}
): Promise<T> {
    const { query, timeoutMs = 10_000, headers, body, ...rest } = init;
    const normalizedPath = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${env.apiBaseUrl}${normalizedPath}`);

    if (query) {
        for (const [k, v] of Object.entries(query)) {
            if (v !== undefined && v !== null && v !== "") {
                url.searchParams.set(k, String(v));
            }
        }
    }

    const reqHeaders = new Headers(headers);
    const reqId = makeRequestId();
    reqHeaders.set("X-Request-Id", reqId);
    reqHeaders.set("Accept", "application/json, application/pdf, application/octet-stream, */*");

    const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
    if (body !== undefined && !isFormData && !reqHeaders.has("Content-Type")) {
        reqHeaders.set("Content-Type", "application/json");
    }

    if (memoryToken) {
        reqHeaders.set("Authorization", `Bearer ${memoryToken}`);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
        const res = await fetch(url.toString(), {
            ...rest,
            body,
            signal: controller.signal,
            credentials: "include",
            headers: reqHeaders,
        });

        if (res.status === 204) return undefined as T;

        const contentType = res.headers.get("content-type") ?? "";
        const isJson = contentType.includes("application/json");
        const isBinary =
            contentType.includes("application/pdf") ||
            contentType.includes("application/octet-stream") ||
            contentType.includes("application/gzip");

        const payload = isJson
            ? await res.json().catch(() => null)
            : isBinary
              ? await res.blob()
              : await res.text().catch(() => null);

        if (!res.ok) {
            if (res.status === 401) {
                memoryToken = null;
                onUnauthorizedHandler?.();
            }
            const envelope =
                payload && typeof payload === "object" && !(payload instanceof Blob)
                    ? (payload as ApiErrorEnvelope)
                    : undefined;
            const iranBlocked = envelope?.code === "IRAN_IP_REQUIRED";
            const msg = iranBlocked
                ? "لطفاً فیلترشکن خود را خاموش کنید؛ این عملیات حساس فقط با آی‌پی ایران مجاز است."
                : res.status === 429
                  ? "تعداد درخواست‌ها بیش از حد مجاز است؛ کمی بعد دوباره تلاش کنید."
                  : envelope?.message || `خطا در ارتباط با سرور (کد ${res.status})`;
            throw new ApiError(
                msg,
                res.status,
                payload,
                envelope?.code,
                envelope?.requestId || res.headers.get("X-Request-Id") || reqId
            );
        }

        return payload as T;
    } finally {
        clearTimeout(timer);
    }
}

export async function downloadBlob(path: string, filename: string): Promise<void> {
    const blob = await portalApi<Blob>(path, { method: "GET" });
    if (!(blob instanceof Blob)) {
        throw new Error("پاسخ دریافتی فایل معتبر نیست.");
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
}
