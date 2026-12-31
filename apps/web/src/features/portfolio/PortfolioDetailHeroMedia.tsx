"use client";

import { useState } from "react";
import { Monitor, Smartphone } from "lucide-react";
import { cn } from "@/lib/cn";
import type { PortfolioProjectItem } from "@/features/marketing/data/portfolioAndPricing";
import type { PortfolioLayoutKind } from "./portfolioMeta";
import { PortfolioMockupVisual } from "./PortfolioMockupVisual";

export function PortfolioDetailHeroMedia({
    project,
    layout,
    accentBorderClass,
}: {
    project: PortfolioProjectItem;
    layout: PortfolioLayoutKind;
    accentBorderClass: string;
}) {
    const [device, setDevice] = useState<"desktop" | "mobile">("desktop");

    return (
        <div className="space-y-4">
            <div className="flex justify-center lg:justify-end">
                <div
                    role="tablist"
                    aria-label="حالت نمایش پیش‌نمایش"
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200/85 bg-white/90 p-1 shadow-xs backdrop-blur-md dark:border-white/12 dark:bg-[#0e1428]/90"
                >
                    <button
                        type="button"
                        role="tab"
                        aria-selected={device === "desktop"}
                        onClick={() => setDevice("desktop")}
                        className={cn(
                            "inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition",
                            device === "desktop"
                                ? "bg-slate-900 text-white dark:bg-white dark:text-slate-950"
                                : "text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
                        )}
                    >
                        <Monitor className="h-3.5 w-3.5" />
                        <span>دسکتاپ</span>
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={device === "mobile"}
                        onClick={() => setDevice("mobile")}
                        className={cn(
                            "inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition",
                            device === "mobile"
                                ? "bg-slate-900 text-white dark:bg-white dark:text-slate-950"
                                : "text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
                        )}
                    >
                        <Smartphone className="h-3.5 w-3.5" />
                        <span>موبایل</span>
                    </button>
                </div>
            </div>

            <div className="relative">
                <div
                    aria-hidden="true"
                    className={cn(
                        "pointer-events-none absolute -inset-4 rounded-[36px] border border-dashed opacity-45",
                        accentBorderClass
                    )}
                />
                <div className="relative">
                    <PortfolioMockupVisual
                        project={project}
                        layout={layout}
                        size="hero"
                        device={device}
                    />
                </div>
            </div>
        </div>
    );
}
