"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { getHomeConfig } from "../api/marketingApi";
import {
    STATS_ITEMS,
    TECH_BADGES,
    type StatItem,
    type TechBadgeItem,
} from "../data/techAndAbout";

function AnimatedStatNumber({ item, active }: { item: StatItem; active: boolean }) {
    const [current, setCurrent] = useState(0);

    useEffect(() => {
        if (!active) return;

        const duration = 950;
        const startTime = performance.now();
        let rafId = 0;

        const step = (now: number) => {
            const progress = Math.min((now - startTime) / duration, 1);
            const eased = 1 - Math.pow(1 - progress, 3);
            setCurrent(Math.round(eased * item.value));

            if (progress < 1) {
                rafId = requestAnimationFrame(step);
            }
        };

        rafId = requestAnimationFrame(step);
        return () => cancelAnimationFrame(rafId);
    }, [active, item.value]);

    const displayValue = active ? current : item.value;

    return (
        <div
            dir={item.ltr ? "ltr" : undefined}
            className={cn(
                "text-3xl font-black tracking-tight transition-transform duration-300 group-hover:scale-105 sm:text-[34px]",
                item.accentClass
            )}
        >
            {item.prefix ? <span>{item.prefix}</span> : null}
            <span>{displayValue}</span>
            {item.suffix ? <span>{item.suffix}</span> : null}
        </div>
    );
}

export function TechAndStatsSection({
    badges,
    stats,
}: {
    badges?: TechBadgeItem[];
    stats?: StatItem[];
}) {
    const [remoteBadges, setRemoteBadges] = useState<TechBadgeItem[] | undefined>();
    const [remoteStats, setRemoteStats] = useState<StatItem[] | undefined>();
    const [hoveredTech, setHoveredTech] = useState<string | null>(null);
    const [statsVisible, setStatsVisible] = useState(false);
    const statsRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        if (badges?.length && stats?.length) return;
        let active = true;
        getHomeConfig().then((cfg) => {
            if (!active) return;
            if (cfg.techBadges?.length) setRemoteBadges(cfg.techBadges);
            if (cfg.stats?.length) setRemoteStats(cfg.stats);
        });
        return () => {
            active = false;
        };
    }, [badges, stats]);

    const techList = badges?.length
        ? badges
        : remoteBadges?.length
          ? remoteBadges
          : TECH_BADGES;
    const statsList = stats?.length
        ? stats
        : remoteStats?.length
          ? remoteStats
          : STATS_ITEMS;

    useEffect(() => {
        const el = statsRef.current;
        if (!el || statsVisible) return;

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0]?.isIntersecting) {
                    setStatsVisible(true);
                    observer.disconnect();
                }
            },
            { threshold: 0.25 }
        );

        observer.observe(el);
        return () => observer.disconnect();
    }, [statsVisible]);

    return (
        <section
            aria-label="فناوری‌ها و آمار نوژان تک"
            className="relative mx-auto max-w-6xl px-4 pt-6 pb-20 sm:px-6 sm:pt-10 sm:pb-28"
        >
            <p className="text-center text-xs font-medium text-slate-500 sm:text-sm dark:text-slate-400">
                فناوری‌هایی که با آن‌ها می‌سازیم
            </p>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
                {techList.map((tech) => {
                    const isHovered = hoveredTech === tech.id;
                    return (
                        <div
                            key={tech.id}
                            onMouseEnter={() => setHoveredTech(tech.id)}
                            onMouseLeave={() => setHoveredTech(null)}
                            style={{
                                boxShadow: isHovered ? `0 8px 24px ${tech.glowColor}` : undefined,
                            }}
                            className="group inline-flex cursor-default items-center gap-2 rounded-full border border-slate-200/90 bg-white/90 px-3.5 py-1.5 text-xs font-medium text-slate-700 shadow-2xs backdrop-blur-md transition-all duration-250 hover:-translate-y-0.5 hover:border-slate-300 hover:text-slate-950 sm:px-4 sm:py-2 dark:border-white/10 dark:bg-[#0e1428]/85 dark:text-slate-200 dark:hover:border-white/25 dark:hover:text-white"
                        >
                            <span
                                className="text-[11px] font-semibold tracking-tight sm:text-xs"
                                dir="ltr"
                            >
                                {tech.label}
                            </span>
                            <span
                                aria-hidden="true"
                                style={{ backgroundColor: tech.dotColor }}
                                className="h-2 w-2 rounded-full transition-transform duration-250 group-hover:scale-125"
                            />
                        </div>
                    );
                })}
            </div>

            <div
                ref={statsRef}
                className="mt-8 rounded-3xl border border-slate-200/85 bg-white/85 px-4 py-7 shadow-[0_12px_36px_rgba(15,23,42,0.05)] backdrop-blur-xl transition-colors duration-300 sm:mt-10 sm:px-8 sm:py-9 dark:border-white/10 dark:bg-[#0c1124]/80 dark:shadow-none"
            >
                <div className="grid grid-cols-2 divide-y divide-slate-200/80 sm:grid-cols-4 sm:divide-x sm:divide-x-reverse sm:divide-y-0 dark:divide-white/10">
                    {statsList.map((stat, index) => (
                        <div
                            key={stat.id}
                            className={cn(
                                "group flex flex-col items-center justify-center rounded-2xl border-0 px-3 py-3 text-center transition-colors duration-250 hover:bg-slate-50/80 sm:py-1 dark:hover:bg-white/[0.03]",
                                index % 2 === 1 && "border-0"
                            )}
                        >
                            <AnimatedStatNumber item={stat} active={statsVisible} />
                            <p className="mt-2 text-xs font-medium text-slate-600 sm:text-sm dark:text-slate-300">
                                {stat.label}
                            </p>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
}
