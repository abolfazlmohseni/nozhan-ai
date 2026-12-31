import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getPortfolioProjects } from "@/features/marketing/api/marketingApi";
import { PortfolioCategoryView } from "@/features/portfolio/PortfolioCategoryView";
import {
    PORTFOLIO_CATEGORY_MAP,
    collectPortfolioCategories,
    getCategoryMeta,
    getPortfolioDetailHref,
    normalizeCategorySlug,
} from "@/features/portfolio/portfolioMeta";

export const dynamic = "force-dynamic";

interface PageProps {
    params: Promise<{ category: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
    const { category: rawCategory } = await params;
    const slug = normalizeCategorySlug(decodeURIComponent(rawCategory));
    const meta = getCategoryMeta(slug);

    return {
        title: meta.seoTitle,
        description: meta.seoDescription,
        alternates: { canonical: `/portfolio/${encodeURIComponent(meta.slug)}` },
        openGraph: {
            title: meta.seoTitle,
            description: meta.seoDescription,
            type: "website",
            locale: "fa_IR",
            url: `/portfolio/${encodeURIComponent(meta.slug)}`,
        },
        twitter: {
            card: "summary_large_image",
            title: meta.seoTitle,
            description: meta.seoDescription,
        },
    };
}

export default async function PortfolioCategoryPage({ params }: PageProps) {
    const { category: rawCategory } = await params;
    const slug = normalizeCategorySlug(decodeURIComponent(rawCategory));
    const allProjects = await getPortfolioProjects("all");
    const allCategories = collectPortfolioCategories(allProjects);

    // Legacy compatibility: if someone navigates directly to /portfolio/<project-slug>, redirect to /portfolio/<category>/<slug>
    const isKnownCategory =
        Boolean(PORTFOLIO_CATEGORY_MAP[slug]) ||
        allCategories.some((c) => c.meta.slug === slug);

    if (!isKnownCategory) {
        const legacyProject = allProjects.find(
            (p) =>
                normalizeCategorySlug(p.slug) === slug ||
                normalizeCategorySlug(p.id) === slug
        );
        if (legacyProject) {
            redirect(getPortfolioDetailHref(legacyProject));
        }
    }

    const meta = getCategoryMeta(slug);
    const filtered = allProjects.filter(
        (item) =>
            item.categories?.some((c) => normalizeCategorySlug(c) === meta.slug) ||
            normalizeCategorySlug(item.category) === meta.slug
    );

    const jsonLd = {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: meta.seoTitle,
        description: meta.seoDescription,
        url: `/portfolio/${encodeURIComponent(meta.slug)}`,
    };

    const breadcrumbJsonLd = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
            { "@type": "ListItem", position: 1, name: "خانه", item: "/" },
            { "@type": "ListItem", position: 2, name: "نمونه‌کارها", item: "/portfolio" },
            {
                "@type": "ListItem",
                position: 3,
                name: meta.label,
                item: `/portfolio/${encodeURIComponent(meta.slug)}`,
            },
        ],
    };

    return (
        <>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
            />
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
            />
            <PortfolioCategoryView
                category={meta}
                projects={filtered}
                allCategories={allCategories}
            />
        </>
    );
}
