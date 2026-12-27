import { apiRequest } from './client';

export interface PublicSiteResponse {
    siteName?: string;
    brand?: Record<string, unknown>;
    navigation?: unknown[];
    footer?: Record<string, unknown>;
}

export interface ServiceItem {
    id: string;
    slug: string;
    title: string;
    summary?: string;
    category?: string;
    basePriceIrr?: number | string | null;
}

export interface TemplateItem {
    id: string;
    slug: string;
    title: string;
    description?: string;
    previewUrl?: string;
    priceIrr?: number | string | null;
}

export const publicApi = {
    getSite() {
        return apiRequest<PublicSiteResponse>('/public/site', { skipAuth: true });
    },

    getContent<T = Record<string, unknown>>(key: string) {
        return apiRequest<T>(`/public/content/${encodeURIComponent(key)}`, { skipAuth: true });
    },

    getPageSettings<T = Record<string, unknown>>(pageKey: string) {
        return apiRequest<T>(`/public/pages/${encodeURIComponent(pageKey)}/settings`, {
            skipAuth: true,
        });
    },

    listServices(query?: { category?: string; search?: string }) {
        return apiRequest<{ items?: ServiceItem[] } | ServiceItem[]>('/public/services', {
            query,
            skipAuth: true,
        });
    },

    getServiceBySlug(slug: string) {
        return apiRequest<ServiceItem>(`/public/services/${encodeURIComponent(slug)}`, {
            skipAuth: true,
        });
    },

    listTemplates(query?: { category?: string; search?: string }) {
        return apiRequest<{ items?: TemplateItem[] } | TemplateItem[]>('/public/templates', {
            query,
            skipAuth: true,
        });
    },

    getTemplateBySlug(slug: string) {
        return apiRequest<TemplateItem>(`/public/templates/${encodeURIComponent(slug)}`, {
            skipAuth: true,
        });
    },
};
