import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
    ArrowLeft,
    ArrowRight,
    CheckCircle2,
    TrendingUp,
} from "lucide-react";
import {
    getServiceBySlug,
    getServicesList,
} from "@/features/marketing/api/marketingApi";
import { ServiceIcon } from "@/features/marketing/components/ServiceCard";
import { getServiceTheme } from "@/features/services/serviceTheme";
import {
    CapabilityMarquee,
    ShowcaseFaqAccordion,
    ShowcaseScoreRings,
    SpotlightBentoCard,
    ThemedCtaBanner,
} from "@/features/portfolio/ShowcasePrimitives";
import { cn } from "@/lib/cn";

export const dynamic = "force-dynamic";

interface PageProps {
    params: Promise<{ slug: string }>;
}

async function resolveService(rawSlug: string) {
    const slug = decodeURIComponent(rawSlug);
    const [direct, all] = await Promise.all([
        getServiceBySlug(slug),
        getServicesList(),
    ]);
    const matched = direct ?? all.find((s) => s.id === slug) ?? null;
    return { service: matched, allServices: all, slug };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
    const { slug: rawSlug } = await params;
    const { service, slug } = await resolveService(rawSlug);
    if (!service) {
        return {
            title: "خدمت یافت نشد | نوژان تک",
            robots: { index: false, follow: false },
        };
    }

    const title = `${service.title} | خدمات تخصصی نوژان تک`;
    const description =
        service.shortDescription.length >= 60
            ? service.shortDescription
            : service.fullDescription.slice(0, 158);
    const canonical = `/services/${encodeURIComponent(slug)}`;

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
        },
        twitter: {
            card: "summary_large_image",
            title,
            description,
        },
    };
}

