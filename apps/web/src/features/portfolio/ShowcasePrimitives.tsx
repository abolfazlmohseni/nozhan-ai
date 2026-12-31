"use client";

import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";

export function SpotlightBentoCard({
    children,
    glowRgba = "rgba(34, 211, 238, 0.2)",
    className,
}: {
    children: ReactNode;
    glowRgba?: string;
    className?: string;
}) {
    const [spot, setSpot] = useState({ x: 0, y: 0, active: false });

    const onMove = (e: MouseEvent<HTMLDivElement>) => {
        const rect = e.currentTarget.getBoundingClientRect();
        setSpot({ x: e.clientX - rect.left, y: e.clientY - rect.top, active: true });
    };

    return (
        <div
            onMouseMove={onMove}
            onMouseLeave={() => setSpot((p) => ({ ...p, active: false }))}
            className={cn(
                "group relative overflow-hidden rounded-3xl border border-slate-200/85 bg-white/88 backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:border-slate-300/90 hover:shadow-[0_20px_48px_rgba(15,23,42,0.08)] dark:border-white/10 dark:bg-[#0d1226]/82 dark:shadow-none dark:hover:border-white/20",
                className
            )}
        >
            <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-px rounded-3xl transition-opacity duration-300"
                style={{
                    opacity: spot.active ? 1 : 0,
                    background: `radial-gradient(280px circle at ${spot.x}px ${spot.y}px, ${glowRgba}, transparent 72%)`,
                }}
            />
            <div className="relative z-10 h-full">{children}</div>
        </div>
    );
}

export function CapabilityMarquee({
    items,
    accentClass = "text-slate-600 dark:text-slate-300",
    dotClass = "bg-cyan-500 dark:bg-cyan-400",
}: {
    items: string[];
    accentClass?: string;
    dotClass?: string;
}) {
    const repeated = [...items, ...items, ...items, ...items];
    return (
        <div
            aria-hidden="true"
            className="relative my-10 overflow-hidden border-y border-slate-200/75 bg-white/55 py-4 backdrop-blur-md dark:border-white/[0.08] dark:bg-white/[0.02]"
        >
            <div className="animate-marquee-rtl flex w-max items-center gap-8 whitespace-nowrap">
                {repeated.map((label, i) => (
                    <span
                        key={`${label}-${i}`}
                        className={cn("inline-flex items-center gap-3 text-xs font-bold tracking-wide sm:text-sm", accentClass)}
                    >
                        <span>{label}</span>
                        <span className={cn("h-1.5 w-1.5 rounded-full opacity-60", dotClass)} />
                    </span>
                ))}
            </div>
        </div>
    );
}

export function ShowcaseScoreRings({
    title,
    subtitle,
    items,
    surfaceGradientClass,
}: {
    title: string;
    subtitle: string;
    items: Array<{ label: string; score: number; stroke: string; glow: string }>;
    surfaceGradientClass: string;
}) {
    const [visible, setVisible] = useState(false);
    const ref = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        const el = ref.current;
        if (!el || visible) return;
        const obs = new IntersectionObserver(
            (entries) => {
                if (entries[0]?.isIntersecting) {
                    setVisible(true);
                    obs.disconnect();
                }
            },
            { threshold: 0.25 }
        );
        obs.observe(el);
        return () => obs.disconnect();
    }, [visible]);

    const radius = 36;
    const circumference = 2 * Math.PI * radius;

    return (
        <section ref={ref} className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
            <div className="mx-auto max-w-2xl text-center">
                <h2 className="text-2xl font-black tracking-tight text-slate-900 sm:text-3xl dark:text-white">
                    {title}
                </h2>
                <p className="mt-2.5 text-xs font-medium text-slate-500 sm:text-sm dark:text-slate-400">
                    {subtitle}
                </p>
            </div>

            <div
                className={cn(
                    "mt-8 rounded-3xl border px-4 py-8 backdrop-blur-xl sm:px-8 sm:py-10",
                    surfaceGradientClass
                )}
            >
                <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
                    {items.map((metric) => {
                        const target = visible ? metric.score : 0;
                        const offset = circumference - (target / 100) * circumference;
                        return (
                            <div key={metric.label} className="flex flex-col items-center text-center">
                                <div className="relative flex h-24 w-24 items-center justify-center sm:h-28 sm:w-28">
                                    <svg viewBox="0 0 96 96" className="h-full w-full -rotate-90" aria-hidden="true">
                                        <circle
                                            cx="48"
                                            cy="48"
                                            r={radius}
                                            fill="none"
                                            strokeWidth="7"
                                            className="stroke-slate-200/80 dark:stroke-white/10"
                                        />
                                        <circle
                                            cx="48"
                                            cy="48"
                                            r={radius}
                                            fill="none"
                                            stroke={metric.stroke}
                                            strokeWidth="7"
                                            strokeLinecap="round"
                                            strokeDasharray={circumference}
                                            strokeDashoffset={offset}
                                            style={{
                                                filter: visible ? `drop-shadow(0 0 8px ${metric.glow})` : undefined,
                                                transition: "stroke-dashoffset 1000ms cubic-bezier(0.16, 1, 0.3, 1)",
                                            }}
                                        />
                                    </svg>
                                    <span className="absolute text-xl font-black tabular-nums text-slate-900 sm:text-2xl dark:text-white">
                                        {metric.score}
                                    </span>
                                </div>
                                <span className="mt-3 text-xs font-bold text-slate-700 sm:text-sm dark:text-slate-200">
                                    {metric.label}
                                </span>
                            </div>
                        );
                    })}
                </div>
            </div>
        </section>
    );
}

