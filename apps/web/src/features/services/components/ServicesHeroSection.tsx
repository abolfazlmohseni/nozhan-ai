"use client";

import { useState, type MouseEvent } from "react";
import Link from "next/link";
import { ArrowUpRight, Sparkles, Star, Zap } from "lucide-react";
import { cn } from "@/lib/cn";

export function ServicesHeroSection() {
    const [spotlight, setSpotlight] = useState<{ x: number; y: number; active: boolean }>({
        x: 0,
        y: 0,
        active: false,
    });
    const [activeMetric, setActiveMetric] = useState<string | null>(null);

    const handleMouseMove = (event: MouseEvent<HTMLDivElement>) => {
        const rect = event.currentTarget.getBoundingClientRect();
        setSpotlight({
            x: event.clientX - rect.left,
            y: event.clientY - rect.top,
            active: true,
        });
    };

    return (
        <section
            aria-labelledby="services-hero-heading"
            className="relative mx-auto max-w-6xl px-4 pt-24 pb-14 sm:px-6 sm:pt-28 sm:pb-20"
        >
            <div
                onMouseMove={handleMouseMove}
                onMouseLeave={() => {
                    setSpotlight((prev) => ({ ...prev, active: false }));
                    setActiveMetric(null);
                }}
                className="group relative overflow-hidden rounded-[32px] border border-slate-200/80 bg-gradient-to-br from-sky-50/90 via-white/95 to-purple-100/75 px-6 py-10 shadow-[0_18px_50px_rgba(15,23,42,0.05)] backdrop-blur-2xl transition-all duration-300 dark:border-white/10 dark:bg-gradient-to-br dark:from-[#0a2232]/90 dark:via-[#0d1329]/92 dark:to-[#1d1233]/90 dark:shadow-[0_24px_60px_rgba(0,0,0,0.45)] sm:px-10 sm:py-12 lg:px-12 lg:py-14"
            >
                {/* هاله نوری دنبال‌کننده موس */}
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-px rounded-[32px] transition-opacity duration-300"
                    style={{
                        opacity: spotlight.active ? 1 : 0,
                        background: `radial-gradient(360px circle at ${spotlight.x}px ${spotlight.y}px, rgba(56, 189, 248, 0.16), transparent 70%)`,
                    }}
                />

                <div className="relative z-10 grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-8">
                    {/* ستون راست: محتوا و دکمه‌ها */}
                    <div className="text-right lg:col-span-6">
                        <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/20 bg-cyan-500/10 px-3.5 py-1 text-[11px] font-semibold text-[#08738C] dark:border-cyan-400/25 dark:bg-cyan-500/10 dark:text-cyan-300">
                            <Sparkles className="h-3 w-3 text-cyan-500 dark:text-cyan-400" />
                            <span>خدمات نوژان تک</span>
                        </div>

                        <h1
                            id="services-hero-heading"
                            className="mt-5 text-3xl font-black leading-[1.2] tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:text-[46px]"
                        >
                            از طراحی سایت
                            <span className="mt-1 block bg-gradient-to-l from-indigo-500 via-sky-500 to-cyan-500 bg-clip-text text-transparent dark:from-purple-400 dark:via-indigo-300 dark:to-cyan-300">
                                تا رشد آنلاین
                            </span>
                        </h1>

                        <p className="mt-4 max-w-lg text-xs leading-7 text-slate-600 dark:text-slate-300/90 sm:text-sm">
                            با طراحی سایت وردپرسی شروع کنید، یا با برنامه‌نویسی اختصاصی، سئو و
                            محتوای اینستاگرام قدم بعدی را بردارید.
                        </p>

                        <div className="mt-7 flex flex-wrap items-center justify-start gap-3">
                            <Link
                                href="/#pricing"
                                className="inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-cyan-400 via-sky-400 to-indigo-500 px-5 py-2.5 text-xs font-bold text-slate-950 shadow-[0_8px_24px_rgba(56,189,248,0.28)] transition-all duration-200 hover:-translate-y-0.5 hover:brightness-105 sm:text-sm"
                            >
                                مشاهده پکیج‌ها
                            </Link>

                            <Link
                                href="/#portfolio"
                                className="inline-flex items-center justify-center rounded-xl border border-slate-200/90 bg-white/90 px-5 py-2.5 text-xs font-bold text-slate-800 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:bg-white dark:border-white/12 dark:bg-[#131a33]/90 dark:text-slate-200 dark:hover:border-white/25 dark:hover:bg-[#182140] sm:text-sm"
                            >
                                مشاهده نمونه‌کارها
                            </Link>
                        </div>
                    </div>

                    {/* ستون چپ: پیش‌نمایش مرورگر و بج‌های شاخص شناور */}
                    <div className="relative flex items-center justify-center lg:col-span-6">
                        {/* دایره‌های نقطه‌چین دکوراتیو */}
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute h-64 w-64 rounded-full border border-dashed border-sky-400/25 dark:border-cyan-400/15 sm:h-72 sm:w-72"
                        />
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute -top-2 right-10 grid grid-cols-5 gap-1.5 opacity-45 dark:opacity-35"
                        >
                            {Array.from({ length: 20 }).map((_, idx) => (
                                <span
                                    key={idx}
                                    className="h-1 w-1 rounded-full bg-indigo-400 dark:bg-purple-400"
                                />
                            ))}
                        </div>

                        <div className="relative w-full max-w-[380px] pt-4 pb-6">
                            {/* پنجره مرورگر */}
                            <div
                                dir="ltr"
                                className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white/95 p-4 shadow-[0_16px_38px_rgba(15,23,42,0.08)] transition-transform duration-300 group-hover:scale-[1.015] dark:border-white/12 dark:bg-[#11172f]/95 dark:shadow-[0_20px_45px_rgba(0,0,0,0.45)]"
                            >
                                {/* نوار ابزار پنجره */}
                                <div className="mb-3 flex items-center justify-between">
                                    <div className="flex items-center gap-1.5">
                                        <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                                        <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                                        <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                                    </div>
                                    <div className="rounded-full bg-slate-100 px-4 py-0.5 font-mono text-[10px] text-slate-400 dark:bg-white/[0.05] dark:text-slate-400">
                                        nozhantech.ir
                                    </div>
                                    <div className="w-8" />
                                </div>

                                {/* بنر گرادیانتی داخل صفحه */}
                                <div className="flex items-center justify-between gap-3 rounded-xl bg-gradient-to-r from-cyan-400 via-sky-400 to-indigo-500 p-3.5 shadow-xs">
                                    <div className="space-y-2">
                                        <div className="h-2 w-24 rounded-full bg-white/90" />
                                        <div className="h-1.5 w-16 rounded-full bg-white/70" />
                                        <div className="pt-1">
                                            <span className="inline-block h-4 w-12 rounded-md bg-white/95 shadow-2xs" />
                                        </div>
                                    </div>
                                    <div className="h-12 w-12 shrink-0 rounded-xl bg-white/25 backdrop-blur-xs" />
                                </div>

                                {/* ۳ کارت کوچک پایین پنجره */}
                                <div className="mt-3 grid grid-cols-3 gap-2.5">
                                    <div className="rounded-xl border border-slate-200/70 bg-slate-50/90 p-2.5 dark:border-white/8 dark:bg-white/[0.03]">
                                        <div className="mx-auto h-4 w-4 rounded-full bg-cyan-400" />
                                        <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200 dark:bg-white/10" />
                                        <div className="mt-1.5 h-1.5 w-3/4 rounded-full bg-slate-200 dark:bg-white/10" />
                                    </div>

                                    <div className="rounded-xl border border-slate-200/70 bg-slate-50/90 p-2.5 dark:border-white/8 dark:bg-white/[0.03]">
                                        <div className="mx-auto h-4 w-4 rounded-full bg-purple-500" />
                                        <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200 dark:bg-white/10" />
                                        <div className="mt-1.5 h-1.5 w-3/4 rounded-full bg-slate-200 dark:bg-white/10" />
                                    </div>

                                    <div className="rounded-xl border border-slate-200/70 bg-slate-50/90 p-2.5 dark:border-white/8 dark:bg-white/[0.03]">
                                        <div className="mx-auto h-4 w-4 rounded-full bg-pink-500" />
                                        <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200 dark:bg-white/10" />
                                        <div className="mt-1.5 h-1.5 w-3/4 rounded-full bg-slate-200 dark:bg-white/10" />
                                    </div>
                                </div>
                            </div>

                            {/* بج شناور بالا-چپ: رشد ۳۸۰٪ ترافیک سایت */}
                            <button
                                type="button"
                                onMouseEnter={() => setActiveMetric("traffic")}
                                onClick={() => setActiveMetric("traffic")}
                                className={cn(
                                    "absolute -top-1 -left-2 flex items-center gap-2 rounded-2xl border border-slate-200/80 bg-white/95 px-3 py-2 text-right shadow-[0_10px_25px_rgba(15,23,42,0.08)] backdrop-blur-md transition-all duration-300 hover:-translate-y-1 hover:scale-105 dark:border-white/12 dark:bg-[#141c36]/95 dark:shadow-[0_12px_28px_rgba(0,0,0,0.45)] sm:-left-6",
                                    activeMetric === "traffic" && "ring-2 ring-emerald-400/60"
                                )}
                            >
                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white shadow-xs">
                                    <ArrowUpRight className="h-3.5 w-3.5 stroke-[2.5]" />
                                </span>
                                <span className="text-[11px] font-extrabold text-slate-800 dark:text-slate-100">
                                    رشد ۳۸۰٪ ترافیک سایت
                                </span>
                            </button>

                            {/* بج شناور پایین-چپ: سرعت ۹۸ از ۱۰۰ */}
                            <button
                                type="button"
                                onMouseEnter={() => setActiveMetric("speed")}
                                onClick={() => setActiveMetric("speed")}
                                className={cn(
                                    "absolute bottom-1 -left-1 flex items-center gap-2 rounded-2xl border border-slate-200/80 bg-white/95 px-3 py-2 text-right shadow-[0_10px_25px_rgba(15,23,42,0.08)] backdrop-blur-md transition-all duration-300 hover:-translate-y-1 hover:scale-105 dark:border-white/12 dark:bg-[#141c36]/95 dark:shadow-[0_12px_28px_rgba(0,0,0,0.45)] sm:-left-5",
                                    activeMetric === "speed" && "ring-2 ring-cyan-400/60"
                                )}
                            >
                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cyan-500 text-white shadow-xs">
                                    <Zap className="h-3.5 w-3.5 fill-white" />
                                </span>
                                <span className="text-[11px] font-extrabold text-slate-800 dark:text-slate-100">
                                    سرعت ۹۸ از ۱۰۰
                                </span>
                            </button>

                            {/* بج شناور پایین-راست: +۱۴۰ پروژه موفق */}
                            <button
                                type="button"
                                onMouseEnter={() => setActiveMetric("projects")}
                                onClick={() => setActiveMetric("projects")}
                                className={cn(
                                    "absolute bottom-0 right-4 flex items-center gap-2 rounded-2xl border border-slate-200/80 bg-white/95 px-3 py-2 text-right shadow-[0_10px_25px_rgba(15,23,42,0.08)] backdrop-blur-md transition-all duration-300 hover:-translate-y-1 hover:scale-105 dark:border-white/12 dark:bg-[#141c36]/95 dark:shadow-[0_12px_28px_rgba(0,0,0,0.45)] sm:right-6",
                                    activeMetric === "projects" && "ring-2 ring-purple-400/60"
                                )}
                            >
                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-purple-500 text-white shadow-xs">
                                    <Star className="h-3.5 w-3.5 fill-white" />
                                </span>
                                <span className="text-[11px] font-extrabold text-slate-800 dark:text-slate-100">
                                    +۱۴۰ پروژه موفق
                                </span>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}