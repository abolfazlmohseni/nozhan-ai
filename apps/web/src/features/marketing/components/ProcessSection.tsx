"use client";

import { useEffect, useState, type MouseEvent } from "react";
import { cn } from "@/lib/cn";
import { getHomeConfig } from "../api/marketingApi";
import { PROCESS_STEPS, type ProcessStepItem } from "../data/processSteps";

function ProcessStepCard({ step }: { step: ProcessStepItem }) {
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
            className="group relative flex min-h-[215px] flex-col justify-start overflow-hidden rounded-3xl border border-slate-200/85 bg-white/90 p-6 text-right shadow-[0_10px_30px_rgba(15,23,42,0.04)] backdrop-blur-xl transition-all duration-300 hover:-translate-y-1.5 hover:border-slate-300 hover:shadow-[0_18px_38px_rgba(15,23,42,0.08)] sm:p-7 dark:border-white/10 dark:bg-[#0d1226]/85 dark:shadow-none dark:hover:border-white/20"
        >
            <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-px rounded-3xl transition-opacity duration-300"
                style={{
                    opacity: spotlight.active ? 1 : 0,
                    background: `radial-gradient(240px circle at ${spotlight.x}px ${spotlight.y}px, ${step.glowRgba}, transparent 72%)`,
                }}
            />
            <span
                className={cn(
                    "relative z-10 text-3xl font-black tracking-tight transition-transform duration-300 group-hover:scale-105 sm:text-5xl",
                    step.numberLightClass,
                    step.numberDarkClass
                )}
            >
                {step.stepNumber}
            </span>
            <span
                aria-hidden="true"
                className={cn(
                    "relative z-10 mt-3 h-[2px] w-7 rounded-full bg-gradient-to-l transition-all duration-300 group-hover:w-12",
                    step.barGradientClass
                )}
            />
            <h3 className="relative z-10 mt-4 text-base font-extrabold text-slate-900 sm:text-[17px] dark:text-white">
                {step.title}
            </h3>
            <p className="relative z-10 mt-2.5 text-xs leading-6 text-slate-600 dark:text-slate-300/90">
                {step.description}
            </p>
        </div>
    );
}

export function ProcessSection({ steps }: { steps?: ProcessStepItem[] }) {
    const [remoteSteps, setRemoteSteps] = useState<ProcessStepItem[] | undefined>();

    useEffect(() => {
        if (steps?.length) return;
        let active = true;
        getHomeConfig().then((cfg) => {
            if (active && cfg.processSteps?.length) setRemoteSteps(cfg.processSteps);
        });
        return () => {
            active = false;
        };
    }, [steps]);

    const items = steps?.length
        ? steps
        : remoteSteps?.length
          ? remoteSteps
          : PROCESS_STEPS;

    return (
        <section
            aria-labelledby="process-heading"
            className="relative mx-auto max-w-6xl px-4 pt-6 pb-24 sm:px-6 sm:pt-10 sm:pb-32"
        >
            <div className="mx-auto max-w-2xl text-center">
                <div className="inline-flex items-center rounded-full border border-[#08738C]/20 bg-[#08738C]/8 px-4 py-1 text-xs font-semibold text-[#08738C] dark:border-cyan-400/25 dark:bg-cyan-950/40 dark:text-cyan-300">
                    روند کار
                </div>
                <h2
                    id="process-heading"
                    className="mt-4 text-3xl font-black leading-tight tracking-tight text-slate-900 sm:text-4xl lg:text-[42px] dark:text-white"
                >
                    از ایده تا راه‌اندازی، در چهار گام
                </h2>
                <p className="mt-3 text-xs font-medium text-slate-500 sm:text-sm dark:text-slate-400">
                    شفاف، سریع و بدون غافلگیری
                </p>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
                {items.map((step, index) => (
                    <ProcessStepCard
                        key={step.id || `process-${step.stepNumber || index}-${index}`}
                        step={step}
                    />
                ))}
            </div>
        </section>
    );
}