export function ShowcaseFaqAccordion({
    title,
    subtitle,
    items,
    accentClass = "text-[#08738C] dark:text-cyan-300",
}: {
    title: string;
    subtitle: string;
    items: Array<{ question: string; answer: string }>;
    accentClass?: string;
}) {
    const [openIdx, setOpenIdx] = useState<number>(0);

    return (
        <section className="mx-auto max-w-4xl px-4 py-14 sm:px-6 sm:py-20">
            <div className="mb-8 text-center">
                <h2 className="text-2xl font-black text-slate-900 sm:text-3xl dark:text-white">
                    {title}
                </h2>
                <p className="mt-2 text-xs text-slate-500 sm:text-sm dark:text-slate-400">
                    {subtitle}
                </p>
            </div>
            <div className="space-y-3">
                {items.map((item, idx) => {
                    const isOpen = openIdx === idx;
                    return (
                        <div
                            key={item.question}
                            className="overflow-hidden rounded-2xl border border-slate-200/85 bg-white/88 backdrop-blur-xl transition-colors dark:border-white/10 dark:bg-[#0d1226]/82"
                        >
                            <button
                                type="button"
                                aria-expanded={isOpen}
                                onClick={() => setOpenIdx(isOpen ? -1 : idx)}
                                className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-right text-sm font-bold text-slate-900 sm:px-6 sm:text-[15px] dark:text-white"
                            >
                                <span>{item.question}</span>
                                <ChevronDown
                                    className={cn(
                                        "h-4 w-4 shrink-0 transition-transform duration-200",
                                        accentClass,
                                        isOpen && "rotate-180"
                                    )}
                                />
                            </button>
                            {isOpen && (
                                <div className="border-t border-slate-200/70 px-5 pt-3 pb-5 text-xs leading-8 text-slate-600 sm:px-6 sm:text-sm dark:border-white/[0.08] dark:text-slate-300">
                                    {item.answer}
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </section>
    );
}

export function ThemedCtaBanner({
    eyebrow,
    title,
    description,
    primaryLabel,
    primaryHref,
    secondaryLabel,
    secondaryHref,
    gradientBgClass,
    primaryBtnClass,
    accentGlow,
}: {
    eyebrow: string;
    title: string;
    description: string;
    primaryLabel: string;
    primaryHref: string;
    secondaryLabel: string;
    secondaryHref: string;
    gradientBgClass: string;
    primaryBtnClass: string;
    accentGlow: string;
}) {
    return (
        <section className="mx-auto max-w-6xl px-4 pt-8 pb-20 sm:px-6 sm:pb-28">
            <div
                className={cn(
                    "relative overflow-hidden rounded-[32px] border border-slate-200/80 px-6 py-12 text-center shadow-[0_24px_60px_rgba(15,23,42,0.08)] sm:px-10 sm:py-16 dark:border-white/12 dark:shadow-none",
                    gradientBgClass
                )}
            >
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-20 left-1/2 h-56 w-[440px] -translate-x-1/2 rounded-full blur-3xl opacity-65"
                    style={{ background: accentGlow }}
                />
                <div className="relative z-10 mx-auto max-w-2xl">
                    <p className="text-xs font-bold tracking-wide text-slate-600 dark:text-slate-300">
                        {eyebrow}
                    </p>
                    <h2 className="mt-3 text-2xl font-black leading-tight text-slate-900 sm:text-4xl dark:text-white">
                        {title}
                    </h2>
                    <p className="mt-4 text-sm leading-8 text-slate-600 sm:text-base dark:text-slate-300">
                        {description}
                    </p>
                    <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
                        <Link
                            href={primaryHref}
                            className={cn(
                                "inline-flex items-center gap-2 rounded-xl px-7 py-3.5 text-sm font-bold shadow-lg transition hover:-translate-y-0.5 hover:brightness-105",
                                primaryBtnClass
                            )}
                        >
                            <span>{primaryLabel}</span>
                            <ArrowLeft className="h-4 w-4" />
                        </Link>
                        <Link
                            href={secondaryHref}
                            className="inline-flex items-center gap-2 rounded-xl border border-slate-200/90 bg-white/90 px-6 py-3.5 text-sm font-bold text-slate-800 transition hover:bg-white dark:border-white/15 dark:bg-white/[0.06] dark:text-white dark:hover:bg-white/[0.12]"
                        >
                            {secondaryLabel}
                        </Link>
                    </div>
                </div>
            </div>
        </section>
    );
}
