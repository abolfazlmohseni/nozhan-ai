import { apiRequest } from "@/lib/apiClient";
import { sanitizeHref } from "@/lib/security/url";
import {
    ABOUT_HERO_SECTION_DATA,
    type AboutHeroSectionData,
} from "../data/aboutHeroData";
import {
    ABOUT_MISSION_SECTION_DATA,
    type AboutMissionSectionData,
} from "../data/aboutMissionData";
import {
    ABOUT_PARTNERS_SECTION_DATA,
    type AboutPartnersSectionData,
} from "../data/aboutPartnersData";
import {
    ABOUT_ALL_PARTNERS_SECTION_DATA,
    type AboutAllPartnersSectionData,
} from "../data/aboutAllPartnersData";
import {
    ABOUT_TEAM_SECTION_DATA,
    type AboutTeamSectionData,
} from "../data/aboutTeamData";
import {
    ABOUT_MEMBERS_SECTION_DATA,
    type AboutMembersSectionData,
} from "../data/aboutMembersData";

/**
 * Backend contract alignment:
 * `apps/api` exposes GET /api/v1/public/pages/about/settings,
 * GET /api/v1/public/content/site, and GET /api/v1/public/content/team.
 * Dedicated `/about/*` endpoints do not exist in `apps/api` yet, so we read
 * from the real published payloads and gracefully fall back to static data.
 */
async function readAboutSettings(): Promise<Record<string, unknown>> {
    try {
        const raw = await apiRequest<{ settings?: Record<string, unknown>; data?: Record<string, unknown> }>(
            "/api/v1/public/pages/about/settings",
            { method: "GET" }
        );
        if (raw?.settings && typeof raw.settings === "object") return raw.settings;
        if (raw?.data && typeof raw.data === "object") return raw.data;
        return {};
    } catch {
        return {};
    }
}

async function readTeamSection(): Promise<Record<string, unknown>[]> {
    try {
        const raw = await apiRequest<{ data?: unknown }>(
            "/api/v1/public/content/team",
            { method: "GET" }
        );
        const payload = raw?.data ?? raw;
        if (Array.isArray(payload)) return payload as Record<string, unknown>[];
        if (payload && typeof payload === "object") {
            const obj = payload as Record<string, unknown>;
            if (Array.isArray(obj.items)) return obj.items as Record<string, unknown>[];
            if (Array.isArray(obj.team)) return obj.team as Record<string, unknown>[];
            if (Array.isArray(obj.members)) return obj.members as Record<string, unknown>[];
        }
        return [];
    } catch {
        return [];
    }
}

export async function getAboutHeroData(): Promise<AboutHeroSectionData> {
    const fallback = ABOUT_HERO_SECTION_DATA;
    const settings = await readAboutSettings();
    const raw = (settings.hero as Partial<AboutHeroSectionData>) ?? {};
    return {
        ...fallback,
        ...raw,
        primaryCta: {
            ...fallback.primaryCta,
            ...(raw.primaryCta ?? {}),
            href: sanitizeHref(raw.primaryCta?.href, fallback.primaryCta.href),
        },
        secondaryCta: {
            ...fallback.secondaryCta,
            ...(raw.secondaryCta ?? {}),
            href: sanitizeHref(raw.secondaryCta?.href, fallback.secondaryCta.href),
        },
        trustBadges:
            Array.isArray(raw.trustBadges) && raw.trustBadges.length > 0
                ? raw.trustBadges
                : fallback.trustBadges,
        statCards:
            Array.isArray(raw.statCards) && raw.statCards.length === 4
                ? (raw.statCards as AboutHeroSectionData["statCards"])
                : fallback.statCards,
    };
}

export async function getAboutMissionData(): Promise<AboutMissionSectionData> {
    const fallback = ABOUT_MISSION_SECTION_DATA;
    const settings = await readAboutSettings();
    const raw = (settings.mission as Partial<AboutMissionSectionData>) ?? {};
    return {
        ...fallback,
        ...raw,
        missionCard: { ...fallback.missionCard, ...(raw.missionCard ?? {}) },
        principles:
            Array.isArray(raw.principles) && raw.principles.length === 4
                ? (raw.principles as AboutMissionSectionData["principles"])
                : fallback.principles,
    };
}

export async function getAboutPartnersData(): Promise<AboutPartnersSectionData> {
    const fallback = ABOUT_PARTNERS_SECTION_DATA;
    const settings = await readAboutSettings();
    const raw = (settings.partners as Partial<AboutPartnersSectionData>) ?? {};
    return {
        ...fallback,
        ...raw,
        categories:
            Array.isArray(raw.categories) && raw.categories.length > 0
                ? raw.categories
                : fallback.categories,
    };
}

export async function getAboutAllPartnersData(): Promise<AboutAllPartnersSectionData> {
    const fallback = ABOUT_ALL_PARTNERS_SECTION_DATA;
    const settings = await readAboutSettings();
    const raw = (settings.allPartners as Partial<AboutAllPartnersSectionData>) ?? {};
    return {
        ...fallback,
        ...raw,
        legendItems:
            Array.isArray(raw.legendItems) && raw.legendItems.length > 0
                ? raw.legendItems
                : fallback.legendItems,
        logos:
            Array.isArray(raw.logos) && raw.logos.length > 0
                ? raw.logos
                : fallback.logos,
    };
}

export async function getAboutTeamData(): Promise<AboutTeamSectionData> {
    const fallback = ABOUT_TEAM_SECTION_DATA;
    const settings = await readAboutSettings();
    const raw = (settings.team as Partial<AboutTeamSectionData>) ?? {};
    return {
        ...fallback,
        ...raw,
        commitments:
            Array.isArray(raw.commitments) && raw.commitments.length > 0
                ? raw.commitments
                : fallback.commitments,
        units:
            Array.isArray(raw.units) && raw.units.length === 4
                ? (raw.units as AboutTeamSectionData["units"])
                : fallback.units,
    };
}

export async function getAboutMembersData(): Promise<AboutMembersSectionData> {
    const fallback = ABOUT_MEMBERS_SECTION_DATA;
    const [settings, teamList] = await Promise.all([
        readAboutSettings(),
        readTeamSection(),
    ]);
    const raw = (settings.members as Partial<AboutMembersSectionData>) ?? {};

    const mappedFromTeam =
        teamList.length > 0
            ? teamList.map((item, idx) => {
                  const base = fallback.members[idx % fallback.members.length];
                  return {
                      ...base,
                      id:
                          typeof item.id === "string" && item.id.trim()
                              ? item.id.trim()
                              : base.id,
                      name:
                          typeof item.name === "string" && item.name.trim()
                              ? item.name.trim()
                              : base.name,
                      role:
                          typeof item.role === "string" && item.role.trim()
                              ? item.role.trim()
                              : base.role,
                  };
              })
            : fallback.members;

    return {
        ...fallback,
        ...raw,
        members:
            Array.isArray(raw.members) && raw.members.length > 0
                ? raw.members
                : mappedFromTeam,
        hiringBanner: {
            ...fallback.hiringBanner,
            ...(raw.hiringBanner ?? {}),
            ctaHref: sanitizeHref(
                raw.hiringBanner?.ctaHref,
                fallback.hiringBanner.ctaHref
            ),
        },
    };
}
