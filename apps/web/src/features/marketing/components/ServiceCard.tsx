"use client";

import { useState, type MouseEvent } from "react";
import Link from "next/link";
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
}

export function ServiceIcon({
    name,
    className = "h-4 w-4 stroke-[2]",
}: {
    name: ServiceIconKey;
    className?: string;
}) {
    switch (name) {
        case "code":
            return <Code2 className={className} />;
        case "ai":
            return <Sparkles className={className} />;
        case "shield":
            return <Shield className={className} />;
        case "globe":
            return <Globe className={className} />;
        case "monitor":
            return <Monitor className={className} />;
        case "trending":
            return <TrendingUp className={className} />;
        default:
            return <Sparkles className={className} />;
    }
}

export function ServiceCard({ service }: ServiceCardProps) {
    const [spotlight, setSpotlight] = useState<{ x: number; y: number; active: boolean }>({
        x: 0,
        y: 0,
        active: false,
    });

    const handleMouseMove = (event: MouseEvent<HTMLAnchorElement>) => {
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

    const href = `/services/${encodeURIComponent(service.id)}`;

    return (
        <Link
            href={href}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            className="group relative flex h-full flex-col justify-between overflow-hidden rounded-3xl border border-slate-200/85 bg-white/90 p-6 text-right shadow-[0_10px_30px_rgba(15,23,42,0.04)] backdrop-blur-xl transition-all duration-300 hover:-translate-y-1.5 hover:border-slate-300/90 hover:shadow-[0_18px_40px_rgba(15,23,42,0.08)] focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60 dark:border-white/10 dark:bg-[#0c1124]/80 dark:shadow-none dark:hover:border-white/20 dark:hover:bg-[#101730]/90 sm:p-7"
        >
            <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-px rounded-3xl transition-opacity duration-300"
                style={{
                    opacity: spotlight.active ? 1 : 0,
                    background: `radial-gradient(280px circle at ${spotlight.x}px ${spotlight.y}px, ${service.glowRgba}, transparent 70%)`,
                }}
            />

            <div className="relative z-10 flex flex-col items-start">
                <div
                    className={cn(
                        "flex h-10 w-10 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3",
                        service.iconBoxLight,
                        service.iconBoxDark
                    )}
                >
                    <ServiceIcon name={service.icon} />
                </div>

                <h3 className="mt-5 text-base font-extrabold text-slate-900 transition-colors group-hover:text-[#08738C] dark:text-white dark:group-hover:text-cyan-300 sm:text-lg">
                    {service.title}
                </h3>

                <p className="mt-2.5 text-xs leading-7 text-slate-600 dark:text-slate-300/90 sm:text-[13px]">
                    {service.shortDescription}
                </p>
            </div>

            <div className="relative z-10 mt-6 pt-1">
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#08738C] transition-all duration-200 group-hover:gap-1.5 dark:text-cyan-400">
                    <span>مشاهده جزئیات خدمت</span>
                    <ArrowUpLeft className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-x-0.5 group-hover:-translate-y-0.5" />
                </span>
            </div>
        </Link>
    );
}