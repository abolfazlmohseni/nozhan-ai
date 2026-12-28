import { apiRequest as publicGet } from "@/lib/apiClient";
import { apiRequest } from "@/lib/api/client";
import { ApiClientError } from "@/lib/api/types";
import { sanitizeHref } from "@/lib/security/url";
import {
    CONTACT_HERO_SECTION_DATA,
    type ContactHeroSectionData,
} from "../data/contactHeroData";
import {
    CONTACT_CHANNELS_SECTION_DATA,
    type ContactChannelsSectionData,
} from "../data/contactChannelsData";
import {
    CONSULTATION_FORM_SECTION_DATA,
    type ConsultationFormSectionData,
} from "../data/consultationFormData";

export interface ConsultationSubmitPayload {
    types: string[];
    businessName: string;
    industry: string;
    websiteUrl: string;
    projectStatus: string;
    budget: string;
    timeline: string;
    goals: string[];
    notes: string;
    attachmentName?: string;
    method: "phone" | "video" | "chat" | "in-person";
    preferredDay: string;
    timeSlot: string;
    fullName: string;
    phone: string;
    email: string;
    preferredMessenger: string;
    consent: boolean;
}

export interface ConsultationSubmitResponse {
    ok: boolean;
    referenceCode?: string;
    message: string;
    requestId?: string;
    fieldErrors?: Array<{ field: string; code: string; message?: string }>;
}

async function readContactSettings(): Promise<Record<string, unknown>> {
    try {
        const raw = await publicGet<{
            settings?: Record<string, unknown>;
            data?: Record<string, unknown>;
        }>("/api/v1/public/pages/contact/settings", { method: "GET" });
        if (raw?.settings && typeof raw.settings === "object") return raw.settings;
        if (raw?.data && typeof raw.data === "object") return raw.data;
        return {};
    } catch {
        return {};
    }
}

export async function getContactHeroData(): Promise<ContactHeroSectionData> {
    const settings = await readContactSettings();
    const raw = (settings.hero as Partial<ContactHeroSectionData>) ?? {};

    return {
        ...CONTACT_HERO_SECTION_DATA,
        ...raw,
        trustPills:
            Array.isArray(raw.trustPills) && raw.trustPills.length > 0
                ? raw.trustPills
                : CONTACT_HERO_SECTION_DATA.trustPills,
        channels:
            Array.isArray(raw.channels) && raw.channels.length > 0
                ? raw.channels.map((c) => ({
                      ...c,
                      handleOrUrl: sanitizeHref(c.handleOrUrl, "#"),
                  }))
                : CONTACT_HERO_SECTION_DATA.channels,
    };
}

export async function getContactChannelsData(): Promise<ContactChannelsSectionData> {
    const settings = await readContactSettings();
    const raw = (settings.channelsSection as Partial<ContactChannelsSectionData>) ?? {};

    return {
        ...CONTACT_CHANNELS_SECTION_DATA,
        ...raw,
        channels:
            Array.isArray(raw.channels) && raw.channels.length > 0
                ? raw.channels.map((c) => ({
                      ...c,
                      href: sanitizeHref(c.href, "#"),
                  }))
                : CONTACT_CHANNELS_SECTION_DATA.channels,
    };
}

