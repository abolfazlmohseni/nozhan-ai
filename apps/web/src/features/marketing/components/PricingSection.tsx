"use client";

import { useEffect, useState, type MouseEvent } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { cn } from "@/lib/cn";
import { getPricingPackages } from "../api/marketingApi";
import {
    PRICING_PACKAGES,
    type PricingPackageItem,
} from "../data/portfolioAndPricing";

function PricingCard({ pkg }: { pkg: PricingPackageItem }) {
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
                "group relative flex h-full flex-col justify-between overflow-hidden rounded-3xl border p-6 text-right backdrop-blur-xl transition-all duration-300 hover:-translate-y-1.5 sm:p-7",
                pkg.featured
                    ? "border-purple-400/70 bg-gradient-to-b from-fuchsia-100/85 via-purple-100/75 to-indigo-100/85 shadow-[0_18px_45px_rgba(147,51,234,0.14)] lg:-translate-y-2 lg:hover:-translate-y-3 dark:border-purple-400/35 dark:bg-gradient-to-b dark:from-[#2c1538]/95 dark:via-[#1e1233]/92 dark:to-[#131129]/95 dark:shadow-[0_18px_45px_rgba(126,34,206,0.22)]"
                    : "border-slate-200/85 bg-white/90 shadow-[0_12px_32px_rgba(15,23,42,0.04)] hover:border-slate-300 dark:border-white/10 dark:bg-[#0d1226]/85 dark:shadow-none dark:hover:border-white/20"
            )}
        >
            <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-px rounded-3xl transition-opacity duration-300"
                style={{
                    opacity: spotlight.active ? 1 : 0,
                    background: `radial-gradient(280px circle at ${spotlight.x}px ${spotlight.y}px, ${pkg.glowRgba}, transparent 72%)`,
                }}
            />

            <div className="relative z-10">
                {pkg.badge ? (
                    <div className="mb-3 flex justify-center">
                        <span className="inline-flex items-center rounded-full bg-purple-900/90 px-3.5 py-1 text-[11px] font-semibold text-white dark:bg-purple-950/90 dark:text-purple-200">
                            {pkg.badge}
                        </span>
                    </div>
                ) : null}

                <h3
                    className={cn(
                        "text-base font-extrabold text-slate-900 sm:text-lg dark:text-white",
                        pkg.featured && "text-center"
                    )}
                >
                    {pkg.title}
                </h3>

                <div
                    className={cn(
                        "mt-3 flex items-baseline gap-1.5",
                        pkg.featured && "justify-center"
                    )}
                >
                    <span
                        className={cn(
                            "text-2xl font-black tracking-tight sm:text-3xl",
                            pkg.id === "wordpress-basic" && "text-emerald-700 dark:text-emerald-400",
                            pkg.id === "wordpress-pro" && "text-pink-700 dark:text-pink-400",
                            pkg.id === "custom-code" && "text-[#08738C] dark:text-cyan-400"
                        )}
                    >
                        {pkg.priceValue}
                    </span>
                    {pkg.priceTrail ? (
                        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                            {pkg.priceTrail}
                        </span>
                    ) : null}
                </div>

                <ul className="mt-6 space-y-3">
                    {pkg.features.map((feat) => (
                        <li
                            key={feat}
                            className="flex items-center gap-2.5 text-xs font-medium text-slate-700 transition-transform duration-200 group-hover:translate-x-[-2px] dark:text-slate-200"
                        >
                            <Check
                                className={cn(
                                    "h-4 w-4 shrink-0 stroke-[2.5]",
                                    pkg.featured
                                        ? "text-purple-700 dark:text-pink-400"
                                        : "text-emerald-600 dark:text-emerald-400"
                                )}
                            />
                            <span>{feat}</span>
                        </li>
                    ))}
                </ul>
            </div>

            <div className="relative z-10 mt-7">
                <Link
                    href={pkg.href}
                    className={cn(
                        "flex w-full items-center justify-center rounded-xl px-4 py-2.5 text-xs font-bold transition-all duration-200",
                        pkg.featured
                            ? "bg-gradient-to-r from-indigo-500 via-purple-500 to-cyan-400 text-slate-950 shadow-md shadow-purple-500/20 hover:brightness-105"
                            : "border border-slate-200/90 bg-white/90 text-slate-800 hover:border-[#08738C]/40 hover:text-[#08738C] dark:border-white/12 dark:bg-white/[0.04] dark:text-slate-200 dark:hover:border-cyan-400/40 dark:hover:text-cyan-300"
                    )}
                >
                    {pkg.ctaLabel}
                </Link>
            </div>
        </div>
    );
}

export function PricingSection({
    initialPackages,
}: {
    initialPackages?: PricingPackageItem[];
}) {
    const [packages, setPackages] = useState<PricingPackageItem[]>(
        initialPackages?.length ? initialPackages : PRICING_PACKAGES
    );

    useEffect(() => {
        if (initialPackages?.length) return;
        getPricingPackages().then(setPackages).catch(() => { });
    }, [initialPackages]);

    return (
        <section
            id="pricing"
            aria-labelledby="pricing-heading"
            className="relative mx-auto max-w-6xl px-4 pt-6 pb-24 sm:px-6 sm:pt-10 sm:pb-32"
        >
            <div className="mx-auto max-w-2xl text-center">
                <div className="inline-flex items-center rounded-full border border-[#08738C]/20 bg-[#08738C]/8 px-4 py-1 text-xs font-semibold text-[#08738C] dark:border-cyan-400/25 dark:bg-cyan-950/40 dark:text-cyan-300">
                    پکیج‌ها
                </div>
                <h2
                    id="pricing-heading"
                    className="mt-4 text-3xl font-black leading-tight tracking-tight text-slate-900 sm:text-4xl lg:text-[42px] dark:text-white"
                >
                    مسیر مناسب خودتان را انتخاب کنید
                </h2>
                <p className="mt-3 text-xs font-medium text-slate-500 sm:text-sm dark:text-slate-400">
                    قیمت‌ها نمونه‌اند؛ برآورد دقیق در جلسهٔ مشاورهٔ رایگان ارائه می‌شود
                </p>
            </div>

            <div className="mt-12 grid grid-cols-1 items-stretch gap-6 lg:grid-cols-3 lg:gap-6">
                {packages.map((pkg) => (
                    <PricingCard key={pkg.id} pkg={pkg} />
                ))}
            </div>
        </section>
    );
}
