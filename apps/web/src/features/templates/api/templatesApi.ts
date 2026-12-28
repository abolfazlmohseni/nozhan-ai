import { apiRequest as publicGet } from "@/lib/apiClient";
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

interface BackendTemplatePayload extends Partial<TemplateDetailItem> {
    pages?: TemplatePagesSectionData["pages"];
    pagesSection?: Partial<TemplatePagesSectionData>;
    compatibility?: Partial<TemplateCompatibilitySectionData>;
    quoteConfig?: Partial<TemplateQuoteSectionData>;
    faq?: Partial<TemplateFaqSectionData>;
}

/**
 * Single cached/deduplicated request per template slug hitting the real
 * GET /api/v1/public/templates/:slug endpoint.
 */
async function fetchTemplatePayload(
    slug: string
): Promise<BackendTemplatePayload | null> {
    try {
        const raw = await publicGet<
            BackendTemplatePayload | { data?: BackendTemplatePayload }
        >(`/api/v1/public/templates/${encodeURIComponent(slug)}`, {
            method: "GET",
        });
        if (!raw || typeof raw !== "object") return null;
        if ("data" in raw && raw.data && typeof raw.data === "object") {
            return raw.data;
        }
        return raw as BackendTemplatePayload;
    } catch {
        return null;
    }
}

export async function getTemplateDetail(
    slug: string
): Promise<TemplateDetailItem> {
    const fallback = getTemplateBySlugFallback(slug);
    const raw = await fetchTemplatePayload(slug);
    if (!raw || !raw.title) return fallback;
    return { ...fallback, ...raw };
}

export async function getTemplateReadyPages(
    slug: string
): Promise<TemplatePagesSectionData> {
    const raw = await fetchTemplatePayload(slug);
    const section = raw?.pagesSection;
    const pages = section?.pages ?? raw?.pages;
    if (!Array.isArray(pages) || pages.length === 0) {
        return TEMPLATE_PAGES_SECTION_DATA;
    }
    return {
        ...TEMPLATE_PAGES_SECTION_DATA,
        ...(section ?? {}),
        pages: pages as TemplatePagesSectionData["pages"],
    };
}

export async function getTemplateCompatibility(
    slug: string
): Promise<TemplateCompatibilitySectionData> {
    const raw = (await fetchTemplatePayload(slug))?.compatibility;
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
}

export async function getTemplateQuoteConfig(
    slug: string
): Promise<TemplateQuoteSectionData> {
    const raw = (await fetchTemplatePayload(slug))?.quoteConfig;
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
}

export async function getTemplateFaq(
    slug: string
): Promise<TemplateFaqSectionData> {
    const raw = (await fetchTemplatePayload(slug))?.faq;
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
}

/**
 * Submits template quote to real backend CRM route: POST /api/v1/public/quotes.
 */
export async function submitTemplateQuoteRequest(
    payload: TemplateQuoteSubmissionPayload
): Promise<TemplateQuoteSubmissionResult> {
    try {
        const res = await apiRequest<{
            id?: string;
            referenceCode?: string;
            message?: string;
        }>("/public/quotes", {
            method: "POST",
            body: {
                name: payload.fullName.trim(),
                phone: payload.phone.trim(),
                ...(payload.email?.trim() ? { email: payload.email.trim() } : {}),
                requestType: "CUSTOM",
                configuration: {
                    source: "template-detail",
                    templateSlug: payload.templateSlug,
                    services: payload.services,
                    notes: payload.notes ?? "",
                },
            },
            skipAuth: true,
        });
        const trackingCode =
            res.data?.referenceCode ??
            (res.data?.id ? `TPL-${res.data.id.slice(0, 8).toUpperCase()}` : undefined);
        return {
            ok: true,
            message:
                res.data?.message ??
                "درخواست قیمت شما با موفقیت ثبت شد؛ کارشناسان ما به‌زودی با شما تماس می‌گیرند.",
            trackingCode,
            requestId: res.requestId,
        };
    } catch (err) {
        if (err instanceof ApiClientError) {
            return {
                ok: false,
                message:
                    err.status === 429
                        ? "تعداد درخواست‌ها زیاد است. لطفاً یک دقیقه دیگر دوباره تلاش کنید."
                        : err.message || "ثبت درخواست ناموفق بود.",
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
