"use client";

import { useEffect, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/cn";
import { getFaqItems } from "../api/marketingApi";
import { FAQ_ITEMS, type FaqItem } from "../data/faqAndCta";

export function FaqSection({
    initialItems,
}: {
    initialItems?: FaqItem[];
}) {
    const [items, setItems] = useState<FaqItem[]>(
        initialItems?.length ? initialItems : FAQ_ITEMS
    );
    const [openId, setOpenId] = useState<string | null>(
        (initialItems?.[0] ?? FAQ_ITEMS[0])?.id ?? null
    );

    useEffect(() => {
        if (initialItems?.length) return;
        getFaqItems()
            .then((fetched) => {
                setItems(fetched);
                setOpenId((prev) => prev ?? fetched[0]?.id ?? null);
            })
            .catch(() => { });
    }, [initialItems]);

    const toggleItem = (id: string) => {
        setOpenId((prev) => (prev === id ? null : id));
    };

    return (
        <section
            id="faq"
            aria-labelledby="faq-heading"
            className="relative mx-auto max-w-4xl px-4 pt-6 pb-20 sm:px-6 sm:pt-10 sm:pb-24"
        >
            <div className="mx-auto max-w-2xl text-center">
                <div className="inline-flex items-center rounded-full border border-[#08738C]/20 bg-[#08738C]/8 px-4 py-1 text-xs font-semibold text-[#08738C] dark:border-cyan-400/25 dark:bg-cyan-950/40 dark:text-cyan-300">
                    سوالات متداول
                </div>
                <h2
                    id="faq-heading"
                    className="mt-4 text-3xl font-black leading-tight tracking-tight text-slate-900 sm:text-4xl lg:text-[42px] dark:text-white"
                >
                    هر چه می‌خواهید بپرسید
                </h2>
                <p className="mt-3 text-xs font-medium text-slate-500 sm:text-sm dark:text-slate-400">
                    پاسخ رایج‌ترین سوال‌ها را اینجا پیدا کنید
                </p>
            </div>

            <div className="mt-10 space-y-3.5">
                {items.map((item, index) => {
                    const isOpen = openId === item.id;

                    return (
                        <div
                            key={item.id || `faq-${index}`}
                            className={cn(
                                "overflow-hidden rounded-2xl border backdrop-blur-xl transition-all duration-300",
                                isOpen
                                    ? "border-indigo-300/90 bg-white/95 shadow-[0_12px_30px_rgba(15,23,42,0.05)] dark:border-indigo-400/30 dark:bg-[#10162f]/90 dark:shadow-none"
                                    : "border-slate-200/80 bg-white/80 hover:border-slate-300 hover:bg-white/95 dark:border-white/10 dark:bg-[#0c1124]/75 dark:hover:border-white/20 dark:hover:bg-[#0e142b]/90"
                            )}
                        >
                            <button
                                type="button"
                                aria-expanded={isOpen}
                                onClick={() => toggleItem(item.id)}
                                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-right transition-colors sm:px-6 sm:py-5"
                            >
                                <span className="text-xs font-extrabold text-slate-900 sm:text-sm dark:text-white">
                                    {item.question}
                                </span>

                                <span
                                    className={cn(
                                        "flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-all duration-200",
                                        isOpen
                                            ? "bg-gradient-to-tr from-indigo-600 to-cyan-400 text-white shadow-xs dark:from-indigo-500 dark:to-cyan-400 dark:text-slate-950"
                                            : "bg-slate-100 text-slate-400 group-hover:text-slate-700 dark:bg-white/[0.06] dark:text-slate-400"
                                    )}
                                >
                                    {isOpen ? (
                                        <Minus className="h-3.5 w-3.5 stroke-[2.5]" />
                                    ) : (
                                        <Plus className="h-3.5 w-3.5 stroke-[2.2]" />
                                    )}
                                </span>
                            </button>

                            <div
                                className={cn(
                                    "grid transition-all duration-300 ease-out",
                                    isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                                )}
                            >
                                <div className="overflow-hidden">
                                    <p className="px-5 pt-0 pb-5 text-xs leading-7 text-slate-600 sm:px-6 sm:pb-6 sm:text-[13px] dark:text-slate-300/90">
                                        {item.answer}
                                    </p>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
        </section>
    );
}
