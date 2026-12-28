"use client";

import { useEffect, useState, type MouseEvent } from "react";
import { cn } from "@/lib/cn";
import { getServiceStats } from "../api/servicesApi";
import {
    SERVICE_STATS_METRICS,
    type ServiceStatMetricItem,
} from "../data/serviceStatsData";

export function ServiceStatsSection() {
    const [metrics, setMetrics] = useState<ServiceStatMetricItem[]>(SERVICE_STATS_METRICS);

    useEffect(() => {
        let active = true;
        getServiceStats().then((remote) => {
            if (active && remote.length > 0) setMetrics(remote);
        });
        return () => {
            active = false;
        };
    }, []);

    const [spotlight, setSpotlight] = useState<{
        x: number;
        y: number;
        active: boolean;
    }>({
        x: 0,
        y: 0,
        active: false,
    });
    const [hoveredId, setHoveredId] = useState<string | null>(null);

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
            aria-labelledby="service-stats-heading"
            className="relative mx-auto max-w-6xl px-4 pt-6 pb-24 sm:px-6 sm:pt-10 sm:pb-32"
        >
            {/* هدر وسط‌چین */}
            <div className="mx-auto max-w-2xl text-center">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/20 bg-cyan-500/10 px-4 py-1 text-xs font-semibold text-[#08738C] dark:border-cyan-400/25 dark:bg-cyan-500/10 dark:text-cyan-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
                    <span>نوژان تک در یک نگاه</span>
                </div>

                <h2
                    id="service-stats-heading"
                    className="mt-4 text-3xl font-black leading-tight tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:text-[42px]"
                >
                    تجربهٔ ما به روایت عدد
                </h2>

                <p className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400 sm:text-sm">
                    از تجربهٔ طراحی و توسعه تا پشتیبانی پروژه‌ها
                </p>
            </div>

            {/* بنر آماری ۴ ستونه */}
            <div
                onMouseMove={handleMouseMove}
                onMouseLeave={() => {
                    setSpotlight((prev) => ({ ...prev, active: false }));
                    setHoveredId(null);
                }}
                className="relative mt-11 overflow-hidden rounded-[26px] border border-cyan-300/70 bg-gradient-to-l from-purple-100/80 via-white/90 to-cyan-100/85 shadow-[0_14px_40px_rgba(15,23,42,0.05)] backdrop-blur-xl transition-all duration-300 dark:border-indigo-400/25 dark:bg-gradient-to-l dark:from-[#23153f]/90 dark:via-[#11152b]/92 dark:to-[#092736]/90 dark:shadow-[0_18px_48px_rgba(0,0,0,0.45)]"
            >
                {/* هاله نوری دنبال‌کننده موس */}
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-px rounded-[26px] transition-opacity duration-300"
                    style={{
                        opacity: spotlight.active ? 1 : 0,
                        background: `radial-gradient(300px circle at ${spotlight.x}px ${spotlight.y}px, rgba(99, 102, 241, 0.18), transparent 72%)`,
                    }}
                />

                <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
                    {metrics.map((metric) => {
                        const isHovered = hoveredId === metric.id;
                        return (
                            <div
                                key={metric.id}
                                onMouseEnter={() => setHoveredId(metric.id)}
                                className="group relative flex flex-col items-center justify-center px-6 py-8 text-center transition-colors duration-200 hover:bg-white/35 dark:hover:bg-white/[0.02] sm:py-10"
                            >
                                <span
                                    className={cn(
                                        "font-mono text-3xl font-black tracking-tight transition-transform duration-250 group-hover:-translate-y-1 group-hover:scale-105 sm:text-4xl",
                                        metric.valueColorClass
                                    )}
                                >
                                    {metric.value}
                                </span>

                                <span className="mt-2 text-xs font-semibold text-slate-500 dark:text-slate-400 sm:text-sm">
                                    {metric.label}
                                </span>

                                <span
                                    aria-hidden="true"
                                    className={cn(
                                        "mt-3.5 h-[3px] rounded-full transition-all duration-300",
                                        metric.accentBarClass,
                                        isHovered ? "w-10 opacity-100" : "w-5 opacity-85"
                                    )}
                                />
                            </div>
                        );
                    })}
                </div>
            </div>
        </section>
    );
}