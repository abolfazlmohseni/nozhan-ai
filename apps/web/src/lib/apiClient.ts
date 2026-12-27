export interface ApiRequestOptions extends RequestInit {
    timeoutMs?: number;
}

export class ApiError extends Error {
    status: number;
    payload?: unknown;

    constructor(message: string, status: number, payload?: unknown) {
        super(message);
        this.name = "ApiError";
        this.status = status;
        this.payload = payload;
    }
}

const API_ORIGIN = "http://localhost:3000";

function resolveUrl(path: string): string {
    if (/^https?:\/\//i.test(path)) return path;
    const normalizedPath = path.startsWith("/") ? path : `/${path}`;
    return `${API_ORIGIN}${normalizedPath}`;
}

export async function apiRequest<T>(
    path: string,
    options: ApiRequestOptions = {}
): Promise<T> {
    const { timeoutMs = 8000, headers, ...rest } = options;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
        const response = await fetch(resolveUrl(path), {
            ...rest,
            signal: controller.signal,
            headers: {
                Accept: "application/json",
                "Content-Type": "application/json",
                ...headers,
            },
        });

        const contentType = response.headers.get("content-type") ?? "";
        const parsedBody = contentType.includes("application/json")
            ? await response.json().catch(() => null)
            : await response.text().catch(() => null);

        if (!response.ok) {
            throw new ApiError(
                `API request failed with status ${response.status}`,
                response.status,
                parsedBody
            );
        }

        return parsedBody as T;
    } finally {
        clearTimeout(timer);
    }
}
