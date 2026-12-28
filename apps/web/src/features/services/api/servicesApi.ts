import { apiRequest } from "@/lib/apiClient";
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
    type ServicePlanCardItem,
} from "../data/servicePlansData";
import {
    SERVICE_STATS_METRICS,
    type ServiceStatMetricItem,
} from "../data/serviceStatsData";

interface BackendPlan {
    id?: string;
    slug?: string;
    name?: string;
    billingType?: "FIXED" | "FROM" | "CUSTOM";
    price?: number | string | null;
    currency?: string;
    deliveryDays?: number | null;
    revisions?: number | null;
    description?: string;
    features?: string[];
    categoryId?: string | null;
}

interface BackendService {
    id?: string;
    slug?: string;
    title?: string;
    summary?: string;
    description?: string;
    features?: string[];
    isFeatured?: boolean;
    plans?: BackendPlan[];
}

export async function getServicesPageSettings(): Promise<Record<string, unknown>> {
    try {
        const raw = await apiRequest<{
            settings?: Record<string, unknown>;
            data?: Record<string, unknown>;
        }>("/api/v1/public/pages/services/settings", { method: "GET" });
        if (raw?.settings && typeof raw.settings === "object") return raw.settings;
        if (raw?.data && typeof raw.data === "object") return raw.data;
        return {};
    } catch {
        return {};
    }
}

async function fetchBackendServices(): Promise<BackendService[]> {
    try {
        const raw = await apiRequest<unknown>("/api/v1/public/services", {
            method: "GET",
        });
        if (Array.isArray(raw)) return raw as BackendService[];
        if (raw && typeof raw === "object") {
            const obj = raw as Record<string, unknown>;
            if (Array.isArray(obj.items)) return obj.items as BackendService[];
            if (Array.isArray(obj.services)) return obj.services as BackendService[];
            if (Array.isArray(obj.data)) return obj.data as BackendService[];
        }
        return [];
    } catch {
        return [];
    }
}

export async function getServiceOffers(): Promise<ServiceOfferCardItem[]> {
    const [services, settings] = await Promise.all([
        fetchBackendServices(),
        getServicesPageSettings(),
    ]);

    const rawOffers = settings.offers;
    if (Array.isArray(rawOffers) && rawOffers.length > 0) {
        return rawOffers as ServiceOfferCardItem[];
    }

    if (services.length === 0) return SERVICE_OFFER_CARDS;

    return SERVICE_OFFER_CARDS.map((base, idx) => {
        const match = services[idx];
        if (!match) return base;
        return {
            ...base,
            id: match.slug || base.id,
            title: match.title || base.title,
            description: match.summary || match.description || base.description,
        };
    });
}

export async function getWhyNozhanSteps(): Promise<WhyNozhanStepItem[]> {
    const settings = await getServicesPageSettings();
    const raw = settings.whyUs;
    return Array.isArray(raw) && raw.length > 0
        ? (raw as WhyNozhanStepItem[])
        : WHY_NOZHAN_STEPS;
}

function formatPlanPrice(plan: BackendPlan, fallback: string): string {
    if (plan.price === null || plan.price === undefined) {
        return plan.billingType === "CUSTOM" ? "توافقی" : fallback;
    }
    const num = Number(plan.price);
    if (!Number.isFinite(num) || num <= 0) return fallback;
    return new Intl.NumberFormat("fa-IR").format(num);
}

export async function getServicePlansByCategory(
    category?: ServiceCategoryKey
): Promise<ServiceCategoryTabItem[]> {
    const services = await fetchBackendServices();
    if (services.length === 0) return SERVICE_CATEGORY_TABS;

    const allPlans: BackendPlan[] = [];
    for (const svc of services) {
        if (Array.isArray(svc.plans)) {
            allPlans.push(...svc.plans);
        }
    }
    if (allPlans.length === 0) return SERVICE_CATEGORY_TABS;

    // Overlay real catalog plan titles/prices/delivery/revisions onto the exact visual tab structure
    let cursor = 0;
    const mapped: ServiceCategoryTabItem[] = SERVICE_CATEGORY_TABS.map((tab) => {
        const mappedPlans = tab.plans.map((basePlan) => {
            const remote = allPlans[cursor++];
            if (!remote) return basePlan;
            const features =
                Array.isArray(remote.features) && remote.features.length > 0
                    ? remote.features
                    : basePlan.features;
            const formattedPrice = formatPlanPrice(remote, basePlan.priceAmount);
            return {
                ...basePlan,
                id: remote.id || remote.slug || basePlan.id,
                title: remote.name || basePlan.title,
                priceAmount:
                    remote.currency === "IRR" && remote.price != null
                        ? `${formattedPrice} ریال`
                        : formattedPrice,
                pricePrefix:
                    remote.billingType === "FROM"
                        ? "از"
                        : remote.billingType === "CUSTOM"
                          ? "برآورد"
                          : basePlan.pricePrefix,
                features,
                priceBasis:
                    remote.deliveryDays && remote.deliveryDays > 0
                        ? `تحویل حدود ${new Intl.NumberFormat("fa-IR").format(remote.deliveryDays)} روز کاری`
                        : basePlan.priceBasis,
            } satisfies ServicePlanCardItem;
        }) as [ServicePlanCardItem, ServicePlanCardItem, ServicePlanCardItem];
        return { ...tab, plans: mappedPlans };
    });

    if (category) {
        return mapped.filter((t) => t.key === category);
    }
    return mapped;
}

export async function getServiceStats(): Promise<ServiceStatMetricItem[]> {
    const settings = await getServicesPageSettings();
    const raw = settings.stats;
    return Array.isArray(raw) && raw.length > 0
        ? (raw as ServiceStatMetricItem[])
        : SERVICE_STATS_METRICS;
}
