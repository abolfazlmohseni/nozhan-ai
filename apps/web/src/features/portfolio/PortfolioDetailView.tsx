import Link from "next/link";
import {
    ArrowLeft,
    ArrowRight,
    CheckCircle2,
    Code2,
    ExternalLink,
    Globe,
    ShoppingBag,
    TrendingUp,
} from "lucide-react";
import { cn } from "@/lib/cn";
import type { PortfolioProjectItem } from "@/features/marketing/data/portfolioAndPricing";
import {
    getPortfolioDetailHref,
    type PortfolioCategoryMeta,
} from "./portfolioMeta";
import { PortfolioMockupVisual } from "./PortfolioMockupVisual";
import { PortfolioDetailHeroMedia } from "./PortfolioDetailHeroMedia";
import {
    CapabilityMarquee,
    ShowcaseScoreRings,
    SpotlightBentoCard,
    ThemedCtaBanner,
} from "./ShowcasePrimitives";

function CatIcon({ slug }: { slug: string }) {
    if (slug === "custom") return <Code2 className="h-4 w-4" />;
    if (slug === "shop") return <ShoppingBag className="h-4 w-4" />;
    return <Globe className="h-4 w-4" />;
}

export function PortfolioDetailView({
    project,
    category,
    related,
}: {
    project: PortfolioProjectItem;
    category: PortfolioCategoryMeta;
    related: PortfolioProjectItem[];
}) {
    const isCustom = category.layout === "custom";
    const isShop = category.layout === "shop";
    const metrics = project.metrics?.length ? project.metrics : category.metrics.slice(0, 3);
    const results = project.results?.length
        ? project.results
        : [
              "بهبود چشمگیر سرعت بارگذاری و تجربه کاربری در موبایل",
              "ساختار استاندارد سئو و آماده برای رشد ورودی ارگانیک",
              "تحویل شفاف و امکان توسعه ساده در فازهای بعدی",
          ];
    const safeLiveUrl =
        project.liveUrl && /^https?:\/\//i.test(project.liveUrl)
            ? project.liveUrl
            : null;

    return (
        <article>
            {/* Open Category-Themed Case Study Split Hero (NO flat box!) */}
            <section className="relative overflow-x-clip pt-8 pb-12 sm:pt-12 sm:pb-16">
                <div
                    aria-hidden="true"
                    className={cn(
                        "pointer-events-none absolute inset-0 -z-10",
                        isCustom
                            ? "bg-[linear-gradient(to_right,rgba(99,102,241,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(99,102,241,0.06)_1px,transparent_1px)] bg-[size:44px_44px] dark:bg-[linear-gradient(to_right,rgba(99,102,241,0.09)_1px,transparent_1px),linear-gradient(to_bottom,rgba(99,102,241,0.09)_1px,transparent_1px)]"
                            : isShop
                              ? "bg-[radial-gradient(rgba(244,63,94,0.1)_1px,transparent_1px)] bg-[size:28px_28px] dark:bg-[radial-gradient(rgba(244,63,94,0.12)_1px,transparent_1px)]"
                              : "bg-[linear-gradient(to_right,rgba(20,184,166,0.05)_1px,transparent_1px),linear-gradient(to_bottom,rgba(20,184,166,0.05)_1px,transparent_1px)] bg-[size:64px_64px] dark:bg-[linear-gradient(to_right,rgba(45,212,191,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(45,212,191,0.06)_1px,transparent_1px)]"
                    )}
                />
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-24 left-10 -z-10 h-96 w-96 rounded-full blur-3xl"
                    style={{ background: category.heroGlowPrimary }}
                />
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute top-20 right-0 -z-10 h-80 w-80 rounded-full blur-3xl"
                    style={{ background: category.heroGlowSecondary }}
                />

                <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:gap-10">
                    <div className="text-right lg:col-span-5">
                        <nav
                            aria-label="مسیر صفحه"
                            className="mb-5 flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400"
                        >
                            <Link href="/" className="transition hover:text-slate-900 dark:hover:text-white">
                                خانه
                            </Link>
                            <span>/</span>
                            <Link href="/portfolio" className="transition hover:text-slate-900 dark:hover:text-white">
                                نمونه‌کارها
                            </Link>
                            <span>/</span>
                            <Link
                                href={`/portfolio/${encodeURIComponent(category.slug)}`}
                                className="transition hover:text-slate-900 dark:hover:text-white"
                            >
                                {category.shortLabel}
                            </Link>
                        </nav>

                        <p className={cn("inline-flex items-center gap-2 text-xs font-bold", category.accentTextClass)}>
                            <CatIcon slug={category.slug} />
                            <span>مطالعه موردی {category.shortLabel}</span>
                        </p>

                        <h1 className="mt-4 text-3xl font-black leading-[1.2] tracking-tight text-slate-900 [text-wrap:balance] sm:text-4xl lg:text-[46px] dark:text-white">
                            {project.title}
                        </h1>

                        <p className="mt-4 text-sm leading-8 text-slate-600 sm:text-base dark:text-slate-300">
                            {project.description || project.summary}
                        </p>

                        <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                            {project.client && <span>{project.client}</span>}
                            {project.client && project.year && <span aria-hidden="true">·</span>}
                            {project.year && <span className="tabular-nums">{project.year}</span>}
                            {project.duration && (
                                <>
                                    <span aria-hidden="true">·</span>
                                    <span>زمان اجرا: {project.duration}</span>
                                </>
                            )}
                        </div>

                        <div className="mt-8 flex flex-wrap items-center gap-3">
                            {safeLiveUrl && (
                                <a
                                    href={safeLiveUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={cn(
                                        "inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-bold transition hover:-translate-y-0.5 hover:brightness-105",
                                        category.primaryBtnClass
                                    )}
                                >
                                    <span>مشاهده نسخه زنده</span>
                                    <ExternalLink className="h-4 w-4" />
                                </a>
                            )}
                            <Link
                                href={`/contact?project=${encodeURIComponent(project.slug || project.id)}`}
                                className={cn(
                                    "inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-bold transition hover:-translate-y-0.5",
                                    safeLiveUrl
                                        ? "border border-slate-200/90 bg-white/90 text-slate-800 hover:bg-white dark:border-white/15 dark:bg-white/[0.06] dark:text-white"
                                        : category.primaryBtnClass
                                )}
                            >
                                <span>سفارش پروژه مشابه</span>
                                <ArrowLeft className="h-4 w-4" />
                            </Link>
                        </div>
                    </div>

                    <div className="lg:col-span-7">
                        <PortfolioDetailHeroMedia
                            project={project}
                            layout={category.layout}
                            accentBorderClass={category.accentBorderClass}
                        />
                    </div>
                </div>
            </section>

            {/* Impact Metrics Band */}
            <section className="mx-auto max-w-6xl px-4 pb-8 sm:px-6">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    {metrics.slice(0, 3).map((metric) => (
                        <SpotlightBentoCard key={metric.label} glowRgba={category.spotlightRgba}>
                            <div className="flex items-center justify-between px-6 py-5">
                                <div>
                                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                                        {metric.label}
                                    </div>
                                    <div
                                        dir="ltr"
                                        className={cn("mt-1.5 text-right text-3xl font-black tabular-nums", category.accentTextClass)}
                                    >
                                        {metric.value}
                                    </div>
                                </div>
                                <span
                                    className={cn(
                                        "flex h-11 w-11 items-center justify-center rounded-2xl",
                                        category.accentBgClass,
                                        category.accentTextClass
                                    )}
                                >
                                    <TrendingUp className="h-5 w-5" />
                                </span>
                            </div>
                        </SpotlightBentoCard>
                    ))}
                </div>
            </section>

            <CapabilityMarquee
                items={project.tags?.length ? [...project.tags, category.label, "طراحی اختصاصی نوژان تک"] : category.marqueeItems}
                accentClass={category.accentTextClass}
                dotClass={category.accentDotClass}
            />

            {/* Deep Case Study Storytelling */}
            <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
                <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
                    <div className="space-y-6 lg:col-span-8">
                        {project.challenge && (
                            <SpotlightBentoCard glowRgba={category.spotlightRgba}>
                                <div className="p-6 text-right sm:p-8">
                                    <span className={cn("font-mono text-xs font-bold", category.accentTextClass)}>
                                        01 · چالش کارفرما
                                    </span>
                                    <h2 className="mt-2 text-xl font-black text-slate-900 sm:text-2xl dark:text-white">
                                        مسئله‌ای که باید حل می‌شد
                                    </h2>
                                    <p className="mt-3 text-sm leading-8 text-slate-600 sm:text-base dark:text-slate-300">
                                        {project.challenge}
                                    </p>
                                </div>
                            </SpotlightBentoCard>
                        )}

                        {project.solution && (
                            <SpotlightBentoCard glowRgba={category.spotlightRgba}>
                                <div className="p-6 text-right sm:p-8">
                                    <span className={cn("font-mono text-xs font-bold", category.accentTextClass)}>
                                        02 · معماری و راهکار
                                    </span>
                                    <h2 className="mt-2 text-xl font-black text-slate-900 sm:text-2xl dark:text-white">
                                        چگونه آن را طراحی و پیاده‌سازی کردیم
                                    </h2>
                                    <p className="mt-3 text-sm leading-8 text-slate-600 sm:text-base dark:text-slate-300">
                                        {project.solution}
                                    </p>
                                </div>
                            </SpotlightBentoCard>
                        )}

                        <SpotlightBentoCard glowRgba={category.spotlightRgba}>
                            <div className="p-6 text-right sm:p-8">
                                <span className={cn("font-mono text-xs font-bold", category.accentTextClass)}>
                                    03 · نتایج ملموس
                                </span>
                                <h2 className="mt-2 text-xl font-black text-slate-900 sm:text-2xl dark:text-white">
                                    دستاوردهایی که پس از لانچ ثبت شد
                                </h2>
                                <ul className="mt-5 space-y-3.5">
                                    {results.map((item, i) => (
                                        <li
                                            key={`${item}-${i}`}
                                            className="flex items-start gap-3 text-sm leading-7 text-slate-700 sm:text-[15px] dark:text-slate-200"
                                        >
                                            <CheckCircle2 className={cn("mt-1 h-5 w-5 shrink-0", category.accentTextClass)} />
                                            <span>{item}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </SpotlightBentoCard>
                    </div>

                    {/* Sticky Metadata & Tech Sidebar */}
                    <aside className="space-y-6 lg:col-span-4">
                        <div className="sticky top-28 space-y-6">
                            <div className="rounded-3xl border border-slate-200/85 bg-white/88 p-6 backdrop-blur-xl dark:border-white/10 dark:bg-[#0d1226]/82">
                                <h2 className="text-sm font-black text-slate-900 dark:text-white">
                                    شناسنامه پروژه
                                </h2>
                                <dl className="mt-4 divide-y divide-slate-200/70 text-xs dark:divide-white/[0.08]">
                                    <div className="flex items-center justify-between py-3">
                                        <dt className="text-slate-500 dark:text-slate-400">دسته‌بندی</dt>
                                        <dd>
                                            <Link
                                                href={`/portfolio/${encodeURIComponent(category.slug)}`}
                                                className={cn("font-bold hover:underline", category.accentTextClass)}
                                            >
                                                {category.shortLabel}
                                            </Link>
                                        </dd>
                                    </div>
                                    {project.client && (
                                        <div className="flex items-center justify-between py-3">
                                            <dt className="text-slate-500 dark:text-slate-400">کارفرما</dt>
                                            <dd className="font-bold text-slate-900 dark:text-white">{project.client}</dd>
                                        </div>
                                    )}
                                    {project.year && (
                                        <div className="flex items-center justify-between py-3">
                                            <dt className="text-slate-500 dark:text-slate-400">سال اجرا</dt>
                                            <dd className="font-bold text-slate-900 tabular-nums dark:text-white">{project.year}</dd>
                                        </div>
                                    )}
                                    {project.duration && (
                                        <div className="flex items-center justify-between py-3">
                                            <dt className="text-slate-500 dark:text-slate-400">مدت زمان</dt>
                                            <dd className="font-bold text-slate-900 dark:text-white">{project.duration}</dd>
                                        </div>
                                    )}
                                </dl>
                            </div>

                            {project.tags?.length > 0 && (
                                <div className="rounded-3xl border border-slate-200/85 bg-white/88 p-6 backdrop-blur-xl dark:border-white/10 dark:bg-[#0d1226]/82">
                                    <h2 className="text-sm font-black text-slate-900 dark:text-white">
                                        پشته فناوری استفاده‌شده
                                    </h2>
                                    <ul className="mt-4 divide-y divide-slate-200/70 dark:divide-white/[0.08]">
                                        {project.tags.map((tag, idx) => (
                                            <li
                                                key={`${tag}-${idx}`}
                                                dir="ltr"
                                                className="flex items-center justify-between py-2.5 font-mono text-xs font-bold text-slate-700 dark:text-slate-200"
                                            >
                                                <span>{tag}</span>
                                                <span className={cn("h-1.5 w-1.5 rounded-full", category.accentDotClass)} />
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                        </div>
                    </aside>
                </div>
            </section>

            {/* Score Rings */}
            <ShowcaseScoreRings
                title="شاخص‌های کیفی و عملکرد فنی"
                subtitle={`استاندارد ارزیابی‌شده در پروژه‌های ${category.shortLabel} نوژان تک`}
                items={category.scoreRings}
                surfaceGradientClass={category.scoreSurfaceClass}
            />

            {/* Related Projects */}
            {related.length > 0 && (
                <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16" aria-labelledby="related-projects-heading">
                    <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
                        <h2 id="related-projects-heading" className="text-2xl font-black text-slate-900 sm:text-3xl dark:text-white">
                            سایر پروژه‌های مرتبط
                        </h2>
                        <Link
                            href={`/portfolio/${encodeURIComponent(category.slug)}`}
                            className={cn("inline-flex items-center gap-1.5 text-xs font-bold hover:underline", category.accentTextClass)}
                        >
                            <ArrowRight className="h-3.5 w-3.5" />
                            <span>بازگشت به دسته {category.shortLabel}</span>
                        </Link>
                    </div>

                    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                        {related.map((item) => (
                            <SpotlightBentoCard key={item.id} glowRgba={category.spotlightRgba}>
                                <Link
                                    href={getPortfolioDetailHref(item)}
                                    className="block p-4 text-right"
                                >
                                    <PortfolioMockupVisual project={item} layout={category.layout} />
                                    <h3 className="mt-4 text-base font-black text-slate-900 transition-colors group-hover:text-[#08738C] dark:text-white dark:group-hover:text-cyan-300">
                                        {item.title}
                                    </h3>
                                    <p className="mt-1.5 line-clamp-2 text-xs leading-6 text-slate-500 dark:text-slate-400">
                                        {item.summary}
                                    </p>
                                </Link>
                            </SpotlightBentoCard>
                        ))}
                    </div>
                </section>
            )}

            <ThemedCtaBanner
                eyebrow={`الهام‌گرفته از ${project.title}`}
                title="می‌خواهید پروژه بعدی شما با همین کیفیت ساخته شود؟"
                description="برای دریافت مشاوره تخصصی، تخمین زمان اجرا و پیشنهاد معماری مناسب با تیم نوژان تک تماس بگیرید."
                primaryLabel="درخواست پروژه مشابه"
                primaryHref={`/contact?project=${encodeURIComponent(project.slug || project.id)}`}
                secondaryLabel="مشاهده همه نمونه‌کارها"
                secondaryHref="/portfolio"
                gradientBgClass={category.ctaBgClass}
                primaryBtnClass={category.primaryBtnClass}
                accentGlow={category.heroGlowPrimary}
            />
        </article>
    );
}
