function normalizeHttpUrl(raw: string | undefined, fallback: string): string {
    const candidate = (raw ?? "").trim() || fallback;
    try {
        const parsed = new URL(candidate);
        if (parsed.protocol === "https:" || parsed.protocol === "http:") {
            return parsed.origin + parsed.pathname.replace(/\/+$/, "");
        }
    } catch {
        // ignore invalid env value
    }
    return fallback;
}

const rawApi = normalizeHttpUrl(
    import.meta.env.VITE_API_BASE_URL,
    "http://localhost:3000"
);

export const env = {
    apiBaseUrl: rawApi.endsWith("/api/v1") ? rawApi : `${rawApi}/api/v1`,
    apiOrigin: rawApi.replace(/\/api\/v1$/i, ""),
    loginUrl: normalizeHttpUrl(
        import.meta.env.VITE_LOGIN_URL,
        "http://localhost:3000/login"
    ),
    appName: import.meta.env.VITE_APP_NAME || "نوژان تک OS",
};
