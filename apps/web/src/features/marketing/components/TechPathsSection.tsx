"use client";

import { useEffect, useState, type MouseEvent } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/cn";
import { getHomeConfig } from "../api/marketingApi";
import { PATH_CARDS, type PathCardData } from "../data/pathsAndMetrics";

function PathComparisonCard({ card }: { card: PathCardData }) {
    const [selectedTag, setSelectedTag] = useState<string | null>(null);
    const [spotlight, setSpotlight] = useState<{ x: number; y: number; active: boolean }>({
        x: 0,
        y: 0,
        active: false,
    });

    const handleMouseMove = (event: MouseEvent<HTMLDivElement>) => {
        const rect = event.currentTarget.getBoundingClientRect();
        setSpotlight({
            x: event.clientX - rect.left,
            y: event.clientY - rect.top,
            active: true,
        });
    };

    return (
        <div
            onMouseMove={handleMouseMove}
            onMouseLeave={() => setSpotlight((prev) => ({ ...prev, active: false }))}
            className={cn(
                "group relative flex h-full flex-col justify-between overflow-hidden rounded-3xl border p-6 text-right shadow-[0_12px_34px_rgba(15,23,42,0.05)] backdrop-blur-xl transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[0_20px_44px_rgba(15,23,42,0.09)] sm:p-8 dark:shadow-none",
                card.cardLightClass,
                card.cardDarkClass
            )}
        >
            <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-px rounded-3xl transition-opacity duration-300"
                style={{
                    opacity: spotlight.active ? 1 : 0,
                    background: `radial-gradient(300px circle at ${spotlight.x}px ${spotlight.y}px, ${card.glowRgba}, transparent 72%)`,
                }}
            />

            <div className="relative z-10">
                <div className="flex justify-start">
                    <span
                        className={cn(
                            "inline-flex items-center rounded-full px-3.5 py-1 text-[11px] font-semibold transition-transform duration-300 group-hover:scale-105",
                            card.badgeLightClass,
                            card.badgeDarkClass
                        )}
                    >
                        {card.badge}
                    </span>
                </div>

                <h3
                    className={cn(
                        "mt-5 text-2xl font-black tracking-tight sm:text-[26px]",
                        card.titleLightClass,
                        card.titleDarkClass
                    )}
                >
                    {card.title}
                </h3>

                <p className="mt-3 text-xs leading-7 text-slate-600 sm:text-[13px] dark:text-slate-300/90">
                    {card.description}
                </p>

                <div className="my-5 h-px w-full bg-slate-900/10 dark:bg-white/10" />

                <ul className="space-y-3">
                    {card.features.map((item) => (
                        <li
                            key={item}
                            className="flex items-center gap-2.5 text-xs font-medium text-slate-700 transition-transform duration-200 group-hover:translate-x-[-2px] sm:text-[13px] dark:text-slate-200"
                        >
                            <Check
                                className={cn(
                                    "h-4 w-4 shrink-0 stroke-[2.5]",
                                    card.checkLightClass,
                                    card.checkDarkClass
                                )}
                            />
                            <span>{item}</span>
                        </li>
                    ))}
                </ul>
            </div>

            <div className="relative z-10 mt-6 flex flex-wrap items-center gap-2 pt-1">
                {card.tags.map((tag) => {
                    const isPicked = selectedTag === tag;
                    return (
                        <button
                            key={tag}
                            type="button"
                            onClick={() => setSelectedTag((prev) => (prev === tag ? null : tag))}
                            className={cn(
                                "rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-all duration-200 hover:-translate-y-0.5",
                                isPicked
                                    ? "border-slate-900 bg-slate-900 text-white shadow-xs dark:border-cyan-300 dark:bg-cyan-400 dark:text-slate-950"
                                    : "border-white/80 bg-white/85 text-slate-700 hover:border-slate-300 hover:bg-white dark:border-white/10 dark:bg-white/[0.06] dark:text-slate-200 dark:hover:border-white/25 dark:hover:bg-white/[0.12]"
                            )}
                        >
                            {tag}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}

export function TechPathsSection({ cards }: { cards?: PathCardData[] }) {
    const [remoteCards, setRemoteCards] = useState<PathCardData[] | undefined>();

    useEffect(() => {
        if (cards?.length) return;
        let active = true;
        getHomeConfig().then((cfg) => {
            if (active && cfg.pathCards?.length) setRemoteCards(cfg.pathCards);
        });
        return () => {
            active = false;
        };
    }, [cards]);

    const pathCards = cards?.length
        ? cards
        : remoteCards?.length
          ? remoteCards
          : PATH_CARDS;

    return (
        <section
            aria-labelledby="tech-paths-heading"
            className="relative mx-auto max-w-6xl px-4 pt-6 pb-20 sm:px-6 sm:pt-10 sm:pb-28"
        >
            <div className="mx-auto max-w-2xl text-center">
                <div className="inline-flex items-center rounded-full border border-[#08738C]/20 bg-[#08738C]/8 px-4 py-1 text-xs font-semibold text-[#08738C] dark:border-cyan-400/25 dark:bg-cyan-950/40 dark:text-cyan-300">
                    دو مسیر، یک هدف
                </div>
                <h2
                    id="tech-paths-heading"
                    className="mt-4 text-3xl font-black leading-tight tracking-tight text-slate-900 sm:text-4xl lg:text-[42px] dark:text-white"
                >
                    هر پروژه‌ای، بهترین تکنولوژی خودش را دارد
                </h2>
                <p className="mt-3 text-xs font-medium text-slate-500 sm:text-sm dark:text-slate-400">
                    بسته به نیاز شما، بین وردپرس و کدنویسی اختصاصی بهترین مسیر را انتخاب می‌کنیم
                </p>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-7">
                {pathCards.map((card) => (
                    <PathComparisonCard key={card.id} card={card} />
                ))}
            </div>
        </section>
    );
}
