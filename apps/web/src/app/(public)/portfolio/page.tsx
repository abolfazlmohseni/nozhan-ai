import type { Metadata } from "next";
import { getPortfolioProjects } from "@/features/marketing/api/marketingApi";
import { PortfolioArchiveView } from "@/features/portfolio/PortfolioArchiveView";
import { collectPortfolioCategories } from "@/features/portfolio/portfolioMeta";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
    title: "نمونه‌کارها | طراحی سایت، فروشگاه و سیستم‌های اختصاصی — نوژان تک",
    description:
        "آرشیو کامل نمونه‌کارهای طراحی سایت وردپرس، فروشگاه اینترنتی و کدنویسی اختصاصی Next.js و Node.js با جزئیات فنی، معماری و نتایج واقعی هر پروژه.",
    alternates: { canonical: "/portfolio" },
    openGraph: {
        title: "نمونه‌کارهای نوژان تک",
        description:
            "بررسی کامل پروژه‌های وردپرسی، فروشگاهی و کدنویسی اختصاصی با صفحات اختصاصی برای هر دسته‌بندی و مطالعه موردی هر پروژه.",
        type: "website",
        locale: "fa_IR",
        url: "/portfolio",
    },
    twitter: {
        card: "summary_large_image",
        title: "نمونه‌کارهای نوژان تک",
        description:
            "آرشیو کامل پروژه‌های وردپرس، فروشگاه اینترنتی و کدنویسی اختصاصی نوژان تک.",
    },
};

export default async function PortfolioPage() {
    const projects = await getPortfolioProjects("all");
    const categories = collectPortfolioCategories(projects);

    const jsonLd = {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: "نمونه‌کارهای نوژان تک",
        description:
            "مجموعه کامل پروژه‌های طراحی وب‌سایت، فروشگاه اینترنتی و سامانه‌های اختصاصی نوژان تک.",
        url: "/portfolio",
    };

    const breadcrumbJsonLd = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
            { "@type": "ListItem", position: 1, name: "خانه", item: "/" },
            { "@type": "ListItem", position: 2, name: "نمونه‌کارها", item: "/portfolio" },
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
            <PortfolioArchiveView projects={projects} categories={categories} />
        </>
    );
}
