import { apiRequest } from "@/lib/api/client";
import { ApiClientError } from "@/lib/api/types";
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

export async function getContactHeroData(): Promise<ContactHeroSectionData> {
    try {
        const res = await apiRequest<Partial<ContactHeroSectionData>>(
            "/public/contact/hero",
            { method: "GET", skipAuth: true }
        );
        const raw = res.data;
        if (!raw) return CONTACT_HERO_SECTION_DATA;

        return {
            ...CONTACT_HERO_SECTION_DATA,
            ...raw,
            trustPills:
                Array.isArray(raw.trustPills) && raw.trustPills.length > 0
                    ? raw.trustPills
                    : CONTACT_HERO_SECTION_DATA.trustPills,
            channels:
                Array.isArray(raw.channels) && raw.channels.length > 0
                    ? raw.channels
                    : CONTACT_HERO_SECTION_DATA.channels,
        };
    } catch {
        return CONTACT_HERO_SECTION_DATA;
    }
}

export async function getContactChannelsData(): Promise<ContactChannelsSectionData> {
    try {
        const res = await apiRequest<Partial<ContactChannelsSectionData>>(
            "/public/contact/channels",
            { method: "GET", skipAuth: true }
        );
        const raw = res.data;
        if (!raw) return CONTACT_CHANNELS_SECTION_DATA;

        return {
            ...CONTACT_CHANNELS_SECTION_DATA,
            ...raw,
            channels:
                Array.isArray(raw.channels) && raw.channels.length > 0
                    ? raw.channels
                    : CONTACT_CHANNELS_SECTION_DATA.channels,
        };
    } catch {
        return CONTACT_CHANNELS_SECTION_DATA;
    }
}

export async function getConsultationFormData(): Promise<ConsultationFormSectionData> {
    try {
        const res = await apiRequest<Partial<ConsultationFormSectionData>>(
            "/public/contact/consultation-config",
            { method: "GET", skipAuth: true }
        );
        const raw = res.data;
        if (!raw) return CONSULTATION_FORM_SECTION_DATA;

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
    } catch {
        return CONSULTATION_FORM_SECTION_DATA;
    }
}

export async function submitConsultationRequest(
    payload: ConsultationSubmitPayload
): Promise<ConsultationSubmitResponse> {
    try {
        const endpoint =
            CONSULTATION_FORM_SECTION_DATA.submitEndpoint ||
            "/public/contact/consultations";

        const res = await apiRequest<Partial<ConsultationSubmitResponse>>(
            endpoint,
            {
                method: "POST",
                body: payload,
                skipAuth: true,
            }
        );

        return {
            ok: res.data?.ok ?? true,
            referenceCode: res.data?.referenceCode,
            message:
                res.data?.message ??
                "درخواست مشاوره شما با موفقیت ثبت شد. کارشناسان ما در بازه انتخابی با شما تماس می‌گیرند.",
            requestId: res.requestId,
        };
    } catch (err) {
        if (err instanceof ApiClientError) {
            return {
                ok: false,
                message: err.message || "ثبت درخواست مشاوره ناموفق بود.",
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
