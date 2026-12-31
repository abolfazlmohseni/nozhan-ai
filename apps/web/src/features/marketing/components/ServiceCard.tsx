"use client";

import { useState, type MouseEvent } from "react";
import {
    ArrowUpLeft,
    Code2,
    Globe,
    Monitor,
    Shield,
    Sparkles,
    TrendingUp,
} from "lucide-react";
import { cn } from "@/lib/cn";
import type { ServiceIconKey, ServiceItem } from "../data/services";

interface ServiceCardProps {
    service: ServiceItem;
    onSelect: (service: ServiceItem) => void;
}

function ServiceIcon({ name }: { name: ServiceIconKey }) {
    const iconClass = "h-4 w-4 stroke-[2]";
    switch (name) {
        case "code":
            return <Code2 className={iconClass} />;
        case "ai":
            return <Sparkles className={iconClass} />;
        case "shield":
            return <Shield className={iconClass} />;
        case "globe":
            return <Globe className={iconClass} />;
        case "monitor":
            return <Monitor className={iconClass} />;
        case "trending":
            return <TrendingUp className={iconClass} />;
        default:
            return <Sparkles className={iconClass} />;
    }
}

export function ServiceCard({ service, onSelect }: ServiceCardProps) {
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

    const handleMouseLeave = () => {
        setSpotlight((prev) => ({ ...prev, active: false }));
    };

    return (
        <div
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            className="group relative flex h-full flex-col justify-between overflow-hidden rounded-3xl border border-slate-200/85 bg-white/90 p-6 text-right shadow-[0_10px_30px_rgba(15,23,42,0.04)] backdrop-blur-xl transition-all duration-300 hover:-translate-y-1.5 hover:border-slate-300/90 hover:shadow-[0_18px_40px_rgba(15,23,42,0.08)] dark:border-white/10 dark:bg-[#0c1124]/80 dark:shadow-none dark:hover:border-white/20 dark:hover:bg-[#101730]/90 sm:p-7"
        >
            {/* هاله نوری دنبال‌کننده موس */}
            <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-px rounded-3xl transition-opacity duration-300"
                style={{
                    opacity: spotlight.active ? 1 : 0,
                    background: `radial-gradient(280px circle at ${spotlight.x}px ${spotlight.y}px, ${service.glowRgba}, transparent 70%)`,
                }}
            />

            <div className="relative z-10 flex flex-col items-start">
                {/* باکس آیکون */}
                <div
                    className={cn(
                        "flex h-10 w-10 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3",
                        service.iconBoxLight,
                        service.iconBoxDark
                    )}
                >
                    <ServiceIcon name={service.icon} />
                </div>

                {/* عنوان خدمت */}
                <h3 className="mt-5 text-base font-extrabold text-slate-900 transition-colors dark:text-white sm:text-lg">
                    {service.title}
                </h3>

                {/* توضیح کوتاه */}
                <p className="mt-2.5 text-xs leading-7 text-slate-600 dark:text-slate-300/90 sm:text-[13px]">
                    {service.shortDescription}
                </p>
            </div>

            {/* لینک بیشتر بدانید */}
            <div className="relative z-10 mt-6 pt-1">
                <button
                    type="button"
                    onClick={() => onSelect(service)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#08738C] transition-all duration-200 hover:gap-1.5 dark:text-cyan-400"
                >
                    <span>بیشتر بدانید</span>
                    <ArrowUpLeft className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-x-0.5 group-hover:-translate-y-0.5" />
                </button>
            </div>
        </div>
    );
}