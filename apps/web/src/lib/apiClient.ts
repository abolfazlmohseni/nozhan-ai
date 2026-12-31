export interface ApiRequestOptions extends RequestInit {
    timeoutMs?: number;
    cacheTtlMs?: number;
    skipCache?: boolean;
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

function resolveApiOrigin(): string {
    const raw = process.env.NEXT_PUBLIC_API_BASE_URL?.trim();
    if (!raw) return "http://localhost:3000";
    return raw.replace(/\/+$/, "").replace(/\/api\/v1$/i, "");
}

const API_ORIGIN = resolveApiOrigin();

const responseCache = new Map<string, { expiresAt: number; data: unknown }>();
const inflightRequests = new Map<string, Promise<unknown>>();

function resolveUrl(path: string): string {
    if (/^https?:\/\//i.test(path)) return path;
    const normalizedPath = path.startsWith("/") ? path : `/${path}`;
    return `${API_ORIGIN}${normalizedPath}`;
}

export function clearPublicApiCache(prefix?: string) {
    if (!prefix) {
        responseCache.clear();
        return;
    }
    for (const key of responseCache.keys()) {
        if (key.includes(prefix)) responseCache.delete(key);
    }
}

export async function apiRequest<T>(
    path: string,
    options: ApiRequestOptions = {}
): Promise<T> {
    const {
        timeoutMs = 8000,
        cacheTtlMs = 0,
        skipCache = true,
        headers,
        ...rest
    } = options;

    const method = (rest.method ?? "GET").toUpperCase();
    const url = resolveUrl(path);
    const isCacheableGet = method === "GET" && !skipCache && cacheTtlMs > 0;
    const cacheKey = `${method}:${url}`;

    if (isCacheableGet) {
        const cached = responseCache.get(cacheKey);
        if (cached && cached.expiresAt > Date.now()) {
            return cached.data as T;
        }
        const pending = inflightRequests.get(cacheKey);
        if (pending) {
            return pending as Promise<T>;
        }
    }

    const execute = async (): Promise<T> => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);

        try {
            const response = await fetch(url, {
                cache: "no-store",
                ...rest,
                signal: controller.signal,
                headers: {
                    Accept: "application/json",
                    ...(rest.body ? { "Content-Type": "application/json" } : {}),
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

            if (isCacheableGet) {
                if (responseCache.size > 100) {
                    const firstKey = responseCache.keys().next().value;
                    if (firstKey) responseCache.delete(firstKey);
                }
                responseCache.set(cacheKey, {
                    expiresAt: Date.now() + cacheTtlMs,
                    data: parsedBody,
                });
            }

            return parsedBody as T;
        } finally {
            clearTimeout(timer);
        }
    };

    if (!isCacheableGet) {
        return execute();
    }

    const promise = execute().finally(() => {
        inflightRequests.delete(cacheKey);
    });
    inflightRequests.set(cacheKey, promise);
    return promise;
}
