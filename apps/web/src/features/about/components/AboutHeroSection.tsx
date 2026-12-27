'use client'
import { useEffect, useState, type MouseEvent } from "react";
import Link from "next/link";
import { ArrowLeft, Check } from "lucide-react";
import { cn } from "@/lib/cn";
import { getAboutHeroData } from "../api/aboutApi";
import {
    ABOUT_HERO_SECTION_DATA,
    type AboutHeroSectionData,
    type AboutStatCardItem,
} from "../data/aboutHeroData";

interface AboutHeroSectionProps {
    initialData?: AboutHeroSectionData;
    revalidateOnMount?: boolean;
}

export function AboutHeroSection({
    initialData = ABOUT_HERO_SECTION_DATA,
    revalidateOnMount = true,
}: AboutHeroSectionProps) {
    const [data, setData] = useState<AboutHeroSectionData>(initialData);
    const [activeAvatarRole, setActiveAvatarRole] = useState<string | null>(
        null
    );

    const [clusterTilt, setClusterTilt] = useState<{
        nx: number;
        ny: number;
        px: number;
        py: number;
        active: boolean;
    }>({ nx: 0, ny: 0, px: 0, py: 0, active: false });

    useEffect(() => {
        if (!revalidateOnMount) return;
        let mounted = true;
        getAboutHeroData().then((remote) => {
            if (mounted && remote) {
                setData(remote);
            }
        });
        return () => {
            mounted = false;
        };
    }, [revalidateOnMount]);

    const handleClusterMouseMove = (e: MouseEvent<HTMLDivElement>) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const localX = e.clientX - rect.left;
        const localY = e.clientY - rect.top;
        const normX = (localX / rect.width - 0.5) * 2;
        const normY = (localY / rect.height - 0.5) * 2;

        setClusterTilt({
            nx: normX,
            ny: normY,
            px: localX,
            py: localY,
            active: true,
        });
    };

    const handleClusterMouseLeave = () => {
        setClusterTilt((prev) => ({ ...prev, nx: 0, ny: 0, active: false }));
    };

    const renderStatCard = (card: AboutStatCardItem, index: number) => {
        const moveX = clusterTilt.active
            ? -clusterTilt.nx * card.parallaxDepth
            : 0;
        const moveY = clusterTilt.active
            ? -clusterTilt.ny * card.parallaxDepth
            : 0;
        const rotY = clusterTilt.active ? clusterTilt.nx * 7 : 0;
        const rotX = clusterTilt.active ? -clusterTilt.ny * 7 : 0;

        const isGradientCard = card.variant === "primary-gradient";
        const isTeamCard = card.variant === "team-card";

        return (
            <div
                key={card.id}
                style={{
                    transform: `translate3d(${moveX}px, ${moveY}px, 0) rotateX(${rotX}deg) rotateY(${rotY}deg)`,
                    transitionDelay: `${index * 20}ms`,
                }}
                className={cn(
                    "group absolute z-10 rounded-3xl p-4 text-right backdrop-blur-xl transition-[transform,box-shadow,border-color] duration-300 ease-out will-change-transform sm:p-5",
                    card.positionClass,
                    isGradientCard
                        ? "border border-cyan-300/60 bg-gradient-to-br from-cyan-300 via-sky-300 to-indigo-400 shadow-[0_18px_42px_rgba(56,189,248,0.28)] hover:shadow-[0_24px_54px_rgba(99,102,241,0.38)] dark:border-cyan-300/40 dark:from-cyan-300 dark:via-sky-300 dark:to-indigo-400"
                        : "border border-slate-200/85 bg-white/90 shadow-[0_16px_38px_rgba(15,23,42,0.06)] hover:border-cyan-400/60 hover:shadow-[0_22px_48px_rgba(56,189,248,0.14)] dark:border-white/10 dark:bg-[#0f152c]/90 dark:shadow-[0_18px_45px_rgba(0,0,0,0.45)] dark:hover:border-cyan-400/35"
                )}
            >
                {isTeamCard && card.teamAvatars ? (
                    <div>
                        <div className="flex items-center justify-end gap-1.5" dir="ltr">
                            {card.teamAvatars.map((avatar) => {
                                const isSelected = activeAvatarRole === avatar.roleLabel;
                                return (
                                    <button
                                        key={avatar.id}
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setActiveAvatarRole((prev) =>
                                                prev === avatar.roleLabel ? null : avatar.roleLabel
                                            );
                                        }}
                                        onMouseEnter={() => setActiveAvatarRole(avatar.roleLabel)}
                                        onMouseLeave={() => setActiveAvatarRole(null)}
                                        aria-label={avatar.roleLabel}
                                        className={cn(
                                            "flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br text-xs font-black text-white shadow-xs transition-all duration-200 hover:-translate-y-1 hover:scale-110 sm:h-8 sm:w-8",
                                            avatar.badgeGradientClass,
                                            isSelected &&
                                            "scale-110 ring-2 ring-cyan-400 ring-offset-2 ring-offset-white dark:ring-offset-[#0f152c]"
                                        )}
                                    >
                                        {avatar.initial}
                                    </button>
                                );
                            })}
                        </div>

                        <div className="mt-3 text-xs font-black text-slate-900 dark:text-white sm:text-sm">
                            {card.value}
                        </div>
                        <p className="mt-1 text-[10px] leading-5 text-slate-500 transition-all duration-200 dark:text-slate-400 sm:text-[11px]">
                            {activeAvatarRole ?? card.label}
                        </p>
                    </div>
                ) : (
                    <div className="flex flex-col items-end justify-between">
                        <span
                            dir="ltr"
                            className={cn(
                                "font-mono text-2xl font-black tracking-tight transition-transform duration-300 group-hover:scale-105 sm:text-3xl",
                                card.valueColorClass
                            )}
                        >
                            {card.value}
                        </span>
                        <span
                            className={cn(
                                "mt-1 text-[11px] font-bold sm:text-xs",
                                isGradientCard
                                    ? "text-slate-800/90 dark:text-slate-900"
                                    : "text-slate-500 dark:text-slate-400"
                            )}
                        >
                            {card.label}
                        </span>
                    </div>
                )}
            </div>
        );
    };

    return (
        <section
            aria-labelledby="about-hero-heading"
            className="relative mx-auto max-w-6xl px-4 pt-10 pb-20 sm:px-6 sm:pt-14 sm:pb-28"
        >
            <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
                {/* ستون راست: معرفی نوژان تک، دکمه‌ها و بج‌های تضمین کیفیت */}
                <div className="text-right lg:col-span-6">
                    <div className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/20 bg-cyan-500/10 px-4 py-1 text-xs font-bold text-[#08738C] dark:border-cyan-400/25 dark:bg-cyan-500/10 dark:text-cyan-300">
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-cyan-400" />
                        <span>{data.badge}</span>
                    </div>

                    <h1
                        id="about-hero-heading"
                        className="mt-4 text-3xl font-black leading-tight tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:text-[44px]"
                    >
                        <span className="block">{data.headingLine1}</span>
                        <span className="mt-1.5 block bg-gradient-to-l from-indigo-600 via-sky-500 to-cyan-500 bg-clip-text text-transparent dark:from-purple-300 dark:via-indigo-200 dark:to-cyan-300">
                            {data.headingLine2}
                        </span>
                    </h1>

                    <p className="mt-4 max-w-xl text-xs leading-7 text-slate-600 dark:text-slate-300/90 sm:text-sm">
                        {data.description}
                    </p>

                    <div className="mt-7 flex flex-wrap items-center gap-3.5">
                        <Link
                            href={data.primaryCta.href}
                            className="group inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400 via-sky-400 to-indigo-500 px-6 py-3.5 text-xs font-extrabold text-slate-950 shadow-[0_12px_30px_rgba(56,189,248,0.3)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_16px_38px_rgba(56,189,248,0.42)] hover:brightness-105 sm:text-sm"
                        >
                            <span>{data.primaryCta.label}</span>
                            <ArrowLeft className="h-4 w-4 stroke-[2.5] transition-transform duration-200 group-hover:-translate-x-1" />
                        </Link>

                        <Link
                            href={data.secondaryCta.href}
                            className="inline-flex items-center justify-center rounded-2xl border border-slate-200/90 bg-white/85 px-6 py-3.5 text-xs font-bold text-slate-800 shadow-2xs backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-400/60 hover:bg-white dark:border-white/12 dark:bg-[#10162f]/85 dark:text-slate-200 dark:hover:border-cyan-400/40 dark:hover:bg-[#161e3e] sm:text-sm"
                        >
                            {data.secondaryCta.label}
                        </Link>
                    </div>

                    <div className="mt-5 flex flex-wrap items-center gap-2.5">
                        {data.trustBadges.map((badge) => (
                            <span
                                key={badge.id}
                                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-slate-100/80 px-3.5 py-1.5 text-[11px] font-bold text-slate-700 transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-400/50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:border-emerald-400/35"
                            >
                                <Check className="h-3.5 w-3.5 stroke-[2.8] text-emerald-500 dark:text-emerald-400" />
                                <span>{badge.label}</span>
                            </span>
                        ))}
                    </div>
                </div>

                {/* ستون چپ: کلاستر کارت‌های آماری شناور با عمق سه‌بعدی و حلقه‌های پس‌زمینه */}
                <div className="lg:col-span-6">
                    <div
                        onMouseMove={handleClusterMouseMove}
                        onMouseLeave={handleClusterMouseLeave}
                        style={{ perspective: "1100px" }}
                        className="relative mx-auto flex h-[350px] w-full max-w-[470px] items-center justify-center select-none sm:h-[390px]"
                    >
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute -inset-4 rounded-full transition-opacity duration-300"
                            style={{
                                opacity: clusterTilt.active ? 1 : 0.45,
                                background: `radial-gradient(280px circle at ${clusterTilt.px || 220}px ${clusterTilt.py || 180}px, rgba(56, 189, 248, 0.22), rgba(168, 85, 247, 0.1) 45%, transparent 75%)`,
                            }}
                        />

                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute h-64 w-64 rounded-full border border-cyan-500/15 transition-transform duration-700 ease-out dark:border-cyan-400/15 sm:h-72 sm:w-72"
                            style={{
                                transform: clusterTilt.active
                                    ? `rotate(${clusterTilt.nx * 14}deg) scale(1.03)`
                                    : "rotate(0deg) scale(1)",
                            }}
                        />
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute h-44 w-44 rounded-full border border-indigo-500/15 transition-transform duration-700 ease-out dark:border-indigo-400/15 sm:h-52 sm:w-52"
                            style={{
                                transform: clusterTilt.active
                                    ? `rotate(${-clusterTilt.ny * 18}deg) scale(0.98)`
                                    : "rotate(0deg) scale(1)",
                            }}
                        />

                        {data.statCards.map((card, index) => renderStatCard(card, index))}
                    </div>
                </div>
            </div>
        </section>
    );
}