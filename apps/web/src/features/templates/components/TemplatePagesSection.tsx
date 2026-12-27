"use client";

import { useEffect, useMemo, useState, type MouseEvent } from "react";
import {
    ChevronLeft,
    FileText,
    Home,
    LayoutGrid,
    Mail,
    ShoppingBag,
    ShoppingCart,
    Star,
    User,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { getTemplateReadyPages } from "../api/templatesApi";
import {
    TEMPLATE_PAGES_SECTION_DATA,
    type TemplatePageIconKey,
    type TemplatePagesSectionData,
    type TemplateScreenItem,
} from "../data/templatePagesData";

interface TemplatePagesSectionProps {
    slug?: string;
}

function renderPageIcon(iconKey: TemplatePageIconKey, isActive: boolean) {
    const iconClass = cn(
        "h-4 w-4 transition-colors duration-200",
        isActive
            ? "text-white"
            : "text-teal-700 dark:text-cyan-300"
    );

    switch (iconKey) {
        case "home":
            return <Home className={iconClass} />;
        case "grid":
            return <LayoutGrid className={iconClass} />;
        case "bag":
            return <ShoppingBag className={iconClass} />;
        case "cart":
            return <ShoppingCart className={iconClass} />;
        case "user":
            return <User className={iconClass} />;
        case "file":
            return <FileText className={iconClass} />;
        case "mail":
            return <Mail className={iconClass} />;
    }
}

function InteractivePageMockup({ page }: { page: TemplateScreenItem }) {
    return (
        <div
            dir="ltr"
            className="relative rounded-2xl border border-white/80 bg-white/95 p-3.5 shadow-xl transition-all duration-300 dark:border-white/12 dark:bg-[#11172f]/95 sm:p-5"
        >
            {/* نوار بالای پنجره مرورگر */}
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3 dark:border-white/10">
                <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full bg-slate-200 dark:bg-white/15" />
                    <span className="h-2 w-10 rounded-full bg-slate-200 dark:bg-white/15" />
                    <span className="h-2 w-10 rounded-full bg-slate-200 dark:bg-white/15" />
                    <span className="h-2 w-10 rounded-full bg-slate-200 dark:bg-white/15" />
                </div>
                <span className="h-4 w-12 rounded-md bg-gradient-to-r from-cyan-400 to-indigo-500" />
            </div>

            {/* بدنه داخلی ماکت متناسب با صفحه انتخاب‌شده */}
            {page.layoutVariant === "product" ? (
                <div className="grid grid-cols-12 items-start gap-4">
                    {/* ستون چپ: گالری بزرگ محصول + تصاویر کوچک */}
                    <div className="col-span-6 space-y-2.5">
                        <div
                            className={cn(
                                "flex h-40 items-center justify-center rounded-2xl bg-gradient-to-br p-4 shadow-sm transition-all duration-300 sm:h-44",
                                page.heroGradientClass
                            )}
                        >
                            <div className="h-20 w-24 rounded-2xl bg-white/25 backdrop-blur-xs" />
                        </div>

                        <div className="grid grid-cols-4 gap-2">
                            <div className="h-9 rounded-lg bg-indigo-100/90 dark:bg-indigo-500/25" />
                            <div className="h-9 rounded-lg bg-teal-100/90 dark:bg-teal-500/25" />
                            <div className="h-9 rounded-lg bg-amber-100/90 dark:bg-amber-500/25" />
                            <div className="h-9 rounded-lg bg-purple-100/90 dark:bg-purple-500/25" />
                        </div>
                    </div>

                    {/* ستون راست: جزئیات، امتیاز، انتخاب رنگ و دکمه افزودن به سبد */}
                    <div className="col-span-6 space-y-3 pt-1">
                        <div className="h-2.5 w-24 rounded-full bg-slate-700/80 dark:bg-slate-200/80" />
                        <div className="h-2 w-16 rounded-full bg-slate-300 dark:bg-white/15" />

                        <div className="flex items-center gap-1">
                            {Array.from({ length: 5 }).map((_, idx) => (
                                <Star
                                    key={idx}
                                    className="h-3.5 w-3.5 fill-amber-400 text-amber-400"
                                />
                            ))}
                        </div>

                        <div className="h-3 w-20 rounded-full bg-gradient-to-r from-indigo-400 to-purple-500" />

                        <div className="flex items-center gap-2 pt-1">
                            <span className="h-5 w-5 rounded-full bg-slate-200 dark:bg-white/15" />
                            <span className="h-5 w-5 rounded-full bg-slate-200 dark:bg-white/15" />
                            <span className="h-5 w-5 rounded-full border-2 border-indigo-500 bg-indigo-100 dark:bg-indigo-500/25" />
                            <span className="h-5 w-5 rounded-full bg-slate-200 dark:bg-white/15" />
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                            <span className="h-8 w-8 rounded-xl bg-slate-200/80 dark:bg-white/10" />
                            <span className="h-8 flex-1 rounded-xl bg-gradient-to-r from-cyan-400 via-sky-400 to-indigo-500 shadow-xs" />
                        </div>

                        <div className="space-y-1.5 pt-2">
                            <div className="h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-white/10" />
                            <div className="h-1.5 w-4/5 rounded-full bg-slate-200/80 dark:bg-white/10" />
                            <div className="h-1.5 w-3/5 rounded-full bg-slate-200/80 dark:bg-white/10" />
                        </div>
                    </div>
                </div>
            ) : (
                <div className="space-y-3">
                    <div
                        className={cn(
                            "flex h-28 items-center justify-between rounded-2xl bg-gradient-to-r p-4 transition-all duration-300 sm:h-32",
                            page.heroGradientClass
                        )}
                    >
                        <div className="space-y-2">
                            <div className="h-2.5 w-28 rounded-full bg-white/90" />
                            <div className="h-2 w-16 rounded-full bg-white/65" />
                            <div className="mt-2 h-6 w-20 rounded-lg bg-white/90" />
                        </div>
                        <div className="h-16 w-20 rounded-xl bg-white/25 backdrop-blur-xs" />
                    </div>

                    <div className="grid grid-cols-3 gap-2.5">
                        <div className="rounded-xl border border-slate-100 bg-slate-50/90 p-2.5 dark:border-white/10 dark:bg-white/[0.04]">
                            <div className="h-12 rounded-lg bg-gradient-to-br from-cyan-300 to-indigo-400" />
                            <div className="mt-2 h-1.5 w-12 rounded-full bg-slate-200 dark:bg-white/15" />
                        </div>
                        <div className="rounded-xl border border-slate-100 bg-slate-50/90 p-2.5 dark:border-white/10 dark:bg-white/[0.04]">
                            <div className="h-12 rounded-lg bg-gradient-to-br from-purple-300 to-pink-400" />
                            <div className="mt-2 h-1.5 w-14 rounded-full bg-slate-200 dark:bg-white/15" />
                        </div>
                        <div className="rounded-xl border border-slate-100 bg-slate-50/90 p-2.5 dark:border-white/10 dark:bg-white/[0.04]">
                            <div className="h-12 rounded-lg bg-gradient-to-br from-emerald-300 to-teal-400" />
                            <div className="mt-2 h-1.5 w-10 rounded-full bg-slate-200 dark:bg-white/15" />
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export function TemplatePagesSection({ slug = "arta" }: TemplatePagesSectionProps) {
    const [sectionData, setSectionData] = useState<TemplatePagesSectionData>(
        TEMPLATE_PAGES_SECTION_DATA
    );
    const [selectedId, setSelectedId] = useState<string>(
        TEMPLATE_PAGES_SECTION_DATA.defaultSelectedId
    );
    const [spotlight, setSpotlight] = useState<{
        x: number;
        y: number;
        active: boolean;
    }>({ x: 0, y: 0, active: false });

    useEffect(() => {
        let mounted = true;
        getTemplateReadyPages(slug).then((remote) => {
            if (!mounted) return;
            setSectionData(remote);
            if (remote.defaultSelectedId) {
                setSelectedId(remote.defaultSelectedId);
            }
        });
        return () => {
            mounted = false;
        };
    }, [slug]);

    const activePage = useMemo(() => {
        return (
            sectionData.pages.find((item) => item.id === selectedId) ??
            sectionData.pages[0]
        );
    }, [sectionData.pages, selectedId]);

    const handlePreviewMouseMove = (e: MouseEvent<HTMLDivElement>) => {
        const rect = e.currentTarget.getBoundingClientRect();
        setSpotlight({
            x: e.clientX - rect.left,
            y: e.clientY - rect.top,
            active: true,
        });
    };

    return (
        <section
            aria-labelledby="template-pages-heading"
            className="relative mx-auto max-w-6xl px-4 pt-6 pb-24 sm:px-6 sm:pt-10 sm:pb-32"
        >
            {/* هدر بخش */}
            <div className="text-right">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/20 bg-cyan-500/10 px-4 py-1 text-xs font-semibold text-[#08738C] dark:border-cyan-400/25 dark:bg-cyan-500/10 dark:text-cyan-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
                    <span>{sectionData.badge}</span>
                </div>

                <h2
                    id="template-pages-heading"
                    className="mt-4 text-3xl font-black leading-tight tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:text-[42px]"
                >
                    {sectionData.heading}
                </h2>

                <p className="mt-2.5 text-xs font-medium text-slate-500 dark:text-slate-400 sm:text-sm">
                    {sectionData.subtitle}
                </p>
            </div>

            {/* بدنه دو ستونه: پیش‌نمایش در چپ، لیست صفحات در راست (در RTL) */}
            <div className="mt-10 grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-8">
                {/* ستون راست: فهرست صفحات قالب */}
                <div className="space-y-3 lg:col-span-5">
                    {sectionData.pages.map((page) => {
                        const isActive = page.id === activePage.id;
                        return (
                            <button
                                key={page.id}
                                type="button"
                                onClick={() => setSelectedId(page.id)}
                                className={cn(
                                    "group flex w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 text-right transition-all duration-200",
                                    isActive
                                        ? "border-indigo-400/80 bg-gradient-to-l from-indigo-50/90 via-white to-sky-50/80 shadow-[0_10px_28px_rgba(99,102,241,0.14)] dark:border-indigo-400/50 dark:bg-gradient-to-l dark:from-[#1d1940]/95 dark:via-[#12172f]/95 dark:to-[#0c2338]/95 dark:shadow-[0_12px_32px_rgba(79,70,229,0.22)]"
                                        : "border-slate-200/85 bg-white/85 hover:-translate-x-1 hover:border-slate-300 hover:bg-white dark:border-white/10 dark:bg-[#0d1226]/80 dark:hover:border-white/20 dark:hover:bg-[#121833]"
                                )}
                            >
                                {/* دایره فلش سمت چپ کارت */}
                                <span
                                    className={cn(
                                        "flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-all duration-200",
                                        isActive
                                            ? "bg-indigo-600 text-white shadow-xs dark:bg-indigo-500"
                                            : "bg-slate-100 text-slate-400 group-hover:bg-slate-200/80 group-hover:text-slate-700 dark:bg-white/[0.06] dark:text-slate-400 dark:group-hover:bg-white/10 dark:group-hover:text-white"
                                    )}
                                >
                                    <ChevronLeft className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-x-0.5" />
                                </span>

                                {/* عنوان و زیرعنوان صفحه */}
                                <div className="flex-1 text-right">
                                    <div
                                        className={cn(
                                            "text-sm font-extrabold transition-colors",
                                            isActive
                                                ? "text-slate-950 dark:text-white"
                                                : "text-slate-800 dark:text-slate-200"
                                        )}
                                    >
                                        {page.title}
                                    </div>
                                    <div className="mt-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                        {page.subtitle}
                                    </div>
                                </div>

                                {/* آیکون صفحه در سمت راست کارت */}
                                <span
                                    className={cn(
                                        "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-all duration-200",
                                        isActive
                                            ? "bg-gradient-to-br from-cyan-400 via-sky-500 to-indigo-600 shadow-sm"
                                            : "bg-teal-500/10 group-hover:scale-105 dark:bg-cyan-500/10"
                                    )}
                                >
                                    {renderPageIcon(page.iconKey, isActive)}
                                </span>
                            </button>
                        );
                    })}

                    {/* یادداشت خط‌چین پایین لیست */}
                    <div className="rounded-2xl border border-dashed border-slate-300/90 bg-slate-50/70 px-4 py-3 text-center text-xs font-medium text-slate-500 dark:border-white/15 dark:bg-white/[0.02] dark:text-slate-400">
                        {sectionData.extraPagesNote}
                    </div>
                </div>

                {/* ستون چپ: قاب پیش‌نمایش و نشانگرهای توضیحی */}
                <div className="lg:col-span-7">
                    {/* بج شمارنده بالای قاب */}
                    <div className="mb-3 flex justify-start">
                        <span className="inline-flex items-center rounded-xl border border-slate-200/85 bg-white/90 px-3.5 py-1.5 text-xs font-extrabold text-indigo-700 shadow-2xs backdrop-blur-md dark:border-white/12 dark:bg-[#0d1226]/90 dark:text-indigo-300">
                            {sectionData.counterBadge}
                        </span>
                    </div>

                    <div
                        onMouseMove={handlePreviewMouseMove}
                        onMouseLeave={() =>
                            setSpotlight((prev) => ({ ...prev, active: false }))
                        }
                        className="relative rounded-[32px] border border-slate-200/80 bg-gradient-to-br from-cyan-100/80 via-sky-50/80 to-purple-100/85 p-5 shadow-[0_20px_50px_rgba(15,23,42,0.06)] backdrop-blur-xl transition-all duration-300 dark:border-white/10 dark:bg-gradient-to-br dark:from-[#092b3d]/95 dark:via-[#121836]/95 dark:to-[#2a154d]/95 dark:shadow-[0_24px_60px_rgba(0,0,0,0.5)] sm:p-8"
                    >
                        {/* هاله نوری دنبال‌کننده موس */}
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute -inset-px rounded-[32px] transition-opacity duration-300"
                            style={{
                                opacity: spotlight.active ? 1 : 0,
                                background: `radial-gradient(320px circle at ${spotlight.x}px ${spotlight.y}px, rgba(99, 102, 241, 0.2), transparent 72%)`,
                            }}
                        />

                        <div className="relative z-10 my-3">
                            {/* نقاط و برچسب‌های راهنمای روی ماکت */}
                            {activePage.callouts.map((callout) => (
                                <div
                                    key={callout.id}
                                    className={cn(
                                        "pointer-events-none z-20 hidden items-center gap-2 rounded-xl border border-slate-200/90 bg-white/95 px-3 py-1.5 text-[11px] font-bold text-slate-800 shadow-md backdrop-blur-md transition-all duration-300 dark:border-white/15 dark:bg-[#141c36]/95 dark:text-slate-100 sm:absolute sm:flex",
                                        callout.positionClass
                                    )}
                                >
                                    <span
                                        className="h-2 w-2 shrink-0 animate-pulse rounded-full"
                                        style={{ backgroundColor: callout.accentColor }}
                                    />
                                    <span>{callout.label}</span>
                                </div>
                            ))}

                            <InteractivePageMockup page={activePage} />
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}