"use client";

import { useEffect, useState, type MouseEvent } from "react";
import { Check, Code2, LifeBuoy, PenTool, Search } from "lucide-react";
import { cn } from "@/lib/cn";
import { getAboutTeamData } from "../api/aboutApi";
import {
    ABOUT_TEAM_SECTION_DATA,
    type AboutTeamIconKey,
    type AboutTeamSectionData,
    type AboutTeamUnitCard,
} from "../data/aboutTeamData";

interface AboutTeamSectionProps {
    initialData?: AboutTeamSectionData;
}

function renderUnitIcon(iconKey: AboutTeamIconKey) {
    switch (iconKey) {
        case "code":
            return <Code2 className="h-4 w-4 stroke-[2.3]" />;
        case "pen":
            return <PenTool className="h-4 w-4 stroke-[2.3]" />;
        case "lifebuoy":
            return <LifeBuoy className="h-4 w-4 stroke-[2.3]" />;
        case "search":
            return <Search className="h-4 w-4 stroke-[2.3]" />;
    }
}

export function AboutTeamSection({
    initialData = ABOUT_TEAM_SECTION_DATA,
}: AboutTeamSectionProps) {
    const [data, setData] = useState<AboutTeamSectionData>(initialData);
    const [selectedUnit, setSelectedUnit] = useState<AboutTeamUnitCard | null>(
        null
    );
    const [cardTilts, setCardTilts] = useState<
        Record<
            string,
            { rx: number; ry: number; x: number; y: number; active: boolean }
        >
    >({});

    useEffect(() => {
        let mounted = true;
        getAboutTeamData().then((remote) => {
            if (mounted && remote) {
                setData(remote);
            }
        });
        return () => {
            mounted = false;
        };
    }, []);

    const handleCardMouseMove = (
        e: MouseEvent<HTMLDivElement>,
        unitId: string
    ) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const nx = (x / rect.width - 0.5) * 2;
        const ny = (y / rect.height - 0.5) * 2;

        setCardTilts((prev) => ({
            ...prev,
            [unitId]: {
                rx: -ny * 6,
                ry: nx * 6,
                x,
                y,
                active: true,
            },
        }));
    };

    const handleCardMouseLeave = (unitId: string) => {
        setCardTilts((prev) => ({
            ...prev,
            [unitId]: {
                ...(prev[unitId] ?? { rx: 0, ry: 0, x: 0, y: 0 }),
                rx: 0,
                ry: 0,
                active: false,
            },
        }));
    };

    return (
        <section
            aria-labelledby="about-team-heading"
            className="relative mx-auto max-w-6xl px-4 pt-6 pb-24 sm:px-6 sm:pt-10 sm:pb-32"
        >
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-10">
                {/* ستون چپ: گرید ۲×۲ واحدهای تیم */}
                <div className="order-2 lg:order-1 lg:col-span-6">
                    <div
                        className="grid grid-cols-1 gap-5 sm:grid-cols-2"
                        style={{ perspective: "1000px" }}
                    >
                        {data.units.map((unit) => {
                            const tilt = cardTilts[unit.id] ?? {
                                rx: 0,
                                ry: 0,
                                x: 0,
                                y: 0,
                                active: false,
                            };
                            const isSelected = selectedUnit?.id === unit.id;

                            return (
                                <div
                                    key={unit.id}
                                    onMouseMove={(e) => handleCardMouseMove(e, unit.id)}
                                    onMouseLeave={() => handleCardMouseLeave(unit.id)}
                                    onClick={() =>
                                        setSelectedUnit((prev) =>
                                            prev?.id === unit.id ? null : unit
                                        )
                                    }
                                    style={{
                                        transform: `translate3d(0, ${tilt.active ? "-4px" : "0px"}, 0) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
                                    }}
                                    className={cn(
                                        "group relative flex min-h-[162px] cursor-pointer flex-col justify-between overflow-hidden rounded-[26px] border border-slate-200/85 bg-white/90 p-5 text-right shadow-[0_14px_34px_rgba(15,23,42,0.05)] backdrop-blur-xl transition-[transform,box-shadow,border-color] duration-200 ease-out will-change-transform hover:border-cyan-400/60 hover:shadow-[0_20px_46px_rgba(15,23,42,0.1)] dark:border-white/10 dark:bg-[#0d1226]/90 dark:shadow-[0_18px_45px_rgba(0,0,0,0.42)] dark:hover:border-cyan-400/35 dark:hover:shadow-[0_22px_52px_rgba(0,0,0,0.62)]",
                                        isSelected &&
                                        "ring-2 ring-cyan-400/80 dark:ring-cyan-400/60"
                                    )}
                                >
                                    {/* هاله نوری دنبال‌کننده موس */}
                                    <div
                                        aria-hidden="true"
                                        className="pointer-events-none absolute -inset-px rounded-[26px] transition-opacity duration-200"
                                        style={{
                                            opacity: tilt.active ? 1 : 0,
                                            background: `radial-gradient(190px circle at ${tilt.x}px ${tilt.y}px, rgba(${unit.glowRgb}, 0.18), transparent 72%)`,
                                        }}
                                    />

                                    {/* ردیف بالا: بج تعداد نفرات در چپ و باکس آیکون در راست */}
                                    <div className="relative z-10 flex items-start justify-between gap-2">
                                        <span
                                            className={cn(
                                                "rounded-full border px-2.5 py-1 text-[11px] font-extrabold transition-transform duration-200 group-hover:scale-105",
                                                unit.badgeClass
                                            )}
                                        >
                                            {unit.headcountLabel}
                                        </span>

                                        <span
                                            className={cn(
                                                "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3",
                                                unit.iconBoxClass
                                            )}
                                        >
                                            {renderUnitIcon(unit.iconKey)}
                                        </span>
                                    </div>

                                    {/* عنوان واحد و خلاصه مهارت‌ها */}
                                    <div className="relative z-10 mt-4">
                                        <h3 className="text-sm font-black text-slate-900 transition-colors duration-200 group-hover:text-indigo-700 dark:text-white dark:group-hover:text-cyan-300 sm:text-base">
                                            {unit.title}
                                        </h3>
                                        <p
                                            dir="ltr"
                                            className="mt-1 text-right text-[11px] text-slate-500 dark:text-slate-400"
                                        >
                                            {unit.skillsSummary}
                                        </p>
                                    </div>

                                    {/* خط رنگی پایین کارت */}
                                    <div
                                        aria-hidden="true"
                                        className={cn(
                                            "absolute right-5 bottom-0 left-5 h-[2px] origin-right scale-x-35 rounded-full bg-gradient-to-l transition-transform duration-300 group-hover:scale-x-100",
                                            unit.accentLineClass
                                        )}
                                    />
                                </div>
                            );
                        })}
                    </div>

                    {/* باکس توضیح تکمیلی واحد انتخاب‌شده در صورت کلیک */}
                    {selectedUnit && (
                        <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-cyan-400/35 bg-cyan-500/[0.06] px-4 py-3 text-right backdrop-blur-md dark:border-cyan-400/25 dark:bg-cyan-400/[0.07]">
                            <div>
                                <div className="flex items-center gap-2">
                                    <span className="text-xs font-black text-slate-900 dark:text-white">
                                        {selectedUnit.title}
                                    </span>
                                    <span className="rounded-full bg-cyan-500/15 px-2 py-0.5 text-[10px] font-bold text-cyan-700 dark:text-cyan-300">
                                        {selectedUnit.headcountLabel}
                                    </span>
                                </div>
                                <p className="mt-1 text-xs leading-6 text-slate-600 dark:text-slate-300">
                                    {selectedUnit.responsibilities}
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={() => setSelectedUnit(null)}
                                className="cursor-pointer rounded-xl border border-slate-200/80 bg-white/80 px-3 py-1.5 text-[11px] font-bold text-slate-600 transition hover:bg-white dark:border-white/10 dark:bg-white/[0.05] dark:text-slate-300"
                            >
                                بستن
                            </button>
                        </div>
                    )}
                </div>

                {/* ستون راست: معرفی تیم و سه تعهد کلیدی */}
                <div className="order-1 text-right lg:order-2 lg:col-span-6">
                    <div className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/20 bg-cyan-500/10 px-4 py-1 text-xs font-bold text-[#08738C] dark:border-cyan-400/25 dark:bg-cyan-500/10 dark:text-cyan-300">
                        <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
                        <span>{data.badge}</span>
                    </div>

                    <h2
                        id="about-team-heading"
                        className="mt-4 text-3xl font-black leading-tight tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:text-[42px]"
                    >
                        {data.heading}
                    </h2>

                    <p className="mt-4 text-xs leading-7 text-slate-600 dark:text-slate-300/90 sm:text-sm">
                        {data.description}
                    </p>

                    <ul className="mt-6 space-y-3">
                        {data.commitments.map((commitment) => (
                            <li
                                key={commitment.id}
                                className="group flex items-center justify-end gap-3 text-xs font-bold text-slate-700 transition-transform duration-200 hover:-translate-x-1 dark:text-slate-200 sm:text-sm"
                            >
                                <span>{commitment.label}</span>
                                <span
                                    className={cn(
                                        "flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition-transform duration-200 group-hover:scale-110",
                                        commitment.checkBoxClass
                                    )}
                                >
                                    <Check
                                        className={cn("h-3.5 w-3.5 stroke-[2.8]", commitment.checkIconClass)}
                                    />
                                </span>
                            </li>
                        ))}
                    </ul>
                </div>
            </div>
        </section>
    );
}