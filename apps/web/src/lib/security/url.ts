const DEFAULT_PORTAL_URL = "http://localhost:5173";

/**
 * Allows only safe relative paths or http/https URLs (blocks javascript:, data:, vbscript:).
 */
export function sanitizeHref(raw: unknown, fallback = "/"): string {
    if (typeof raw !== "string") return fallback;
    const trimmed = raw.trim();
    if (!trimmed) return fallback;

    if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
        return trimmed;
    }
    if (trimmed.startsWith("#")) {
        return trimmed;
    }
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

export function getPortalBaseUrl(): string {
    const configured = process.env.NEXT_PUBLIC_PORTAL_URL?.trim();
    const candidate = configured || DEFAULT_PORTAL_URL;
    try {
        const parsed = new URL(candidate);
        if (parsed.protocol === "https:" || parsed.protocol === "http:") {
            return parsed.origin + parsed.pathname.replace(/\/+$/, "");
        }
    } catch {
        // fallback below
    }
    return DEFAULT_PORTAL_URL;
}

/**
 * Builds a validated redirect URL to the standalone React portal.
 * Passes an optional accessToken strictly in the URL fragment (#) so it is
 * never sent to servers, proxy logs, or HTTP Referer headers.
 */
export function buildPortalRedirectUrl(
    preferredPath?: string,
    accessToken?: string
): string {
    const portalBase = getPortalBaseUrl();
    const portalUrl = new URL(portalBase);

    let safePath = "/";
    if (preferredPath && typeof preferredPath === "string") {
        const trimmed = preferredPath.trim();
        if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
            safePath = trimmed === "/dashboard" ? "/" : trimmed;
        } else {
            try {
                const candidate = new URL(trimmed);
                if (candidate.origin === portalUrl.origin) {
                    safePath = candidate.pathname + candidate.search;
                }
            } catch {
                safePath = "/";
            }
        }
    }

    const basePath = portalUrl.pathname.replace(/\/+$/, "");
    const target = `${portalUrl.origin}${basePath}${safePath.startsWith("/") ? safePath : `/${safePath}`}`;

    if (accessToken && accessToken.trim()) {
        return `${target}#access_token=${encodeURIComponent(accessToken.trim())}`;
    }
    return target;
}
