export interface PanelErrorEnvelope {
    code: string;
    message: string;
    fieldErrors: Array<{ field: string; code: string }>;
    requestId: string;
}

export class PanelApiError extends Error {
    status: number;
    envelope?: PanelErrorEnvelope;
    constructor(status: number, message: string, envelope?: PanelErrorEnvelope) {
        super(message);
        this.name = "PanelApiError";
        this.status = status;
        this.envelope = envelope;
    }
}

const BASE_URL = "/api/v1";

export function getPanelToken(): string | null {
    if (typeof window === "undefined") return null;
    return window.localStorage.getItem("noujan_access_token");
}

export async function panelFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
    const token = getPanelToken();
    const headers = new Headers(init.headers);

    if (!(init.body instanceof FormData) && !headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
    }
    if (token) {
        headers.set("Authorization", `Bearer ${token}`);
    }

    const res = await fetch(`${BASE_URL}${path}`, {
        ...init,
        headers,
        cache: "no-store",
    });

    if (res.status === 204) return undefined as T;

    const isJson = (res.headers.get("content-type") ?? "").includes("application/json");
    const body = isJson ? await res.json() : await res.blob();

    if (!res.ok) {
        const env = isJson ? (body as PanelErrorEnvelope) : undefined;
        throw new PanelApiError(res.status, env?.message || `خطای ${res.status}`, env);
    }

    return body as T;
}
