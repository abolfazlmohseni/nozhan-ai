"use client";

import { useEffect, useState, type MouseEvent } from "react";
import Link from "next/link";
import { Check, Code2, Link2, Mail } from "lucide-react";
import { cn } from "@/lib/cn";
import { getTeamMembers } from "../api/marketingApi";
import { TEAM_MEMBERS, type TeamMemberItem } from "../data/teamAndTestimonials";

function TeamMemberCard({ member }: { member: TeamMemberItem }) {
    const [spotlight, setSpotlight] = useState<{ x: number; y: number; active: boolean }>({
        x: 0,
        y: 0,
        active: false,
    });
    const [copiedEmail, setCopiedEmail] = useState(false);

    const handleMouseMove = (event: MouseEvent<HTMLDivElement>) => {
        const rect = event.currentTarget.getBoundingClientRect();
        setSpotlight({
            x: event.clientX - rect.left,
            y: event.clientY - rect.top,
            active: true,
        });
    };

    const handleCopyEmail = async () => {
        try {
            await navigator.clipboard.writeText(member.email);
            setCopiedEmail(true);
            setTimeout(() => setCopiedEmail(false), 1600);
        } catch {
            setCopiedEmail(false);
        }
    };

    return (
        <div
            onMouseMove={handleMouseMove}
            onMouseLeave={() => setSpotlight((prev) => ({ ...prev, active: false }))}
            className="group relative flex flex-col items-center justify-between overflow-hidden rounded-3xl border border-slate-200/85 bg-white/90 px-5 py-8 text-center shadow-[0_12px_34px_rgba(15,23,42,0.04)] backdrop-blur-xl transition-all duration-300 hover:-translate-y-1.5 hover:border-slate-300 hover:shadow-[0_20px_44px_rgba(15,23,42,0.08)] dark:border-white/10 dark:bg-[#0d1226]/85 dark:shadow-none dark:hover:border-white/20"
        >
            <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-px rounded-3xl transition-opacity duration-300"
                style={{
                    opacity: spotlight.active ? 1 : 0,
                    background: `radial-gradient(240px circle at ${spotlight.x}px ${spotlight.y}px, ${member.glowRgba}, transparent 72%)`,
                }}
            />

            <div className="relative z-10 flex items-center justify-center">
                <div
                    className={cn(
                        "flex h-24 w-24 items-center justify-center rounded-full border p-1.5 transition-all duration-300 group-hover:scale-105",
                        member.ringClass
                    )}
                >
                    <div
                        className={cn(
                            "flex h-full w-full items-center justify-center rounded-full bg-gradient-to-br text-2xl font-black text-slate-950 shadow-inner dark:text-slate-950",
                            member.avatarGradientClass
                        )}
                    >
                        {member.initial}
                    </div>
                </div>
            </div>

            <div className="relative z-10 mt-5">
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    {member.name}
                </h3>
                <p className="mt-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                    {member.role}
                </p>
            </div>

            <div className="relative z-10 mt-6 flex items-center justify-center gap-2">
                <Link
                    href={member.linkHref}
                    aria-label={`صفحه مرتبط با ${member.name}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200/80 bg-slate-50/90 text-slate-500 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#08738C]/40 hover:text-[#08738C] dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-400 dark:hover:border-cyan-400/40 dark:hover:text-cyan-300"
                >
                    <Link2 className="h-3.5 w-3.5" />
                </Link>

                <button
                    type="button"
                    onClick={handleCopyEmail}
                    title={copiedEmail ? `کپی شد: ${member.email}` : member.email}
                    aria-label={`کپی ایمیل ${member.name}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200/80 bg-slate-50/90 text-slate-500 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#08738C]/40 hover:text-[#08738C] dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-400 dark:hover:border-cyan-400/40 dark:hover:text-cyan-300"
                >
                    {copiedEmail ? (
                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                    ) : (
                        <Mail className="h-3.5 w-3.5" />
                    )}
                </button>

                <Link
                    href="/contact"
                    aria-label={`ارتباط فنی با ${member.name}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200/80 bg-slate-50/90 text-slate-500 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#08738C]/40 hover:text-[#08738C] dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-400 dark:hover:border-cyan-400/40 dark:hover:text-cyan-300"
                >
                    <Code2 className="h-3.5 w-3.5" />
                </Link>
            </div>
        </div>
    );
}

export function TeamSection({
    initialMembers,
}: {
    initialMembers?: TeamMemberItem[];
}) {
    const [members, setMembers] = useState<TeamMemberItem[]>(
        initialMembers?.length ? initialMembers : TEAM_MEMBERS
    );

    useEffect(() => {
        if (initialMembers?.length) return;
        getTeamMembers().then(setMembers).catch(() => { });
    }, [initialMembers]);

    return (
        <section
            id="team"
            aria-labelledby="team-heading"
            className="relative mx-auto max-w-6xl px-4 pt-6 pb-24 sm:px-6 sm:pt-10 sm:pb-32"
        >
            <div className="mx-auto max-w-2xl text-center">
                <div className="inline-flex items-center rounded-full border border-[#08738C]/20 bg-[#08738C]/8 px-4 py-1 text-xs font-semibold text-[#08738C] dark:border-cyan-400/25 dark:bg-cyan-950/40 dark:text-cyan-300">
                    تیم ما
                </div>
                <h2
                    id="team-heading"
                    className="mt-4 text-3xl font-black leading-tight tracking-tight text-slate-900 sm:text-4xl lg:text-[42px] dark:text-white"
                >
                    آدم‌هایی که ایده‌ها را واقعی می‌کنند
                </h2>
                <p className="mt-3 text-xs font-medium text-slate-500 sm:text-sm dark:text-slate-400">
                    تیمی از طراحان، توسعه‌دهندگان و متخصصان وردپرس
                </p>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
                {members.map((member) => (
                    <TeamMemberCard key={member.id} member={member} />
                ))}
            </div>
        </section>
    );
}