export default async function ServiceDetailPage({ params }: PageProps) {
    const { slug: rawSlug } = await params;
    const { service, allServices, slug } = await resolveService(rawSlug);
    if (!service) notFound();

    const theme = getServiceTheme(slug);
    const related = allServices.filter((item) => item.id !== service.id).slice(0, 3);
    const highlights =
        service.highlights.length > 0
            ? service.highlights
            : [
                  "تحلیل فنی و معماری متناسب با نیاز واقعی کسب‌وکار",
                  "طراحی واکنش‌گرا با سرعت بارگذاری بالا و سئوی استاندارد",
                  "مستندسازی کامل، آموزش تیم و پشتیبانی پس از تحویل",
                  "پیاده‌سازی ماژولار و آماده برای توسعه‌های آینده",
              ];

    const serviceJsonLd = {
        "@context": "https://schema.org",
        "@type": "Service",
        name: service.title,
        description: service.fullDescription || service.shortDescription,
        provider: { "@type": "Organization", name: "نوژان تک" },
        url: `/services/${encodeURIComponent(slug)}`,
    };

    const breadcrumbJsonLd = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
            { "@type": "ListItem", position: 1, name: "خانه", item: "/" },
            { "@type": "ListItem", position: 2, name: "خدمات", item: "/services" },
            {
                "@type": "ListItem",
                position: 3,
                name: service.title,
                item: `/services/${encodeURIComponent(slug)}`,
            },
        ],
    };

    const portfolioTarget =
        slug === "wordpress" || slug === "seo-speed"
            ? "/portfolio/wordpress"
            : slug === "ui-ux"
              ? "/portfolio/shop"
              : "/portfolio/custom";

    return (
        <div>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(serviceJsonLd) }}
            />
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
            />

            {/* Open Atmospheric Service Hero (NO flat box!) */}
            <section className="relative overflow-x-clip pt-8 pb-12 sm:pt-12 sm:pb-16">
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(to_right,rgba(15,23,42,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(15,23,42,0.035)_1px,transparent_1px)] bg-[size:60px_60px] dark:bg-[linear-gradient(to_right,rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.035)_1px,transparent_1px)]"
                />
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-24 left-12 -z-10 h-96 w-96 rounded-full blur-3xl"
                    style={{ background: theme.heroGlowPrimary }}
                />
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute top-28 right-0 -z-10 h-80 w-80 rounded-full blur-3xl"
                    style={{ background: theme.heroGlowSecondary }}
                />

                <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:gap-10">
                    <div className="text-right lg:col-span-6">
                        <nav
                            aria-label="مسیر صفحه"
                            className="mb-5 flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400"
                        >
                            <Link href="/" className="transition hover:text-slate-900 dark:hover:text-white">
                                خانه
                            </Link>
                            <span>/</span>
                            <Link href="/services" className="transition hover:text-slate-900 dark:hover:text-white">
                                خدمات
                            </Link>
                            <span>/</span>
                            <span className={cn("font-bold", theme.accentTextClass)}>{service.title}</span>
                        </nav>

                        <div className="flex items-center gap-3">
                            <span
                                className={cn(
                                    "flex h-11 w-11 items-center justify-center rounded-2xl shadow-sm",
                                    theme.accentBgClass,
                                    theme.accentTextClass
                                )}
                            >
                                <ServiceIcon name={service.icon} className="h-5 w-5 stroke-[2]" />
                            </span>
                            <span className={cn("text-xs font-bold", theme.accentTextClass)}>
                                {theme.eyebrow}
                            </span>
                        </div>

                        <h1 className="mt-5 text-4xl font-black leading-[1.2] tracking-tight text-slate-900 [text-wrap:balance] sm:text-5xl lg:text-[50px] dark:text-white">
                            <span
                                className={cn(
                                    "bg-gradient-to-l bg-clip-text text-transparent",
                                    theme.titleGradientClass
                                )}
                            >
                                {service.title}
                            </span>
                        </h1>

                        <p className="mt-5 max-w-xl text-sm leading-8 text-slate-600 sm:text-base dark:text-slate-300">
                            {service.fullDescription || service.shortDescription}
                        </p>

                        <div className="mt-8 flex flex-wrap items-center gap-3.5">
                            <Link
                                href={`/contact?service=${encodeURIComponent(service.id)}`}
                                className={cn(
                                    "inline-flex items-center gap-2 rounded-xl px-7 py-3.5 text-sm font-bold transition hover:-translate-y-0.5 hover:brightness-105",
                                    theme.primaryBtnClass
                                )}
                            >
                                <span>درخواست مشاوره تخصصی</span>
                                <ArrowLeft className="h-4 w-4" />
                            </Link>
                            <Link
                                href={portfolioTarget}
                                className="inline-flex items-center gap-2 rounded-xl border border-slate-200/90 bg-white/90 px-6 py-3.5 text-sm font-semibold text-slate-800 shadow-2xs backdrop-blur-md transition hover:-translate-y-0.5 hover:bg-white dark:border-white/15 dark:bg-[#111830]/80 dark:text-slate-100 dark:hover:bg-white/10"
                            >
                                <span>نمونه‌کارهای مرتبط</span>
                            </Link>
                        </div>
                    </div>

                    {/* Visual Showcase Right Side */}
                    <div className="relative lg:col-span-6">
                        <div
                            aria-hidden="true"
                            className={cn(
                                "pointer-events-none absolute -inset-5 rounded-[38px] border border-dashed opacity-50",
                                theme.accentBorderClass
                            )}
                        />
                        <div className="relative overflow-hidden rounded-[28px] border border-white/80 bg-white/85 p-2.5 shadow-[0_28px_70px_rgba(15,23,42,0.14)] backdrop-blur-2xl dark:border-white/12 dark:bg-[#0d1226]/85 dark:shadow-[0_30px_80px_rgba(0,0,0,0.5)]">
                            {theme.showcaseImage ? (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img
                                    src={theme.showcaseImage}
                                    alt={service.title}
                                    className="aspect-[16/10] w-full rounded-[20px] object-cover"
                                />
                            ) : null}
                        </div>

                        <div className="animate-float-slow absolute -top-5 -left-2 flex items-center gap-2.5 rounded-2xl border border-slate-200/90 bg-white/95 px-4 py-2.5 shadow-[0_14px_34px_rgba(15,23,42,0.12)] backdrop-blur-xl sm:-left-6 dark:border-white/15 dark:bg-[#0e1428]/95">
                            <span className={cn("flex h-8 w-8 items-center justify-center rounded-xl", theme.accentBgClass, theme.accentTextClass)}>
                                <TrendingUp className="h-4 w-4" />
                            </span>
                            <div className="text-right leading-tight">
                                <p dir="ltr" className={cn("text-sm font-black tabular-nums", theme.accentTextClass)}>
                                    {theme.metrics[0]?.value}
                                </p>
                                <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                                    {theme.metrics[0]?.label}
                                </p>
                            </div>
                        </div>

                        <div className="animate-float-reverse absolute -right-2 -bottom-5 rounded-2xl border border-slate-200/90 bg-white/95 px-4 py-2.5 text-right shadow-[0_14px_34px_rgba(15,23,42,0.12)] backdrop-blur-xl sm:-right-6 dark:border-white/15 dark:bg-[#0e1428]/95">
                            <p dir={/[\u0600-\u06FF]/.test(theme.metrics[1].value) ? "rtl" : "ltr"} className="text-sm font-black text-slate-900 tabular-nums dark:text-white">
                                {theme.metrics[1]?.value}
                            </p>
                            <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                                {theme.metrics[1]?.label}
                            </p>
                        </div>
                    </div>
                </div>
            </section>

            {/* Full-Width Metrics Row */}
            <section className="mx-auto max-w-6xl px-4 pb-6 sm:px-6">
                <div className="grid grid-cols-2 divide-y divide-slate-200/80 rounded-3xl border border-slate-200/85 bg-white/85 px-4 py-6 shadow-[0_12px_36px_rgba(15,23,42,0.04)] backdrop-blur-xl sm:grid-cols-4 sm:divide-x sm:divide-x-reverse sm:divide-y-0 sm:px-8 dark:border-white/10 dark:bg-[#0c1124]/80 dark:shadow-none">
                    {theme.metrics.map((m) => (
                        <div key={m.label} className="px-3 py-3 text-center sm:py-1">
                            <p dir={/[\u0600-\u06FF]/.test(m.value) ? "rtl" : "ltr"} className={cn("text-2xl font-black tabular-nums sm:text-3xl", theme.accentTextClass)}>
                                {m.value}
                            </p>
                            <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                                {m.label}
                            </p>
                        </div>
                    ))}
                </div>
            </section>

            <CapabilityMarquee
                items={[...highlights, ...theme.marqueeItems]}
                accentClass={theme.accentTextClass}
                dotClass={theme.accentDotClass}
            />

            {/* Highlights & Deliverables Bento Grid */}
            <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16" aria-labelledby="highlights-heading">
                <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <p className={cn("text-xs font-bold", theme.accentTextClass)}>
                            سرفصل‌ها و دستاوردها
                        </p>
                        <h2
                            id="highlights-heading"
                            className="mt-2 text-2xl font-black text-slate-900 sm:text-4xl dark:text-white"
                        >
                            در این خدمت دقیقاً چه چیزی تحویل می‌گیرید؟
                        </h2>
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                    {highlights.map((item, idx) => (
                        <SpotlightBentoCard key={`${item}-${idx}`} glowRgba={theme.spotlightRgba}>
                            <div className="flex items-start gap-4 p-6 text-right sm:p-7">
                                <span
                                    className={cn(
                                        "mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl",
                                        theme.accentBgClass,
                                        theme.accentTextClass
                                    )}
                                >
                                    <CheckCircle2 className="h-5 w-5" />
                                </span>
                                <div>
                                    <span className="font-mono text-[11px] font-bold text-slate-400">
                                        0{idx + 1}
                                    </span>
                                    <p className="mt-1 text-sm font-bold leading-7 text-slate-900 sm:text-base dark:text-white">
                                        {item}
                                    </p>
                                </div>
                            </div>
                        </SpotlightBentoCard>
                    ))}
                </div>

                <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                    {theme.deliverables.map((d) => (
                        <SpotlightBentoCard key={d.title} glowRgba={theme.spotlightRgba}>
                            <div className="p-5 text-right sm:p-6">
                                <h3 className="text-sm font-black text-slate-900 sm:text-base dark:text-white">
                                    {d.title}
                                </h3>
                                <p className="mt-2 text-xs leading-7 text-slate-600 dark:text-slate-300">
                                    {d.description}
                                </p>
                            </div>
                        </SpotlightBentoCard>
                    ))}
                </div>
            </section>

            {/* Animated Score Rings */}
            <ShowcaseScoreRings
                title={`استاندارد عملکرد در ${service.title}`}
                subtitle="تمرکز بر کیفیت فنی، سرعت بارگذاری، تجربه کاربری و امنیت پایدار"
                items={theme.scoreRings}
                surfaceGradientClass={theme.scoreSurfaceClass}
            />

            {/* 4-Step Execution Timeline */}
            <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
                <div className="mb-10 text-center">
                    <h2 className="text-2xl font-black text-slate-900 sm:text-3xl dark:text-white">
                        مراحل اجرا و تحویل پروژه
                    </h2>
                    <p className="mt-2 text-xs text-slate-500 sm:text-sm dark:text-slate-400">
                        فرآیند شفاف با گزارش پیشرفت مرحله‌به‌مرحله در پنل مشتریان
                    </p>
                </div>
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                    {theme.workflow.map((w) => (
                        <SpotlightBentoCard key={w.step} glowRgba={theme.spotlightRgba}>
                            <div className="p-6 text-right">
                                <span className={cn("text-3xl font-black tabular-nums", theme.accentTextClass)}>
                                    {w.step}
                                </span>
                                <h3 className="mt-4 text-base font-black text-slate-900 dark:text-white">
                                    {w.title}
                                </h3>
                                <p className="mt-2.5 text-xs leading-7 text-slate-600 dark:text-slate-300">
                                    {w.description}
                                </p>
                            </div>
                        </SpotlightBentoCard>
                    ))}
                </div>
            </section>

            {/* FAQ */}
            <ShowcaseFaqAccordion
                title={`سوالات متداول درباره ${service.title}`}
                subtitle="پاسخ سریع به پرسش‌های مهم قبل از شروع پروژه"
                items={theme.faqs}
                accentClass={theme.accentTextClass}
            />

            {/* Related Services */}
            {related.length > 0 && (
                <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14" aria-labelledby="related-services-heading">
                    <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
                        <h2
                            id="related-services-heading"
                            className="text-2xl font-black text-slate-900 sm:text-3xl dark:text-white"
                        >
                            سایر خدمات نوژان تک
                        </h2>
                        <Link
                            href="/services"
                            className={cn("inline-flex items-center gap-1.5 text-xs font-bold hover:underline", theme.accentTextClass)}
                        >
                            <ArrowRight className="h-3.5 w-3.5" />
                            <span>مشاهده همه خدمات</span>
                        </Link>
                    </div>

                    <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
                        {related.map((item) => {
                            const relTheme = getServiceTheme(item.id);
                            return (
                                <SpotlightBentoCard key={item.id} glowRgba={relTheme.spotlightRgba}>
                                    <Link
                                        href={`/services/${encodeURIComponent(item.id)}`}
                                        className="flex h-full flex-col justify-between p-6 text-right"
                                    >
                                        <div>
                                            <div
                                                className={cn(
                                                    "flex h-11 w-11 items-center justify-center rounded-2xl",
                                                    relTheme.accentBgClass,
                                                    relTheme.accentTextClass
                                                )}
                                            >
                                                <ServiceIcon name={item.icon} />
                                            </div>
                                            <h3 className="mt-5 text-lg font-black text-slate-900 dark:text-white">
                                                {item.title}
                                            </h3>
                                            <p className="mt-2 line-clamp-2 text-xs leading-7 text-slate-600 dark:text-slate-400">
                                                {item.shortDescription}
                                            </p>
                                        </div>
                                        <span className={cn("mt-5 inline-flex items-center gap-1.5 text-xs font-bold", relTheme.accentTextClass)}>
                                            <span>مشاهده جزئیات</span>
                                            <ArrowLeft className="h-3.5 w-3.5" />
                                        </span>
                                    </Link>
                                </SpotlightBentoCard>
                            );
                        })}
                    </div>
                </section>
            )}

            <ThemedCtaBanner
                eyebrow={service.title}
                title="برای شروع این خدمت آماده‌اید؟"
                description="کافی است نیازتان را کوتاه بنویسید؛ کارشناسان ما در کمترین زمان نقشه راه، زمان تحویل و برآورد شفاف را ارائه می‌دهند."
                primaryLabel="درخواست مشاوره رایگان"
                primaryHref={`/contact?service=${encodeURIComponent(service.id)}`}
                secondaryLabel="مرور نمونه‌کارها"
                secondaryHref={portfolioTarget}
                gradientBgClass={theme.ctaBgClass}
                primaryBtnClass={theme.primaryBtnClass}
                accentGlow={theme.heroGlowPrimary}
            />
        </div>
    );
}
