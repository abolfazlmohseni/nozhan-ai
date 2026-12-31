import { Calendar, Code2, Globe, ShoppingBag, Sparkles, Star } from "lucide-react";
import { cn } from "@/lib/cn";
import type { PortfolioProjectItem } from "@/features/marketing/data/portfolioAndPricing";
import { getProjectImageFallback, type PortfolioLayoutKind } from "./portfolioMeta";

export function PortfolioMockupVisual({
    project,
    layout,
    size = "card",
    device = "desktop",
}: {
    project: PortfolioProjectItem;
    layout: PortfolioLayoutKind;
    size?: "card" | "hero";
    device?: "desktop" | "mobile";
}) {
    const isHero = size === "hero";
    const resolvedImage = getProjectImageFallback(project, layout);

    if (device === "mobile") {
        return (
            <div className="mx-auto w-full max-w-[270px]">
                <div className="rounded-[34px] border-[6px] border-slate-900 bg-slate-950 p-2 shadow-[0_24px_60px_rgba(15,23,42,0.28)] dark:border-slate-800">
                    <div className="mx-auto mb-2 h-1.5 w-16 rounded-full bg-white/20" />
                    <div className="overflow-hidden rounded-[26px] bg-white dark:bg-[#0d1226]">
                        {resolvedImage ? (
                            <div className="relative h-44 overflow-hidden">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                    src={resolvedImage}
                                    alt={project.title}
                                    className="h-full w-full object-cover"
                                />
                                <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                                <p className="absolute right-3 bottom-3 left-3 text-right text-xs font-black text-white">
                                    {project.title}
                                </p>
                            </div>
                        ) : (
                            <div className={cn("flex h-44 items-end bg-gradient-to-br p-4", project.previewGradientClass)}>
                                <p className="text-right text-xs font-black text-white">{project.title}</p>
                            </div>
                        )}
                        <div className="space-y-2.5 p-4 text-right">
                            <p className="line-clamp-2 text-[11px] leading-5 text-slate-600 dark:text-slate-300">
                                {project.summary}
                            </p>
                            <div className="grid grid-cols-2 gap-2 pt-1">
                                {(project.metrics?.slice(0, 2) ?? []).map((m) => (
                                    <div
                                        key={m.label}
                                        className="rounded-xl bg-slate-100 p-2.5 text-center dark:bg-white/[0.06]"
                                    >
                                        <div dir="ltr" className="text-xs font-black text-slate-900 tabular-nums dark:text-white">
                                            {m.value}
                                        </div>
                                        <div className="text-[10px] text-slate-500 dark:text-slate-400">
                                            {m.label}
                                        </div>
                                    </div>
                                ))}
                            </div>
                            <div
                                className={cn(
                                    "h-9 w-full rounded-xl bg-gradient-to-l",
                                    layout === "shop"
                                        ? "from-rose-500 via-pink-500 to-amber-400"
                                        : layout === "wordpress"
                                          ? "from-emerald-500 via-teal-500 to-sky-400"
                                          : layout === "custom"
                                            ? "from-indigo-500 via-blue-500 to-cyan-400"
                                            : project.barGradientClass
                                )}
                            />
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    if (resolvedImage) {
        return (
            <div
                className={cn(
                    "relative overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-900 shadow-[0_14px_38px_rgba(15,23,42,0.1)] dark:border-white/12 dark:shadow-[0_20px_50px_rgba(0,0,0,0.4)]",
                    isHero ? "aspect-[16/10]" : "aspect-[16/10]"
                )}
            >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                    src={resolvedImage}
                    alt={project.title}
                    className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/35 via-transparent to-transparent opacity-60 transition-opacity duration-300 group-hover:opacity-35" />
            </div>
        );
    }

    // Bespoke rich UI mockup for clinic / wellness / booking projects without photo
    if ((project.slug ?? "").includes("clinic")) {
        return (
            <div
                className={cn(
                    "relative overflow-hidden rounded-2xl border border-rose-200/70 bg-gradient-to-bl from-rose-50 via-amber-50/40 to-teal-50/70 text-right shadow-[0_14px_38px_rgba(244,63,94,0.08)] dark:border-rose-400/20 dark:from-[#211120] dark:via-[#141122] dark:to-[#0f1d24]",
                    isHero ? "aspect-[16/10] p-6 sm:p-8" : "aspect-[16/10] p-4 sm:p-5"
                )}
            >
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-12 -left-12 h-40 w-40 rounded-full bg-rose-400/25 blur-2xl"
                />
                <div className="relative z-10 flex h-full flex-col justify-between">
                    <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-rose-700 dark:text-rose-300">
                            <Calendar className="h-3.5 w-3.5" />
                            <span>سیستم رزرو آنلاین کلینیک</span>
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-600 dark:text-amber-300">
                            <Star className="h-3.5 w-3.5 fill-current" />
                            <span>۴.۹</span>
                        </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
                        {["مراقبت پوست", "مشاوره تخصصی", "فروشگاه محصولات"].map((label, i) => (
                            <div
                                key={label}
                                className="rounded-xl border border-white/80 bg-white/85 p-3 shadow-xs backdrop-blur-md dark:border-white/10 dark:bg-white/[0.06]"
                            >
                                <div
                                    className={cn(
                                        "mb-2.5 h-8 w-8 rounded-lg bg-gradient-to-br sm:h-10 sm:w-10",
                                        i === 0
                                            ? "from-rose-400 to-amber-300"
                                            : i === 1
                                              ? "from-teal-400 to-cyan-400"
                                              : "from-pink-400 to-rose-500"
                                    )}
                                />
                                <p className="text-[10px] font-extrabold text-slate-800 sm:text-xs dark:text-white">
                                    {label}
                                </p>
                                <div className="mt-1.5 h-1.5 w-2/3 rounded-full bg-slate-200 dark:bg-white/15" />
                            </div>
                        ))}
                    </div>

                    <div className="flex items-center justify-between rounded-xl border border-white/80 bg-white/90 px-3.5 py-2.5 shadow-xs backdrop-blur-md dark:border-white/10 dark:bg-white/[0.06]">
                        <span className="text-[10px] font-bold text-slate-600 sm:text-xs dark:text-slate-200">
                            یادآوری خودکار پیامکی + درگاه پرداخت
                        </span>
                        <span className="h-6 w-16 rounded-lg bg-gradient-to-l from-rose-500 to-amber-400 sm:w-20" />
                    </div>
                </div>
            </div>
        );
    }

    if (layout === "custom") {
        return (
            <div
                dir="ltr"
                className={cn(
                    "relative overflow-hidden rounded-2xl border border-indigo-200/70 bg-slate-950 text-slate-200 dark:border-indigo-400/20",
                    isHero ? "aspect-[16/10] p-6 sm:p-8" : "aspect-[16/10] p-4"
                )}
            >
                <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
                    <div className="flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full bg-rose-400/90" />
                        <span className="h-2.5 w-2.5 rounded-full bg-amber-400/90" />
                        <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/90" />
                    </div>
                    <Code2 className="h-3.5 w-3.5 text-cyan-400" />
                </div>
                <div className="flex h-[calc(100%-36px)] flex-col justify-between">
                    <div className="space-y-1.5 font-mono text-xs text-slate-300">
                        <p>
                            <span className="text-indigo-400">api</span>.deploy(
                            <span className="text-cyan-300">&quot;{project.slug || project.id}&quot;</span>)
                        </p>
                        <p>
                            <span className="text-emerald-400">uptime</span>: 99.9%
                        </p>
                    </div>
                    <div className="flex items-end gap-2">
                        {[38, 62, 48, 76, 88, 70, 96].map((h, i) => (
                            <span
                                key={i}
                                style={{ height: `${h}%` }}
                                className={cn(
                                    "max-h-24 flex-1 rounded-t bg-gradient-to-t",
                                    project.barGradientClass
                                )}
                            />
                        ))}
                    </div>
                </div>
            </div>
        );
    }

    if (layout === "shop") {
        return (
            <div
                dir="ltr"
                className={cn(
                    "relative overflow-hidden rounded-2xl border border-rose-200/75 bg-gradient-to-br from-rose-50 via-white to-amber-50/70 dark:border-rose-400/20 dark:from-[#1b1020] dark:via-[#141022] dark:to-[#1d1420]",
                    isHero ? "aspect-[16/10] p-6 sm:p-8" : "aspect-[16/10] p-4"
                )}
            >
                <div className="mb-3 flex items-center justify-between">
                    <ShoppingBag className="h-4 w-4 text-rose-500" />
                    <span className="h-4 w-12 rounded-full bg-slate-900/80 dark:bg-white/80" />
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                    {[0, 1, 2].map((i) => (
                        <div key={i} className="rounded-xl border border-slate-200/70 bg-white/90 p-2 dark:border-white/10 dark:bg-white/[0.04]">
                            <div className={cn("h-16 rounded-lg bg-gradient-to-br sm:h-24", project.previewGradientClass)} />
                            <div className="mt-2 h-2 w-3/4 rounded bg-slate-700/70 dark:bg-white/55" />
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    return (
        <div
            dir="ltr"
            className={cn(
                "relative overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-100/90 dark:border-white/10 dark:bg-[#131932]/90",
                isHero ? "aspect-[16/10] p-6 sm:p-8" : "aspect-[16/10] p-4"
            )}
        >
            <div className="mb-3 flex items-center justify-between">
                <div className="flex gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-slate-300 dark:bg-white/20" />
                    <span className="h-2 w-2 rounded-full bg-slate-300 dark:bg-white/20" />
                    <span className="h-2 w-2 rounded-full bg-slate-300 dark:bg-white/20" />
                </div>
                {layout === "wordpress" ? (
                    <Globe className="h-3.5 w-3.5 text-teal-600 dark:text-cyan-400" />
                ) : (
                    <Sparkles className="h-3.5 w-3.5 text-[#08738C] dark:text-cyan-400" />
                )}
            </div>
            <div className={cn("h-3/4 rounded-xl bg-gradient-to-br", project.previewGradientClass)} />
        </div>
    );
}
