import Link from "next/link";
import {
    ArrowLeft,
    CheckCircle2,
    Code2,
    Globe,
    ShoppingBag,
    TrendingUp,
    XCircle,
} from "lucide-react";
import { cn } from "@/lib/cn";
import type { PortfolioProjectItem } from "@/features/marketing/data/portfolioAndPricing";
import {
    getPortfolioDetailHref,
    type PortfolioCategoryMeta,
} from "./portfolioMeta";
import { PortfolioMockupVisual } from "./PortfolioMockupVisual";
import {
    CapabilityMarquee,
    ShowcaseFaqAccordion,
    ShowcaseScoreRings,
    SpotlightBentoCard,
    ThemedCtaBanner,
} from "./ShowcasePrimitives";

function HeroCategoryIcon({ slug }: { slug: string }) {
    if (slug === "custom") return <Code2 className="h-4 w-4" />;
    if (slug === "shop") return <ShoppingBag className="h-4 w-4" />;
    return <Globe className="h-4 w-4" />;
}

export function PortfolioCategoryView({
    category,
    projects,
    allCategories,
}: {
    category: PortfolioCategoryMeta;
    projects: PortfolioProjectItem[];
    allCategories: Array<{ meta: PortfolioCategoryMeta; count: number }>;
}) {
    const isCustom = category.layout === "custom";
    const isShop = category.layout === "shop";

    return (
        <div>
            {/* Open Category-Flavored Split Hero (NO flat box!) */}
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
                    className="pointer-events-none absolute -top-24 left-12 -z-10 h-96 w-96 rounded-full blur-3xl"
                    style={{ background: category.heroGlowPrimary }}
                />
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute top-28 right-0 -z-10 h-80 w-80 rounded-full blur-3xl"
                    style={{ background: category.heroGlowSecondary }}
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
                            <Link href="/portfolio" className="transition hover:text-slate-900 dark:hover:text-white">
                                نمونه‌کارها
                            </Link>
                            <span>/</span>
                            <span className={cn("font-bold", category.accentTextClass)}>
                                {category.shortLabel}
                            </span>
                        </nav>

                        <p className={cn("inline-flex items-center gap-2 text-xs font-bold", category.accentTextClass)}>
                            <HeroCategoryIcon slug={category.slug} />
                            <span>{category.eyebrow}</span>
                        </p>

                        <h1 className="mt-4 text-4xl font-black leading-[1.2] tracking-tight text-slate-900 [text-wrap:balance] sm:text-5xl lg:text-[52px] dark:text-white">
                            <span className="block">{category.heroTitleLine1}</span>
                            <span
                                className={cn(
                                    "mt-1 block bg-gradient-to-l bg-clip-text text-transparent",
                                    category.titleGradientClass
                                )}
                            >
                                {category.heroTitleHighlight}
                            </span>
                        </h1>

                        <p className="mt-5 max-w-xl text-sm leading-8 text-slate-600 sm:text-base dark:text-slate-300">
                            {category.heroDescription}
                        </p>

                        <div className="mt-8 flex flex-wrap items-center gap-3.5">
                            <Link
                                href={`/contact?service=${encodeURIComponent(category.slug)}`}
                                className={cn(
                                    "inline-flex items-center gap-2 rounded-xl px-7 py-3.5 text-sm font-bold transition hover:-translate-y-0.5 hover:brightness-105",
                                    category.primaryBtnClass
                                )}
                            >
                                <span>مشاوره پروژه {category.shortLabel}</span>
                                <ArrowLeft className="h-4 w-4" />
                            </Link>
                            <a
                                href="#category-projects"
                                className="inline-flex items-center gap-2 rounded-xl border border-slate-200/90 bg-white/90 px-6 py-3.5 text-sm font-semibold text-slate-800 shadow-2xs backdrop-blur-md transition hover:-translate-y-0.5 hover:bg-white dark:border-white/15 dark:bg-[#111830]/80 dark:text-slate-100 dark:hover:bg-white/10"
                            >
                                <span>مشاهده پروژه‌ها</span>
                            </a>
                        </div>
                    </div>

                    {/* Floating Visual Showcase Centerpiece */}
                    <div className="relative lg:col-span-6">
                        <div
                            aria-hidden="true"
                            className={cn(
                                "pointer-events-none absolute -inset-6 rounded-[40px] border border-dashed opacity-50",
                                category.accentBorderClass
                            )}
                        />
                        <div className="relative overflow-hidden rounded-[28px] border border-white/80 bg-white/80 p-2.5 shadow-[0_28px_70px_rgba(15,23,42,0.14)] backdrop-blur-2xl dark:border-white/12 dark:bg-[#0d1226]/85 dark:shadow-[0_30px_80px_rgba(0,0,0,0.5)]">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                                src={category.heroImage}
                                alt={category.heroTitle}
                                className="aspect-[16/10] w-full rounded-[20px] object-cover"
                            />
                        </div>

                        {/* Floating Metric Card 1 */}
                        <div className="animate-float-slow absolute -top-5 -left-2 flex items-center gap-2.5 rounded-2xl border border-slate-200/90 bg-white/95 px-4 py-2.5 shadow-[0_14px_34px_rgba(15,23,42,0.12)] backdrop-blur-xl sm:-left-6 dark:border-white/15 dark:bg-[#0e1428]/95">
                            <span className={cn("flex h-8 w-8 items-center justify-center rounded-xl", category.accentBgClass, category.accentTextClass)}>
                                <TrendingUp className="h-4 w-4" />
                            </span>
                            <div className="text-right leading-tight">
                                <p dir="ltr" className={cn("text-sm font-black tabular-nums", category.accentTextClass)}>
                                    {category.metrics[0]?.value}
                                </p>
                                <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                                    {category.metrics[0]?.label}
                                </p>
                            </div>
                        </div>

                        {/* Floating Metric Card 2 */}
                        <div className="animate-float-reverse absolute -right-2 -bottom-5 rounded-2xl border border-slate-200/90 bg-white/95 px-4 py-2.5 text-right shadow-[0_14px_34px_rgba(15,23,42,0.12)] backdrop-blur-xl sm:-right-6 dark:border-white/15 dark:bg-[#0e1428]/95">
                            <p dir={/[\u0600-\u06FF]/.test(category.metrics[1]?.value ?? "") ? "rtl" : "ltr"} className="text-sm font-black text-slate-900 tabular-nums dark:text-white">
                                {category.metrics[1]?.value}
                            </p>
                            <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                                {category.metrics[1]?.label}
                            </p>
                        </div>
                    </div>
                </div>
            </section>

            {/* Full-Width Metrics Row below Hero Split */}
            <section className="mx-auto max-w-6xl px-4 pb-6 sm:px-6">
                <div className="grid grid-cols-2 divide-y divide-slate-200/80 rounded-3xl border border-slate-200/85 bg-white/85 px-4 py-6 shadow-[0_12px_36px_rgba(15,23,42,0.04)] backdrop-blur-xl sm:grid-cols-4 sm:divide-x sm:divide-x-reverse sm:divide-y-0 sm:px-8 dark:border-white/10 dark:bg-[#0c1124]/80 dark:shadow-none">
                    {category.metrics.map((m) => (
                        <div key={m.label} className="px-3 py-3 text-center sm:py-1">
                            <p dir={/[\u0600-\u06FF]/.test(m.value) ? "rtl" : "ltr"} className={cn("text-2xl font-black tabular-nums sm:text-3xl", category.accentTextClass)}>
                                {m.value}
                            </p>
                            <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                                {m.label}
                            </p>
                        </div>
                    ))}
                </div>
            </section>

            {/* Category-flavored capability marquee */}
            <CapabilityMarquee
                items={category.marqueeItems}
                accentClass={category.accentTextClass}
                dotClass={category.accentDotClass}
            />

            {/* Category Switcher + Projects Showcase */}
            <section id="category-projects" className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
                <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <p className={cn("text-xs font-bold", category.accentTextClass)}>
                            پروژه‌های اجراشده
                        </p>
                        <h2 className="mt-2 text-2xl font-black text-slate-900 sm:text-4xl dark:text-white">
                            نمونه‌کارهای {category.label}
                        </h2>
                    </div>

                    <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200/85 bg-white/85 p-1 backdrop-blur-md dark:border-white/10 dark:bg-white/[0.04]">
                        <Link
                            href="/portfolio"
                            className="whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold text-slate-600 transition hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
                        >
                            همه
                        </Link>
                        {allCategories.map(({ meta }) => {
                            const active = meta.slug === category.slug;
                            return (
                                <Link
                                    key={meta.slug}
                                    href={`/portfolio/${encodeURIComponent(meta.slug)}`}
                                    className={cn(
                                        "whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-bold transition",
                                        active
                                            ? "bg-slate-900 text-white shadow-xs dark:bg-white dark:text-slate-950"
                                            : "text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
                                    )}
                                >
                                    {meta.shortLabel}
                                </Link>
                            );
                        })}
                    </div>
                </div>

                {projects.length === 0 ? (
                    <div className="rounded-3xl border border-dashed border-slate-300/80 px-6 py-16 text-center dark:border-white/15">
                        <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                            در حال حاضر نمونه‌کاری در این دسته‌بندی ثبت نشده است.
                        </p>
                        <Link
                            href="/portfolio"
                            className={cn("mt-4 inline-flex items-center gap-1.5 text-xs font-bold hover:underline", category.accentTextClass)}
                        >
                            <span>مشاهده همه نمونه‌کارها</span>
                            <ArrowLeft className="h-3.5 w-3.5" />
                        </Link>
                    </div>
                ) : isCustom ? (
                    /* Alternating Split Engineering Showcase for Custom */
                    <div className="space-y-8">
                        {projects.map((project, idx) => {
                            const href = getPortfolioDetailHref(project);
                            const reversed = idx % 2 === 1;
                            return (
                                <SpotlightBentoCard key={project.id} glowRgba={category.spotlightRgba}>
                                    <article className="grid grid-cols-1 items-center gap-8 p-6 sm:p-8 lg:grid-cols-12">
                                        <div className={cn("lg:col-span-6", reversed && "lg:order-2")}>
                                            <Link href={href} className="block">
                                                <PortfolioMockupVisual project={project} layout="custom" size="hero" />
                                            </Link>
                                        </div>
                                        <div className={cn("text-right lg:col-span-6", reversed && "lg:order-1")}>
                                            <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                                                <span>{project.client || "پروژه اختصاصی"}</span>
                                                {project.year && (
                                                    <>
                                                        <span aria-hidden="true">·</span>
                                                        <span className="tabular-nums">{project.year}</span>
                                                    </>
                                                )}
                                                {project.duration && (
                                                    <>
                                                        <span aria-hidden="true">·</span>
                                                        <span>{project.duration}</span>
                                                    </>
                                                )}
                                            </div>
                                            <h3 className="mt-3 text-2xl font-black text-slate-900 sm:text-3xl dark:text-white">
                                                <Link href={href} className="transition hover:text-indigo-600 dark:hover:text-cyan-300">
                                                    {project.title}
                                                </Link>
                                            </h3>
                                            <p className="mt-3 text-sm leading-8 text-slate-600 dark:text-slate-300">
                                                {project.description || project.summary}
                                            </p>
                                            {project.metrics?.length ? (
                                                <div className="mt-6 grid grid-cols-3 gap-3 border-t border-slate-200/70 pt-5 dark:border-white/[0.08]">
                                                    {project.metrics.slice(0, 3).map((m) => (
                                                        <div key={m.label}>
                                                            <div dir="ltr" className={cn("text-right text-lg font-black tabular-nums", category.accentTextClass)}>
                                                                {m.value}
                                                            </div>
                                                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                                                {m.label}
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            ) : null}
                                            <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
                                                <Link
                                                    href={href}
                                                    className={cn("inline-flex items-center gap-2 text-xs font-bold transition hover:gap-2.5 sm:text-sm", category.accentTextClass)}
                                                >
                                                    <span>مطالعه معماری و جزئیات فنی</span>
                                                    <ArrowLeft className="h-4 w-4" />
                                                </Link>
                                                <span dir="ltr" className="font-mono text-[11px] text-slate-400">
                                                    {(project.tags ?? []).slice(0, 3).join(" · ")}
                                                </span>
                                            </div>
                                        </div>
                                    </article>
                                </SpotlightBentoCard>
                            );
                        })}
                    </div>
                ) : (
                    /* Rich Storefront / Editorial Grid */
                    <div className="grid grid-cols-1 gap-7 md:grid-cols-2">
                        {projects.map((project) => {
                            const href = getPortfolioDetailHref(project);
                            return (
                                <SpotlightBentoCard key={project.id} glowRgba={category.spotlightRgba}>
                                    <article className="flex h-full flex-col justify-between p-5 text-right sm:p-6">
                                        <div>
                                            <Link href={href} className="block">
                                                <PortfolioMockupVisual project={project} layout={category.layout} />
                                            </Link>
                                            <div className="mt-5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                                                <span className={cn("font-bold", category.accentTextClass)}>
                                                    {project.client || category.shortLabel}
                                                </span>
                                                <span className="tabular-nums">{project.duration || project.year}</span>
                                            </div>
                                            <h3 className="mt-2 text-xl font-black text-slate-900 sm:text-2xl dark:text-white">
                                                <Link href={href}>{project.title}</Link>
                                            </h3>
                                            <p className="mt-2.5 text-sm leading-7 text-slate-600 dark:text-slate-300">
                                                {project.description || project.summary}
                                            </p>
                                            {project.metrics?.length ? (
                                                <div className="mt-5 grid grid-cols-3 gap-3 border-t border-slate-200/70 pt-4 dark:border-white/[0.08]">
                                                    {project.metrics.slice(0, 3).map((m) => (
                                                        <div key={m.label}>
                                                            <div dir="ltr" className={cn("text-right text-lg font-black tabular-nums", category.accentTextClass)}>
                                                                {m.value}
                                                            </div>
                                                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                                                {m.label}
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            ) : null}
                                        </div>
                                        <div className="mt-6 flex items-center justify-between border-t border-slate-200/70 pt-4 dark:border-white/[0.08]">
                                            <Link
                                                href={href}
                                                className={cn("inline-flex items-center gap-1.5 text-xs font-bold transition hover:gap-2", category.accentTextClass)}
                                            >
                                                <span>{isShop ? "بررسی نتایج فروش و جزئیات" : "مشاهده مطالعه موردی"}</span>
                                                <ArrowLeft className="h-3.5 w-3.5" />
                                            </Link>
                                            <span dir="ltr" className="font-mono text-[11px] text-slate-400">
                                                {(project.tags ?? []).slice(0, 2).join(" · ")}
                                            </span>
                                        </div>
                                    </article>
                                </SpotlightBentoCard>
                            );
                        })}
                    </div>
                )}
            </section>

            {/* Category Highlights Bento */}
            <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
                <div className="mb-10 max-w-2xl">
                    <p className={cn("text-xs font-bold", category.accentTextClass)}>
                        چرا نوژان تک؟
                    </p>
                    <h2 className="mt-2 text-2xl font-black text-slate-900 sm:text-3xl dark:text-white">
                        استاندارد طراحی ما در پروژه‌های {category.shortLabel}
                    </h2>
                </div>
                <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                    {category.highlights.map((h, i) => (
                        <SpotlightBentoCard key={h.title} glowRgba={category.spotlightRgba}>
                            <div className="flex h-full flex-col justify-between p-6 text-right">
                                <div>
                                    <span className={cn("font-mono text-2xl font-black tabular-nums opacity-70", category.accentTextClass)}>
                                        0{i + 1}
                                    </span>
                                    <h3 className="mt-4 text-lg font-black text-slate-900 dark:text-white">
                                        {h.title}
                                    </h3>
                                    <p className="mt-2.5 text-sm leading-7 text-slate-600 dark:text-slate-300">
                                        {h.description}
                                    </p>
                                </div>
                            </div>
                        </SpotlightBentoCard>
                    ))}
                </div>
            </section>

            {/* Animated Score Rings */}
            <ShowcaseScoreRings
                title={`میانگین عملکرد پروژه‌های ${category.shortLabel}`}
                subtitle="کیفیت قابل اندازه‌گیری در سرعت، سئو، امنیت و تجربه کاربری موبایل"
                items={category.scoreRings}
                surfaceGradientClass={category.scoreSurfaceClass}
            />

            {/* 4-Step Workflow */}
            <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
                <div className="mb-10 text-center">
                    <h2 className="text-2xl font-black text-slate-900 sm:text-3xl dark:text-white">
                        مسیر اجرا از ایده تا تحویل نهایی
                    </h2>
                    <p className="mt-2 text-xs text-slate-500 sm:text-sm dark:text-slate-400">
                        فرآیند شفاف، مرحله‌به‌مرحله و قابل پیگیری در پنل مشتریان
                    </p>
                </div>
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                    {category.workflow.map((w) => (
                        <SpotlightBentoCard key={w.step} glowRgba={category.spotlightRgba}>
                            <div className="p-6 text-right">
                                <span className={cn("text-3xl font-black tabular-nums", category.accentTextClass)}>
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

            {/* Before/After Comparison */}
            <section className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
                <div className="mb-8 text-center">
                    <h2 className="text-2xl font-black text-slate-900 sm:text-3xl dark:text-white">
                        تفاوت اجرای استاندارد با روش‌های معمولی
                    </h2>
                </div>
                <div className="overflow-hidden rounded-3xl border border-slate-200/85 bg-white/88 backdrop-blur-xl dark:border-white/10 dark:bg-[#0d1226]/82">
                    <div className="grid grid-cols-12 border-b border-slate-200/80 bg-slate-50/90 px-5 py-3.5 text-xs font-bold text-slate-600 sm:px-6 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300">
                        <div className="col-span-4">معیار</div>
                        <div className="col-span-4 text-rose-600 dark:text-rose-300">روش رایج</div>
                        <div className={cn("col-span-4", category.accentTextClass)}>استاندارد نوژان تک</div>
                    </div>
                    <div className="divide-y divide-slate-200/70 dark:divide-white/[0.07]">
                        {category.comparison.map((row) => (
                            <div key={row.feature} className="grid grid-cols-12 items-center gap-2 px-5 py-4 text-xs sm:px-6 sm:text-sm">
                                <div className="col-span-4 font-bold text-slate-900 dark:text-white">
                                    {row.feature}
                                </div>
                                <div className="col-span-4 flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                                    <XCircle className="h-4 w-4 shrink-0 text-rose-400" />
                                    <span>{row.standard}</span>
                                </div>
                                <div className="col-span-4 flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100">
                                    <CheckCircle2 className={cn("h-4 w-4 shrink-0", category.accentTextClass)} />
                                    <span>{row.nozhan}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Category FAQ */}
            <ShowcaseFaqAccordion
                title={`سوالات متداول درباره ${category.shortLabel}`}
                subtitle="پاسخ روشن به رایج‌ترین پرسش‌های قبل از شروع همکاری"
                items={category.faqs}
                accentClass={category.accentTextClass}
            />

            {/* Category-Themed CTA */}
            <ThemedCtaBanner
                eyebrow={category.label}
                title={`آماده ساخت یک پروژه ${category.shortLabel} بی‌رقیب هستید؟`}
                description="برای دریافت مشاوره تخصصی، بررسی ایده و برآورد دقیق زمان و هزینه با تیم نوژان تک در ارتباط باشید."
                primaryLabel="شروع مشاوره رایگان"
                primaryHref={`/contact?service=${encodeURIComponent(category.slug)}`}
                secondaryLabel="مرور همه دسته‌بندی‌ها"
                secondaryHref="/portfolio"
                gradientBgClass={category.ctaBgClass}
                primaryBtnClass={category.primaryBtnClass}
                accentGlow={category.heroGlowPrimary}
            />
        </div>
    );
}
