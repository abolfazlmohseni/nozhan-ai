import type { MetadataRoute } from "next";

function resolveSiteUrl(): string {
    const raw =
        process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
        process.env.APP_URL?.trim() ||
        "https://nozhantech.ir";
    return raw.replace(/\/+$/, "");
}

export default function robots(): MetadataRoute.Robots {
    const siteUrl = resolveSiteUrl();
    return {
        rules: [
            {
                userAgent: "*",
                allow: "/",
                disallow: ["/login", "/api/"],
            },
        ],
        sitemap: `${siteUrl}/sitemap.xml`,
    };
}
