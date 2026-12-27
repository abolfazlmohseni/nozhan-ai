"use client";

import { useState } from "react";
import { Headphones, Laptop, Smartphone, Tablet, TrendingUp } from "lucide-react";
import { cn } from "@/lib/cn";
import type { WhyUsConfigData } from "../api/marketingApi";

const DEFAULT_SUPPORT_DOTS = [
    { id: "d1", colorClass: "bg-indigo-500", label: "پاسخگویی سریع" },
    { id: "d2", colorClass: "bg-purple-500", label: "پشتیبانی فنی" },
    { id: "d3", colorClass: "bg-sky-500", label: "رفع اشکال لحظه‌ای" },
    { id: "d4", colorClass: "bg-emerald-400", label: "آنلاین ۲۴/۷" },
];

const DEFAULT_SEO_POINTS = [18, 22, 20, 32, 30, 44, 42, 58, 55, 74];

export function WhyUsMiddleRow({ config }: { config?: WhyUsConfigData }) {
    const [activeDevice, setActiveDevice] = useState<"desktop" | "tablet" | "mobile" | null>(
        null
    );
    const supportDots = config?.supportDots?.length
        ? config.supportDots
        : DEFAULT_SUPPORT_DOTS;
    const seoPoints = config?.seoPoints?.length ? config.seoPoints : DEFAULT_SEO_POINTS;

    return (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3 lg:gap-6">
            <div className="group flex flex-col justify-between rounded-3xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/80 via-white/90 to-teal-50/75 p-6 text-right shadow-[0_10px_30px_rgba(15,23,42,0.04)] backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:border-emerald-300/90 sm:p-7 dark:border-white/10 dark:bg-gradient-to-br dark:from-[#0a1d24]/88 dark:via-[#0d1326]/88 dark:to-[#0c1a24]/88 dark:shadow-none dark:hover:border-emerald-400/25">
                <div>
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100/90 text-emerald-700 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3 dark:bg-emerald-500/15 dark:text-emerald-300">
                        <Headphones className="h-4 w-4 stroke-[2]" />
                    </div>
                    <h3 className="mt-5 text-base font-extrabold text-slate-900 sm:text-lg dark:text-white">
                        پشتیبانی ۲۴/۷
                    </h3>
                    <p className="mt-2.5 text-xs leading-7 text-slate-600 sm:text-[13px] dark:text-slate-300/90">
                        تیم فنی همیشه آنلاین است؛ از تیکت تا تماس مستقیم، مشکل شما سریع حل می‌شود.
                    </p>
                </div>

                <div className="mt-6 flex items-center gap-2">
                    {supportDots.map((dot, idx) => (
                        <span
                            key={dot.id}
                            title={dot.label}
                            style={{ transitionDelay: `${idx * 45}ms` }}
                            className={cn(
                                "h-5 w-5 rounded-full shadow-xs transition-transform duration-300 group-hover:-translate-y-1 group-hover:scale-110",
                                dot.colorClass
                            )}
                        />
                    ))}
                </div>
            </div>

            <div className="group flex flex-col justify-between rounded-3xl border border-purple-200/80 bg-gradient-to-br from-purple-50/80 via-white/90 to-indigo-50/75 p-6 text-right shadow-[0_10px_30px_rgba(15,23,42,0.04)] backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:border-purple-300/90 sm:p-7 dark:border-white/10 dark:bg-gradient-to-br dark:from-[#151029]/88 dark:via-[#0d1226]/88 dark:to-[#120e24]/88 dark:shadow-none dark:hover:border-purple-400/25">
                <div>
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-100/90 text-purple-700 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3 dark:bg-purple-500/15 dark:text-purple-300">
                        <TrendingUp className="h-4 w-4 stroke-[2]" />
                    </div>
                    <h3 className="mt-5 text-base font-extrabold text-slate-900 sm:text-lg dark:text-white">
                        سئوی فنی از روز اول
                    </h3>
                    <p className="mt-2.5 text-xs leading-7 text-slate-600 sm:text-[13px] dark:text-slate-300/90">
                        ساختار تمیز، ریدایرکت‌ها، نقشه سایت و ریچ‌دیتاها؛ پایه دیده شدن در گوگل را درست می‌چینیم.
                    </p>
                </div>

                <div className="mt-5 h-12 w-full">
                    <svg
                        viewBox="0 0 220 80"
                        className="h-full w-full overflow-visible"
                        aria-hidden="true"
                    >
                        <polyline
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="text-purple-600 transition-all duration-500 group-hover:stroke-[3] dark:text-purple-400"
                            points={seoPoints
                                .map((val, i) => `${i * 22 + 5},${80 - val}`)
                                .join(" ")}
                        />
                        <circle
                            cx={(seoPoints.length - 1) * 22 + 5}
                            cy={80 - seoPoints[seoPoints.length - 1]}
                            r="4"
                            className="fill-purple-600 transition-transform duration-300 group-hover:scale-125 dark:fill-purple-400"
                        />
                    </svg>
                </div>
            </div>

            <div className="group flex flex-col justify-between rounded-3xl border border-teal-200/80 bg-gradient-to-br from-teal-50/80 via-white/90 to-cyan-50/75 p-6 text-right shadow-[0_10px_30px_rgba(15,23,42,0.04)] backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:border-teal-300/90 sm:p-7 dark:border-white/10 dark:bg-gradient-to-br dark:from-[#0b1c24]/88 dark:via-[#0d1226]/88 dark:to-[#0d1924]/88 dark:shadow-none dark:hover:border-cyan-400/25">
                <div>
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-100/90 text-[#08738C] transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3 dark:bg-cyan-500/15 dark:text-cyan-300">
                        <Smartphone className="h-4 w-4 stroke-[2]" />
                    </div>
                    <h3 className="mt-5 text-base font-extrabold text-slate-900 sm:text-lg dark:text-white">
                        ریسپانسیو ۱۰۰٪
                    </h3>
                    <p className="mt-2.5 text-xs leading-7 text-slate-600 sm:text-[13px] dark:text-slate-300/90">
                        روی موبایل، تبلت و دسکتاپ بی‌نقص دیده می‌شود و تجربه کاربری یکسانی دارد.
                    </p>
                </div>

                <div dir="ltr" className="mt-5 flex items-end gap-2.5">
                    <button
                        type="button"
                        onMouseEnter={() => setActiveDevice("desktop")}
                        onMouseLeave={() => setActiveDevice(null)}
                        aria-label="نمایش دسکتاپ"
                        className={cn(
                            "flex h-10 w-16 items-center justify-center rounded-md border transition-all duration-200",
                            activeDevice === "desktop"
                                ? "-translate-y-1 border-[#08738C] bg-[#08738C]/10 text-[#08738C] dark:border-cyan-400 dark:bg-cyan-400/15 dark:text-cyan-300"
                                : "border-slate-300/80 bg-white/60 text-slate-500 dark:border-white/15 dark:bg-white/[0.03] dark:text-slate-400"
                        )}
                    >
                        <Laptop className="h-4 w-4" />
                    </button>

                    <button
                        type="button"
                        onMouseEnter={() => setActiveDevice("tablet")}
                        onMouseLeave={() => setActiveDevice(null)}
                        aria-label="نمایش تبلت"
                        className={cn(
                            "flex h-11 w-9 items-center justify-center rounded-md border transition-all duration-200",
                            activeDevice === "tablet"
                                ? "-translate-y-1 border-[#08738C] bg-[#08738C]/10 text-[#08738C] dark:border-cyan-400 dark:bg-cyan-400/15 dark:text-cyan-300"
                                : "border-slate-300/80 bg-white/60 text-slate-500 dark:border-white/15 dark:bg-white/[0.03] dark:text-slate-400"
                        )}
                    >
                        <Tablet className="h-3.5 w-3.5" />
                    </button>

                    <button
                        type="button"
                        onMouseEnter={() => setActiveDevice("mobile")}
                        onMouseLeave={() => setActiveDevice(null)}
                        aria-label="نمایش موبایل"
                        className={cn(
                            "flex h-11 w-6 items-center justify-center rounded-md border transition-all duration-200",
                            activeDevice === "mobile"
                                ? "-translate-y-1 border-[#08738C] bg-[#08738C]/10 text-[#08738C] dark:border-cyan-400 dark:bg-cyan-400/15 dark:text-cyan-300"
                                : "border-slate-300/80 bg-white/60 text-slate-500 dark:border-white/15 dark:bg-white/[0.03] dark:text-slate-400"
                        )}
                    >
                        <Smartphone className="h-3 w-3" />
                    </button>
                </div>
            </div>
        </div>
    );
}
