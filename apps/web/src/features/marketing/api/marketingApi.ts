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

export interface SiteBrandConfig {
    brandName: string;
    brandEnglish: string;
    logoLetter: string;
    tagline: string;
    copyright: string;
}

export const DEFAULT_BRAND_CONFIG: SiteBrandConfig = {
    brandName: "نوژان تک",
    brandEnglish: "NOZHAN TECH",
    logoLetter: "N",
    tagline: "طراحی و توسعهٔ وب‌سایت با وردپرس و کدنویسی اختصاصی؛ سریع، امن و آمادهٔ فردا.",
    copyright: "© ۱۴۰۵ نوژان تک. تمامی حقوق محفوظ است.",
};

export interface FooterConfigData {
    brand: SiteBrandConfig;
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
    brand?: SiteBrandConfig;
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
    brand: DEFAULT_BRAND_CONFIG,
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
        const raw = await apiRequest<unknown>(apiPath, {
            method: "GET",
            skipCache: true,
            cacheTtlMs: 0,
        });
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

    const rawBrand = siteData?.brand as Partial<SiteBrandConfig> | undefined;
    const brand: SiteBrandConfig = {
        brandName:
            typeof (rawBrand?.brandName ?? siteData?.brandName) === "string" &&
            String(rawBrand?.brandName ?? siteData?.brandName).trim()
                ? String(rawBrand?.brandName ?? siteData?.brandName).trim()
                : DEFAULT_BRAND_CONFIG.brandName,
        brandEnglish:
            typeof (rawBrand?.brandEnglish ?? siteData?.brandEnglish) === "string" &&
            String(rawBrand?.brandEnglish ?? siteData?.brandEnglish).trim()
                ? String(rawBrand?.brandEnglish ?? siteData?.brandEnglish).trim()
                : DEFAULT_BRAND_CONFIG.brandEnglish,
        logoLetter:
            typeof (rawBrand?.logoLetter ?? siteData?.logoLetter) === "string" &&
            String(rawBrand?.logoLetter ?? siteData?.logoLetter).trim()
                ? String(rawBrand?.logoLetter ?? siteData?.logoLetter).trim().slice(0, 2)
                : DEFAULT_BRAND_CONFIG.logoLetter,
        tagline:
            typeof (rawBrand?.tagline ?? siteData?.tagline) === "string" &&
            String(rawBrand?.tagline ?? siteData?.tagline).trim()
                ? String(rawBrand?.tagline ?? siteData?.tagline).trim()
                : DEFAULT_BRAND_CONFIG.tagline,
        copyright:
            typeof (rawBrand?.copyright ?? siteData?.copyright) === "string" &&
            String(rawBrand?.copyright ?? siteData?.copyright).trim()
                ? String(rawBrand?.copyright ?? siteData?.copyright).trim()
                : DEFAULT_BRAND_CONFIG.copyright,
    };

    const rawAbout = siteData?.about as Record<string, unknown> | undefined;
    const normalizedAbout: HomeConfigData["about"] | undefined = rawAbout
        ? {
              badge: typeof rawAbout.badge === "string" ? rawAbout.badge : undefined,
              titleLine1:
                  typeof rawAbout.titleLine1 === "string" && rawAbout.titleLine1.trim()
                      ? rawAbout.titleLine1
                      : typeof rawAbout.title === "string" && rawAbout.title.trim()
                        ? rawAbout.title
                        : undefined,
              titleLine2:
                  typeof rawAbout.titleLine2 === "string"
                      ? rawAbout.titleLine2
                      : undefined,
              description:
                  typeof rawAbout.description === "string"
                      ? rawAbout.description
                      : undefined,
              features: Array.isArray(rawAbout.features)
                  ? (rawAbout.features as AboutFeatureItem[])
                  : undefined,
              codeSnippet: rawAbout.codeSnippet as
                  | NonNullable<HomeConfigData["about"]>["codeSnippet"]
                  | undefined,
          }
        : undefined;

    const rawCta = siteData?.ctaBanner as Record<string, unknown> | undefined;
    const normalizedCta: HomeConfigData["ctaBanner"] | undefined = rawCta
        ? {
              title: typeof rawCta.title === "string" && rawCta.title.trim() ? rawCta.title : undefined,
              subtitle:
                  typeof rawCta.subtitle === "string" && rawCta.subtitle.trim()
                      ? rawCta.subtitle
                      : undefined,
              ctaLabel:
                  typeof (rawCta.ctaLabel ?? rawCta.buttonLabel) === "string" &&
                  String(rawCta.ctaLabel ?? rawCta.buttonLabel).trim()
                      ? String(rawCta.ctaLabel ?? rawCta.buttonLabel).trim()
                      : undefined,
              ctaHref:
                  typeof (rawCta.ctaHref ?? rawCta.buttonHref) === "string" &&
                  String(rawCta.ctaHref ?? rawCta.buttonHref).trim()
                      ? sanitizeHref(String(rawCta.ctaHref ?? rawCta.buttonHref), "/contact")
                      : undefined,
          }
        : undefined;

