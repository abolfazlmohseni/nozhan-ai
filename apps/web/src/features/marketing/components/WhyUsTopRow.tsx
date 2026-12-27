"use client";

import { useState } from "react";
import { Shield, Zap } from "lucide-react";
import { cn } from "@/lib/cn";
import type { WhyUsConfigData } from "../api/marketingApi";

const DEFAULT_SECURITY_BADGES = [
    { id: "ssl", label: "SSL", hint: "رمزنگاری کامل ارتباطات" },
    { id: "waf", label: "WAF", hint: "فایروال اپلیکیشن تحت وب" },
    { id: "backup", label: "Backup", hint: "نسخه پشتیبان خودکار و ایمن" },
    { id: "2fa", label: "2FA", hint: "احراز هویت دومرحله‌ای" },
];

const DEFAULT_SPEED_BARS = [
    18, 22, 20, 28, 34, 42, 38, 48, 56, 52, 66, 76, 86, 96, 100,
];

export function WhyUsTopRow({ config }: { config?: WhyUsConfigData }) {
    const securityBadges = config?.securityBadges?.length
        ? config.securityBadges
        : DEFAULT_SECURITY_BADGES;
    const speedBars = config?.speedBars?.length ? config.speedBars : DEFAULT_SPEED_BARS;
    const speedScoreLabel = config?.speedScoreLabel ?? "۱۰۰/۱۰۰";

    const [activeSecurity, setActiveSecurity] = useState<string | null>(null);
    const [hoveredBar, setHoveredBar] = useState<number | null>(null);
    const [speedBoosted, setSpeedBoosted] = useState(false);

    return (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:gap-6">
            <div className="group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-purple-200/80 bg-gradient-to-br from-purple-50/90 via-white/90 to-fuchsia-50/75 p-6 text-right shadow-[0_10px_30px_rgba(15,23,42,0.04)] backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:border-purple-300/90 hover:shadow-[0_18px_38px_rgba(126,34,206,0.08)] sm:p-7 lg:col-span-4 dark:border-white/10 dark:bg-gradient-to-br dark:from-[#17102c]/85 dark:via-[#0d1226]/85 dark:to-[#130f26]/85 dark:shadow-none dark:hover:border-purple-400/25">
                <div>
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-100/90 text-purple-700 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3 dark:bg-purple-500/15 dark:text-purple-300">
                        <Shield className="h-4 w-4 stroke-[2]" />
                    </div>
                    <h3 className="mt-5 text-base font-extrabold text-slate-900 sm:text-lg dark:text-white">
                        امنیت چندلایه
                    </h3>
                    <p className="mt-2.5 text-xs leading-7 text-slate-600 sm:text-[13px] dark:text-slate-300/90">
                        گواهی SSL، فایروال، بکاپ خودکار و پایش لحظه‌ای تهدیدها؛ داده‌های شما همیشه محافظت می‌شود.
                    </p>
                </div>

                <div className="mt-6">
                    <div dir="ltr" className="flex flex-wrap items-center gap-2">
                        {securityBadges.map((badge) => {
                            const isSelected = activeSecurity === badge.id;
                            return (
                                <button
                                    key={badge.id}
                                    type="button"
                                    onMouseEnter={() => setActiveSecurity(badge.id)}
                                    onMouseLeave={() => setActiveSecurity(null)}
                                    onClick={() =>
                                        setActiveSecurity((prev) => (prev === badge.id ? null : badge.id))
                                    }
                                    className={cn(
                                        "rounded-md border px-2.5 py-1 font-mono text-[11px] font-semibold transition-all duration-200",
                                        isSelected
                                            ? "-translate-y-0.5 border-purple-500 bg-purple-600 text-white shadow-sm dark:border-purple-400 dark:bg-purple-500 dark:text-slate-950"
                                            : "border-purple-200/80 bg-white/80 text-purple-800 hover:border-purple-400 dark:border-white/10 dark:bg-white/[0.05] dark:text-slate-300 dark:hover:border-purple-400/40"
                                    )}
                                >
                                    {badge.label}
                                </button>
                            );
                        })}
                    </div>
                    <p className="mt-2.5 min-h-4 text-[11px] font-medium text-purple-700/85 dark:text-purple-300/85">
                        {activeSecurity
                            ? securityBadges.find((b) => b.id === activeSecurity)?.hint
                            : "روی هر لایه امنیتی هاور کنید"}
                    </p>
                </div>
            </div>

            <div
                onMouseEnter={() => setSpeedBoosted(true)}
                onMouseLeave={() => {
                    setSpeedBoosted(false);
                    setHoveredBar(null);
                }}
                className="group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-sky-200/80 bg-gradient-to-br from-sky-50/90 via-cyan-50/75 to-indigo-50/75 p-6 text-right shadow-[0_10px_30px_rgba(15,23,42,0.04)] backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:border-sky-300/90 hover:shadow-[0_18px_38px_rgba(14,165,233,0.1)] sm:p-7 lg:col-span-8 dark:border-white/10 dark:bg-gradient-to-br dark:from-[#0b1b2b]/90 dark:via-[#0d1429]/88 dark:to-[#14112c]/88 dark:shadow-none dark:hover:border-cyan-400/25"
            >
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                    <div>
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-100/90 text-[#08738C] transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6 dark:bg-sky-500/15 dark:text-cyan-300">
                            <Zap className="h-4 w-4 stroke-[2]" />
                        </div>
                        <h3 className="mt-5 text-base font-extrabold text-slate-900 sm:text-lg dark:text-white">
                            سرعت برق‌آسا
                        </h3>
                        <p className="mt-2 max-w-2xl text-xs leading-7 text-slate-600 sm:text-[13px] dark:text-slate-300/90">
                            کدنویسی بهینه، کش هوشمند و تصاویر فشرده؛ صفحات شما در کمتر از دو ثانیه بالا می‌آیند و گوگل این را دوست دارد.
                        </p>
                    </div>
                </div>

                <div className="mt-7 flex flex-col items-end justify-between gap-4 sm:flex-row sm:items-end">
                    <div
                        dir="ltr"
                        className="flex h-28 w-full flex-1 items-end justify-between gap-1.5 sm:gap-2"
                    >
                        {speedBars.map((heightPct, idx) => {
                            const isHighlighted = hoveredBar === idx;
                            const adjustedHeight = speedBoosted
                                ? Math.min(100, heightPct + (idx > 6 ? 4 : 8))
                                : heightPct;

                            return (
                                <button
                                    key={idx}
                                    type="button"
                                    onMouseEnter={() => setHoveredBar(idx)}
                                    aria-label={`شاخص سرعت ستون ${idx + 1}: ${adjustedHeight}%`}
                                    style={{ height: `${adjustedHeight}%` }}
                                    className={cn(
                                        "w-full rounded-t-md bg-gradient-to-t from-sky-500 via-indigo-400 to-violet-500 transition-all duration-300 dark:from-cyan-500/80 dark:via-sky-400/80 dark:to-violet-500/90",
                                        isHighlighted
                                            ? "scale-x-110 brightness-115 ring-2 ring-cyan-400/50"
                                            : "opacity-85 hover:opacity-100"
                                    )}
                                />
                            );
                        })}
                    </div>

                    <div className="shrink-0 text-left">
                        <p
                            dir="ltr"
                            className="text-2xl font-black tracking-tight text-indigo-950 transition-transform duration-300 group-hover:scale-105 sm:text-[26px] dark:text-indigo-200"
                        >
                            {speedScoreLabel}
                        </p>
                        <p className="mt-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            {hoveredBar !== null ? `نقطه عملکرد #${hoveredBar + 1}` : "امتیاز سرعت گوگل"}
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
