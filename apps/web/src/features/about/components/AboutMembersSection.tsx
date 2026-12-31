"use client";

import { useEffect, useState, type MouseEvent } from "react";
import Link from "next/link";
import {
    AlertTriangle,
    ArrowLeft,
    Camera,
    Check,
    Heart,
    Link2,
    Mail,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { getAboutMembersData } from "../api/aboutApi";
import {
    ABOUT_MEMBERS_SECTION_DATA,
    type AboutMembersSectionData,
    type AboutTeamMemberItem,
} from "../data/aboutMembersData";

interface AboutMembersSectionProps {
    initialData?: AboutMembersSectionData;
}

export function AboutMembersSection({
    initialData = ABOUT_MEMBERS_SECTION_DATA,
}: AboutMembersSectionProps) {
    const [data, setData] = useState<AboutMembersSectionData>(initialData);
    const [selectedMember, setSelectedMember] =
        useState<AboutTeamMemberItem | null>(null);
    const [copiedEmailId, setCopiedEmailId] = useState<string | null>(null);
    const [cardTilts, setCardTilts] = useState<
        Record<
            string,
            { rx: number; ry: number; x: number; y: number; active: boolean }
        >
    >({});

    useEffect(() => {
        let mounted = true;
        getAboutMembersData().then((remote) => {
            if (mounted && remote) {
                setData(remote);
            }
        });
        return () => {
            mounted = false;
        };
    }, []);

    const featuredMembers = data.members.filter((m) => m.featured);
    const regularMembers = data.members.filter((m) => !m.featured);

    const handleCardMouseMove = (
        e: MouseEvent<HTMLDivElement>,
        memberId: string
    ) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const nx = (x / rect.width - 0.5) * 2;
        const ny = (y / rect.height - 0.5) * 2;

        setCardTilts((prev) => ({
            ...prev,
            [memberId]: {
                rx: -ny * 5,
                ry: nx * 5,
                x,
                y,
                active: true,
            },
        }));
    };

    const handleCardMouseLeave = (memberId: string) => {
        setCardTilts((prev) => ({
            ...prev,
            [memberId]: {
                ...(prev[memberId] ?? { rx: 0, ry: 0, x: 0, y: 0 }),
                rx: 0,
                ry: 0,
                active: false,
            },
        }));
    };

    const handleCopyEmail = async (
        e: MouseEvent<HTMLButtonElement>,
        member: AboutTeamMemberItem
    ) => {
        e.stopPropagation();
        try {
            await navigator.clipboard?.writeText(member.email);
        } catch {
            // در صورت محدودیت کلیپ‌بورد بدون خطا ادامه می‌دهد
        }
        setCopiedEmailId(member.id);
        setTimeout(() => {
            setCopiedEmailId((prev) => (prev === member.id ? null : prev));
        }, 1800);
    };

    return (
        <section
            aria-labelledby="about-members-heading"
            className="relative mx-auto max-w-6xl px-4 pt-6 pb-24 sm:px-6 sm:pt-10 sm:pb-32"
        >
            {/* هدر سکشن و بنر هشدار اسامی/تصاویر نمونه */}
            <div className="mx-auto max-w-2xl text-center">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/20 bg-cyan-500/10 px-4 py-1 text-xs font-bold text-[#08738C] dark:border-cyan-400/25 dark:bg-cyan-500/10 dark:text-cyan-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
                    <span>{data.badge}</span>
                </div>

                <h2
                    id="about-members-heading"
                    className="mt-4 text-3xl font-black leading-tight tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:text-[42px]"
                >
                    {data.heading}
                </h2>

                <p className="mt-2.5 text-xs font-medium text-slate-500 dark:text-slate-400 sm:text-sm">
                    {data.subtitle}
                </p>

                <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-amber-400/35 bg-amber-400/12 px-4 py-1.5 text-[11px] font-bold text-amber-800 dark:border-amber-400/25 dark:bg-amber-400/10 dark:text-amber-300">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-500 dark:text-amber-400" />
                    <span>{data.placeholderNotice}</span>
                </div>
            </div>

            {/* ردیف اول: ۲ کارت شاخص مدیران ارشد */}
            <div
                className="mt-11 grid grid-cols-1 gap-6 lg:grid-cols-2"
                style={{ perspective: "1100px" }}
            >
                {featuredMembers.map((member) => {
                    const tilt = cardTilts[member.id] ?? {
                        rx: 0,
                        ry: 0,
                        x: 0,
                        y: 0,
                        active: false,
                    };
                    const isSelected = selectedMember?.id === member.id;
                    const isCopied = copiedEmailId === member.id;

                    return (
                        <div
                            key={member.id}
                            onMouseMove={(e) => handleCardMouseMove(e, member.id)}
                            onMouseLeave={() => handleCardMouseLeave(member.id)}
                            onClick={() =>
                                setSelectedMember((prev) =>
                                    prev?.id === member.id ? null : member
                                )
                            }
                            style={{
                                transform: `translate3d(0, ${tilt.active ? "-4px" : "0px"}, 0) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
                            }}
                            className={cn(
                                "group relative flex cursor-pointer flex-col justify-between gap-5 overflow-hidden rounded-[28px] border border-slate-200/85 bg-white/90 p-5 text-right shadow-[0_16px_42px_rgba(15,23,42,0.06)] backdrop-blur-xl transition-[transform,box-shadow,border-color] duration-200 ease-out will-change-transform hover:border-cyan-400/60 hover:shadow-[0_22px_54px_rgba(15,23,42,0.1)] dark:border-white/10 dark:bg-[#0d1328]/92 dark:shadow-[0_20px_52px_rgba(0,0,0,0.48)] dark:hover:border-cyan-400/35 sm:flex-row sm:items-center sm:p-6",
                                isSelected && "ring-2 ring-cyan-400/80 dark:ring-cyan-400/60"
                            )}
                        >
                            {/* هاله نوری دنبال‌کننده موس */}
                            <div
                                aria-hidden="true"
                                className="pointer-events-none absolute -inset-px rounded-[28px] transition-opacity duration-200"
                                style={{
                                    opacity: tilt.active ? 1 : 0,
                                    background: `radial-gradient(240px circle at ${tilt.x}px ${tilt.y}px, rgba(${member.glowRgb}, 0.18), transparent 72%)`,
                                }}
                            />

                            {/* محتوای متنی، بج سمت، مهارت‌ها و آیکون‌های لینک/ایمیل */}
                            <div className="relative z-10 flex flex-1 flex-col items-end">
                                <span
                                    className={cn(
                                        "rounded-full border px-3 py-1 text-[11px] font-bold",
                                        member.badgeStyleClass
                                    )}
                                >
                                    {member.badgeLabel}
                                </span>

                                <h3 className="mt-3 text-lg font-black text-slate-900 transition-colors duration-200 group-hover:text-indigo-700 dark:text-white dark:group-hover:text-cyan-300 sm:text-xl">
                                    {member.name}
                                </h3>

                                <p className="mt-1.5 text-xs leading-6 text-slate-500 dark:text-slate-400">
                                    {member.bio}
                                </p>

                                {/* چیپ‌های مهارت */}
                                <div className="mt-3.5 flex flex-wrap items-center justify-end gap-1.5">
                                    {member.skills.map((skill) => (
                                        <span
                                            key={skill}
                                            className="rounded-lg border border-slate-200/80 bg-slate-100/85 px-2.5 py-1 text-[10px] font-bold text-slate-600 transition-colors duration-200 group-hover:border-cyan-400/40 dark:border-white/10 dark:bg-white/[0.05] dark:text-slate-300"
                                        >
                                            {skill}
                                        </span>
                                    ))}
                                </div>

                                {/* آیکون‌های لینک و ایمیل */}
                                <div className="mt-4 flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={(e) => handleCopyEmail(e, member)}
                                        aria-label={`کپی ایمیل ${member.name}`}
                                        title={isCopied ? "کپی شد!" : member.email}
                                        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-slate-200/85 bg-slate-50 text-slate-500 transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-400/60 hover:text-cyan-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-400 dark:hover:text-cyan-300"
                                    >
                                        {isCopied ? (
                                            <Check className="h-3.5 w-3.5 text-emerald-500" />
                                        ) : (
                                            <Mail className="h-3.5 w-3.5" />
                                        )}
                                    </button>

                                    <Link
                                        href={member.profileHref}
                                        onClick={(e: MouseEvent<HTMLAnchorElement>) => e.stopPropagation()}
                                        aria-label={`ارتباط با ${member.name}`}
                                        className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200/85 bg-slate-50 text-slate-500 transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-400/60 hover:text-cyan-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-400 dark:hover:text-cyan-300"
                                    >
                                        <Link2 className="h-3.5 w-3.5" />
                                    </Link>
                                </div>
                            </div>

                            {/* آواتار دایره‌ای بزرگ مدیر و برچسب جایگاه عکس */}
                            <div className="relative z-10 flex shrink-0 flex-col items-center gap-2 self-center sm:self-end">
                                <div
                                    className={cn(
                                        "flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br text-3xl font-black text-white shadow-[0_14px_30px_rgba(14,165,233,0.28)] ring-4 ring-white/80 transition-transform duration-300 group-hover:scale-105 group-hover:rotate-3 dark:ring-white/10 sm:h-28 sm:w-28 sm:text-4xl",
                                        member.avatarGradientClass
                                    )}
                                >
                                    {member.initial}
                                </div>

                                <span className="inline-flex items-center gap-1 rounded-full border border-slate-200/85 bg-slate-100/90 px-2.5 py-0.5 text-[10px] font-bold text-slate-500 dark:border-white/10 dark:bg-white/[0.05] dark:text-slate-400">
                                    <Camera className="h-3 w-3" />
                                    <span>{data.photoPlaceholderLabel}</span>
                                </span>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* ردیف‌های دوم و سوم: گرید ۸تایی اعضای تیم */}
            <div
                className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4"
                style={{ perspective: "1000px" }}
            >
                {regularMembers.map((member) => {
                    const tilt = cardTilts[member.id] ?? {
                        rx: 0,
                        ry: 0,
                        x: 0,
                        y: 0,
                        active: false,
                    };
                    const isSelected = selectedMember?.id === member.id;
                    const isCopied = copiedEmailId === member.id;

                    return (
                        <div
                            key={member.id}
                            onMouseMove={(e) => handleCardMouseMove(e, member.id)}
                            onMouseLeave={() => handleCardMouseLeave(member.id)}
                            onClick={() =>
                                setSelectedMember((prev) =>
                                    prev?.id === member.id ? null : member
                                )
                            }
                            style={{
                                transform: `translate3d(0, ${tilt.active ? "-4px" : "0px"}, 0) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
                            }}
                            className={cn(
                                "group relative flex cursor-pointer flex-col items-center overflow-hidden rounded-[26px] border border-slate-200/85 bg-white/90 p-5 text-center shadow-[0_14px_34px_rgba(15,23,42,0.05)] backdrop-blur-xl transition-[transform,box-shadow,border-color] duration-200 ease-out will-change-transform hover:border-cyan-400/60 hover:shadow-[0_20px_46px_rgba(15,23,42,0.1)] dark:border-white/10 dark:bg-[#0d1328]/92 dark:shadow-[0_18px_45px_rgba(0,0,0,0.45)] dark:hover:border-cyan-400/35",
                                isSelected && "ring-2 ring-cyan-400/80 dark:ring-cyan-400/60"
                            )}
                        >
                            {/* هاله نوری دنبال‌کننده موس */}
                            <div
                                aria-hidden="true"
                                className="pointer-events-none absolute -inset-px rounded-[26px] transition-opacity duration-200"
                                style={{
                                    opacity: tilt.active ? 1 : 0,
                                    background: `radial-gradient(170px circle at ${tilt.x}px ${tilt.y}px, rgba(${member.glowRgb}, 0.18), transparent 72%)`,
                                }}
                            />

                            {/* آواتار دایره‌ای */}
                            <div
                                className={cn(
                                    "relative z-10 flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br text-xl font-black text-white shadow-md ring-2 ring-white/80 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3 dark:ring-white/10",
                                    member.avatarGradientClass
                                )}
                            >
                                {member.initial}
                            </div>

                            {/* نام، نقش و بج دسته‌بندی */}
                            <h3 className="relative z-10 mt-3.5 text-sm font-black text-slate-900 transition-colors duration-200 group-hover:text-indigo-700 dark:text-white dark:group-hover:text-cyan-300">
                                {member.name}
                            </h3>

                            <p className="relative z-10 mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                {member.role}
                            </p>

                            <span
                                className={cn(
                                    "relative z-10 mt-2.5 rounded-full border px-2.5 py-0.5 text-[10px] font-bold",
                                    member.badgeStyleClass
                                )}
                            >
                                {member.badgeLabel}
                            </span>

                            {/* جداکننده و مهارت‌ها */}
                            <div className="relative z-10 my-3.5 h-px w-full bg-slate-200/75 dark:bg-white/10" />

                            <div className="relative z-10 flex flex-wrap items-center justify-center gap-1.5">
                                {member.skills.map((skill) => (
                                    <span
                                        key={skill}
                                        className="rounded-lg border border-slate-200/80 bg-slate-100/80 px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:border-white/10 dark:bg-white/[0.05] dark:text-slate-300"
                                    >
                                        {skill}
                                    </span>
                                ))}
                            </div>

                            {/* آیکون‌های لینک و ایمیل */}
                            <div className="relative z-10 mt-3.5 flex items-center justify-center gap-2">
                                <button
                                    type="button"
                                    onClick={(e) => handleCopyEmail(e, member)}
                                    aria-label={`کپی ایمیل ${member.name}`}
                                    title={isCopied ? "کپی شد!" : member.email}
                                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-slate-200/85 bg-slate-50 text-slate-500 transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-400/60 hover:text-cyan-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-400 dark:hover:text-cyan-300"
                                >
                                    {isCopied ? (
                                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                                    ) : (
                                        <Mail className="h-3.5 w-3.5" />
                                    )}
                                </button>

                                <Link
                                    href={member.profileHref}
                                    onClick={(e: MouseEvent<HTMLAnchorElement>) => e.stopPropagation()}
                                    aria-label={`ارتباط با ${member.name}`}
                                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200/85 bg-slate-50 text-slate-500 transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-400/60 hover:text-cyan-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-400 dark:hover:text-cyan-300"
                                >
                                    <Link2 className="h-3.5 w-3.5" />
                                </Link>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* پنل جزئیات سریع عضو انتخاب‌شده */}
            {selectedMember && (
                <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-cyan-400/35 bg-cyan-500/[0.06] px-5 py-4 text-right backdrop-blur-md dark:border-cyan-400/25 dark:bg-cyan-400/[0.07]">
                    <div className="flex items-center gap-3.5">
                        <span
                            className={cn(
                                "flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-sm font-black text-white",
                                selectedMember.avatarGradientClass
                            )}
                        >
                            {selectedMember.initial}
                        </span>
                        <div>
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-black text-slate-900 dark:text-white">
                                    {selectedMember.name}
                                </span>
                                <span className="text-xs text-slate-500 dark:text-slate-400">
                                    ({selectedMember.role})
                                </span>
                                <span
                                    className={cn(
                                        "rounded-full border px-2.5 py-0.5 text-[10px] font-bold",
                                        selectedMember.badgeStyleClass
                                    )}
                                >
                                    {selectedMember.badgeLabel}
                                </span>
                            </div>
                            <p className="mt-1 text-xs leading-6 text-slate-600 dark:text-slate-300">
                                {selectedMember.bio}
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={() => setSelectedMember(null)}
                        className="cursor-pointer rounded-xl border border-slate-200/80 bg-white/85 px-3.5 py-1.5 text-xs font-bold text-slate-600 transition hover:bg-white dark:border-white/10 dark:bg-white/[0.05] dark:text-slate-300"
                    >
                        بستن
                    </button>
                </div>
            )}

            {/* بنر دعوت به همکاری انتهای سکشن */}
            <div className="mt-10 flex flex-col items-center justify-between gap-5 rounded-[28px] border border-cyan-400/30 bg-gradient-to-l from-cyan-500/[0.08] via-sky-500/[0.06] to-purple-500/[0.1] px-6 py-5 shadow-[0_14px_40px_rgba(15,23,42,0.05)] backdrop-blur-xl dark:border-cyan-400/20 dark:from-[#0c1c2e]/90 dark:via-[#121936]/90 dark:to-[#22163b]/90 dark:shadow-[0_18px_48px_rgba(0,0,0,0.45)] sm:flex-row sm:px-8">
                <Link
                    href={data.hiringBanner.ctaHref}
                    className="group inline-flex shrink-0 items-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400 via-sky-400 to-indigo-500 px-5 py-3 text-xs font-extrabold text-slate-950 shadow-[0_10px_26px_rgba(56,189,248,0.28)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_34px_rgba(56,189,248,0.4)] hover:brightness-105 sm:text-sm"
                >
                    <span>{data.hiringBanner.ctaLabel}</span>
                    <ArrowLeft className="h-4 w-4 stroke-[2.5] transition-transform duration-200 group-hover:-translate-x-1" />
                </Link>

                <div className="flex items-center justify-end gap-4 text-right">
                    <div>
                        <h3 className="text-base font-black text-slate-900 dark:text-white sm:text-lg">
                            {data.hiringBanner.title}
                        </h3>
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300/90">
                            {data.hiringBanner.subtitle}
                        </p>
                    </div>

                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-purple-500 via-fuchsia-500 to-pink-500 text-white shadow-[0_10px_24px_rgba(168,85,247,0.32)] transition-transform duration-300 hover:scale-105 hover:rotate-3">
                        <Heart className="h-5 w-5 fill-white/25" />
                    </span>
                </div>
            </div>
        </section>
    );
}