    const rawStats = Array.isArray(siteData?.stats) ? siteData.stats : undefined;
    const normalizedStats: StatItem[] | undefined = rawStats?.length
        ? rawStats.map((entry, idx) => {
              const base = STATS_ITEMS[idx % STATS_ITEMS.length];
              const obj = (entry ?? {}) as Record<string, unknown>;
              const rawVal = obj.value;
              if (typeof rawVal === "number" && Number.isFinite(rawVal)) {
                  return {
                      ...base,
                      ...(obj as Partial<StatItem>),
                      id: String(obj.id ?? `stat-${idx}`),
                      value: rawVal,
                      label: String(obj.label ?? base.label),
                  };
              }
              const valStr = String(rawVal ?? "").trim();
              const match = valStr.match(/^([^0-9۰-۹]*)([0-9۰-۹]+)([^0-9۰-۹]*)$/);
              if (match) {
                  const engNum = Number(
                      match[2].replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776))
                  );
                  return {
                      ...base,
                      id: String(obj.id ?? `stat-${idx}`),
                      prefix: match[1] || undefined,
                      value: Number.isFinite(engNum) ? engNum : base.value,
                      suffix: match[3] || undefined,
                      label: String(obj.label ?? base.label),
                  };
              }
              return {
                  ...base,
                  id: String(obj.id ?? `stat-${idx}`),
                  label: String(obj.label ?? base.label),
              };
          })
        : undefined;

    const normalizedProcessSteps = processSteps?.length
        ? processSteps.map((step, idx) => {
              const base = PROCESS_STEPS[idx % PROCESS_STEPS.length];
              return {
                  ...base,
                  ...step,
                  id: step.id || `process-${idx}`,
                  stepNumber: step.stepNumber || base.stepNumber,
              };
          })
        : undefined;

    return {
        pageSettings: homeSettings,
        brand,
        hero: heroData,
        about: normalizedAbout,
        techBadges: (siteData?.techBadges as TechBadgeItem[]) ?? undefined,
        stats: normalizedStats,
        pathCards: (siteData?.pathCards as PathCardData[]) ?? undefined,
        lighthouseMetrics:
            (siteData?.lighthouseMetrics as LighthouseMetricItem[]) ?? undefined,
        processSteps: normalizedProcessSteps,
        whyUs: (siteData?.whyUs as WhyUsConfigData) ?? undefined,
        ctaBanner: normalizedCta,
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
    } as PortfolioProjectItem & {
        technologies?: unknown;
        category?: string;
        categoryId?: string;
    };

    const rawTags = Array.isArray(merged.tags)
        ? merged.tags
        : Array.isArray(merged.technologies)
            ? merged.technologies
            : base.tags ?? [];

    const tags = rawTags
        .map((t) => String(t ?? "").trim())
        .filter((t) => t.length > 0);

    const rawSlug =
        typeof merged.slug === "string" && merged.slug.trim()
            ? merged.slug.trim()
            : typeof merged.id === "string" && merged.id.trim()
              ? merged.id.trim()
              : `project-${index}`;

    const id =
        typeof merged.id === "string" && merged.id.trim()
            ? merged.id.trim()
            : rawSlug;

    const singleCat = String(merged.category ?? merged.categoryId ?? "").trim().toLowerCase();
    const mappedCats =
        Array.isArray(merged.categories) && merged.categories.length > 0
            ? merged.categories.map((c) => String(c).trim().toLowerCase()).filter(Boolean)
            : singleCat
              ? [singleCat]
              : base.categories;

    const validCategories = mappedCats.length > 0 ? mappedCats : (["custom"] as string[]);

    return {
        ...merged,
        id,
        slug: rawSlug,
        category: validCategories[0],
        categories: validCategories as Exclude<PortfolioFilterKey, "all">[],
        tags,
    };
}

export async function getPortfolioProjects(
    filter: string = "all"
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

    const normalizedFilter = filter.trim().toLowerCase();
    if (!normalizedFilter || normalizedFilter === "all") return items;
    return items.filter(
        (item) =>
            item.categories?.some((c) => String(c).toLowerCase() === normalizedFilter) ||
            String(item.category ?? "").toLowerCase() === normalizedFilter
    );
}

