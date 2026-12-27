import { apiRequest } from "@/lib/api/client";
import { ApiClientError } from "@/lib/api/types";
import {
    getTemplateBySlugFallback,
    type TemplateDetailItem,
} from "../data/templateDetailData";
import {
    TEMPLATE_PAGES_SECTION_DATA,
    type TemplatePagesSectionData,
} from "../data/templatePagesData";
import {
    TEMPLATE_COMPATIBILITY_DATA,
    type TemplateCompatibilitySectionData,
} from "../data/templateCompatibilityData";
import {
    TEMPLATE_QUOTE_SECTION_DATA,
    type TemplateQuoteSectionData,
} from "../data/templateQuoteData";
import {
    TEMPLATE_FAQ_SECTION_DATA,
    type TemplateFaqSectionData,
} from "../data/templateFaqData";

export interface TemplateQuoteSubmissionPayload {
    templateSlug: string;
    fullName: string;
    phone: string;
    email?: string;
    services: string[];
    notes?: string;
}

export interface TemplateQuoteSubmissionResult {
    ok: boolean;
    message: string;
    trackingCode?: string;
    requestId?: string;
    fieldErrors?: Array<{ field: string; code: string }>;
}

export async function getTemplateDetail(
    slug: string
): Promise<TemplateDetailItem> {
    const fallback = getTemplateBySlugFallback(slug);
    try {
        const res = await apiRequest<TemplateDetailItem>(
            `/public/templates/${encodeURIComponent(slug)}`,
            { method: "GET", skipAuth: true }
        );
        const raw = res.data;
        if (!raw || !raw.title) return fallback;
        return { ...fallback, ...raw };
    } catch {
        return fallback;
    }
}

export async function getTemplateReadyPages(
    slug: string
): Promise<TemplatePagesSectionData> {
    try {
        const res = await apiRequest<Partial<TemplatePagesSectionData>>(
            `/public/templates/${encodeURIComponent(slug)}/pages`,
            { method: "GET", skipAuth: true }
        );
        const raw = res.data;
        if (!raw || !Array.isArray(raw.pages) || raw.pages.length === 0) {
            return TEMPLATE_PAGES_SECTION_DATA;
        }
        return {
            ...TEMPLATE_PAGES_SECTION_DATA,
            ...raw,
            pages: raw.pages as TemplatePagesSectionData["pages"],
        };
    } catch {
        return TEMPLATE_PAGES_SECTION_DATA;
    }
}

export async function getTemplateCompatibility(
    slug: string
): Promise<TemplateCompatibilitySectionData> {
    try {
        const res = await apiRequest<Partial<TemplateCompatibilitySectionData>>(
            `/public/templates/${encodeURIComponent(slug)}/compatibility`,
            { method: "GET", skipAuth: true }
        );
        const raw = res.data;
        if (!raw || !Array.isArray(raw.rows) || raw.rows.length === 0) {
            return TEMPLATE_COMPATIBILITY_DATA;
        }
        return {
            ...TEMPLATE_COMPATIBILITY_DATA,
            ...raw,
            certificate: {
                ...TEMPLATE_COMPATIBILITY_DATA.certificate,
                ...(raw.certificate ?? {}),
                platforms:
                    Array.isArray(raw.certificate?.platforms) &&
                        raw.certificate.platforms.length > 0
                        ? raw.certificate.platforms
                        : TEMPLATE_COMPATIBILITY_DATA.certificate.platforms,
            },
            rows: raw.rows as TemplateCompatibilitySectionData["rows"],
        };
    } catch {
        return TEMPLATE_COMPATIBILITY_DATA;
    }
}

export async function getTemplateQuoteConfig(
    slug: string
): Promise<TemplateQuoteSectionData> {
    try {
        const res = await apiRequest<Partial<TemplateQuoteSectionData>>(
            `/public/templates/${encodeURIComponent(slug)}/quote-config`,
            { method: "GET", skipAuth: true }
        );
        const raw = res.data;
        if (!raw) return TEMPLATE_QUOTE_SECTION_DATA;
        return {
            ...TEMPLATE_QUOTE_SECTION_DATA,
            ...raw,
            steps:
                Array.isArray(raw.steps) && raw.steps.length > 0
                    ? raw.steps
                    : TEMPLATE_QUOTE_SECTION_DATA.steps,
            serviceOptions:
                Array.isArray(raw.serviceOptions) && raw.serviceOptions.length > 0
                    ? raw.serviceOptions
                    : TEMPLATE_QUOTE_SECTION_DATA.serviceOptions,
            contactChips: {
                ...TEMPLATE_QUOTE_SECTION_DATA.contactChips,
                ...(raw.contactChips ?? {}),
            },
        };
    } catch {
        return TEMPLATE_QUOTE_SECTION_DATA;
    }
}

export async function getTemplateFaq(
    slug: string
): Promise<TemplateFaqSectionData> {
    try {
        const res = await apiRequest<Partial<TemplateFaqSectionData>>(
            `/public/templates/${encodeURIComponent(slug)}/faq`,
            { method: "GET", skipAuth: true }
        );
        const raw = res.data;
        if (!raw || !Array.isArray(raw.items) || raw.items.length === 0) {
            return TEMPLATE_FAQ_SECTION_DATA;
        }
        return {
            ...TEMPLATE_FAQ_SECTION_DATA,
            ...raw,
            supportCard: {
                ...TEMPLATE_FAQ_SECTION_DATA.supportCard,
                ...(raw.supportCard ?? {}),
            },
            items: raw.items as TemplateFaqSectionData["items"],
        };
    } catch {
        return TEMPLATE_FAQ_SECTION_DATA;
    }
}

export async function submitTemplateQuoteRequest(
    payload: TemplateQuoteSubmissionPayload
): Promise<TemplateQuoteSubmissionResult> {
    try {
        const res = await apiRequest<Partial<TemplateQuoteSubmissionResult>>(
            `/public/templates/${encodeURIComponent(payload.templateSlug)}/quote`,
            {
                method: "POST",
                body: payload,
                skipAuth: true,
            }
        );
        return {
            ok: res.data?.ok ?? true,
            message:
                res.data?.message ??
                "درخواست قیمت شما با موفقیت ثبت شد؛ کارشناسان ما به‌زودی با شما تماس می‌گیرند.",
            trackingCode: res.data?.trackingCode,
            requestId: res.requestId,
        };
    } catch (err) {
        if (err instanceof ApiClientError) {
            return {
                ok: false,
                message: err.message || "ثبت درخواست ناموفق بود.",
                requestId: err.requestId,
                fieldErrors: err.fieldErrors,
            };
        }
        return {
            ok: false,
            message: "ارتباط با سرور برقرار نشد؛ لطفاً دوباره تلاش کنید.",
        };
    }
}
