import { apiRequest } from "@/lib/apiClient";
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

// اگر در openapi.json مسیرها زیر /api/v1 هستند یا مستقیماً /about/... هستند،
// این هِلپر جلوی دوگانگی را می‌گیرد.
const ABOUT_ENDPOINTS = {
    hero: "/api/v1/about/hero",
    mission: "/api/v1/about/mission",
    partners: "/api/v1/about/partners",
    allPartners: "/api/v1/about/all-partners",
    team: "/api/v1/about/team",
    members: "/api/v1/about/members",
} as const;

async function fetchSection<T>(path: string, fallback: T): Promise<T> {
    try {
        const raw = await apiRequest<Partial<T>>(path, { method: "GET" });
        if (!raw || typeof raw !== "object") return fallback;
        return { ...fallback, ...raw };
    } catch {
        return fallback;
    }
}

export async function getAboutHeroData(): Promise<AboutHeroSectionData> {
    const fallback = ABOUT_HERO_SECTION_DATA;
    const raw = await fetchSection<AboutHeroSectionData>(ABOUT_ENDPOINTS.hero, fallback);
    return {
        ...fallback,
        ...raw,
        primaryCta: { ...fallback.primaryCta, ...(raw.primaryCta ?? {}) },
        secondaryCta: { ...fallback.secondaryCta, ...(raw.secondaryCta ?? {}) },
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
    const raw = await fetchSection<AboutMissionSectionData>(ABOUT_ENDPOINTS.mission, fallback);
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
    const raw = await fetchSection<AboutPartnersSectionData>(ABOUT_ENDPOINTS.partners, fallback);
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
    const raw = await fetchSection<AboutAllPartnersSectionData>(
        ABOUT_ENDPOINTS.allPartners,
        fallback
    );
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
    const raw = await fetchSection<AboutTeamSectionData>(ABOUT_ENDPOINTS.team, fallback);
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
    const raw = await fetchSection<AboutMembersSectionData>(ABOUT_ENDPOINTS.members, fallback);
    return {
        ...fallback,
        ...raw,
        members:
            Array.isArray(raw.members) && raw.members.length > 0
                ? raw.members
                : fallback.members,
        hiringBanner: { ...fallback.hiringBanner, ...(raw.hiringBanner ?? {}) },
    };
}
