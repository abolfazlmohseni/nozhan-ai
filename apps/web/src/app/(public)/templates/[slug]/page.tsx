import { TemplateHeroSection } from "@/features/templates/components/TemplateHeroSection";
import { TemplatePagesSection } from "@/features/templates/components/TemplatePagesSection";
import { TemplateCompatibilitySection } from "@/features/templates/components/TemplateCompatibilitySection";
import { TemplateQuoteSection } from "@/features/templates/components/TemplateQuoteSection";
import { TemplateFaqSection } from "@/features/templates/components/TemplateFaqSection";
import { getTemplateBySlugFallback } from "@/features/templates/data/templateDetailData";

export default async function TemplateDetailPage({
    params,
}: {
    params: Promise<{ slug: string }>;
}) {
    const { slug } = await params;
    const template = getTemplateBySlugFallback(slug);

    return (
        <>
            <TemplateHeroSection template={template} />
            <TemplatePagesSection slug={template.slug} />
            <TemplateCompatibilitySection slug={template.slug} />
            <TemplateQuoteSection
                slug={template.slug}
                templateTitle={template.title}
            />
            <TemplateFaqSection slug={template.slug} />
        </>
    );
}