import { apiRequest } from "@/lib/apiClient";
import { sanitizeHref } from "@/lib/security/url";
import {
    PORTFOLIO_PROJECTS,
    PRICING_PACKAGES,
    type PortfolioFilterKey,
    type PortfolioProjectItem,
    type PricingPackageItem,
} from "../data/portfolioAndPricing";
import {
    TEAM_MEMBERS,
    TESTIMONIALS_LIST,
    type TeamMemberItem,
    type TestimonialItem,
} from "../data/teamAndTestimonials";
import { FAQ_ITEMS, type FaqItem } from "../data/faqAndCta";
import {
    FOOTER_COMPANY_LINKS,
    FOOTER_CONTACT_INFO,
    FOOTER_SERVICES_LINKS,
    type FooterLinkItem,
} from "../data/footerData";
import {
    LIGHTHOUSE_METRICS,
    PATH_CARDS,
    type LighthouseMetricItem,
    type PathCardData,
} from "../data/pathsAndMetrics";
import { PROCESS_STEPS, type ProcessStepItem } from "../data/processSteps";
import { SERVICES_LIST, type ServiceIconKey, type ServiceItem } from "../data/services";
import {
    ABOUT_FEATURES,
    STATS_ITEMS,
    TECH_BADGES,
    type AboutFeatureItem,
    type StatItem,
    type TechBadgeItem,
} from "../data/techAndAbout";

export type PublicContentKey =
    | "site"
    | "hero"
    | "services"
    | "pricing"
    | "portfolio"
    | "templates"
    | "team"
    | "testimonials"
    | "faqs"
    | "process"
    | "seo";

export interface PublicSectionEnvelope<T = unknown> {
    key?: PublicContentKey;
    isPublished?: boolean;
    data?: T;
}

export interface FooterConfigData {
    servicesLinks: FooterLinkItem[];
    companyLinks: FooterLinkItem[];
    contact: typeof FOOTER_CONTACT_INFO;
}

export interface WhyUsConfigData {
    securityBadges?: Array<{ id: string; label: string; hint: string }>;
    speedBars?: number[];
    speedScoreLabel?: string;
    supportDots?: Array<{ id: string; colorClass: string; label: string }>;
    seoPoints?: number[];
    cmsItems?: Array<{ id: string; label: string; published: boolean }>;
    storagePercent?: number;
    backupStatusLabel?: string;
}

export interface HomePageSettings {
    showHeroStats?: boolean;
    sections?: Partial<Record<PublicContentKey, boolean>>;
    [key: string]: unknown;
}

export interface HomeConfigData {
    pageSettings?: HomePageSettings;
    hero?: {
        badge?: string;
        titleLine1?: string;
        titleHighlight?: string;
        description?: string;
        primaryCtaLabel?: string;
        primaryCtaHref?: string;
        secondaryCtaLabel?: string;
        secondaryCtaHref?: string;
        aiCardTitle?: string;
        aiCardSubtitle?: string;
        uptimeValue?: string;
        uptimeSubtitle?: string;
    };
    about?: {
        badge?: string;
        titleLine1?: string;
        titleLine2?: string;
        description?: string;
        features?: AboutFeatureItem[];
        codeSnippet?: {
            stack?: string[];
            cms?: string;
            design?: string;
            speed?: string;
            comment?: string;
        };
    };
    services?: ServiceItem[];
    techBadges?: TechBadgeItem[];
    stats?: StatItem[];
    pathCards?: PathCardData[];
    lighthouseMetrics?: LighthouseMetricItem[];
    processSteps?: ProcessStepItem[];
    whyUs?: WhyUsConfigData;
    ctaBanner?: {
        title?: string;
        subtitle?: string;
        ctaLabel?: string;
        ctaHref?: string;
    };
    seo?: Record<string, unknown>;
}

export interface PublicQuotePayload {
    name: string;
    phone: string;
    email?: string;
    requestType?: "CONSULTATION" | "PLAN" | "CUSTOM";
    planId?: string;
    configuration?: Record<string, unknown>;
}

const DEFAULT_FOOTER_CONFIG: FooterConfigData = {
    servicesLinks: FOOTER_SERVICES_LINKS,
    companyLinks: FOOTER_COMPANY_LINKS,
    contact: FOOTER_CONTACT_INFO,
};

const API_ORIGIN = (
    process.env.NEXT_PUBLIC_API_BASE_URL?.trim() || "http://localhost:3000"
)
    .replace(/\/+$/, "")
    .replace(/\/api\/v1$/i, "");

