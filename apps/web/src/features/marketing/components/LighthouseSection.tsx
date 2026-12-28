"use client";

import { useEffect, useRef, useState } from "react";
import { getHomeConfig } from "../api/marketingApi";
import { LIGHTHOUSE_METRICS, type LighthouseMetricItem } from "../data/pathsAndMetrics";

function ScoreRingCard({
    metric,
    visible,
}: {
    metric: LighthouseMetricItem;
    visible: boolean;
}) {
    const [animatedScore, setAnimatedScore] = useState(0);
    const [hovered, setHovered] = useState(false);

    const radius = 36;
    const circumference = 2 * Math.PI * radius;

    useEffect(() => {
        if (!visible) return;

        const duration = 1000;
        const startTime = performance.now();
        let rafId = 0;

        const step = (now: number) => {
            const progress = Math.min((now - startTime) / duration, 1);
            const eased = 1 - Math.pow(1 - progress, 3);
            setAnimatedScore(Math.round(eased * metric.score));

            if (progress < 1) {
                rafId = requestAnimationFrame(step);
            }
        };

        rafId = requestAnimationFrame(step);
        return () => cancelAnimationFrame(rafId);
    }, [visible, metric.score]);

    const currentScore = visible ? animatedScore : metric.score;
    const dashOffset =
        circumference - ((visible ? currentScore : metric.score) / 100) * circumference;

    return (
        <div
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            className="group flex flex-col items-center justify-center rounded-2xl px-3 py-2 text-center transition-transform duration-300 hover:-translate-y-1"
        >
            <div
                style={{
                    boxShadow: hovered ? `0 0 28px ${metric.glowColor}` : undefined,
                }}
                className="relative flex h-24 w-24 items-center justify-center rounded-full transition-all duration-300 group-hover:scale-105 sm:h-28 sm:w-28"
            >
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
                        stroke={metric.strokeColor}
                        strokeWidth="7"
                        strokeLinecap="round"
                        strokeDasharray={circumference}
                        strokeDashoffset={dashOffset}
                        className="transition-[stroke-dashoffset] duration-150 ease-out"
                    />
                </svg>
                <span className="absolute text-xl font-black text-slate-900 sm:text-2xl dark:text-white">
                    {currentScore}
                </span>
            </div>
            <span className="mt-3.5 text-xs font-semibold text-slate-700 transition-colors group-hover:text-slate-950 sm:text-sm dark:text-slate-200 dark:group-hover:text-white">
                {metric.label}
            </span>
        </div>
    );
}

export function LighthouseSection({
    metrics,
}: {
    metrics?: LighthouseMetricItem[];
}) {
    const [remoteMetrics, setRemoteMetrics] = useState<LighthouseMetricItem[] | undefined>();
    const [visible, setVisible] = useState(false);
    const sectionRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        if (metrics?.length) return;
        let active = true;
        getHomeConfig().then((cfg) => {
            if (active && cfg.lighthouseMetrics?.length) {
                setRemoteMetrics(cfg.lighthouseMetrics);
            }
        });
        return () => {
            active = false;
        };
    }, [metrics]);

    const items = metrics?.length
        ? metrics
        : remoteMetrics?.length
          ? remoteMetrics
          : LIGHTHOUSE_METRICS;

    useEffect(() => {
        const el = sectionRef.current;
        if (!el || visible) return;

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0]?.isIntersecting) {
                    setVisible(true);
                    observer.disconnect();
                }
            },
            { threshold: 0.25 }
        );

        observer.observe(el);
        return () => observer.disconnect();
    }, [visible]);

    return (
        <section
            ref={sectionRef}
            aria-labelledby="lighthouse-heading"
            className="relative mx-auto max-w-6xl px-4 pt-6 pb-24 sm:px-6 sm:pt-10 sm:pb-32"
        >
            <div className="mx-auto max-w-2xl text-center">
                <div className="inline-flex items-center rounded-full border border-[#08738C]/20 bg-[#08738C]/8 px-4 py-1 text-xs font-semibold text-[#08738C] dark:border-cyan-400/25 dark:bg-cyan-950/40 dark:text-cyan-300">
                    کیفیت قابل‌اندازه‌گیری
                </div>
                <h2
                    id="lighthouse-heading"
                    className="mt-4 text-3xl font-black leading-tight tracking-tight text-slate-900 sm:text-4xl lg:text-[42px] dark:text-white"
                >
                    عدد و رقم، نه فقط وعده
                </h2>
                <p className="mt-3 text-xs font-medium text-slate-500 sm:text-sm dark:text-slate-400">
                    میانگین امتیاز Lighthouse در سایت‌هایی که تحویل داده‌ایم
                </p>
            </div>

            <div className="mt-10 rounded-3xl border border-indigo-200/80 bg-gradient-to-l from-cyan-50/75 via-indigo-50/65 to-fuchsia-50/75 px-4 py-8 shadow-[0_12px_36px_rgba(15,23,42,0.05)] backdrop-blur-xl transition-colors duration-300 sm:mt-12 sm:px-8 sm:py-10 dark:border-white/10 dark:bg-gradient-to-l dark:from-[#0c1a2e]/85 dark:via-[#12132b]/85 dark:to-[#1d112b]/85 dark:shadow-none">
                <div className="grid grid-cols-2 gap-6 sm:grid-cols-4 sm:gap-4">
                    {items.map((metric) => (
                        <ScoreRingCard key={metric.id} metric={metric} visible={visible} />
                    ))}
                </div>
            </div>
        </section>
    );
}
