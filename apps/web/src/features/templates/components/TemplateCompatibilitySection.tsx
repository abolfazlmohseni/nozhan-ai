"use client";

import { useEffect, useState, type MouseEvent } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/cn";
import { getTemplateCompatibility } from "../api/templatesApi";
import {
    TEMPLATE_COMPATIBILITY_DATA,
    type TemplateCompatibilitySectionData,
} from "../data/templateCompatibilityData";

interface TemplateCompatibilitySectionProps {
    slug?: string;
}

export function TemplateCompatibilitySection({
    slug = "arta",
}: TemplateCompatibilitySectionProps) {
    const [data, setData] = useState<TemplateCompatibilitySectionData>(
        TEMPLATE_COMPATIBILITY_DATA
    );
    const [certSpotlight, setCertSpotlight] = useState<{
        x: number;
        y: number;
        active: boolean;
    }>({ x: 0, y: 0, active: false });

    useEffect(() => {
        let mounted = true;
        getTemplateCompatibility(slug).then((remote) => {
            if (mounted && remote) {
                setData(remote);
            }
        });
        return () => {
            mounted = false;
        };
    }, [slug]);

    const handleCertMouseMove = (e: MouseEvent<HTMLDivElement>) => {
        const rect = e.currentTarget.getBoundingClientRect();
        setCertSpotlight({
            x: e.clientX - rect.left,
            y: e.clientY - rect.top,
            active: true,
        });
    };

    return (
        <section
            aria-labelledby="template-compatibility-heading"
            className="relative mx-auto max-w-6xl px-4 pt-6 pb-24 sm:px-6 sm:pt-10 sm:pb-32"
        >
            {/* هدر بخش */}
            <div className="text-right">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/20 bg-cyan-500/10 px-4 py-1 text-xs font-semibold text-[#08738C] dark:border-cyan-400/25 dark:bg-cyan-500/10 dark:text-cyan-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
                    <span>{data.badge}</span>
                </div>

                <h2
                    id="template-compatibility-heading"
                    className="mt-4 text-3xl font-black leading-tight tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:text-[42px]"
                >
                    {data.heading}
                </h2>

                <p className="mt-2.5 text-xs font-medium text-slate-500 dark:text-slate-400 sm:text-sm">
                    {data.subtitle}
                </p>
            </div>

            {/* بدنه دو ستونه: کارت گواهی در چپ، جدول سازگاری در راست (در RTL) */}
            <div className="mt-10 grid grid-cols-1 items-start gap-7 lg:grid-cols-12 lg:gap-8">
                {/* ستون راست: جدول ابزارها و نسخه‌های تست‌شده */}
                <div className="overflow-hidden rounded-3xl border border-slate-200/85 bg-white/90 shadow-[0_18px_46px_rgba(15,23,42,0.05)] backdrop-blur-xl dark:border-white/10 dark:bg-[#0d1226]/90 dark:shadow-[0_22px_55px_rgba(0,0,0,0.45)] lg:col-span-8">
                    <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-right">
                            <thead>
                                <tr className="border-b border-slate-200/80 bg-indigo-50/70 text-xs font-bold text-slate-600 dark:border-white/10 dark:bg-[#171c3a]/90 dark:text-slate-300">
                                    <th className="px-5 py-3.5">مورد</th>
                                    <th className="px-4 py-3.5 text-center">نسخهٔ تست‌شده</th>
                                    <th className="px-5 py-3.5 text-center">وضعیت</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
                                {data.rows.map((row) => (
                                    <tr
                                        key={row.id}
                                        className="group transition-colors duration-200 hover:bg-sky-50/60 dark:hover:bg-white/[0.03]"
                                    >
                                        <td className="px-5 py-3.5 text-xs font-extrabold text-slate-900 transition-transform duration-200 group-hover:-translate-x-0.5 dark:text-white sm:text-sm">
                                            {row.toolName}
                                        </td>

                                        <td className="px-4 py-3.5 text-center">
                                            <span className="inline-flex items-center justify-center rounded-lg border border-slate-200/80 bg-slate-100/85 px-3 py-1 text-[11px] font-bold text-slate-700 transition-colors duration-200 group-hover:border-indigo-300/70 dark:border-white/10 dark:bg-[#141b34] dark:text-slate-300 dark:group-hover:border-indigo-400/40">
                                                {row.testedVersion}
                                            </span>
                                        </td>

                                        <td className="px-5 py-3.5 text-center">
                                            <span
                                                className={cn(
                                                    "inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[11px] font-extrabold transition-transform duration-200 group-hover:scale-105",
                                                    row.isCompatible
                                                        ? "border-emerald-500/25 bg-emerald-500/12 text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-500/15 dark:text-emerald-300"
                                                        : "border-amber-500/25 bg-amber-500/12 text-amber-700 dark:text-amber-300"
                                                )}
                                            >
                                                <Check className="h-3 w-3 stroke-[3]" />
                                                <span>{row.statusLabel}</span>
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* ستون چپ: کارت گواهی تست سازگاری */}
                <div className="lg:col-span-4">
                    <div
                        onMouseMove={handleCertMouseMove}
                        onMouseLeave={() =>
                            setCertSpotlight((prev) => ({ ...prev, active: false }))
                        }
                        className="group relative overflow-hidden rounded-[30px] border border-slate-200/85 bg-gradient-to-b from-white via-sky-50/60 to-purple-100/70 p-6 text-center shadow-[0_20px_50px_rgba(15,23,42,0.06)] backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 dark:border-white/10 dark:bg-gradient-to-b dark:from-[#101631]/95 dark:via-[#141736]/95 dark:to-[#221442]/95 dark:shadow-[0_24px_60px_rgba(0,0,0,0.5)]"
                    >
                        {/* هاله نوری دنبال‌کننده موس */}
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute -inset-px rounded-[30px] transition-opacity duration-300"
                            style={{
                                opacity: certSpotlight.active ? 1 : 0,
                                background: `radial-gradient(260px circle at ${certSpotlight.x}px ${certSpotlight.y}px, rgba(56, 189, 248, 0.2), transparent 72%)`,
                            }}
                        />

                        {/* حلقه دایره‌ای گرادیانتی ۱۰۰٪ سازگاری */}
                        <div className="relative z-10 mx-auto mt-2 flex h-32 w-32 items-center justify-center rounded-full bg-gradient-to-tr from-indigo-500 via-sky-400 to-cyan-300 p-[6px] shadow-[0_12px_30px_rgba(99,102,241,0.22)] transition-transform duration-300 group-hover:scale-105">
                            <div className="flex h-full w-full flex-col items-center justify-center rounded-full bg-white/95 dark:bg-[#0d1226]/95">
                                <span className="bg-gradient-to-r from-indigo-600 via-sky-500 to-cyan-500 bg-clip-text font-mono text-2xl font-black text-transparent dark:from-indigo-300 dark:via-sky-300 dark:to-cyan-300">
                                    {data.certificate.percentageText}
                                </span>
                                <span className="mt-0.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                                    {data.certificate.percentageLabel}
                                </span>
                            </div>
                        </div>

                        <h3 className="relative z-10 mt-5 text-lg font-black text-slate-900 dark:text-white">
                            {data.certificate.title}
                        </h3>

                        <p className="relative z-10 mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                            {data.certificate.lastTestLabel}
                        </p>

                        <div className="relative z-10 my-5 border-t border-slate-200/80 dark:border-white/10" />

                        <div className="relative z-10 text-right">
                            <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400">
                                {data.certificate.platformsTitle}
                            </span>

                            <div className="mt-3 grid grid-cols-3 gap-2">
                                {data.certificate.platforms.map((platform) => (
                                    <div
                                        key={platform.id}
                                        className="flex items-center justify-center gap-1 rounded-xl border border-slate-200/80 bg-white/90 px-2 py-2 text-[11px] font-extrabold text-slate-800 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-400/50 dark:border-white/10 dark:bg-[#141c36]/90 dark:text-slate-200 dark:hover:border-emerald-400/40"
                                    >
                                        <span dir="ltr" className="font-mono">
                                            {platform.label}
                                        </span>
                                        <Check className="h-3 w-3 shrink-0 stroke-[3] text-emerald-500 dark:text-emerald-400" />
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}