function toApiV1Path(path: string): string {
    if (/^https?:\/\//i.test(path)) return path;
    const normalizedPath = path.startsWith("/") ? path : `/${path}`;
    return normalizedPath.startsWith("/api/v1/")
        ? normalizedPath
        : `/api/v1${normalizedPath}`;
}

export function getPublicMediaUrl(assetId: string): string {
    const apiPath = toApiV1Path(`/public/media/${encodeURIComponent(assetId)}`);
    return /^https?:\/\//i.test(apiPath) ? apiPath : `${API_ORIGIN}${apiPath}`;
}

function unwrapSectionData<T>(raw: unknown): T | null {
    if (!raw || typeof raw !== "object") return null;
    const obj = raw as Record<string, unknown>;
    if ("data" in obj && obj.data !== undefined) {
        if (obj.isPublished === false) return null;
        return obj.data as T;
    }
    return raw as T;
}

function extractArray<T>(raw: unknown, keys: string[]): T[] | null {
    const unwrapped = unwrapSectionData<unknown>(raw) ?? raw;
    if (Array.isArray(unwrapped)) return unwrapped as T[];
    if (unwrapped && typeof unwrapped === "object") {
        const obj = unwrapped as Record<string, unknown>;
        for (const key of keys) {
            if (Array.isArray(obj[key])) return obj[key] as T[];
        }
    }
    return null;
}

async function fetchPublic<T>(
    path: string,
    fallback: T,
    mapper?: (raw: unknown) => T
): Promise<T> {
    const apiPath = toApiV1Path(path);
    try {
        const raw = await apiRequest<unknown>(apiPath, { method: "GET" });
        if (raw === null || raw === undefined) return fallback;
        return mapper ? mapper(raw) : (raw as T);
    } catch {
        return fallback;
    }
}

export async function getPublicContentSection<T>(
    key: PublicContentKey,
    fallback: T
): Promise<T> {
    return fetchPublic<T>(`/public/content/${key}`, fallback, (raw) => {
        const data = unwrapSectionData<T>(raw);
        return data ?? fallback;
    });
}

export async function getPublicPageSettings(
    pageKey = "home"
): Promise<HomePageSettings> {
    return fetchPublic<HomePageSettings>(
        `/public/pages/${encodeURIComponent(pageKey)}/settings`,
        {},
        (raw) => {
            if (!raw || typeof raw !== "object") return {};
            const obj = raw as Record<string, unknown>;
            if (obj.settings && typeof obj.settings === "object") {
                return obj.settings as HomePageSettings;
            }
            return (unwrapSectionData<HomePageSettings>(raw) ?? {}) as HomePageSettings;
        }
    );
}

export async function getHomeConfig(): Promise<HomeConfigData> {
    const [sitePayload, homeSettings] = await Promise.all([
        fetchPublic<Record<string, unknown>>("/public/site", {}, (raw) => {
            if (!raw || typeof raw !== "object") return {};
            const obj = raw as Record<string, unknown>;
            return (
                obj.sections && typeof obj.sections === "object"
                    ? obj.sections
                    : obj
            ) as Record<string, unknown>;
        }),
        getPublicPageSettings("home"),
    ]);

    const readSection = <T,>(key: PublicContentKey): T | undefined => {
        const entry = sitePayload[key];
        if (!entry) return undefined;
        const unwrapped = unwrapSectionData<T>(entry);
        return unwrapped ?? undefined;
    };

    const siteData = readSection<Record<string, unknown>>("site");
    const heroData = readSection<HomeConfigData["hero"]>("hero");
    const processRaw = readSection<unknown>("process");
    const processSteps = Array.isArray(processRaw)
        ? (processRaw as ProcessStepItem[])
        : Array.isArray((processRaw as { steps?: unknown })?.steps)
            ? (processRaw as { steps: ProcessStepItem[] }).steps
            : undefined;
    const seoData = readSection<Record<string, unknown>>("seo");

    return {
        pageSettings: homeSettings,
        hero: heroData,
        about: (siteData?.about as HomeConfigData["about"]) ?? undefined,
        techBadges: (siteData?.techBadges as TechBadgeItem[]) ?? undefined,
        stats: (siteData?.stats as StatItem[]) ?? undefined,
        pathCards: (siteData?.pathCards as PathCardData[]) ?? undefined,
        lighthouseMetrics:
            (siteData?.lighthouseMetrics as LighthouseMetricItem[]) ?? undefined,
        processSteps,
        whyUs: (siteData?.whyUs as WhyUsConfigData) ?? undefined,
        ctaBanner: (siteData?.ctaBanner as HomeConfigData["ctaBanner"]) ?? undefined,
        seo: seoData,
    };
}

const VALID_SERVICE_ICONS: ReadonlySet<string> = new Set([
    "code",
    "ai",
    "shield",
    "globe",
    "monitor",
    "trending",
]);

function normalizeServiceItem(
    raw: Record<string, unknown>,
    index: number
): ServiceItem {
    const base = SERVICES_LIST[index % SERVICES_LIST.length];
    const title = String(raw.title ?? raw.name ?? base.title).trim() || base.title;
    const shortDescription =
        String(raw.shortDescription ?? raw.summary ?? raw.description ?? base.shortDescription).trim() ||
        base.shortDescription;
    const fullDescription =
        String(raw.fullDescription ?? raw.description ?? raw.summary ?? base.fullDescription).trim() ||
        shortDescription;

    const rawHighlights = Array.isArray(raw.highlights)
        ? raw.highlights
        : Array.isArray(raw.features)
            ? raw.features
            : [];
    const highlights = rawHighlights
        .map((item) => String(item ?? "").trim())
        .filter((item) => item.length > 0);

    const rawIcon = typeof raw.icon === "string" ? raw.icon.trim().toLowerCase() : "";
    const icon: ServiceIconKey = VALID_SERVICE_ICONS.has(rawIcon)
        ? (rawIcon as ServiceIconKey)
        : base.icon;

    return {
        id: String(raw.slug ?? raw.id ?? base.id),
        title,
        shortDescription,
        fullDescription,
        icon,
        iconBoxLight:
            typeof raw.iconBoxLight === "string" && raw.iconBoxLight.trim()
                ? raw.iconBoxLight
                : base.iconBoxLight,
        iconBoxDark:
            typeof raw.iconBoxDark === "string" && raw.iconBoxDark.trim()
                ? raw.iconBoxDark
                : base.iconBoxDark,
        glowRgba:
            typeof raw.glowRgba === "string" && raw.glowRgba.trim()
                ? raw.glowRgba
                : base.glowRgba,
        highlights,
    };
}

export async function getServicesList(): Promise<ServiceItem[]> {
    return fetchPublic<ServiceItem[]>("/public/services", SERVICES_LIST, (raw) => {
        const list = extractArray<Record<string, unknown>>(raw, ["items", "services", "data"]);
        return list && list.length > 0
            ? list.map((item, idx) => normalizeServiceItem(item, idx))
            : SERVICES_LIST;
    });
}

export async function getServiceBySlug(slug: string): Promise<ServiceItem | null> {
    return fetchPublic<ServiceItem | null>(
        `/public/services/${encodeURIComponent(slug)}`,
        null,
        (raw) => {
            const unwrapped = unwrapSectionData<Record<string, unknown>>(raw);
            return unwrapped ? normalizeServiceItem(unwrapped, 0) : null;
        }
    );
}

function normalizePortfolioProject(
    raw: Record<string, unknown>,
    index: number
): PortfolioProjectItem {
    const base = PORTFOLIO_PROJECTS[index % PORTFOLIO_PROJECTS.length];
    const merged = {
        ...base,
        ...(raw as Partial<PortfolioProjectItem>),
    } as PortfolioProjectItem & { technologies?: unknown };

    const rawTags = Array.isArray(merged.tags)
        ? merged.tags
        : Array.isArray(merged.technologies)
            ? merged.technologies
            : base.tags ?? [];

    const tags = rawTags
        .map((t) => String(t ?? "").trim())
        .filter((t) => t.length > 0);

    const slug =
        typeof merged.slug === "string" && merged.slug.trim()
            ? merged.slug.trim()
            : `project-${index}`;

    const id =
        typeof merged.id === "string" && merged.id.trim()
            ? merged.id.trim()
            : `portfolio-${slug}-${index}`;

    const categories =
        Array.isArray(merged.categories) && merged.categories.length > 0
            ? merged.categories
            : base.categories ?? ["all"];

    return {
        ...merged,
        id,
        slug,
        categories,
        tags,
    };
}

export async function getPortfolioProjects(
    filter: PortfolioFilterKey = "all"
): Promise<PortfolioProjectItem[]> {
    const raw = await fetchPublic<unknown>("/public/content/portfolio", null);
    const list = extractArray<Record<string, unknown>>(raw, [
        "items",
        "portfolio",
    ]);
    const source =
        list && list.length > 0
            ? list
            : (PORTFOLIO_PROJECTS as unknown as Record<string, unknown>[]);

    const items = source.map((item, idx) =>
        normalizePortfolioProject(item ?? {}, idx)
    );

    if (filter === "all") return items;
    return items.filter((item) => item.categories?.includes(filter));
}

export async function getPortfolioBySlug(
    slug: string
): Promise<PortfolioProjectItem | null> {
    return fetchPublic<PortfolioProjectItem | null>(
        `/public/portfolio/${encodeURIComponent(slug)}`,
        null,
        (raw) => unwrapSectionData<PortfolioProjectItem>(raw)
    );
}

export async function getTemplateBySlug<T = Record<string, unknown>>(
    slug: string
): Promise<T | null> {
    return fetchPublic<T | null>(
        `/public/templates/${encodeURIComponent(slug)}`,
        null,
        (raw) => unwrapSectionData<T>(raw)
    );
}


function normalizeTestimonial(
    raw: Record<string, unknown>,
    index: number
): TestimonialItem {
    const base = TESTIMONIALS_LIST[index % TESTIMONIALS_LIST.length];
    return {
        ...base,
        ...(raw as Partial<TestimonialItem>),
        id:
            typeof raw.id === "string" && raw.id.trim()
                ? raw.id
                : `testimonial-${index}-${String(raw.name ?? "item")}`,
    };
}

function normalizeTeamMember(
    raw: Record<string, unknown>,
    index: number
): TeamMemberItem {
    const base = TEAM_MEMBERS[index % TEAM_MEMBERS.length];
    const member = {
        ...base,
        ...(raw as Partial<TeamMemberItem>),
    } as TeamMemberItem & { linkHref?: string };

    return {
        ...member,
        id:
            typeof member.id === "string" && member.id.trim()
                ? member.id
                : `team-${index}-${String(member.name ?? "member")}`,
        linkHref:
            typeof member.linkHref === "string" && member.linkHref.trim()
                ? member.linkHref
                : "/about",
    };
}

export async function getTeamMembers(): Promise<TeamMemberItem[]> {
    const raw = await fetchPublic<unknown>("/public/content/team", null);
    const list = extractArray<Record<string, unknown>>(raw, ["items", "team"]);
    const source =
        list && list.length > 0
            ? list
            : (TEAM_MEMBERS as unknown as Record<string, unknown>[]);
    return source.map((item, idx) => normalizeTeamMember(item ?? {}, idx));
}

export async function getTestimonials(): Promise<TestimonialItem[]> {
    const raw = await fetchPublic<unknown>("/public/content/testimonials", null);
    const list = extractArray<Record<string, unknown>>(raw, [
        "items",
        "testimonials",
    ]);
    const source =
        list && list.length > 0
            ? list
            : (TESTIMONIALS_LIST as unknown as Record<string, unknown>[]);
    return source.map((item, idx) => normalizeTestimonial(item ?? {}, idx));
}

export async function getFooterConfig(): Promise<FooterConfigData> {
    const siteSection = await getPublicContentSection<Record<string, unknown>>(
        "site",
        {}
    );
    const footerObj =
        (siteSection?.footer as Partial<FooterConfigData>) ?? siteSection;
    if (!footerObj || typeof footerObj !== "object") return DEFAULT_FOOTER_CONFIG;

    return {
        servicesLinks:
            Array.isArray(footerObj.servicesLinks) && footerObj.servicesLinks.length > 0
                ? footerObj.servicesLinks.map((l) => ({
                      ...l,
                      href: sanitizeHref(l.href, "/services"),
                  }))
                : DEFAULT_FOOTER_CONFIG.servicesLinks,
        companyLinks:
            Array.isArray(footerObj.companyLinks) && footerObj.companyLinks.length > 0
                ? footerObj.companyLinks.map((l) => ({
                      ...l,
                      href: sanitizeHref(l.href, "/"),
                  }))
                : DEFAULT_FOOTER_CONFIG.companyLinks,
        contact:
            (footerObj.contact as typeof FOOTER_CONTACT_INFO) ??
            DEFAULT_FOOTER_CONFIG.contact,
    };
}

export async function submitPublicQuote(payload: PublicQuotePayload) {
    return apiRequest(toApiV1Path("/public/quotes"), {
        method: "POST",
        body: JSON.stringify(payload),
    });
}

export const HOME_DEFAULTS = {
    aboutFeatures: ABOUT_FEATURES,
    techBadges: TECH_BADGES,
    stats: STATS_ITEMS,
    pathCards: PATH_CARDS,
    lighthouseMetrics: LIGHTHOUSE_METRICS,
    processSteps: PROCESS_STEPS,
};

function normalizeFaqItem(raw: Record<string, unknown>, index: number): FaqItem {
    const base = FAQ_ITEMS[index % FAQ_ITEMS.length];
    const id =
        typeof raw.id === "string" && raw.id.trim()
            ? raw.id.trim()
            : `faq-${index}-${String(raw.question ?? "item").slice(0, 24)}`;

    return {
        ...base,
        ...(raw as Partial<FaqItem>),
        id,
    };
}

export async function getFaqItems(): Promise<FaqItem[]> {
    const raw = await fetchPublic<unknown>("/public/content/faqs", null);
    const list = extractArray<Record<string, unknown>>(raw, ["items", "faqs"]);
    const source =
        list && list.length > 0
            ? list
            : (FAQ_ITEMS as unknown as Record<string, unknown>[]);
    return source.map((item, idx) => normalizeFaqItem(item ?? {}, idx));
}

function normalizePricingPackage(
    raw: Record<string, unknown>,
    index: number
): PricingPackageItem {
    const base = PRICING_PACKAGES[index % PRICING_PACKAGES.length];
    const merged = {
        ...base,
        ...(raw as Partial<PricingPackageItem>),
    } as PricingPackageItem & {
        name?: string;
        slug?: string;
        price?: number | string;
        ctaHref?: string;
    };

    const id =
        typeof merged.id === "string" && merged.id.trim()
            ? merged.id.trim()
            : typeof merged.slug === "string" && merged.slug.trim()
                ? merged.slug.trim()
                : `plan-${index}`;

    const title =
        typeof merged.title === "string" && merged.title.trim()
            ? merged.title.trim()
            : typeof merged.name === "string" && merged.name.trim()
                ? merged.name.trim()
                : base.title;

    const rawHref =
        typeof merged.href === "string" && merged.href.trim()
            ? merged.href.trim()
            : typeof merged.ctaHref === "string" && merged.ctaHref.trim()
                ? merged.ctaHref.trim()
                : `/contact?plan=${encodeURIComponent(id)}`;
    const href = sanitizeHref(rawHref, `/contact?plan=${encodeURIComponent(id)}`);

    const features = Array.isArray(merged.features)
        ? merged.features.map((f) => String(f ?? "").trim()).filter(Boolean)
        : base.features;

    return {
        ...merged,
        id,
        title,
        href,
        ctaLabel:
            typeof merged.ctaLabel === "string" && merged.ctaLabel.trim()
                ? merged.ctaLabel.trim()
                : base.ctaLabel,
        priceValue:
            typeof merged.priceValue === "string" && merged.priceValue.trim()
                ? merged.priceValue.trim()
                : merged.price !== undefined
                    ? String(merged.price)
                    : base.priceValue,
        glowRgba:
            typeof merged.glowRgba === "string" && merged.glowRgba.trim()
                ? merged.glowRgba.trim()
                : base.glowRgba,
        features,
    };
}

export async function getPricingPackages(): Promise<PricingPackageItem[]> {
    const services = await fetchPublic<unknown>("/public/services", null);
    const serviceItems = extractArray<Record<string, unknown>>(services, [
        "items",
        "services",
        "data",
    ]);

    if (serviceItems && serviceItems.length > 0) {
        const plans: PricingPackageItem[] = [];
        for (const svc of serviceItems) {
            const svcPlans = Array.isArray(svc.plans) ? svc.plans : [];
            for (const p of svcPlans) {
                if (p && typeof p === "object") {
                    plans.push(
                        normalizePricingPackage(p as Record<string, unknown>, plans.length)
                    );
                }
            }
        }
        if (plans.length > 0) return plans;
    }

    const fallbackSection = await getPublicContentSection<unknown>("pricing", null);
    const list = extractArray<Record<string, unknown>>(fallbackSection, [
        "items",
        "packages",
        "plans",
    ]);
    const source =
        list && list.length > 0
            ? list
            : (PRICING_PACKAGES as unknown as Record<string, unknown>[]);
    return source.map((item, idx) => normalizePricingPackage(item ?? {}, idx));
}