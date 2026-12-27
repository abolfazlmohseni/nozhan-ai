import { AboutHeroSection } from "@/features/about/components/AboutHeroSection";
import { AboutMissionSection } from "@/features/about/components/AboutMissionSection";
import { AboutPartnersSection } from "@/features/about/components/AboutPartnersSection";
import { AboutAllPartnersSection } from "@/features/about/components/AboutAllPartnersSection";
import { AboutTeamSection } from "@/features/about/components/AboutTeamSection";
import { AboutMembersSection } from "@/features/about/components/AboutMembersSection";
import { ABOUT_HERO_SECTION_DATA } from "@/features/about/data/aboutHeroData";
import { ABOUT_MISSION_SECTION_DATA } from "@/features/about/data/aboutMissionData";
import { ABOUT_PARTNERS_SECTION_DATA } from "@/features/about/data/aboutPartnersData";
import { ABOUT_ALL_PARTNERS_SECTION_DATA } from "@/features/about/data/aboutAllPartnersData";
import { ABOUT_TEAM_SECTION_DATA } from "@/features/about/data/aboutTeamData";
import { ABOUT_MEMBERS_SECTION_DATA } from "@/features/about/data/aboutMembersData";

export default function AboutPage() {
    return (
        <>
            <AboutHeroSection initialData={ABOUT_HERO_SECTION_DATA} />
            <AboutMissionSection initialData={ABOUT_MISSION_SECTION_DATA} />
            <AboutPartnersSection initialData={ABOUT_PARTNERS_SECTION_DATA} />
            <AboutAllPartnersSection initialData={ABOUT_ALL_PARTNERS_SECTION_DATA} />
            <AboutTeamSection initialData={ABOUT_TEAM_SECTION_DATA} />
            <AboutMembersSection initialData={ABOUT_MEMBERS_SECTION_DATA} />
        </>
    );
}