export async function getConsultationFormData(): Promise<ConsultationFormSectionData> {
    const settings = await readContactSettings();
    const raw = (settings.consultationForm as Partial<ConsultationFormSectionData>) ?? {};

    return {
        ...CONSULTATION_FORM_SECTION_DATA,
        ...raw,
        consultationTypes:
            Array.isArray(raw.consultationTypes) && raw.consultationTypes.length > 0
                ? raw.consultationTypes
                : CONSULTATION_FORM_SECTION_DATA.consultationTypes,
        industries:
            Array.isArray(raw.industries) && raw.industries.length > 0
                ? raw.industries
                : CONSULTATION_FORM_SECTION_DATA.industries,
        projectStatuses:
            Array.isArray(raw.projectStatuses) && raw.projectStatuses.length > 0
                ? raw.projectStatuses
                : CONSULTATION_FORM_SECTION_DATA.projectStatuses,
        budgetRanges:
            Array.isArray(raw.budgetRanges) && raw.budgetRanges.length > 0
                ? raw.budgetRanges
                : CONSULTATION_FORM_SECTION_DATA.budgetRanges,
        timelines:
            Array.isArray(raw.timelines) && raw.timelines.length > 0
                ? raw.timelines
                : CONSULTATION_FORM_SECTION_DATA.timelines,
        goals:
            Array.isArray(raw.goals) && raw.goals.length > 0
                ? raw.goals
                : CONSULTATION_FORM_SECTION_DATA.goals,
        methods:
            Array.isArray(raw.methods) && raw.methods.length > 0
                ? raw.methods
                : CONSULTATION_FORM_SECTION_DATA.methods,
        preferredDays:
            Array.isArray(raw.preferredDays) && raw.preferredDays.length > 0
                ? raw.preferredDays
                : CONSULTATION_FORM_SECTION_DATA.preferredDays,
        timeSlots:
            Array.isArray(raw.timeSlots) && raw.timeSlots.length > 0
                ? raw.timeSlots
                : CONSULTATION_FORM_SECTION_DATA.timeSlots,
        preferredMessengers:
            Array.isArray(raw.preferredMessengers) &&
            raw.preferredMessengers.length > 0
                ? raw.preferredMessengers
                : CONSULTATION_FORM_SECTION_DATA.preferredMessengers,
        timelineSteps:
            Array.isArray(raw.timelineSteps) && raw.timelineSteps.length > 0
                ? raw.timelineSteps
                : CONSULTATION_FORM_SECTION_DATA.timelineSteps,
        contactInfo: {
            ...CONSULTATION_FORM_SECTION_DATA.contactInfo,
            ...(raw.contactInfo ?? {}),
        },
        urgentCard: {
            ...CONSULTATION_FORM_SECTION_DATA.urgentCard,
            ...(raw.urgentCard ?? {}),
        },
    };
}

/**
 * Maps the consultation form directly to the real backend CRM endpoint:
 * POST /api/v1/public/quotes (rate-limited: 5 req/min).
 */
export async function submitConsultationRequest(
    payload: ConsultationSubmitPayload
): Promise<ConsultationSubmitResponse> {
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
                ...(payload.email.trim() ? { email: payload.email.trim() } : {}),
                requestType: "CONSULTATION",
                configuration: {
                    types: payload.types,
                    businessName: payload.businessName,
                    industry: payload.industry,
                    websiteUrl: payload.websiteUrl,
                    projectStatus: payload.projectStatus,
                    budget: payload.budget,
                    timeline: payload.timeline,
                    goals: payload.goals,
                    notes: payload.notes,
                    attachmentName: payload.attachmentName,
                    method: payload.method,
                    preferredDay: payload.preferredDay,
                    timeSlot: payload.timeSlot,
                    preferredMessenger: payload.preferredMessenger,
                    consent: payload.consent,
                },
            },
            skipAuth: true,
        });

        const refCode =
            res.data?.referenceCode ??
            (res.data?.id ? `NZ-${res.data.id.slice(0, 8).toUpperCase()}` : undefined);

        return {
            ok: true,
            referenceCode: refCode,
            message:
                res.data?.message ??
                "درخواست مشاوره شما با موفقیت ثبت شد. کارشناسان ما در بازه انتخابی با شما تماس می‌گیرند.",
            requestId: res.requestId,
        };
    } catch (err) {
        if (err instanceof ApiClientError) {
            return {
                ok: false,
                message:
                    err.status === 429
                        ? "تعداد درخواست‌ها زیاد است. لطفاً یک دقیقه دیگر دوباره تلاش کنید."
                        : err.message || "ثبت درخواست مشاوره ناموفق بود.",
                requestId: err.requestId,
                fieldErrors: err.fieldErrors,
            };
        }

        return {
            ok: false,
            message:
                "ارتباط با سرور برقرار نشد؛ لطفاً اتصال اینترنت را بررسی کنید و دوباره تلاش نمایید.",
        };
    }
}
