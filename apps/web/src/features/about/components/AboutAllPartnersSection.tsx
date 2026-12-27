"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Sparkles } from "lucide-react";
import { cn } from "@/lib/cn";
import { getAboutAllPartnersData } from "../api/aboutApi";
import {
    ABOUT_ALL_PARTNERS_SECTION_DATA,
    type AboutAllPartnersSectionData,
    type AboutLogoTrackKey,
    type AboutPartnerLogoItem,
} from "../data/aboutAllPartnersData";

interface AboutAllPartnersSectionProps {
    initialData?: AboutAllPartnersSectionData;
}

export function AboutAllPartnersSection({
    initialData = ABOUT_ALL_PARTNERS_SECTION_DATA,
}: AboutAllPartnersSectionProps) {
    const [data, setData] = useState<AboutAllPartnersSectionData>(initialData);
    const [highlightedTrack, setHighlightedTrack] =
        useState<AboutLogoTrackKey | null>(null);
    const [selectedLogo, setSelectedLogo] =
        useState<AboutPartnerLogoItem | null>(null);

    useEffect(() => {
        let mounted = true;
        getAboutAllPartnersData().then((remote) => {
            if (mounted && remote) {
                setData(remote);
            }
        });
        return () => {
            mounted = false;
        };
    }, []);

    const handleToggleTrack = (track: AboutLogoTrackKey) => {
        setHighlightedTrack((prev) => (prev === track ? null : track));
    };

    return (
        <section
            aria-labelledby="about-all-partners-heading"
            className="relative mx-auto max-w-6xl px-4 pt-6 pb-24 sm:px-6 sm:pt-10 sm:pb-32"
        >
            {/* هدر سکشن */}
            <div className="mx-auto max-w-2xl text-center">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/20 bg-cyan-500/10 px-4 py-1 text-xs font-bold text-[#08738C] dark:border-cyan-400/25 dark:bg-cyan-500/10 dark:text-cyan-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
                    <span>{data.badge}</span>
                </div>

                <h2
                    id="about-all-partners-heading"
                    className="mt-4 text-3xl font-black leading-tight tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:text-[42px]"
                >
                    {data.heading}
                </h2>

                <p className="mt-2.5 text-xs font-medium text-slate-500 dark:text-slate-400 sm:text-sm">
                    {data.subtitle}
                </p>

                {/* راهنمای رنگی دسته‌ها با قابلیت کلیک/هاور برای هایلایت همان حوزه */}
                <div className="mt-5 flex flex-wrap items-center justify-center gap-4 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                    {data.legendItems.map((legend) => {
                        const isSelected = highlightedTrack === legend.key;
                        return (
                            <button
                                key={legend.key}
                                type="button"
                                onClick={() => handleToggleTrack(legend.key)}
                                onMouseEnter={() => setHighlightedTrack(legend.key)}
                                onMouseLeave={() => {
                                    if (!isSelected) setHighlightedTrack(null);
                                }}
                                className={cn(
                                    "group inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 transition-all duration-200",
                                    isSelected
                                        ? "bg-slate-900/5 ring-1 ring-cyan-400/60 dark:bg-white/10 dark:ring-cyan-400/50"
                                        : "opacity-85 hover:opacity-100"
                                )}
                            >
                                <span
                                    className={cn(
                                        "h-2 w-2 rounded-full transition-transform duration-200 group-hover:scale-125",
                                        legend.dotClass
                                    )}
                                />
                                <span>{legend.label}</span>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* کانتینر شیشه‌ای گرید ۱۸تایی همکاران */}
            <div className="relative mt-10 overflow-hidden rounded-[32px] border border-slate-200/85 bg-white/80 p-5 shadow-[0_20px_60px_rgba(15,23,42,0.06)] backdrop-blur-2xl dark:border-white/10 dark:bg-[#0b1024]/85 dark:shadow-[0_24px_70px_rgba(0,0,0,0.5)] sm:p-7">
                {/* هاله‌های نوری محیطی */}
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-cyan-400/12 blur-3xl dark:bg-cyan-400/10"
                />
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-purple-500/12 blur-3xl dark:bg-purple-600/15"
                />

                <div className="relative z-10 grid grid-cols-1 gap-3.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
                    {data.logos.map((logo) => {
                        const isDimmed =
                            highlightedTrack !== null && logo.track !== highlightedTrack;
                        const isFocused =
                            highlightedTrack === logo.track || selectedLogo?.id === logo.id;

                        return (
                            <div
                                key={logo.id}
                                onClick={() =>
                                    setSelectedLogo((prev) =>
                                        prev?.id === logo.id ? null : logo
                                    )
                                }
                                className={cn(
                                    "group relative flex cursor-pointer items-center justify-end gap-3 rounded-2xl border border-slate-200/85 bg-white/95 px-3.5 py-3 shadow-[0_8px_22px_rgba(15,23,42,0.04)] backdrop-blur-xl transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_14px_30px_rgba(15,23,42,0.09)] dark:border-white/10 dark:bg-[#10162f]/90 dark:shadow-[0_12px_28px_rgba(0,0,0,0.38)] dark:hover:shadow-[0_16px_36px_rgba(0,0,0,0.58)]",
                                    logo.hoverRingClass,
                                    isDimmed && "scale-[0.98] opacity-35",
                                    isFocused &&
                                    "border-cyan-400/75 ring-2 ring-cyan-400/40 dark:border-cyan-400/50"
                                )}
                            >
                                <span className="truncate text-xs font-extrabold text-slate-800 transition-colors duration-200 group-hover:text-indigo-700 dark:text-slate-100 dark:group-hover:text-cyan-300">
                                    {logo.name}
                                </span>

                                <span
                                    className={cn(
                                        "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-xs font-black text-white shadow-xs transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3",
                                        logo.avatarGradientClass
                                    )}
                                >
                                    {logo.initial}
                                </span>
                            </div>
                        );
                    })}
                </div>

                {/* نمایش جزئیات همکاری انتخاب‌شده در صورت کلیک */}
                {selectedLogo && (
                    <div className="relative z-10 mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cyan-400/35 bg-cyan-500/[0.06] px-4 py-3 text-right backdrop-blur-md dark:border-cyan-400/25 dark:bg-cyan-400/[0.07]">
                        <div className="flex items-center gap-3">
                            <span
                                className={cn(
                                    "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-xs font-black text-white",
                                    selectedLogo.avatarGradientClass
                                )}
                            >
                                {selectedLogo.initial}
                            </span>
                            <div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-xs font-black text-slate-900 dark:text-white">
                                        {selectedLogo.name}
                                    </span>
                                    <span className="rounded-full bg-indigo-500/12 px-2.5 py-0.5 text-[10px] font-bold text-indigo-700 dark:bg-cyan-400/15 dark:text-cyan-300">
                                        {selectedLogo.trackLabel}
                                    </span>
                                </div>
                                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                                    {selectedLogo.summary}
                                </p>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={() => setSelectedLogo(null)}
                            className="cursor-pointer rounded-xl border border-slate-200/80 bg-white/80 px-3 py-1.5 text-[11px] font-bold text-slate-600 transition hover:bg-white dark:border-white/10 dark:bg-white/[0.05] dark:text-slate-300"
                        >
                            بستن
                        </button>
                    </div>
                )}
            </div>

            {/* ردیف پایین: دکمه CTA و بج +۸۲۰ همکار دیگر */}
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
                <span className="inline-flex items-center gap-1.5 rounded-2xl border border-cyan-500/25 bg-cyan-500/10 px-4 py-3 text-xs font-extrabold text-[#08738C] transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-400/50 dark:border-cyan-400/25 dark:bg-[#0d1c2e]/90 dark:text-cyan-300">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>{data.morePartnersBadge}</span>
                </span>

                <Link
                    href={data.ctaHref}
                    className="group inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400 via-sky-400 to-indigo-500 px-6 py-3.5 text-xs font-extrabold text-slate-950 shadow-[0_12px_30px_rgba(56,189,248,0.3)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_16px_38px_rgba(56,189,248,0.42)] hover:brightness-105 sm:text-sm"
                >
                    <span>{data.ctaLabel}</span>
                    <ArrowLeft className="h-4 w-4 stroke-[2.5] transition-transform duration-200 group-hover:-translate-x-1" />
                </Link>
            </div>
        </section>
    );
}