"use client";

import { useEffect, useState, type MouseEvent } from "react";
import Link from "next/link";
import {
    ArrowLeft,
    ChevronLeft,
    Code2,
    Layers,
    Search,
    ShieldCheck,
    ShoppingCart,
    TrendingUp,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { getAboutPartnersData } from "../api/aboutApi";
import {
    ABOUT_PARTNERS_SECTION_DATA,
    type AboutPartnerCategoryKey,
    type AboutPartnerProjectCard,
    type AboutPartnersSectionData,
} from "../data/aboutPartnersData";

interface AboutPartnersSectionProps {
    initialData?: AboutPartnersSectionData;
}

function renderCategoryIcon(key: AboutPartnerCategoryKey) {
    switch (key) {
        case "wordpress":
            return <Layers className="h-4 w-4 stroke-[2.2]" />;
        case "custom-nextjs":
            return <Code2 className="h-4 w-4 stroke-[2.2]" />;
        case "seo-growth":
            return <Search className="h-4 w-4 stroke-[2.2]" />;
        case "ecommerce":
            return <ShoppingCart className="h-4 w-4 stroke-[2.2]" />;
        case "instagram":
            return <Search className="h-4 w-4 stroke-[2.2]" />;
        case "security-support":
            return <ShieldCheck className="h-4 w-4 stroke-[2.2]" />;
    }
}

export function AboutPartnersSection({
    initialData = ABOUT_PARTNERS_SECTION_DATA,
}: AboutPartnersSectionProps) {
    const [data, setData] = useState<AboutPartnersSectionData>(initialData);
    const [selectedKey, setSelectedKey] = useState<AboutPartnerCategoryKey>(
        initialData.defaultCategoryKey
    );
    const [activeProject, setActiveProject] =
        useState<AboutPartnerProjectCard | null>(null);
    const [cardTilts, setCardTilts] = useState<
        Record<string, { rx: number; ry: number; x: number; y: number; active: boolean }>
    >({});

    useEffect(() => {
        let mounted = true;
        getAboutPartnersData().then((remote) => {
            if (mounted && remote) {
                setData(remote);
            }
        });
        return () => {
            mounted = false;
        };
    }, []);

    const currentCategory =
        data.categories.find((c) => c.key === selectedKey) ?? data.categories[0];

    const handleSelectCategory = (key: AboutPartnerCategoryKey) => {
        setSelectedKey(key);
        setActiveProject(null);
    };

    const handleCardMouseMove = (
        e: MouseEvent<HTMLDivElement>,
        cardId: string
    ) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const nx = (x / rect.width - 0.5) * 2;
        const ny = (y / rect.height - 0.5) * 2;

        setCardTilts((prev) => ({
            ...prev,
            [cardId]: {
                rx: -ny * 6,
                ry: nx * 6,
                x,
                y,
                active: true,
            },
        }));
    };

    const handleCardMouseLeave = (cardId: string) => {
        setCardTilts((prev) => ({
            ...prev,
            [cardId]: {
                ...(prev[cardId] ?? { rx: 0, ry: 0, x: 0, y: 0 }),
                rx: 0,
                ry: 0,
                active: false,
            },
        }));
    };

    return (
        <section
            aria-labelledby="about-partners-heading"
            className="relative mx-auto max-w-6xl px-4 pt-6 pb-24 sm:px-6 sm:pt-10 sm:pb-32"
        >
            {/* هدر سکشن */}
            <div className="mx-auto max-w-2xl text-center">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/20 bg-cyan-500/10 px-4 py-1 text-xs font-bold text-[#08738C] dark:border-cyan-400/25 dark:bg-cyan-500/10 dark:text-cyan-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
                    <span>{data.badge}</span>
                </div>

                <h2
                    id="about-partners-heading"
                    className="mt-4 text-3xl font-black leading-tight tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:text-[42px]"
                >
                    {data.heading}
                </h2>

                <p className="mt-2.5 text-xs font-medium text-slate-500 dark:text-slate-400 sm:text-sm">
                    {data.subtitle}
                </p>
            </div>

            {/* بدنه اصلی داخل کانتینر شیشه‌ای بزرگ */}
            <div className="relative mt-12 overflow-hidden rounded-[32px] border border-slate-200/85 bg-white/80 p-5 shadow-[0_20px_60px_rgba(15,23,42,0.06)] backdrop-blur-2xl dark:border-white/10 dark:bg-[#0b1024]/85 dark:shadow-[0_24px_70px_rgba(0,0,0,0.5)] sm:p-7">
                {/* هاله محیطی ملایم داخل باکس */}
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-20 -right-20 h-72 w-72 rounded-full bg-cyan-400/12 blur-3xl dark:bg-cyan-400/10"
                />
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-purple-500/12 blur-3xl dark:bg-purple-600/15"
                />

                <div className="relative z-10 grid grid-cols-1 gap-7 lg:grid-cols-12 lg:gap-8">
                    {/* ستون چپ: عنوان دسته، دکمه همه پروژه‌ها و گرید ۶تایی کارت‌ها */}
                    <div className="order-2 lg:order-1 lg:col-span-8">
                        <div className="flex flex-wrap items-center justify-between gap-4">
                            <Link
                                href={currentCategory.allProjectsHref}
                                className="group inline-flex items-center gap-1.5 rounded-full border border-slate-200/90 bg-white/90 px-4 py-2 text-xs font-bold text-slate-700 shadow-2xs transition-all duration-200 hover:-translate-x-0.5 hover:border-cyan-400/60 hover:text-cyan-700 dark:border-white/12 dark:bg-[#121833]/90 dark:text-slate-200 dark:hover:border-cyan-400/40 dark:hover:text-cyan-300"
                            >
                                <ChevronLeft className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-x-0.5" />
                                <span>{currentCategory.allProjectsLabel}</span>
                            </Link>

                            <div className="text-right">
                                <h3 className="text-xl font-black text-slate-900 dark:text-white sm:text-2xl">
                                    {currentCategory.title}
                                </h3>
                                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                                    {currentCategory.countLabel} فعال در این دسته
                                </p>
                            </div>
                        </div>

                        {/* گرید ۶تایی پروژه‌ها */}
                        <div
                            key={currentCategory.key}
                            className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3"
                            style={{ perspective: "900px" }}
                        >
                            {currentCategory.projects.map((project, idx) => {
                                const tilt = cardTilts[project.id] ?? {
                                    rx: 0,
                                    ry: 0,
                                    x: 0,
                                    y: 0,
                                    active: false,
                                };
                                const isSelected = activeProject?.id === project.id;

                                return (
                                    <div
                                        key={project.id}
                                        onMouseMove={(e) => handleCardMouseMove(e, project.id)}
                                        onMouseLeave={() => handleCardMouseLeave(project.id)}
                                        onClick={() =>
                                            setActiveProject((prev) =>
                                                prev?.id === project.id ? null : project
                                            )
                                        }
                                        style={{
                                            transform: `translate3d(0, ${tilt.active ? "-4px" : "0px"}, 0) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
                                            animationDelay: `${idx * 35}ms`,
                                        }}
                                        className={cn(
                                            "group relative flex min-h-[188px] cursor-pointer flex-col justify-between overflow-hidden rounded-[24px] border border-slate-200/85 bg-white/95 p-4 text-right shadow-[0_10px_28px_rgba(15,23,42,0.05)] backdrop-blur-xl transition-[transform,box-shadow,border-color] duration-200 ease-out will-change-transform hover:border-cyan-400/60 hover:shadow-[0_18px_38px_rgba(15,23,42,0.1)] dark:border-white/10 dark:bg-[#10162f]/90 dark:shadow-[0_14px_34px_rgba(0,0,0,0.42)] dark:hover:border-cyan-400/35 dark:hover:shadow-[0_18px_42px_rgba(0,0,0,0.6)]",
                                            isSelected &&
                                            "ring-2 ring-cyan-400/80 dark:ring-cyan-400/60"
                                        )}
                                    >
                                        {/* هاله نوری دنبال‌کننده موس روی کارت */}
                                        <div
                                            aria-hidden="true"
                                            className="pointer-events-none absolute -inset-px rounded-[24px] transition-opacity duration-200"
                                            style={{
                                                opacity: tilt.active ? 1 : 0,
                                                background: `radial-gradient(170px circle at ${tilt.x}px ${tilt.y}px, rgba(${project.glowRgb}, 0.16), transparent 72%)`,
                                            }}
                                        />

                                        {/* ردیف بالا: فلش جهت‌نما در چپ و آواتار حرف در راست */}
                                        <div className="relative z-10 flex items-start justify-between">
                                            <Link
                                                href={project.href}
                                                onClick={(e: MouseEvent<HTMLAnchorElement>) => e.stopPropagation()}
                                                aria-label={`مشاهده جزئیات ${project.name}`}
                                                className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-200/80 bg-slate-100/80 text-slate-500 transition-all duration-200 group-hover:border-cyan-400/60 group-hover:bg-cyan-400/15 group-hover:text-cyan-600 dark:border-white/10 dark:bg-white/[0.05] dark:text-slate-400 dark:group-hover:text-cyan-300"
                                            >
                                                <ArrowLeft className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-x-0.5" />
                                            </Link>

                                            <span
                                                className={cn(
                                                    "flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br text-sm font-black text-white shadow-sm transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3",
                                                    project.avatarBgClass
                                                )}
                                            >
                                                {project.initial}
                                            </span>
                                        </div>

                                        {/* عنوان، زیرعنوان دسته‌بندی و بج نتیجه */}
                                        <div className="relative z-10 mt-3 flex flex-col items-end">
                                            <h4 className="text-sm font-black text-slate-900 transition-colors duration-200 group-hover:text-indigo-700 dark:text-white dark:group-hover:text-cyan-300">
                                                {project.name}
                                            </h4>
                                            <span className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                                {project.categoryLabel}
                                            </span>

                                            <span className="mt-3 inline-flex items-center gap-1 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-[10px] font-bold text-emerald-700 transition-all duration-200 group-hover:scale-[1.03] group-hover:border-emerald-400/40 dark:border-emerald-400/25 dark:bg-emerald-500/10 dark:text-emerald-300">
                                                <TrendingUp className="h-3 w-3 shrink-0" />
                                                <span>{project.metricBadge}</span>
                                            </span>
                                        </div>

                                        {/* خط رنگی پایین کارت که در هاور کامل می‌شود */}
                                        <div
                                            aria-hidden="true"
                                            className={cn(
                                                "absolute right-4 bottom-0 left-4 h-[2.5px] origin-right scale-x-35 rounded-full bg-gradient-to-l transition-transform duration-300 group-hover:scale-x-100",
                                                project.accentBarClass
                                            )}
                                        />
                                    </div>
                                );
                            })}
                        </div>

                        {/* باکس خلاصه همکاری انتخاب‌شده (در صورت کلیک روی یکی از کارت‌ها) */}
                        {activeProject && (
                            <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-cyan-400/35 bg-cyan-500/[0.06] px-4 py-3.5 text-right backdrop-blur-md transition-all duration-200 dark:border-cyan-400/25 dark:bg-cyan-400/[0.07]">
                                <div className="flex items-center gap-3">
                                    <span
                                        className={cn(
                                            "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-xs font-black text-white",
                                            activeProject.avatarBgClass
                                        )}
                                    >
                                        {activeProject.initial}
                                    </span>
                                    <div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="text-xs font-black text-slate-900 dark:text-white">
                                                {activeProject.name}
                                            </span>
                                            <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                                                {activeProject.metricBadge}
                                            </span>
                                        </div>
                                        <p className="mt-1 text-xs leading-6 text-slate-600 dark:text-slate-300">
                                            {activeProject.summary}
                                        </p>
                                    </div>
                                </div>

                                <Link
                                    href={activeProject.href}
                                    className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3.5 py-2 text-[11px] font-bold text-white transition hover:bg-indigo-600 dark:bg-white dark:text-slate-950 dark:hover:bg-cyan-300"
                                >
                                    <span>مشاهده مسیر</span>
                                    <ArrowLeft className="h-3.5 w-3.5" />
                                </Link>
                            </div>
                        )}
                    </div>

                    {/* ستون راست: لیست دسته‌بندی همکاری‌ها */}
                    <div className="order-1 lg:order-2 lg:col-span-4">
                        <div className="mb-3 text-right text-xs font-bold text-slate-500 dark:text-slate-400">
                            {data.sidebarTitle}
                        </div>

                        <div className="flex flex-col gap-2.5">
                            {data.categories.map((category) => {
                                const isActive = category.key === currentCategory.key;

                                return (
                                    <button
                                        key={category.key}
                                        type="button"
                                        onClick={() => handleSelectCategory(category.key)}
                                        className={cn(
                                            "group relative flex w-full cursor-pointer items-center justify-between overflow-hidden rounded-2xl px-4 py-3.5 text-right transition-all duration-200",
                                            isActive
                                                ? "bg-gradient-to-l from-indigo-500 via-sky-500 to-cyan-400 text-white shadow-[0_12px_30px_rgba(56,189,248,0.28)] dark:from-indigo-500 dark:via-purple-500 dark:to-cyan-400 dark:shadow-[0_14px_34px_rgba(99,102,241,0.35)]"
                                                : "border border-slate-200/80 bg-white/85 text-slate-800 hover:-translate-x-1 hover:border-cyan-400/50 hover:bg-white dark:border-white/10 dark:bg-[#111731]/80 dark:text-slate-200 dark:hover:border-cyan-400/35 dark:hover:bg-[#171f42]"
                                        )}
                                    >
                                        {/* بج تعداد پروژه در سمت چپ دکمه */}
                                        <span
                                            className={cn(
                                                "rounded-full px-2.5 py-1 text-[11px] font-bold transition-colors duration-200",
                                                isActive
                                                    ? "bg-white/22 text-white backdrop-blur-xs"
                                                    : "bg-slate-100 text-slate-600 group-hover:bg-cyan-500/10 group-hover:text-cyan-700 dark:bg-white/[0.06] dark:text-slate-400 dark:group-hover:text-cyan-300"
                                            )}
                                        >
                                            {category.countLabel}
                                        </span>

                                        {/* عنوان دسته و آیکون در سمت راست دکمه */}
                                        <div className="flex items-center gap-3">
                                            <span
                                                className={cn(
                                                    "text-xs font-extrabold sm:text-sm",
                                                    isActive
                                                        ? "text-white"
                                                        : "text-slate-800 dark:text-slate-100"
                                                )}
                                            >
                                                {category.title}
                                            </span>

                                            <span
                                                className={cn(
                                                    "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105",
                                                    isActive
                                                        ? "bg-white/20 text-white backdrop-blur-xs"
                                                        : category.iconBgClass
                                                )}
                                            >
                                                {renderCategoryIcon(category.key)}
                                            </span>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}