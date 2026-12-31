/**
 * Allows only safe relative paths or http/https/mailto/tel URLs.
 */
export function sanitizeHref(raw: unknown, fallback = "#"): string {
    if (typeof raw !== "string") return fallback;
    const trimmed = raw.trim();
    if (!trimmed) return fallback;
    if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
    try {
        const parsed = new URL(trimmed);
        if (
            parsed.protocol === "https:" ||
            parsed.protocol === "http:" ||
            parsed.protocol === "mailto:" ||
            parsed.protocol === "tel:"
        ) {
            return parsed.toString();
        }
    } catch {
        return fallback;
    }
    return fallback;
}

/**
 * Reads an access token handed over via URL fragment (#access_token=...)
 * and immediately scrubs the fragment from browser history so it is never
 * exposed in logs, Referer headers, or bookmarks.
 */
export function consumeHashAccessToken(): string | null {
    if (typeof window === "undefined") return null;
    const hash = window.location.hash;
    if (!hash || !hash.includes("access_token=")) return null;

    const params = new URLSearchParams(hash.replace(/^#/, ""));
    const token = params.get("access_token")?.trim() || null;

    window.history.replaceState(
        null,
        document.title,
        window.location.pathname + window.location.search
    );
    return token;
}

export function formatIrr(value: number | string | null | undefined): string {
    if (value === null || value === undefined || value === "") return "—";
    const num = Number(value);
    if (!Number.isFinite(num)) return String(value);
    return `${new Intl.NumberFormat("fa-IR").format(num)} ریال`;
}

export function formatDateFa(value: string | Date | null | undefined): string {
    if (!value) return "—";
    const d = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(d.getTime())) return String(value);
    try {
        return new Intl.DateTimeFormat("fa-IR", {
            dateStyle: "medium",
            timeStyle: "short",
        }).format(d);
    } catch {
        return d.toISOString();
    }
}

export function formatBytes(bytes: number | null | undefined): string {
    if (bytes === null || bytes === undefined || !Number.isFinite(bytes)) return "—";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function extractItems<T = Record<string, unknown>>(payload: unknown, keys = ["items", "data", "results"]): T[] {
    if (Array.isArray(payload)) return payload as T[];
    if (payload && typeof payload === "object") {
        const obj = payload as Record<string, unknown>;
        for (const k of keys) {
            if (Array.isArray(obj[k])) return obj[k] as T[];
        }
    }
    return [];
}
