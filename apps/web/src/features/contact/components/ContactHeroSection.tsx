"use client";

import { useEffect, useState, type MouseEvent } from "react";
import Link from "next/link";
import {
    ArrowLeft,
    Check,
    Clock,
    Copy,
    MessageCircle,
    MessageSquare,
    Phone,
    Send,
    Sparkles,
    Zap,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { getContactHeroData } from "../api/contactApi";
import {
    CONTACT_HERO_SECTION_DATA,
    type ContactChannelKey,
    type ContactChannelNode,
    type ContactHeroSectionData,
    type ContactTrustPill,
} from "../data/contactHeroData";

interface ContactHeroSectionProps {
    initialData?: ContactHeroSectionData;
}

function renderTrustPillIcon(iconKey: ContactTrustPill["iconKey"]) {
    switch (iconKey) {
        case "clock":
            return <Clock className="h-3.5 w-3.5 text-cyan-500 dark:text-cyan-400" />;
        case "zap":
            return <Zap className="h-3.5 w-3.5 text-amber-500 dark:text-amber-400" />;
        case "sparkles":
            return (
                <Sparkles className="h-3.5 w-3.5 text-purple-500 dark:text-purple-400" />
            );
    }
}

function renderChannelIcon(key: ContactChannelKey) {
    switch (key) {
        case "whatsapp":
            return <MessageCircle className="h-5 w-5 stroke-[2.2]" />;
        case "instagram":
            return <Phone className="h-5 w-5 stroke-[2.2]" />;
        case "eitaa":
            return <MessageSquare className="h-5 w-5 stroke-[2.2]" />;
        case "telegram":
            return <Send className="h-5 w-5 stroke-[2.2]" />;
        case "bale":
            return <Sparkles className="h-5 w-5 stroke-[2.2]" />;
    }
}

export function ContactHeroSection({
    initialData = CONTACT_HERO_SECTION_DATA,
}: ContactHeroSectionProps) {
    const [data, setData] = useState<ContactHeroSectionData>(initialData);
    const [selectedChannel, setSelectedChannel] =
        useState<ContactChannelNode | null>(null);
    const [copiedPhone, setCopiedPhone] = useState(false);
    const [hubTilt, setHubTilt] = useState<{
        rx: number;
        ry: number;
        active: boolean;
    }>({ rx: 0, ry: 0, active: false });

    useEffect(() => {
        let mounted = true;
        getContactHeroData().then((remote) => {
            if (mounted && remote) {
                setData(remote);
            }
        });
        return () => {
            mounted = false;
        };
    }, []);

    const handleHubMouseMove = (e: MouseEvent<HTMLDivElement>) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
        const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
        setHubTilt({
            rx: -ny * 9,
            ry: nx * 9,
            active: true,
        });
    };

    const handleHubMouseLeave = () => {
        setHubTilt({ rx: 0, ry: 0, active: false });
    };

    const handleCopyPhone = async () => {
        try {
            await navigator.clipboard?.writeText(data.phoneRaw);
        } catch {
            // در صورت محدودیت کلیپ‌بورد بدون خطا ادامه می‌دهد
        }
        setCopiedPhone(true);
        setTimeout(() => setCopiedPhone(false), 1800);
    };

    return (
        <section
            aria-labelledby="contact-hero-heading"
            className="relative mx-auto max-w-6xl px-4 pt-12 pb-20 sm:px-6 sm:pt-16 sm:pb-28"
        >
            {/* هاله‌های نوری پس‌زمینه سازگار با تم روشن و تاریک */}
            <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-10 right-1/4 h-80 w-80 rounded-full bg-cyan-400/20 blur-3xl dark:bg-cyan-500/15"
            />
            <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 left-1/5 h-80 w-80 rounded-full bg-purple-500/18 blur-3xl dark:bg-purple-600/20"
            />

            <div className="relative z-10 grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-8">
                {/* ستون چپ: بج، تیتر اصلی، توضیحات، بج‌های زمان/پاسخ و دکمه‌های اقدام */}
                <div className="order-1 flex flex-col items-start text-right lg:order-1 lg:col-span-6">
                    <div className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/20 bg-cyan-500/10 px-4 py-1 text-xs font-bold text-[#08738C] dark:border-cyan-400/25 dark:bg-cyan-500/10 dark:text-cyan-300">
                        <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
                        <span>{data.badge}</span>
                    </div>

                    <h1
                        id="contact-hero-heading"
                        className="mt-5 text-4xl font-black leading-[1.2] tracking-tight text-slate-900 dark:text-white sm:text-5xl lg:text-[52px]"
                    >
                        <span className="block">{data.headingLine1}</span>
                        <span className="mt-1 block bg-gradient-to-r from-cyan-400 via-sky-500 to-indigo-500 bg-clip-text text-transparent dark:from-cyan-300 dark:via-indigo-400 dark:to-purple-400">
                            {data.headingHighlight}
                        </span>
                    </h1>

                    <p className="mt-4 max-w-xl text-xs leading-7 text-slate-600 dark:text-slate-300/90 sm:text-sm">
                        {data.description}
                    </p>

                    {/* بج‌های ساعات پاسخ‌گویی، سرعت و مشاوره رایگان */}
                    <div className="mt-6 flex flex-wrap items-center justify-start gap-2.5">
                        {data.trustPills.map((pill) => (
                            <span
                                key={pill.id}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/85 bg-white/85 px-3.5 py-2 text-[11px] font-bold text-slate-700 shadow-2xs backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-400/50 dark:border-white/10 dark:bg-[#0e152c]/85 dark:text-slate-200"
                            >
                                {renderTrustPillIcon(pill.iconKey)}
                                <span>{pill.label}</span>
                            </span>
                        ))}
                    </div>

                    {/* دکمه‌های درخواست مشاوره و شماره تلفن */}
                    <div className="mt-7 flex flex-wrap items-center gap-3.5">
                        <Link
                            href={data.primaryCtaHref}
                            className="group inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400 via-sky-400 to-indigo-500 px-6 py-3.5 text-xs font-extrabold text-slate-950 shadow-[0_12px_30px_rgba(56,189,248,0.32)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_16px_38px_rgba(56,189,248,0.45)] hover:brightness-105 sm:text-sm"
                        >
                            <span>{data.primaryCtaLabel}</span>
                            <ArrowLeft className="h-4 w-4 stroke-[2.5] transition-transform duration-200 group-hover:-translate-x-1" />
                        </Link>

                        <button
                            type="button"
                            onClick={handleCopyPhone}
                            className="group inline-flex cursor-pointer items-center gap-2.5 rounded-2xl border border-slate-200/90 bg-white/90 px-5 py-3.5 text-xs font-extrabold text-slate-800 shadow-[0_10px_26px_rgba(15,23,42,0.05)] backdrop-blur-xl transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-400/60 dark:border-white/12 dark:bg-[#101630]/90 dark:text-slate-100 dark:shadow-[0_14px_34px_rgba(0,0,0,0.42)] sm:text-sm"
                        >
                            <Phone className="h-4 w-4 text-cyan-600 transition-transform duration-200 group-hover:scale-110 dark:text-cyan-400" />
                            <span dir="ltr">{data.phoneDisplay}</span>
                            {copiedPhone ? (
                                <Check className="h-3.5 w-3.5 text-emerald-500" />
                            ) : (
                                <Copy className="h-3.5 w-3.5 text-slate-400 transition-colors group-hover:text-cyan-500" />
                            )}
                        </button>
                    </div>
                </div>

                {/* ستون راست: مدار پیام‌رسان‌ها، هاب N و حباب‌های گفت‌وگو */}
                <div
                    onMouseMove={handleHubMouseMove}
                    onMouseLeave={handleHubMouseLeave}
                    className="order-2 flex flex-col items-center lg:order-2 lg:col-span-6"
                    style={{ perspective: "1100px" }}
                >
                    <div className="relative flex h-[390px] w-full max-w-[460px] items-center justify-center sm:h-[420px]">
                        {/* حلقه‌های مداری نقطه‌چین */}
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute h-[240px] w-[240px] rounded-full border border-dashed border-cyan-500/25 dark:border-cyan-400/20 sm:h-[260px] sm:w-[260px]"
                        />
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute h-[340px] w-[340px] rounded-full border border-dashed border-indigo-500/20 dark:border-purple-400/15 sm:h-[370px] sm:w-[370px]"
                        />

                        {/* حباب گفت‌وگوی کاربر در بالا-چپ مدار */}
                        <div
                            onClick={() => setSelectedChannel(data.channels[0] ?? null)}
                            className="animate-bounce [animation-duration:5s] absolute top-2 left-4 z-20 max-w-[205px] cursor-pointer rounded-2xl bg-gradient-to-r from-cyan-400 via-sky-400 to-indigo-500 px-3.5 py-2.5 text-right text-[11px] font-bold leading-5 text-slate-950 shadow-[0_12px_30px_rgba(56,189,248,0.32)] transition-transform duration-200 hover:scale-105 sm:left-6 sm:max-w-[225px]"
                        >
                            {selectedChannel ? selectedChannel.sampleMessage : data.userBubbleText}
                        </div>

                        {/* باکس مرکزی N با افکت 3D Tilt */}
                        <div
                            style={{
                                transform: `translate3d(0, ${hubTilt.active ? "-4px" : "0px"}, 0) rotateX(${hubTilt.rx}deg) rotateY(${hubTilt.ry}deg)`,
                            }}
                            className="group relative z-10 flex h-24 w-24 cursor-pointer items-center justify-center rounded-[28px] border border-white/40 bg-gradient-to-br from-cyan-400 via-indigo-500 to-purple-600 text-4xl font-black text-white shadow-[0_20px_50px_rgba(99,102,241,0.38)] transition-[transform,box-shadow] duration-200 ease-out will-change-transform hover:shadow-[0_26px_65px_rgba(56,189,248,0.48)] sm:h-28 sm:w-28 sm:text-5xl"
                        >
                            <span className="tracking-tight drop-shadow-sm">
                                {data.brandInitial}
                            </span>
                            <span
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-0 rounded-[28px] bg-white/10 opacity-0 transition-opacity duration-200 group-hover:opacity-100"
                            />
                        </div>

                        {/* نودهای پیام‌رسان روی مدار */}
                        {data.channels.map((channel) => {
                            const isSelected = selectedChannel?.key === channel.key;
                            return (
                                <button
                                    key={channel.key}
                                    type="button"
                                    onClick={() =>
                                        setSelectedChannel((prev) =>
                                            prev?.key === channel.key ? null : channel
                                        )
                                    }
                                    aria-label={`انتخاب ${channel.label}`}
                                    title={channel.label}
                                    className={cn(
                                        "group animate-bounce [animation-duration:4.5s] absolute z-20 flex h-12 w-12 cursor-pointer items-center justify-center rounded-2xl border border-white/30 bg-gradient-to-br shadow-lg transition-all duration-200 hover:z-30 hover:scale-115 hover:rotate-6 sm:h-13 sm:w-13",
                                        channel.iconBgClass,
                                        channel.positionClass,
                                        channel.floatDelayClass,
                                        isSelected &&
                                        "scale-115 ring-2 ring-cyan-300 ring-offset-2 ring-offset-transparent"
                                    )}
                                >
                                    {renderChannelIcon(channel.key)}
                                </button>
                            );
                        })}

                        {/* حباب گفت‌وگوی تیم در پایین-چپ مدار */}
                        <div className="absolute bottom-2 left-2 z-20 max-w-[210px] rounded-2xl border border-slate-200/85 bg-white/95 px-3.5 py-2.5 text-right text-[11px] font-bold leading-5 text-slate-700 shadow-[0_12px_32px_rgba(15,23,42,0.08)] backdrop-blur-xl transition-transform duration-200 hover:scale-103 dark:border-white/12 dark:bg-[#101630]/95 dark:text-slate-200 dark:shadow-[0_16px_38px_rgba(0,0,0,0.5)] sm:left-4 sm:max-w-[235px]">
                            {selectedChannel
                                ? selectedChannel.replyPreview
                                : data.teamBubbleText}
                        </div>

                        {/* نشانگر سه‌نقطه پایین-چپ مدار */}
                        <div className="pointer-events-none absolute bottom-3 left-56 inline-flex items-center gap-1 rounded-full border border-slate-200/80 bg-white/90 px-2.5 py-1.5 shadow-xs dark:border-white/10 dark:bg-[#111834]/90 sm:left-60">
                            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-cyan-400" />
                            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-indigo-400 [animation-delay:150ms]" />
                            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-purple-400 [animation-delay:300ms]" />
                        </div>
                    </div>

                    {/* نوار پیام‌رسان انتخاب‌شده در صورت کلیک کاربر */}
                    {selectedChannel && (
                        <div className="mt-3 flex w-full max-w-[440px] items-center justify-between gap-3 rounded-2xl border border-cyan-400/35 bg-cyan-500/[0.06] px-4 py-2.5 text-right backdrop-blur-md dark:border-cyan-400/25 dark:bg-cyan-400/[0.08]">
                            <div className="text-[11px] text-slate-700 dark:text-slate-200">
                                <span className="font-black text-cyan-700 dark:text-cyan-300">
                                    {selectedChannel.label}:{" "}
                                </span>
                                <span>{selectedChannel.replyPreview}</span>
                            </div>
                            <Link
                                href={selectedChannel.handleOrUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="shrink-0 rounded-xl bg-slate-900 px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-indigo-600 dark:bg-white dark:text-slate-950 dark:hover:bg-cyan-300"
                            >
                                شروع چت
                            </Link>
                        </div>
                    )}
                </div>
            </div>
        </section>
    );
}