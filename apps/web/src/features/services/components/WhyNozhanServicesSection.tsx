"use client";

import { useEffect, useState, type MouseEvent } from "react";
import { cn } from "@/lib/cn";
import { getWhyNozhanSteps } from "../api/servicesApi";
import {
    WHY_NOZHAN_STEPS,
    type WhyNozhanStepItem,
} from "../data/servicesSectionsData";

function WhyNozhanCard({ item }: { item: WhyNozhanStepItem }) {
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
            className="group relative flex h-full flex-col justify-between overflow-hidden rounded-3xl border border-slate-200/85 bg-white/90 p-5 text-right shadow-[0_10px_30px_rgba(15,23,42,0.04)] backdrop-blur-xl transition-all duration-300 hover:-translate-y-1.5 hover:border-slate-300 dark:border-white/10 dark:bg-[#0d1226]/85 dark:shadow-none dark:hover:border-white/20 sm:p-6"
        >
            {/* هاله نوری دنبال‌کننده موس */}
            <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-px rounded-3xl transition-opacity duration-300"
                style={{
                    opacity: spotlight.active ? 1 : 0,
                    background: `radial-gradient(240px circle at ${spotlight.x}px ${spotlight.y}px, ${item.glowRgba}, transparent 72%)`,
                }}
            />

            {/* عدد واترمارک بزرگ پایین-چپ */}
            <span
                aria-hidden="true"
                className={cn(
                    "pointer-events-none absolute -bottom-3 left-2 font-mono text-6xl font-black leading-none select-none transition-transform duration-300 group-hover:translate-y-[-4px] group-hover:scale-105",
                    item.watermarkColorClass
                )}
            >
                {item.numberLabel}
            </span>

            <div className="relative z-10">
                {/* بج شماره در بالا-چپ */}
                <div className="flex justify-end">
                    <span
                        className={cn(
                            "inline-flex h-6 min-w-8 items-center justify-center rounded-md px-2 font-mono text-[11px] font-black shadow-2xs transition-transform duration-200 group-hover:scale-105",
                            item.badgeBgClass
                        )}
                    >
                        {item.numberLabel}
                    </span>
                </div>

                <h3 className="mt-4 text-sm font-extrabold text-slate-900 dark:text-white sm:text-base">
                    {item.title}
                </h3>

                <p className="mt-2.5 text-xs leading-7 text-slate-600 dark:text-slate-300/90">
                    {item.description}
                </p>
            </div>
        </div>
    );
}

export function WhyNozhanServicesSection() {
    const [steps, setSteps] = useState<WhyNozhanStepItem[]>(WHY_NOZHAN_STEPS);

    useEffect(() => {
        let active = true;
        getWhyNozhanSteps().then((remote) => {
            if (active && remote.length > 0) setSteps(remote);
        });
        return () => {
            active = false;
        };
    }, []);

    return (
        <section
            aria-labelledby="why-nozhan-services-heading"
            className="relative mx-auto max-w-6xl px-4 pt-6 pb-24 sm:px-6 sm:pt-10 sm:pb-28"
        >
            {/* هدر وسط‌چین */}
            <div className="mx-auto max-w-2xl text-center">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/20 bg-cyan-500/10 px-4 py-1 text-xs font-semibold text-[#08738C] dark:border-cyan-400/25 dark:bg-cyan-500/10 dark:text-cyan-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
                    <span>چرا نوژان تک؟</span>
                </div>

                <h2
                    id="why-nozhan-services-heading"
                    className="mt-4 text-3xl font-black leading-tight tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:text-[42px]"
                >
                    از شروع پروژه تا بعد از تحویل کنار شما هستیم
                </h2>

                <p className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400 sm:text-sm">
                    قبل از شروع، محدودهٔ کار و زمان تحویل را روشن می‌کنیم.
                </p>
            </div>

            {/* گرید ۴ ستونه مراحل/مزایا */}
            <div className="mt-12 grid grid-cols-1 items-stretch gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {steps.map((item) => (
                    <WhyNozhanCard key={item.id} item={item} />
                ))}
            </div>
        </section>
    );
}