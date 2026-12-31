import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
    getPortfolioBySlug,
    getPortfolioProjects,
} from "@/features/marketing/api/marketingApi";
import { PortfolioDetailView } from "@/features/portfolio/PortfolioDetailView";
import {
    getCategoryMeta,
    getPrimaryCategory,
    normalizeCategorySlug,
} from "@/features/portfolio/portfolioMeta";

export const dynamic = "force-dynamic";

interface PageProps {
    params: Promise<{ category: string; slug: string }>;
}

async function resolveProject(rawCategory: string, rawSlug: string) {
    const slug = decodeURIComponent(rawSlug);
    const catSlug = normalizeCategorySlug(decodeURIComponent(rawCategory));

    const [direct, all] = await Promise.all([
        getPortfolioBySlug(slug),
        getPortfolioProjects("all"),
    ]);

    const project = direct ?? all.find((p) => p.slug === slug || p.id === slug) ?? null;
    if (!project) return { project: null, category: getCategoryMeta(catSlug), related: [] };

    const activeCatSlug = catSlug || getPrimaryCategory(project);
    const category = getCategoryMeta(activeCatSlug);
    const related = all
        .filter((item) => item.id !== project.id && item.slug !== project.slug)
        .filter(
            (item) =>
                item.categories?.some((c) => normalizeCategorySlug(c) === category.slug) ||
                normalizeCategorySlug(item.category) === category.slug
        )
        .slice(0, 3);

    return {
        project,
        category,
        related: related.length > 0 ? related : all.filter((i) => i.id !== project.id).slice(0, 3),
    };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
    const { category: rawCategory, slug: rawSlug } = await params;
    const { project, category } = await resolveProject(rawCategory, rawSlug);

    if (!project) {
        return {
            title: "نمونه‌کار یافت نشد | نوژان تک",
            robots: { index: false, follow: false },
        };
    }

    const title = `${project.title} | نمونه‌کار ${category.shortLabel} نوژان تک`;
    const description = (project.description || project.summary).slice(0, 158);
    const canonical = `/portfolio/${encodeURIComponent(category.slug)}/${encodeURIComponent(project.slug || project.id)}`;

    return {
        title,
        description,
        alternates: { canonical },
        openGraph: {
            title,
            description,
            type: "article",
            locale: "fa_IR",
            url: canonical,
            ...(project.imageUrl ? { images: [{ url: project.imageUrl, alt: project.title }] } : {}),
        },
        twitter: {
            card: "summary_large_image",
            title,
            description,
        },
    };
}

export default async function PortfolioDetailPage({ params }: PageProps) {
    const { category: rawCategory, slug: rawSlug } = await params;
    const { project, category, related } = await resolveProject(rawCategory, rawSlug);
    if (!project) notFound();

    const canonical = `/portfolio/${encodeURIComponent(category.slug)}/${encodeURIComponent(project.slug || project.id)}`;

    const creativeWorkJsonLd = {
        "@context": "https://schema.org",
        "@type": "CreativeWork",
        name: project.title,
        description: project.description || project.summary,
        url: canonical,
        genre: category.label,
        creator: {
            "@type": "Organization",
            name: "نوژان تک",
        },
        ...(project.tags?.length ? { keywords: project.tags.join(", ") } : {}),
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
                name: category.shortLabel,
                item: `/portfolio/${encodeURIComponent(category.slug)}`,
            },
            {
                "@type": "ListItem",
                position: 4,
                name: project.title,
                item: canonical,
            },
        ],
    };

    return (
        <>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(creativeWorkJsonLd) }}
            />
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
            />
            <PortfolioDetailView
                project={project}
                category={category}
                related={related}
            />
        </>
    );
}