export async function getPortfolioBySlug(
    slug: string
): Promise<PortfolioProjectItem | null> {
    const remote = await fetchPublic<PortfolioProjectItem | null>(
        `/public/portfolio/${encodeURIComponent(slug)}`,
        null,
        (raw) => {
            const unwrapped = unwrapSectionData<Record<string, unknown>>(raw);
            return unwrapped ? normalizePortfolioProject(unwrapped, 0) : null;
        }
    );
    if (remote) return remote;
    const all = await getPortfolioProjects("all");
    return (
        all.find((item) => item.slug === slug || item.id === slug) ?? null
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
    const author = String(raw.author ?? raw.name ?? base.author).trim() || base.author;
    const roleParts = [raw.role, raw.company]
        .map((v) => String(v ?? "").trim())
        .filter(Boolean);
    const role = roleParts.length ? roleParts.join(" — ") : base.role;
    const initial =
        typeof raw.initial === "string" && raw.initial.trim()
            ? raw.initial.trim()
            : author.charAt(0) || base.initial;
    const ratingNum = Number(raw.rating);

    return {
        ...base,
        ...(raw as Partial<TestimonialItem>),
        id:
            typeof raw.id === "string" && raw.id.trim()
                ? raw.id
                : `testimonial-${index}-${author}`,
        author,
        role,
        initial,
        quote: String(raw.quote ?? base.quote),
        rating: Number.isFinite(ratingNum) && ratingNum >= 1 && ratingNum <= 5 ? Math.round(ratingNum) : base.rating,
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
    } as TeamMemberItem & { linkHref?: string; avatarUrl?: string };
    const name = String(member.name ?? base.name).trim() || base.name;
    const initial =
        typeof member.initial === "string" && member.initial.trim()
            ? member.initial.trim()
            : name.charAt(0) || base.initial;

    return {
        ...member,
        id:
            typeof member.id === "string" && member.id.trim()
                ? member.id
                : `team-${index}-${name}`,
        name,
        initial,
        email: member.email || base.email,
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
        (siteSection?.footer as Record<string, unknown> | undefined) ?? siteSection;
    if (!footerObj || typeof footerObj !== "object") return DEFAULT_FOOTER_CONFIG;

    const rawBrand = siteSection?.brand as Partial<SiteBrandConfig> | undefined;
    const brand: SiteBrandConfig = {
        brandName:
            String(rawBrand?.brandName ?? siteSection?.brandName ?? "").trim() ||
            DEFAULT_BRAND_CONFIG.brandName,
        brandEnglish:
            String(rawBrand?.brandEnglish ?? siteSection?.brandEnglish ?? "").trim() ||
            DEFAULT_BRAND_CONFIG.brandEnglish,
        logoLetter:
            String(rawBrand?.logoLetter ?? siteSection?.logoLetter ?? "").trim().slice(0, 2) ||
            DEFAULT_BRAND_CONFIG.logoLetter,
        tagline:
            String(rawBrand?.tagline ?? siteSection?.tagline ?? "").trim() ||
            DEFAULT_BRAND_CONFIG.tagline,
        copyright:
            String(rawBrand?.copyright ?? siteSection?.copyright ?? "").trim() ||
            DEFAULT_BRAND_CONFIG.copyright,
    };

    const rawContact = (footerObj.contact ?? {}) as Record<string, unknown>;
    const phoneRaw = String(rawContact.phoneDisplay ?? rawContact.phone ?? "").trim();
    const phoneDigits = phoneRaw.replace(/[^\d+]/g, "");
    const contact = {
        phoneDisplay: phoneRaw || FOOTER_CONTACT_INFO.phoneDisplay,
        phoneHref:
            typeof rawContact.phoneHref === "string" && rawContact.phoneHref.trim()
                ? rawContact.phoneHref.trim()
                : phoneDigits
                  ? `tel:${phoneDigits}`
                  : FOOTER_CONTACT_INFO.phoneHref,
        email:
            String(rawContact.email ?? "").trim() || FOOTER_CONTACT_INFO.email,
        location:
            String(rawContact.location ?? rawContact.address ?? "").trim() ||
            FOOTER_CONTACT_INFO.location,
    };

    const rawServicesLinks = footerObj.servicesLinks as FooterLinkItem[] | undefined;
    const rawCompanyLinks = footerObj.companyLinks as FooterLinkItem[] | undefined;

    return {
        brand,
        servicesLinks:
            Array.isArray(rawServicesLinks) && rawServicesLinks.length > 0
                ? rawServicesLinks.map((l) => ({
                      ...l,
                      href: sanitizeHref(l.href, "/services"),
                  }))
                : DEFAULT_FOOTER_CONFIG.servicesLinks,
        companyLinks:
            Array.isArray(rawCompanyLinks) && rawCompanyLinks.length > 0
                ? rawCompanyLinks.map((l) => ({
                      ...l,
                      href: sanitizeHref(l.href, "/"),
                  }))
                : DEFAULT_FOOTER_CONFIG.companyLinks,
        contact,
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