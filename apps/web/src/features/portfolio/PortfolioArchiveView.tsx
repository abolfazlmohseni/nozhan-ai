"use client";

import { useState } from "react";
import Link from "next/link";
import {
    ArrowLeft,
    ArrowUpLeft,
    Code2,
    Globe,
    Layers,
    ShoppingBag,
    TrendingUp,
} from "lucide-react";
import { cn } from "@/lib/cn";
import type { PortfolioProjectItem } from "@/features/marketing/data/portfolioAndPricing";
import {
    getCategoryMeta,
    getPortfolioDetailHref,
    getPrimaryCategory,
    type PortfolioCategoryMeta,
} from "./portfolioMeta";
import { PortfolioMockupVisual } from "./PortfolioMockupVisual";
import {
    CapabilityMarquee,
    SpotlightBentoCard,
    ThemedCtaBanner,
} from "./ShowcasePrimitives";

function CategoryGlyph({ slug, className }: { slug: string; className?: string }) {
    switch (slug) {
        case "wordpress":
            return <Globe className={className} />;
        case "custom":
            return <Code2 className={className} />;
        case "shop":
            return <ShoppingBag className={className} />;
        default:
            return <Layers className={className} />;
    }
}

export function PortfolioProjectTile({ project }: { project: PortfolioProjectItem }) {
    const primaryCat = getPrimaryCategory(project);
    const meta = getCategoryMeta(primaryCat);
    const href = getPortfolioDetailHref(project);
    const tags = Array.isArray(project.tags) ? project.tags : [];

    return (
        <SpotlightBentoCard glowRgba={meta.spotlightRgba} className="h-full">
            <article className="flex h-full flex-col justify-between p-5 text-right sm:p-6">
                <div>
                    <Link href={href} className="block focus:outline-none">
                        <PortfolioMockupVisual project={project} layout={meta.layout} />
                    </Link>

                    <div className="mt-5 flex items-center justify-between gap-2 text-xs">
                        <Link
                            href={`/portfolio/${encodeURIComponent(meta.slug)}`}
                            className={cn("font-bold transition hover:underline", meta.accentTextClass)}
                        >
                            {meta.shortLabel}
                        </Link>
                        <div className="flex items-center gap-2 text-[11px] font-medium text-slate-400 tabular-nums dark:text-slate-500">
                            {project.client && <span className="max-w-[140px] truncate">{project.client}</span>}
                            {project.client && project.year && <span aria-hidden="true">·</span>}
                            {project.year && <span>{project.year}</span>}
                        </div>
                    </div>

                    <h3 className="mt-2.5 text-lg font-black text-slate-900 transition-colors group-hover:text-[#08738C] sm:text-xl dark:text-white dark:group-hover:text-cyan-300">
                        <Link href={href}>{project.title}</Link>
                    </h3>

                    <p className="mt-2 line-clamp-2 text-xs leading-7 text-slate-600 sm:text-[13px] dark:text-slate-400">
                        {project.summary}
                    </p>

                    {project.metrics?.length ? (
                        <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-200/70 pt-4 dark:border-white/[0.08]">
                            {project.metrics.slice(0, 3).map((m) => (
                                <div key={m.label}>
                                    <div
                                        dir="ltr"
                                        className={cn("text-right text-sm font-black tabular-nums sm:text-base", meta.accentTextClass)}
                                    >
                                        {m.value}
                                    </div>
                                    <div className="mt-0.5 text-[10px] font-medium text-slate-500 dark:text-slate-400">
                                        {m.label}
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : null}
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-slate-200/70 pt-4 dark:border-white/[0.08]">
                    <Link
                        href={href}
                        className={cn("inline-flex items-center gap-1.5 text-xs font-bold transition hover:gap-2", meta.accentTextClass)}
                    >
                        <span>مشاهده مطالعه موردی</span>
                        <ArrowUpLeft className="h-3.5 w-3.5" />
                    </Link>
                    {tags.length > 0 && (
                        <span dir="ltr" className="truncate font-mono text-[11px] text-slate-400 dark:text-slate-500">
                            {tags.slice(0, 2).join(" · ")}
                        </span>
                    )}
                </div>
            </article>
        </SpotlightBentoCard>
    );
}

export function PortfolioArchiveView({
    projects,
    categories,
}: {
    projects: PortfolioProjectItem[];
    categories: Array<{ meta: PortfolioCategoryMeta; count: number }>;
}) {
    const [activeFilter, setActiveFilter] = useState<string>("all");

    const filtered =
        activeFilter === "all"
            ? projects
            : projects.filter((p) => {
                  const list = p.categories?.length ? p.categories : [getPrimaryCategory(p)];
                  return list.some((c) => c.toLowerCase() === activeFilter.toLowerCase());
              });

    return (
        <div>
            {/* Open Atmospheric Split Hero (NO flat box!) */}
            <section className="relative overflow-x-clip pt-8 pb-12 sm:pt-12 sm:pb-16">
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(to_right,rgba(15,23,42,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(15,23,42,0.035)_1px,transparent_1px)] bg-[size:64px_64px] dark:bg-[linear-gradient(to_right,rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.03)_1px,transparent_1px)]"
                />
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-24 left-1/4 -z-10 h-96 w-96 rounded-full bg-cyan-400/18 blur-3xl dark:bg-cyan-500/14"
                />
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute top-24 right-0 -z-10 h-80 w-80 rounded-full bg-violet-500/16 blur-3xl dark:bg-violet-500/14"
                />

                <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:gap-8">
                    <div className="text-right lg:col-span-6">
                        <nav
                            aria-label="مسیر صفحه"
                            className="mb-5 flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400"
                        >
                            <Link href="/" className="transition hover:text-[#08738C] dark:hover:text-cyan-300">
                                خانه
                            </Link>
                            <span>/</span>
                            <span className="font-bold text-slate-900 dark:text-white">نمونه‌کارها</span>
                        </nav>

                        <h1 className="text-4xl font-black leading-[1.2] tracking-tight text-slate-900 [text-wrap:balance] sm:text-5xl lg:text-[54px] dark:text-white">
                            <span className="block">آثاری که برای</span>
                            <span className="mt-1 block bg-gradient-to-l from-fuchsia-600 via-indigo-500 to-[#08738C] bg-clip-text text-transparent dark:from-fuchsia-400 dark:via-violet-300 dark:to-cyan-300">
                                رشد واقعی ساخته شده‌اند
                            </span>
                        </h1>

                        <p className="mt-5 max-w-xl text-sm leading-8 text-slate-600 sm:text-base dark:text-slate-300">
                            از سایت‌های شرکتی فوق‌سریع وردپرس تا فروشگاه‌های پرتبدیل و سامانه‌های اختصاصی Next.js؛ هر پروژه با هویت بصری منحصربه‌فرد، معماری تمیز و نتیجه تجاری شفاف اجرا شده است.
                        </p>

                        <div className="mt-8 flex flex-wrap items-center gap-3.5">
                            <a
                                href="#showcase-gallery"
                                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-violet-400/95 via-indigo-300 to-cyan-300 px-7 py-3.5 text-sm font-bold text-slate-900 shadow-[0_10px_28px_rgba(34,211,238,0.3)] transition hover:-translate-y-0.5 hover:brightness-105 dark:from-violet-500 dark:via-indigo-400 dark:to-cyan-400 dark:text-slate-950"
                            >
                                <span>مرور نمونه‌کارها</span>
                                <ArrowLeft className="h-4 w-4" />
                            </a>
                            <Link
                                href="/contact?start=1"
                                className="inline-flex items-center gap-2 rounded-xl border border-slate-200/90 bg-white/90 px-6 py-3.5 text-sm font-semibold text-slate-800 shadow-2xs backdrop-blur-md transition hover:-translate-y-0.5 hover:bg-white dark:border-white/15 dark:bg-[#111830]/80 dark:text-slate-100 dark:hover:bg-white/10"
                            >
                                <span>شروع پروژه اختصاصی</span>
                            </Link>
                        </div>
                    </div>

                    {/* Floating Multi-Layer Gallery Stack */}
                    <div className="relative mx-auto w-full max-w-[500px] lg:col-span-6 lg:max-w-none">
                        <div className="relative h-[340px] sm:h-[420px]">
                            <div
                                aria-hidden="true"
                                className="pointer-events-none absolute top-1/2 left-1/2 h-[310px] w-[310px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-sky-400/35 sm:h-[390px] sm:w-[390px] dark:border-cyan-400/20"
                            />

                            {/* Back Right: WordPress */}
                            <Link
                                href="/portfolio/wordpress"
                                className="animate-float-reverse absolute top-2 right-0 w-[62%] overflow-hidden rounded-2xl border border-white/80 bg-white p-1.5 shadow-[0_18px_45px_rgba(15,23,42,0.12)] transition duration-300 hover:z-30 hover:scale-[1.03] dark:border-white/15 dark:bg-[#0d1226]"
                            >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                    src="/images/portfolio-wordpress.jpg"
                                    alt="نمونه‌کار طراحی سایت وردپرس"
                                    className="aspect-[16/10] w-full rounded-xl object-cover"
                                />
                            </Link>

                            {/* Back Left: E-Commerce */}
                            <Link
                                href="/portfolio/shop"
                                className="animate-float-slow absolute bottom-4 left-0 z-10 w-[62%] overflow-hidden rounded-2xl border border-white/80 bg-white p-1.5 shadow-[0_18px_45px_rgba(244,63,94,0.14)] transition duration-300 hover:z-30 hover:scale-[1.03] dark:border-white/15 dark:bg-[#0d1226]"
                            >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                    src="/images/portfolio-shop.jpg"
                                    alt="نمونه‌کار فروشگاه اینترنتی"
                                    className="aspect-[16/10] w-full rounded-xl object-cover"
                                />
                            </Link>

                            {/* Front Center: Custom SaaS */}
                            <Link
                                href="/portfolio/custom"
                                className="absolute top-[24%] left-[16%] z-20 w-[68%] overflow-hidden rounded-2xl border border-indigo-200/80 bg-slate-950 p-1.5 shadow-[0_28px_70px_rgba(30,27,75,0.3)] transition duration-300 hover:scale-[1.03] dark:border-cyan-400/25"
                            >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                    src="/images/portfolio-custom.jpg"
                                    alt="نمونه‌کار کدنویسی اختصاصی و داشبورد"
                                    className="aspect-[16/10] w-full rounded-xl object-cover"
                                />
                            </Link>

                            {/* Floating Impact Metric */}
                            <div className="absolute right-4 bottom-2 z-30 flex items-center gap-2.5 rounded-2xl border border-slate-200/90 bg-white/95 px-4 py-2.5 shadow-[0_14px_34px_rgba(15,23,42,0.12)] backdrop-blur-xl dark:border-white/12 dark:bg-[#0e1428]/95">
                                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-tr from-emerald-500 to-cyan-500 text-white">
                                    <TrendingUp className="h-4 w-4" />
                                </span>
                                <div className="text-right leading-tight">
                                    <p dir="ltr" className="text-sm font-black text-slate-900 tabular-nums dark:text-white">
                                        96 / 100
                                    </p>
                                    <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                                        میانگین امتیاز سرعت
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Full-width stats band below hero split */}
            <section className="mx-auto max-w-6xl px-4 pb-6 sm:px-6">
                <div className="grid grid-cols-2 divide-y divide-slate-200/80 rounded-3xl border border-slate-200/85 bg-white/85 px-4 py-6 shadow-[0_12px_36px_rgba(15,23,42,0.04)] backdrop-blur-xl sm:grid-cols-4 sm:divide-x sm:divide-x-reverse sm:divide-y-0 sm:px-8 dark:border-white/10 dark:bg-[#0c1124]/80 dark:shadow-none">
                    {[
                        { value: "120+", label: "پروژه تحویل‌شده", color: "text-indigo-600 dark:text-indigo-300" },
                        { value: "98%", label: "رضایت مشتریان", color: "text-teal-600 dark:text-teal-300" },
                        { value: "3x", label: "میانگین رشد تبدیل", color: "text-rose-600 dark:text-rose-300" },
                        { value: "96+", label: "امتیاز سرعت موبایل", color: "text-[#08738C] dark:text-cyan-300" },
                    ].map((stat) => (
                        <div key={stat.label} className="px-3 py-3 text-center sm:py-1">
                            <p dir="ltr" className={cn("text-2xl font-black tabular-nums sm:text-3xl", stat.color)}>
                                {stat.value}
                            </p>
                            <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                                {stat.label}
                            </p>
                        </div>
                    ))}
                </div>
            </section>

            {/* Animated Capability Marquee */}
            <CapabilityMarquee
                items={[
                    "طراحی وب‌سایت وردپرس اختصاصی",
                    "توسعه سامانه‌های Next.js و Node.js",
                    "فروشگاه اینترنتی پرتبدیل",
                    "سئوی تکنیکال و بهینه‌سازی سرعت",
                    "طراحی UI/UX مدرن",
                    "پشتیبانی و مقیاس‌پذیری بلندمدت",
                ]}
            />

            {/* 3 Distinct Category Worlds Portal Cards */}
            <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16" aria-labelledby="categories-world-heading">
                <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <p className="text-xs font-bold text-[#08738C] dark:text-cyan-300">
                            سه دنیای تخصصی طراحی
                        </p>
                        <h2
                            id="categories-world-heading"
                            className="mt-2 text-2xl font-black text-slate-900 sm:text-4xl dark:text-white"
                        >
                            وارد صفحه اختصاصی هر دسته شوید
                        </h2>
                    </div>
                    <p className="max-w-md text-xs leading-7 text-slate-500 sm:text-sm dark:text-slate-400">
                        هر دسته‌بندی رنگ، چیدمان، معیارهای سنجش و استاندارد اجرایی مخصوص به خود را دارد.
                    </p>
                </div>

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                    {categories.map(({ meta, count }) => (
                        <SpotlightBentoCard key={meta.slug} glowRgba={meta.spotlightRgba}>
                            <Link
                                href={`/portfolio/${encodeURIComponent(meta.slug)}`}
                                className="flex h-full flex-col justify-between p-5 text-right"
                            >
                                <div>
                                    <div className="relative overflow-hidden rounded-2xl">
                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                        <img
                                            src={meta.heroImage}
                                            alt={meta.label}
                                            className="aspect-[16/10] w-full object-cover transition-transform duration-500 group-hover:scale-105"
                                        />
                                        <div
                                            aria-hidden="true"
                                            className={cn(
                                                "absolute inset-0 bg-gradient-to-t from-slate-950/55 via-transparent to-transparent"
                                            )}
                                        />
                                        <span className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 text-xs font-bold text-white">
                                            <CategoryGlyph slug={meta.slug} className="h-4 w-4" />
                                            <span>{count} پروژه منتخب</span>
                                        </span>
                                    </div>

                                    <h3 className="mt-5 text-xl font-black text-slate-900 dark:text-white">
                                        {meta.label}
                                    </h3>
                                    <p className="mt-2 line-clamp-2 text-xs leading-7 text-slate-600 dark:text-slate-400">
                                        {meta.heroDescription}
                                    </p>
                                </div>

                                <div className="mt-6 flex items-center justify-between border-t border-slate-200/70 pt-4 dark:border-white/[0.08]">
                                    <span className={cn("inline-flex items-center gap-1.5 text-xs font-bold", meta.accentTextClass)}>
                                        <span>ورود به دنیای {meta.shortLabel}</span>
                                        <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-1" />
                                    </span>
                                    <span dir="ltr" className="font-mono text-xs font-bold text-slate-400 tabular-nums">
                                        {meta.metrics[0]?.value}
                                    </span>
                                </div>
                            </Link>
                        </SpotlightBentoCard>
                    ))}
                </div>
            </section>

            {/* Interactive Filterable Gallery */}
            <section
                id="showcase-gallery"
                className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16"
                aria-labelledby="all-portfolio-heading"
            >
                <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <h2
                            id="all-portfolio-heading"
                            className="text-2xl font-black text-slate-900 sm:text-4xl dark:text-white"
                        >
                            گالری کامل نمونه‌کارها
                        </h2>
                        <p className="mt-2 text-xs text-slate-500 sm:text-sm dark:text-slate-400">
                            فیلتر سریع بین دسته‌بندی‌ها یا کلیک روی هر پروژه برای مطالعه کامل موردی
                        </p>
                    </div>

                    <div
                        role="tablist"
                        aria-label="فیلتر نمونه‌کارها"
                        className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200/85 bg-white/85 p-1 backdrop-blur-md dark:border-white/10 dark:bg-white/[0.04]"
                    >
                        <button
                            type="button"
                            role="tab"
                            aria-selected={activeFilter === "all"}
                            onClick={() => setActiveFilter("all")}
                            className={cn(
                                "cursor-pointer whitespace-nowrap rounded-lg px-4 py-2 text-xs font-bold transition",
                                activeFilter === "all"
                                    ? "bg-slate-900 text-white shadow-xs dark:bg-white dark:text-slate-950"
                                    : "text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
                            )}
                        >
                            همه ({projects.length})
                        </button>
                        {categories.map(({ meta, count }) => (
                            <button
                                key={meta.slug}
                                type="button"
                                role="tab"
                                aria-selected={activeFilter === meta.slug}
                                onClick={() => setActiveFilter(meta.slug)}
                                className={cn(
                                    "cursor-pointer whitespace-nowrap rounded-lg px-4 py-2 text-xs font-bold transition",
                                    activeFilter === meta.slug
                                        ? "bg-slate-900 text-white shadow-xs dark:bg-white dark:text-slate-950"
                                        : "text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
                                )}
                            >
                                {meta.shortLabel} ({count})
                            </button>
                        ))}
                    </div>
                </div>

                {filtered.length === 0 ? (
                    <div className="rounded-3xl border border-dashed border-slate-300/80 px-6 py-16 text-center text-sm text-slate-500 dark:border-white/15 dark:text-slate-400">
                        در این دسته‌بندی هنوز نمونه‌کاری منتشر نشده است.
                    </div>
                ) : (
                    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:gap-7">
                        {filtered.map((project, idx) => (
                            <PortfolioProjectTile
                                key={project.id || project.slug || idx}
                                project={project}
                            />
                        ))}
                    </div>
                )}
            </section>

            {/* Glowing CTA Banner */}
            <ThemedCtaBanner
                eyebrow="شروع همکاری با نوژان تک"
                title="پروژه بعدی که به آن افتخار می‌کنیم می‌تواند مال شما باشد"
                description="هدف کسب‌وکارتان را بگویید تا بهترین مسیر فنی (وردپرس، فروشگاهی یا کدنویسی اختصاصی) را با برآورد شفاف زمان و هزینه پیشنهاد بدهیم."
                primaryLabel="درخواست مشاوره رایگان"
                primaryHref="/contact?start=1"
                secondaryLabel="مشاهده خدمات و تعرفه‌ها"
                secondaryHref="/services"
                gradientBgClass="bg-gradient-to-bl from-cyan-50/90 via-white to-indigo-50/85 dark:from-[#0b1f2e]/90 dark:via-[#0d1124]/92 dark:to-[#1a1130]/90"
                primaryBtnClass="bg-gradient-to-l from-violet-400 via-indigo-300 to-cyan-300 text-slate-900 dark:from-violet-500 dark:via-indigo-400 dark:to-cyan-400 dark:text-slate-950"
                accentGlow="rgba(56, 189, 248, 0.25)"
            />
        </div>
    );
}
