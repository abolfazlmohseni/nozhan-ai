import type { Metadata } from "next";
import {
    getFaqItems,
    getHomeConfig,
    getPortfolioProjects,
    getPricingPackages,
    getServicesList,
    getTeamMembers,
    getTestimonials,
} from "@/features/marketing/api/marketingApi";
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

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
    const homeConfig = await getHomeConfig();
    const seo = (homeConfig.seo ?? {}) as Record<string, unknown>;
    const brandName = homeConfig.brand?.brandName || "نوژان تک";
    const title =
        typeof seo.title === "string" && seo.title.trim()
            ? seo.title.trim()
            : `${brandName} | طراحی وب‌سایت، فروشگاه اینترنتی و سیستم‌های اختصاصی`;
    const description =
        typeof seo.description === "string" && seo.description.trim()
            ? seo.description.trim()
            : homeConfig.hero?.description ||
              "طراحی و توسعهٔ وب‌سایت با وردپرس و کدنویسی اختصاصی Next.js و Node.js؛ سریع، امن و آماده برای رشد کسب‌وکار شما.";

    return {
        title,
        description,
        alternates: { canonical: "/" },
        openGraph: {
            title,
            description,
            type: "website",
            locale: "fa_IR",
        },
        twitter: {
            card: "summary_large_image",
            title,
            description,
        },
    };
}

export default async function HomePage() {
    const [
        homeConfig,
        services,
        portfolio,
        pricing,
        team,
        testimonials,
        faqs,
    ] = await Promise.all([
        getHomeConfig(),
        getServicesList(),
        getPortfolioProjects("all"),
        getPricingPackages(),
        getTeamMembers(),
        getTestimonials(),
        getFaqItems(),
    ]);

    const brandName = homeConfig.brand?.brandName || "نوژان تک";
    const jsonLd = {
        "@context": "https://schema.org",
        "@type": "Organization",
        name: brandName,
        alternateName: homeConfig.brand?.brandEnglish || "NOZHAN TECH",
        description: homeConfig.brand?.tagline,
        url: "/",
    };

    return (
        <>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
            />
            <HeroSection config={homeConfig.hero} />
            <TechAndStatsSection
                badges={homeConfig.techBadges}
                stats={homeConfig.stats}
            />
            <AboutSection config={homeConfig.about} />
            <ServicesSection initialServices={services} />
            <WhyUsSection />
            <TechPathsSection cards={homeConfig.pathCards} />
            <LighthouseSection metrics={homeConfig.lighthouseMetrics} />
            <ProcessSection steps={homeConfig.processSteps} />
            <PortfolioSection initialProjects={portfolio} />
            <PricingSection initialPackages={pricing} />
            <TeamSection initialMembers={team} />
            <TestimonialsSection initialTestimonials={testimonials} />
            <FaqSection initialItems={faqs} />
            <CtaBannerSection config={homeConfig.ctaBanner} />
        </>
    );
}