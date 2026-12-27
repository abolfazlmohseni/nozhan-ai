// src/lib/api/client.ts
import { ApiClientError, ApiErrorEnvelope } from './types';

const API_BASE_URL =
    process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, '') ||
    'http://localhost:3000/api/v1';

export interface TokenStorage {
    getAccessToken: () => string | null;
    setAccessToken: (token: string | null) => void;
    onUnauthorized?: () => void;
}

let storageAdapter: TokenStorage = {
    getAccessToken: () =>
        typeof window !== 'undefined' ? localStorage.getItem('noujan_access_token') : null,
    setAccessToken: (token) => {
        if (typeof window === 'undefined') return;
        if (token) localStorage.setItem('noujan_access_token', token);
        else localStorage.removeItem('noujan_access_token');
    },
};

export function configureApiAuth(adapter: TokenStorage) {
    storageAdapter = adapter;
}

function createRequestId(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    return `req_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export interface RequestOptions extends Omit<RequestInit, 'body'> {
    body?: unknown;
    query?: Record<string, string | number | boolean | undefined | null>;
    skipAuth?: boolean;
}

export async function apiRequest<T>(
    path: string,
    options: RequestOptions = {},
): Promise<{ data: T; requestId: string }> {
    const { body, query, skipAuth = false, headers, ...rest } = options;

    const url = new URL(`${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`);
    if (query) {
        Object.entries(query).forEach(([k, v]) => {
            if (v !== undefined && v !== null && v !== '') {
                url.searchParams.set(k, String(v));
            }
        });
    }

    const requestId = createRequestId();
    const reqHeaders = new Headers(headers);
    reqHeaders.set('X-Request-Id', requestId);

    const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
    if (body !== undefined && !isFormData && !reqHeaders.has('Content-Type')) {
        reqHeaders.set('Content-Type', 'application/json');
    }

    if (!skipAuth) {
        const token = storageAdapter.getAccessToken();
        if (token) {
            reqHeaders.set('Authorization', `Bearer ${token}`);
        }
    }

    const res = await fetch(url.toString(), {
        ...rest,
        headers: reqHeaders,
        body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
    });

    const resRequestId = res.headers.get('X-Request-Id') || requestId;

    if (res.status === 204) {
        return { data: undefined as T, requestId: resRequestId };
    }

    const contentType = res.headers.get('content-type') || '';
    const payload = contentType.includes('application/json')
        ? await res.json().catch(() => null)
        : await res.text().catch(() => null);

    if (!res.ok) {
        if (res.status === 401) {
            storageAdapter.setAccessToken(null);
            storageAdapter.onUnauthorized?.();
        }

        const envelope: ApiErrorEnvelope =
            payload && typeof payload === 'object'
                ? {
                    code: payload.code || `HTTP_${res.status}`,
                    message: payload.message || res.statusText || 'REQUEST_FAILED',
                    fieldErrors: Array.isArray(payload.fieldErrors) ? payload.fieldErrors : [],
                    requestId: payload.requestId || resRequestId,
                    status: res.status,
                }
                : {
                    code: `HTTP_${res.status}`,
                    message: typeof payload === 'string' && payload ? payload : res.statusText,
                    fieldErrors: [],
                    requestId: resRequestId,
                    status: res.status,
                };

        throw new ApiClientError(envelope);
    }

    return { data: payload as T, requestId: resRequestId };
}
