"use client";

import { useEffect, useState, type MouseEvent } from "react";
import Link from "next/link";
import { ArrowUpLeft } from "lucide-react";
import { cn } from "@/lib/cn";
import { getPortfolioProjects } from "../api/marketingApi";
import {
    PORTFOLIO_FILTERS,
    PORTFOLIO_PROJECTS,
    type PortfolioFilterKey,
    type PortfolioProjectItem,
} from "../data/portfolioAndPricing";

function ProjectCard({ project }: { project: PortfolioProjectItem }) {
    const [spotlight, setSpotlight] = useState<{ x: number; y: number; active: boolean }>({
        x: 0,
        y: 0,
        active: false,
    });

    const handleMouseMove = (event: MouseEvent<HTMLDivElement>) => {
        const rect = event.currentTarget.getBoundingClientRect();
        setSpotlight({
            x: event.clientX - rect.left,
            y: event.clientY - rect.top,
            active: true,
        });
    };
    const tags = Array.isArray(project.tags) ? project.tags : [];
    return (
        <div
            onMouseMove={handleMouseMove}
            onMouseLeave={() => setSpotlight((prev) => ({ ...prev, active: false }))}
            className="group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-slate-200/85 bg-white/90 p-5 text-right shadow-[0_12px_34px_rgba(15,23,42,0.05)] backdrop-blur-xl transition-all duration-300 hover:-translate-y-1.5 hover:border-slate-300 hover:shadow-[0_20px_44px_rgba(15,23,42,0.09)] sm:p-6 dark:border-white/10 dark:bg-[#0d1226]/85 dark:shadow-none dark:hover:border-white/20"
        >
            <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-px rounded-3xl transition-opacity duration-300"
                style={{
                    opacity: spotlight.active ? 1 : 0,
                    background: `radial-gradient(280px circle at ${spotlight.x}px ${spotlight.y}px, ${project.glowRgba}, transparent 72%)`,
                }}
            />

            <div
                dir="ltr"
                className="relative z-10 overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-100/90 p-3.5 transition-transform duration-300 group-hover:scale-[1.015] sm:p-4 dark:border-white/10 dark:bg-[#131932]/90"
            >
                <div className="mb-3.5 flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-slate-300 dark:bg-white/20" />
                    <span className="h-2 w-2 rounded-full bg-slate-300 dark:bg-white/20" />
                    <span className="h-2 w-2 rounded-full bg-slate-300 dark:bg-white/20" />
                    <div className="ml-2 h-2 w-20 rounded-full bg-slate-200 dark:bg-white/10" />
                </div>

                <div className="grid grid-cols-12 items-center gap-3.5">
                    <div className="col-span-7 space-y-2.5">
                        <div className="h-2.5 w-3/4 rounded-full bg-slate-800/85 dark:bg-white/75" />
                        <div className="h-2 w-1/2 rounded-full bg-slate-400/70 dark:bg-white/35" />
                        <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-white/10" />
                        <div className="h-1.5 w-5/6 rounded-full bg-slate-200 dark:bg-white/10" />
                        <div className="pt-1">
                            <div
                                className={cn(
                                    "h-5 w-16 rounded-md bg-gradient-to-r shadow-xs transition-transform duration-300 group-hover:scale-105",
                                    project.barGradientClass
                                )}
                            />
                        </div>
                    </div>

                    <div
                        className={cn(
                            "col-span-5 flex h-24 items-center justify-center rounded-xl bg-gradient-to-br shadow-inner transition-transform duration-300 group-hover:scale-105 sm:h-28",
                            project.previewGradientClass
                        )}
                    >
                        <div className="h-9 w-9 rounded-full bg-white/25 backdrop-blur-xs" />
                    </div>
                </div>

                <div className="mt-3.5 grid grid-cols-3 gap-2">
                    <div className="h-4 rounded-md bg-slate-200/85 dark:bg-white/[0.07]" />
                    <div className="h-4 rounded-md bg-slate-200/85 dark:bg-white/[0.07]" />
                    <div className="h-4 rounded-md bg-slate-200/85 dark:bg-white/[0.07]" />
                </div>
            </div>

            <div className="relative z-10 mt-5">
                <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-extrabold text-slate-900 sm:text-base dark:text-white">
                        {project.title}
                    </h3>



                    <div dir="ltr" className="flex flex-wrap items-center gap-1.5">
                        {tags.map((tag, idx) => (
                            <span
                                key={`${tag}-${idx}`}
                                className="rounded-md bg-cyan-500/10 px-2 py-0.5 text-[10px] font-semibold text-[#08738C] dark:bg-white/[0.06] dark:text-slate-300"
                            >
                                {tag}
                            </span>
                        ))}
                    </div>
                </div>

                <p className="mt-2 line-clamp-2 text-xs leading-6 text-slate-500 dark:text-slate-400">
                    {project.summary}
                </p>

                <div className="mt-4 flex items-center justify-between">
                    <Link
                        href={`/portfolio/${project.id}`}
                        aria-label={`مشاهده جزئیات ${project.title}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200/90 bg-slate-50 text-[#08738C] transition-all duration-200 hover:border-[#08738C] hover:bg-[#08738C] hover:text-white dark:border-white/10 dark:bg-white/[0.05] dark:text-cyan-400 dark:hover:border-cyan-400 dark:hover:bg-cyan-400 dark:hover:text-slate-950"
                    >
                        <ArrowUpLeft className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-x-0.5 group-hover:-translate-y-0.5" />
                    </Link>

                    <Link
                        href={`/portfolio/${project.id}`}
                        className="text-[11px] font-semibold text-slate-500 transition-colors hover:text-[#08738C] dark:text-slate-400 dark:hover:text-cyan-300"
                    >
                        مشاهده جزئیات
                    </Link>
                </div>
            </div>
        </div>
    );
}

export function PortfolioSection({
    initialProjects,
}: {
    initialProjects?: PortfolioProjectItem[];
}) {
    const [activeFilter, setActiveFilter] = useState<PortfolioFilterKey>("all");
    const [projects, setProjects] = useState<PortfolioProjectItem[]>(
        initialProjects?.length ? initialProjects : PORTFOLIO_PROJECTS
    );
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        let active = true;
        getPortfolioProjects(activeFilter)
            .then((list) => {
                if (active) setProjects(list);
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
        };
    }, [activeFilter]);

    return (
        <section
            id="portfolio"
            aria-labelledby="portfolio-heading"
            className="relative mx-auto max-w-6xl px-4 pt-6 pb-24 sm:px-6 sm:pt-10 sm:pb-32"
        >
            <div className="mx-auto max-w-2xl text-center">
                <div className="inline-flex items-center rounded-full border border-[#08738C]/20 bg-[#08738C]/8 px-4 py-1 text-xs font-semibold text-[#08738C] dark:border-cyan-400/25 dark:bg-cyan-950/40 dark:text-cyan-300">
                    نمونه‌کارها
                </div>
                <h2
                    id="portfolio-heading"
                    className="mt-4 text-3xl font-black leading-tight tracking-tight text-slate-900 sm:text-4xl lg:text-[42px] dark:text-white"
                >
                    پروژه‌هایی که با افتخار ساخته‌ایم
                </h2>
                <p className="mt-3 text-xs font-medium text-slate-500 sm:text-sm dark:text-slate-400">
                    نمونه‌ای از سایت‌هایی که با وردپرس و کدنویسی اختصاصی راه‌اندازی کرده‌ایم
                </p>

                <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
                    {PORTFOLIO_FILTERS.map((filter) => {
                        const isActive = activeFilter === filter.key;
                        return (
                            <button
                                key={filter.key}
                                type="button"
                                onClick={() => {
                                    if (filter.key !== activeFilter) {
                                        setLoading(true);
                                        setActiveFilter(filter.key);
                                    }
                                }}
                                className={cn(
                                    "rounded-full px-4 py-1.5 text-xs font-semibold transition-all duration-200",
                                    isActive
                                        ? "bg-gradient-to-r from-[#08738C] via-indigo-500 to-violet-500 text-white shadow-sm dark:from-indigo-500 dark:to-violet-500 dark:text-white"
                                        : "border border-slate-200/80 bg-white/80 text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:border-white/20 dark:hover:text-white"
                                )}
                            >
                                {filter.label}
                            </button>
                        );
                    })}
                </div>
            </div>

            <div
                className={cn(
                    "mt-10 grid grid-cols-1 gap-6 transition-opacity md:grid-cols-2 lg:gap-7",
                    loading && "opacity-70"
                )}
            >
                {projects.map((project, index) => (
                    <ProjectCard
                        key={project.id || project.slug || `project-${index}`}
                        project={project}
                    />
                ))}
            </div>

            <div className="mt-10 flex justify-center">
                <Link
                    href="/services#plans"
                    className="inline-flex items-center justify-center rounded-xl border border-slate-200/90 bg-white/90 px-6 py-2.5 text-xs font-bold text-slate-800 shadow-2xs backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-[#08738C]/40 hover:text-[#08738C] dark:border-white/12 dark:bg-[#11172f]/90 dark:text-slate-200 dark:hover:border-cyan-400/40 dark:hover:text-cyan-300"
                >
                    مشاهدهٔ خدمات و پلن‌ها
                </Link>
            </div>
        </section>
    );
}
