import { ServicesHeroSection } from "@/features/services/components/ServicesHeroSection";
import { ServiceOffersSection } from "@/features/services/components/ServiceOffersSection";
import { WhyNozhanServicesSection } from "@/features/services/components/WhyNozhanServicesSection";
import { ServicePlansSection } from "@/features/services/components/ServicePlansSection";
import { ServiceStatsSection } from "@/features/services/components/ServiceStatsSection";

export default function ServicesPage() {
    return (
        <>
            <ServicesHeroSection />
            <ServiceOffersSection />
            <WhyNozhanServicesSection />
            <ServicePlansSection />
            <ServiceStatsSection />
        </>
    );
}