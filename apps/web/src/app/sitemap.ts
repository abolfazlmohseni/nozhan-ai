import type { MetadataRoute } from "next";
import {
    getPortfolioProjects,
    getServicesList,
} from "@/features/marketing/api/marketingApi";
import {
    collectPortfolioCategories,
    getPortfolioDetailHref,
} from "@/features/portfolio/portfolioMeta";

export const dynamic = "force-dynamic";

function resolveSiteUrl(): string {
    const raw =
        process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
        process.env.APP_URL?.trim() ||
        "https://nozhantech.ir";
    return raw.replace(/\/+$/, "");
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const siteUrl = resolveSiteUrl();
    const now = new Date();

    const [services, projects] = await Promise.all([
        getServicesList(),
        getPortfolioProjects("all"),
    ]);
    const categories = collectPortfolioCategories(projects);

    const staticEntries: MetadataRoute.Sitemap = [
        { url: `${siteUrl}/`, lastModified: now, changeFrequency: "weekly", priority: 1 },
        { url: `${siteUrl}/services`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
        { url: `${siteUrl}/portfolio`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
        { url: `${siteUrl}/about`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
        { url: `${siteUrl}/contact`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    ];

    const serviceEntries: MetadataRoute.Sitemap = services.map((service) => ({
        url: `${siteUrl}/services/${encodeURIComponent(service.id)}`,
        lastModified: now,
        changeFrequency: "weekly",
        priority: 0.85,
    }));

    const categoryEntries: MetadataRoute.Sitemap = categories.map(({ meta }) => ({
        url: `${siteUrl}/portfolio/${encodeURIComponent(meta.slug)}`,
        lastModified: now,
        changeFrequency: "weekly",
        priority: 0.8,
    }));

    const projectEntries: MetadataRoute.Sitemap = projects.map((project) => ({
        url: `${siteUrl}${getPortfolioDetailHref(project)}`,
        lastModified: now,
        changeFrequency: "monthly",
        priority: 0.75,
    }));

    return [...staticEntries, ...serviceEntries, ...categoryEntries, ...projectEntries];
}
