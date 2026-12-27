"use client";

import { useEffect, useState, type MouseEvent } from "react";
import { Eye, Quote, Target, Users, Zap } from "lucide-react";
import { cn } from "@/lib/cn";
import { getAboutMissionData } from "../api/aboutApi";
import {
    ABOUT_MISSION_SECTION_DATA,
    type AboutMissionIconKey,
    type AboutMissionSectionData,
} from "../data/aboutMissionData";

interface AboutMissionSectionProps {
    initialData?: AboutMissionSectionData;
}

function renderPrincipleIcon(iconKey: AboutMissionIconKey) {
    switch (iconKey) {
        case "target":
            return <Target className="h-4 w-4 stroke-[2.3]" />;
        case "eye":
            return <Eye className="h-4 w-4 stroke-[2.3]" />;
        case "users":
            return <Users className="h-4 w-4 stroke-[2.3]" />;
        case "zap":
            return <Zap className="h-4 w-4 stroke-[2.3]" />;
    }
}

export function AboutMissionSection({
    initialData = ABOUT_MISSION_SECTION_DATA,
}: AboutMissionSectionProps) {
    const [data, setData] = useState<AboutMissionSectionData>(initialData);
    const [highlightedId, setHighlightedId] = useState<string | null>(null);
    const [missionSpotlight, setMissionSpotlight] = useState<{
        x: number;
        y: number;
        active: boolean;
    }>({ x: 0, y: 0, active: false });

    useEffect(() => {
        let mounted = true;
        getAboutMissionData().then((remote) => {
            if (mounted && remote) {
                setData(remote);
            }
        });
        return () => {
            mounted = false;
        };
    }, []);

    const handleMissionMouseMove = (e: MouseEvent<HTMLDivElement>) => {
        const rect = e.currentTarget.getBoundingClientRect();
        setMissionSpotlight({
            x: e.clientX - rect.left,
            y: e.clientY - rect.top,
            active: true,
        });
    };

    return (
        <section
            aria-labelledby="about-mission-heading"
            className="relative mx-auto max-w-6xl px-4 pt-6 pb-24 sm:px-6 sm:pt-10 sm:pb-32"
        >
            {/* هدر وسط‌چین سکشن */}
            <div className="mx-auto max-w-2xl text-center">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/20 bg-cyan-500/10 px-4 py-1 text-xs font-bold text-[#08738C] dark:border-cyan-400/25 dark:bg-cyan-500/10 dark:text-cyan-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
                    <span>{data.badge}</span>
                </div>

                <h2
                    id="about-mission-heading"
                    className="mt-4 text-3xl font-black leading-tight tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:text-[42px]"
                >
                    {data.heading}
                </h2>

                <p className="mt-2.5 text-xs font-medium text-slate-500 dark:text-slate-400 sm:text-sm">
                    {data.subtitle}
                </p>
            </div>

            {/* بدنه دو ستونه: کارت مأموریت در راست و گرید ۲×۲ اصول در چپ */}
            <div className="mt-12 grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12 lg:gap-7">
                {/* ستون راست: کارت مأموریت ما */}
                <div className="lg:col-span-5">
                    <div
                        onMouseMove={handleMissionMouseMove}
                        onMouseLeave={() =>
                            setMissionSpotlight((prev) => ({ ...prev, active: false }))
                        }
                        onClick={() =>
                            setHighlightedId((prev) =>
                                prev === "mission-quote" ? null : "mission-quote"
                            )
                        }
                        className={cn(
                            "group relative flex h-full min-h-[340px] cursor-pointer flex-col justify-between overflow-hidden rounded-[30px] border border-cyan-300/50 bg-gradient-to-br from-cyan-400 via-sky-500 to-indigo-600 p-6 text-right text-white shadow-[0_20px_50px_rgba(79,70,229,0.22)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_26px_65px_rgba(99,102,241,0.34)] dark:border-indigo-400/30 dark:from-[#1d5f78] dark:via-[#2c3f8f] dark:to-[#6c2bd9] dark:shadow-[0_24px_60px_rgba(76,29,149,0.42)] sm:p-8",
                            highlightedId === "mission-quote" &&
                            "ring-2 ring-white/80 dark:ring-cyan-300/70"
                        )}
                    >
                        {/* هاله نوری دنبال‌کننده موس */}
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute -inset-px rounded-[30px] transition-opacity duration-300"
                            style={{
                                opacity: missionSpotlight.active ? 1 : 0,
                                background: `radial-gradient(280px circle at ${missionSpotlight.x}px ${missionSpotlight.y}px, rgba(255, 255, 255, 0.24), transparent 72%)`,
                            }}
                        />

                        {/* بخش بالایی: آیکون نقل‌قول و عنوان مأموریت ما */}
                        <div className="relative z-10 flex flex-col items-end">
                            <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/25 bg-white/15 text-white backdrop-blur-md transition-all duration-300 group-hover:-translate-y-0.5 group-hover:scale-105 group-hover:rotate-3">
                                <Quote className="h-5 w-5" />
                            </span>

                            <span className="mt-4 text-xs font-bold text-white/85">
                                {data.missionCard.label}
                            </span>

                            <h3 className="mt-3 text-2xl font-black leading-snug text-white sm:text-[26px]">
                                {data.missionCard.quoteTitle}
                            </h3>
                        </div>

                        {/* بخش پایینی: توضیح تکمیلی */}
                        <p className="relative z-10 mt-8 text-xs leading-6 text-white/85 sm:text-sm">
                            {data.missionCard.quoteBody}
                        </p>
                    </div>
                </div>

                {/* ستون چپ: گرید ۲×۲ کارت‌های اصول اعتماد */}
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:col-span-7">
                    {data.principles.map((item) => {
                        const isSelected = highlightedId === item.id;
                        return (
                            <div
                                key={item.id}
                                onClick={() =>
                                    setHighlightedId((prev) => (prev === item.id ? null : item.id))
                                }
                                className={cn(
                                    "group relative flex min-h-[160px] cursor-pointer flex-col justify-between overflow-hidden rounded-[26px] border border-slate-200/85 bg-white/90 p-5 text-right shadow-[0_14px_34px_rgba(15,23,42,0.05)] backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:-translate-x-0.5 hover:shadow-[0_20px_46px_rgba(15,23,42,0.09)] dark:border-white/10 dark:bg-[#0d1226]/90 dark:shadow-[0_18px_45px_rgba(0,0,0,0.42)] dark:hover:shadow-[0_22px_52px_rgba(0,0,0,0.6)] sm:p-6",
                                    item.hoverBorderClass,
                                    isSelected && "ring-2 ring-cyan-400/70 dark:ring-cyan-400/50"
                                )}
                            >
                                {/* درخشش ملایم گوشه بالا-راست در هاور */}
                                <div
                                    aria-hidden="true"
                                    className="pointer-events-none absolute -top-10 -right-10 h-28 w-28 rounded-full opacity-0 blur-2xl transition-opacity duration-300 group-hover:opacity-100"
                                    style={{ backgroundColor: item.glowColor }}
                                />

                                {/* باکس آیکون بالا-راست */}
                                <div className="relative z-10 flex items-center justify-end">
                                    <span
                                        className={cn(
                                            "flex h-9 w-9 items-center justify-center rounded-xl transition-all duration-300 group-hover:scale-110 group-hover:-rotate-3",
                                            item.iconBoxClass
                                        )}
                                    >
                                        {renderPrincipleIcon(item.iconKey)}
                                    </span>
                                </div>

                                {/* عنوان و توضیح کارت */}
                                <div className="relative z-10 mt-4">
                                    <h3 className="text-base font-black text-slate-900 transition-colors duration-200 group-hover:text-indigo-700 dark:text-white dark:group-hover:text-cyan-300">
                                        {item.title}
                                    </h3>
                                    <p className="mt-1.5 text-xs leading-6 text-slate-500 dark:text-slate-400">
                                        {item.description}
                                    </p>
                                </div>

                                {/* خط گرادیانتی ظریف پایین کارت که در هاور نمایان می‌شود */}
                                <div
                                    aria-hidden="true"
                                    className="absolute right-6 bottom-0 left-6 h-[2px] origin-right scale-x-0 bg-gradient-to-l from-cyan-400 via-indigo-500 to-purple-500 transition-transform duration-300 group-hover:scale-x-100"
                                />
                            </div>
                        );
                    })}
                </div>
            </div>
        </section>
    );
}