"use client";

import { useEffect, useState, type MouseEvent } from "react";
import Link from "next/link";
import {
    ArrowLeft,
    Check,
    Clock,
    MessageCircle,
    MessageSquare,
    Radio,
    Send,
    Zap,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { getContactChannelsData } from "../api/contactApi";
import {
    CONTACT_CHANNELS_SECTION_DATA,
    type ContactChannelsSectionData,
    type ContactSupportChannelKey,
} from "../data/contactChannelsData";

interface ContactChannelsSectionProps {
    initialData?: ContactChannelsSectionData;
}

function renderSupportChannelIcon(key: ContactSupportChannelKey) {
    switch (key) {
        case "eitaa":
            return <Radio className="h-5 w-5 stroke-[2.2]" />;
        case "rubika":
            return <MessageSquare className="h-5 w-5 stroke-[2.2]" />;
        case "telegram":
            return <Send className="h-5 w-5 stroke-[2.2]" />;
        case "whatsapp":
            return <MessageCircle className="h-5 w-5 stroke-[2.2]" />;
        case "instagram":
            return <Clock className="h-5 w-5 stroke-[2.2]" />;
    }
}

export function ContactChannelsSection({
    initialData = CONTACT_CHANNELS_SECTION_DATA,
}: ContactChannelsSectionProps) {
    const [data, setData] = useState<ContactChannelsSectionData>(initialData);
    const [copiedId, setCopiedId] = useState<string | null>(null);
    const [cardTilts, setCardTilts] = useState<
        Record<
            string,
            { rx: number; ry: number; x: number; y: number; active: boolean }
        >
    >({});

    useEffect(() => {
        let mounted = true;
        getContactChannelsData().then((remote) => {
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
        cardId: string
    ) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const nx = (x / rect.width - 0.5) * 2;
        const ny = (y / rect.height - 0.5) * 2;

        setCardTilts((prev) => ({
            ...prev,
            [cardId]: {
                rx: -ny * 5.5,
                ry: nx * 5.5,
                x,
                y,
                active: true,
            },
        }));
    };

    const handleCardMouseLeave = (cardId: string) => {
        setCardTilts((prev) => ({
            ...prev,
            [cardId]: {
                ...(prev[cardId] ?? { rx: 0, ry: 0, x: 0, y: 0 }),
                rx: 0,
                ry: 0,
                active: false,
            },
        }));
    };

    const handleCopyHandle = async (
        e: MouseEvent<HTMLButtonElement>,
        cardId: string,
        value: string
    ) => {
        e.preventDefault();
        e.stopPropagation();
        try {
            await navigator.clipboard?.writeText(value);
        } catch {
            // در صورت محدودیت کلیپ‌بورد بدون خطا ادامه می‌دهد
        }
        setCopiedId(cardId);
        setTimeout(() => {
            setCopiedId((prev) => (prev === cardId ? null : prev));
        }, 1700);
    };

    return (
        <section
            aria-labelledby="contact-channels-heading"
            className="relative mx-auto max-w-6xl px-4 pt-4 pb-24 sm:px-6 sm:pt-8 sm:pb-32"
        >
            {/* هدر سکشن و بج وضعیت زنده */}
            <div className="flex flex-col-reverse items-start justify-between gap-4 sm:flex-row sm:items-end">
                <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/12 px-4 py-1.5 text-xs font-bold text-emerald-700 shadow-2xs dark:border-emerald-400/25 dark:bg-emerald-500/12 dark:text-emerald-300">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500 dark:bg-emerald-400" />
                    <span>{data.liveStatusLabel}</span>
                </div>

                <div className="text-right">
                    <div className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/20 bg-cyan-500/10 px-4 py-1 text-xs font-bold text-[#08738C] dark:border-cyan-400/25 dark:bg-cyan-500/10 dark:text-cyan-300">
                        <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
                        <span>{data.badge}</span>
                    </div>

                    <h2
                        id="contact-channels-heading"
                        className="mt-3.5 text-3xl font-black leading-tight tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:text-[42px]"
                    >
                        {data.heading}
                    </h2>

                    <p className="mt-2 text-xs font-medium text-slate-500 dark:text-slate-400 sm:text-sm">
                        {data.subtitle}
                    </p>
                </div>
            </div>

            {/* گرید ۵تایی کانال‌های ارتباطی */}
            <div
                className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5"
                style={{ perspective: "1050px" }}
            >
                {data.channels.map((channel) => {
                    const tilt = cardTilts[channel.id] ?? {
                        rx: 0,
                        ry: 0,
                        x: 0,
                        y: 0,
                        active: false,
                    };
                    const isCopied = copiedId === channel.id;

                    return (
                        <div
                            key={channel.id}
                            onMouseMove={(e) => handleCardMouseMove(e, channel.id)}
                            onMouseLeave={() => handleCardMouseLeave(channel.id)}
                            style={{
                                transform: `translate3d(0, ${tilt.active ? "-4px" : "0px"}, 0) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
                            }}
                            className={cn(
                                "group relative flex min-h-[300px] flex-col justify-between overflow-hidden rounded-[26px] border border-slate-200/85 bg-white/90 p-5 text-right shadow-[0_14px_34px_rgba(15,23,42,0.05)] backdrop-blur-xl transition-[transform,box-shadow,border-color] duration-200 ease-out will-change-transform hover:-translate-y-1 hover:shadow-[0_22px_50px_rgba(15,23,42,0.1)] dark:border-white/10 dark:bg-[#0d1328]/92 dark:shadow-[0_18px_48px_rgba(0,0,0,0.48)] dark:hover:shadow-[0_24px_56px_rgba(0,0,0,0.65)]",
                                channel.cardHighlightClass
                            )}
                        >
                            {/* گرادیانت ملایم بالای کارت */}
                            <div
                                aria-hidden="true"
                                className={cn(
                                    "pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b opacity-85",
                                    channel.topGlowClass
                                )}
                            />

                            {/* هاله نوری دنبال‌کننده موس */}
                            <div
                                aria-hidden="true"
                                className="pointer-events-none absolute -inset-px rounded-[26px] transition-opacity duration-200"
                                style={{
                                    opacity: tilt.active ? 1 : 0,
                                    background: `radial-gradient(190px circle at ${tilt.x}px ${tilt.y}px, rgba(${channel.glowRgb}, 0.18), transparent 72%)`,
                                }}
                            />

                            <div>
                                {/* بج «سریع‌ترین» در بالای کارت واتساپ */}
                                {channel.featuredFastest && (
                                    <div className="relative z-10 -mt-5 -mr-5 mb-3 inline-flex items-center gap-1 rounded-tl-2xl rounded-br-2xl bg-gradient-to-r from-emerald-400 to-teal-500 px-3 py-1 text-[10px] font-black text-slate-950 shadow-xs">
                                        <Zap className="h-3 w-3 fill-slate-950" />
                                        <span>سریع‌ترین</span>
                                    </div>
                                )}

                                {/* ردیف بالا: بج آنلاین در چپ و باکس آیکون پیام‌رسان در راست */}
                                <div className="relative z-10 flex items-start justify-between gap-2">
                                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-500/12 dark:text-emerald-300">
                                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400" />
                                        <span>{channel.statusLabel}</span>
                                    </span>

                                    <span
                                        className={cn(
                                            "flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3",
                                            channel.iconBoxClass
                                        )}
                                    >
                                        {renderSupportChannelIcon(channel.key)}
                                    </span>
                                </div>

                                {/* نام پیام‌رسان */}
                                <h3 className="relative z-10 mt-4 text-base font-black text-slate-900 dark:text-white">
                                    {channel.title}
                                </h3>

                                {/* چیپ آیدی یا شماره قابل کپی */}
                                <div className="relative z-10 mt-2.5 flex justify-start">
                                    <button
                                        type="button"
                                        onClick={(e) =>
                                            handleCopyHandle(e, channel.id, channel.copyValue)
                                        }
                                        title="کلیک برای کپی"
                                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200/85 bg-slate-100/90 px-2.5 py-1 text-[11px] font-bold text-slate-700 transition-colors hover:border-cyan-400/50 hover:text-cyan-700 dark:border-white/10 dark:bg-white/[0.05] dark:text-slate-200 dark:hover:text-cyan-300"
                                    >
                                        <span dir="ltr">{channel.handleText}</span>
                                        {isCopied && (
                                            <Check className="h-3 w-3 text-emerald-500" />
                                        )}
                                    </button>
                                </div>

                                {/* توضیح کوتاه کانال */}
                                <p className="relative z-10 mt-3 text-[11px] leading-5 text-slate-500 dark:text-slate-400">
                                    {channel.description}
                                </p>
                            </div>

                            {/* زمان پاسخ‌گویی و دکمه اقدام پایین کارت */}
                            <div className="relative z-10 mt-5">
                                <div className="mb-3 flex items-center justify-end gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                    <span>{channel.responseTimeText}</span>
                                    <Clock className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
                                </div>

                                <Link
                                    href={channel.href}
                                    target="_blank"
                                    rel="noreferrer"
                                    className={cn(
                                        "group/btn flex w-full items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r px-4 py-3 text-xs font-extrabold transition-all duration-200 hover:-translate-y-0.5 hover:brightness-105",
                                        channel.buttonGradientClass
                                    )}
                                >
                                    <span>{channel.ctaLabel}</span>
                                    <ArrowLeft className="h-3.5 w-3.5 stroke-[2.5] transition-transform duration-200 group-hover/btn:-translate-x-1" />
                                </Link>
                            </div>
                        </div>
                    );
                })}
            </div>
        </section>
    );
}