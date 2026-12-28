import { apiRequest } from "./client";

export interface PublicSiteResponse {
    sections?: Record<string, { data?: unknown; publishedAt?: string | null } | null>;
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
    description?: string;
    category?: string;
    categories?: unknown[];
    plans?: unknown[];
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
        return apiRequest<PublicSiteResponse>("/public/site", { skipAuth: true });
    },

    getContent<T = Record<string, unknown>>(key: string) {
        return apiRequest<T>(`/public/content/${encodeURIComponent(key)}`, {
            skipAuth: true,
        });
    },

    getPageSettings<T = Record<string, unknown>>(pageKey: string) {
        return apiRequest<T>(
            `/public/pages/${encodeURIComponent(pageKey)}/settings`,
            { skipAuth: true }
        );
    },

    listServices(query?: { category?: string; search?: string }) {
        return apiRequest<{ items?: ServiceItem[] } | ServiceItem[]>(
            "/public/services",
            { query, skipAuth: true }
        );
    },

    getServiceBySlug(slug: string) {
        return apiRequest<ServiceItem>(
            `/public/services/${encodeURIComponent(slug)}`,
            { skipAuth: true }
        );
    },

    getServiceBuilder(serviceId: string) {
        return apiRequest<Record<string, unknown>>(
            `/public/services/${encodeURIComponent(serviceId)}/builder`,
            { skipAuth: true }
        );
    },

    estimateCustomPackage(
        serviceId: string,
        body: { capabilityIds: string[]; customerType?: "INDIVIDUAL" | "ORGANIZATION" }
    ) {
        return apiRequest<Record<string, unknown>>(
            `/public/services/${encodeURIComponent(serviceId)}/custom-package/estimate`,
            { method: "POST", body, skipAuth: true }
        );
    },

    getPortfolioBySlug(slug: string) {
        return apiRequest<Record<string, unknown>>(
            `/public/portfolio/${encodeURIComponent(slug)}`,
            { skipAuth: true }
        );
    },

    listTemplates() {
        return apiRequest<{ key?: string; data?: TemplateItem[] } | TemplateItem[]>(
            "/public/content/templates",
            { skipAuth: true }
        );
    },

    getTemplateBySlug(slug: string) {
        return apiRequest<TemplateItem>(
            `/public/templates/${encodeURIComponent(slug)}`,
            { skipAuth: true }
        );
    },

    listArticleCategories() {
        return apiRequest<unknown[]>("/public/article-categories", {
            skipAuth: true,
        });
    },

    listArticles() {
        return apiRequest<unknown[]>("/public/articles", { skipAuth: true });
    },

    getArticleBySlug(slug: string) {
        return apiRequest<Record<string, unknown>>(
            `/public/articles/${encodeURIComponent(slug)}`,
            { skipAuth: true }
        );
    },

    submitQuote(body: {
        name: string;
        phone: string;
        email?: string;
        requestType?: "CONSULTATION" | "PLAN" | "CUSTOM";
        planId?: string;
        configuration?: Record<string, unknown>;
    }) {
        return apiRequest<{ id?: string; referenceCode?: string; message?: string }>(
            "/public/quotes",
            { method: "POST", body, skipAuth: true }
        );
    },

    getTaxPreview(params: {
        customerType?: "INDIVIDUAL" | "ORGANIZATION";
        requiresOfficialTaxInvoice?: boolean;
    }) {
        return apiRequest<Record<string, unknown>>(
            "/public/contracts/tax-preview",
            { query: params, skipAuth: true }
        );
    },
};
