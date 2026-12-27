import { HeroSection } from "@/features/marketing/components/HeroSection";
import { TechAndStatsSection } from "@/features/marketing/components/TechAndStatsSection";
import { AboutSection } from "@/features/marketing/components/AboutSection";
import { ServicesSection } from "@/features/marketing/components/ServicesSection";
import { WhyUsSection } from "@/features/marketing/components/WhyUsSection";
import { TechPathsSection } from "@/features/marketing/components/TechPathsSection";
import { LighthouseSection } from "@/features/marketing/components/LighthouseSection";
import { ProcessSection } from "@/features/marketing/components/ProcessSection";
import { PortfolioSection } from "@/features/marketing/components/PortfolioSection";
import { PricingSection } from "@/features/marketing/components/PricingSection";
import { TeamSection } from "@/features/marketing/components/TeamSection";
import { TestimonialsSection } from "@/features/marketing/components/TestimonialsSection";
import { FaqSection } from "@/features/marketing/components/FaqSection";
import { CtaBannerSection } from "@/features/marketing/components/CtaBannerSection";

export default function HomePage() {
    return (
        <>
            <HeroSection />
            <TechAndStatsSection />
            <AboutSection />
            <ServicesSection />
            <WhyUsSection />
            <TechPathsSection />
            <LighthouseSection />
            <ProcessSection />
            <PortfolioSection />
            <PricingSection />
            <TeamSection />
            <TestimonialsSection />
            <FaqSection />
            <CtaBannerSection />
        </>
    );
}