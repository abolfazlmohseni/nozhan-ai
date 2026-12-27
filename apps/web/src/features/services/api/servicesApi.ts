import { apiRequest } from "@/lib/api/client";
import {
    SERVICE_OFFER_CARDS,
    WHY_NOZHAN_STEPS,
    type ServiceOfferCardItem,
    type WhyNozhanStepItem,
} from "../data/servicesSectionsData";
import {
    SERVICE_CATEGORY_TABS,
    type ServiceCategoryKey,
    type ServiceCategoryTabItem,
} from "../data/servicePlansData";
import {
    SERVICE_STATS_METRICS,
    type ServiceStatMetricItem,
} from "../data/serviceStatsData";

async function fetchWithFallback<T>(
    path: string,
    query: Record<string, string | undefined> | undefined,
    fallback: T,
    mapper?: (raw: unknown) => T
): Promise<T> {
    try {
        const res = await apiRequest<unknown>(path, {
            method: "GET",
            query,
            skipAuth: true,
        });
        const raw = res.data;
        if (!raw) return fallback;
        return mapper ? mapper(raw) : (raw as T);
    } catch {
        return fallback;
    }
}

export async function getServiceOffers(): Promise<ServiceOfferCardItem[]> {
    return fetchWithFallback<ServiceOfferCardItem[]>(
        "/public/services/offers",
        undefined,
        SERVICE_OFFER_CARDS,
        (raw) =>
            Array.isArray(raw) && raw.length > 0
                ? (raw as ServiceOfferCardItem[])
                : SERVICE_OFFER_CARDS
    );
}

export async function getWhyNozhanSteps(): Promise<WhyNozhanStepItem[]> {
    return fetchWithFallback<WhyNozhanStepItem[]>(
        "/public/services/why-us",
        undefined,
        WHY_NOZHAN_STEPS,
        (raw) =>
            Array.isArray(raw) && raw.length > 0
                ? (raw as WhyNozhanStepItem[])
                : WHY_NOZHAN_STEPS
    );
}

export async function getServicePlansByCategory(
    category?: ServiceCategoryKey
): Promise<ServiceCategoryTabItem[]> {
    return fetchWithFallback<ServiceCategoryTabItem[]>(
        "/public/services/plans",
        category ? { category } : undefined,
        SERVICE_CATEGORY_TABS,
        (raw) =>
            Array.isArray(raw) && raw.length > 0
                ? (raw as ServiceCategoryTabItem[])
                : SERVICE_CATEGORY_TABS
    );
}

export async function getServiceStats(): Promise<ServiceStatMetricItem[]> {
    return fetchWithFallback<ServiceStatMetricItem[]>(
        "/public/services/stats",
        undefined,
        SERVICE_STATS_METRICS,
        (raw) =>
            Array.isArray(raw) && raw.length > 0
                ? (raw as ServiceStatMetricItem[])
                : SERVICE_STATS_METRICS
    );
}
