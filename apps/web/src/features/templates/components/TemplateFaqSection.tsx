"use client";

import { useEffect, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/cn";
import { getTemplateFaq } from "../api/templatesApi";
import {
    TEMPLATE_FAQ_SECTION_DATA,
    type TemplateFaqSectionData,
} from "../data/templateFaqData";

interface TemplateFaqSectionProps {
    slug?: string;
}

export function TemplateFaqSection({ slug = "arta" }: TemplateFaqSectionProps) {
    const [data, setData] = useState<TemplateFaqSectionData>(
        TEMPLATE_FAQ_SECTION_DATA
    );
    const [openId, setOpenId] = useState<string | null>(() => {
        const firstOpen = TEMPLATE_FAQ_SECTION_DATA.items.find(
            (item) => item.defaultOpen
        );
        return firstOpen?.id ?? TEMPLATE_FAQ_SECTION_DATA.items[0]?.id ?? null;
    });

    useEffect(() => {
        let mounted = true;
        getTemplateFaq(slug).then((remote) => {
            if (!mounted || !remote) return;
            setData(remote);
            const firstOpen = remote.items.find((item) => item.defaultOpen);
            setOpenId(firstOpen?.id ?? remote.items[0]?.id ?? null);
        });
        return () => {
            mounted = false;
        };
    }, [slug]);

    const handleToggle = (id: string) => {
        setOpenId((prev) => (prev === id ? null : id));
    };

    return (
        <section
            aria-labelledby="template-faq-heading"
            className="relative mx-auto max-w-6xl px-4 pt-6 pb-24 sm:px-6 sm:pt-10 sm:pb-32"
        >
            <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-10">
                {/* ستون راست: بج، تیتر، توضیح و باکس سوال بیشتر */}
                <div className="text-right lg:col-span-5">
                    <div className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/20 bg-cyan-500/10 px-3.5 py-1 text-xs font-semibold text-[#08738C] dark:border-cyan-400/25 dark:bg-cyan-500/10 dark:text-cyan-300">
                        <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
                        <span>{data.badge}</span>
                    </div>

                    <h2
                        id="template-faq-heading"
                        className="mt-4 text-3xl font-black leading-snug tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:text-[38px]"
                    >
                        <span className="block">{data.headingLine1}</span>
                        <span className="mt-1 block">{data.headingLine2}</span>
                    </h2>

                    <p className="mt-3 text-xs leading-6 text-slate-500 dark:text-slate-400 sm:text-sm">
                        {data.subtitle}
                    </p>

                    <a
                        href={data.supportCard.targetHref}
                        className="group mt-6 block rounded-2xl border border-dashed border-slate-300/90 bg-slate-100/75 p-4 text-right transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-400/70 hover:bg-white/90 dark:border-white/15 dark:bg-white/[0.03] dark:hover:border-cyan-400/40 dark:hover:bg-white/[0.06]"
                    >
                        <h3 className="text-xs font-extrabold text-slate-900 transition-colors group-hover:text-indigo-600 dark:text-white dark:group-hover:text-cyan-300 sm:text-sm">
                            {data.supportCard.title}
                        </h3>
                        <p className="mt-1 text-[11px] font-medium text-slate-500 dark:text-slate-400 sm:text-xs">
                            {data.supportCard.description}
                        </p>
                    </a>
                </div>

                {/* ستون چپ: لیست آکاردئونی سوالات متداول */}
                <div className="space-y-3.5 lg:col-span-7">
                    {data.items.map((item) => {
                        const isOpen = openId === item.id;
                        return (
                            <div
                                key={item.id}
                                className={cn(
                                    "rounded-2xl transition-all duration-300",
                                    isOpen
                                        ? "bg-gradient-to-r from-cyan-400 via-sky-400 to-indigo-500 p-[1.5px] shadow-[0_14px_34px_rgba(56,189,248,0.16)] dark:shadow-[0_16px_40px_rgba(79,70,229,0.25)]"
                                        : "border border-slate-200/85 bg-white/90 hover:border-slate-300 dark:border-white/10 dark:bg-[#0d1226]/90 dark:hover:border-white/20"
                                )}
                            >
                                <div
                                    className={cn(
                                        "overflow-hidden rounded-[15px] transition-colors duration-200",
                                        isOpen
                                            ? "bg-white dark:bg-[#0d1226]"
                                            : "bg-transparent"
                                    )}
                                >
                                    <button
                                        type="button"
                                        aria-expanded={isOpen}
                                        onClick={() => handleToggle(item.id)}
                                        className="group flex w-full items-center justify-between gap-4 px-4 py-4 text-right sm:px-5"
                                    >
                                        {/* آیکون + / - در سمت چپ کارت */}
                                        <span
                                            className={cn(
                                                "flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-all duration-200",
                                                isOpen
                                                    ? "bg-gradient-to-br from-cyan-400 to-indigo-500 text-white shadow-xs"
                                                    : "bg-slate-100 text-slate-500 group-hover:scale-105 group-hover:bg-slate-200/80 group-hover:text-slate-800 dark:bg-white/[0.06] dark:text-slate-300 dark:group-hover:bg-white/10 dark:group-hover:text-white"
                                            )}
                                        >
                                            {isOpen ? (
                                                <Minus className="h-3.5 w-3.5 stroke-[2.8]" />
                                            ) : (
                                                <Plus className="h-3.5 w-3.5 stroke-[2.8]" />
                                            )}
                                        </span>

                                        {/* متن سوال */}
                                        <span className="flex-1 text-right text-xs font-extrabold text-slate-900 transition-transform duration-200 group-hover:-translate-x-0.5 dark:text-white sm:text-sm">
                                            {item.question}
                                        </span>
                                    </button>

                                    {/* پاسخ با انیمیشن باز و بسته شدن نرم */}
                                    <div
                                        className={cn(
                                            "grid transition-all duration-300 ease-out",
                                            isOpen
                                                ? "grid-rows-[1fr] opacity-100"
                                                : "grid-rows-[0fr] opacity-0"
                                        )}
                                    >
                                        <div className="overflow-hidden">
                                            <p className="px-4 pt-0 pb-4 pr-4 text-right text-xs leading-6 text-slate-500 dark:text-slate-300/85 sm:px-5 sm:pb-5 sm:pr-14">
                                                {item.answer}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </section>
    );
}