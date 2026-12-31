"use client";

import { useEffect } from "react";
import Link from "next/link";
import { CheckCircle2, Sparkles, X } from "lucide-react";
import type { ServiceItem } from "../data/services";

interface ServiceDetailModalProps {
    service: ServiceItem | null;
    onClose: () => void;
}

export function ServiceDetailModal({ service, onClose }: ServiceDetailModalProps) {
    useEffect(() => {
        if (!service) return;

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                onClose();
            }
        };

        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        window.addEventListener("keydown", handleKeyDown);

        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [service, onClose]);

    if (!service) return null;

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="service-modal-title"
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
            {/* لایه پس‌زمینه */}
            <div
                onClick={onClose}
                className="fixed inset-0 bg-slate-950/45 backdrop-blur-xs transition-opacity"
            />

            {/* باکس مودال شیشه‌ای */}
            <div className="relative z-10 w-full max-w-lg rounded-3xl border border-slate-200/90 bg-white/95 p-6 text-right text-slate-900 shadow-2xl backdrop-blur-2xl dark:border-white/15 dark:bg-[#0c1226]/95 dark:text-white sm:p-7">
                <div className="flex items-start justify-between gap-4 border-b border-slate-200/80 pb-4 dark:border-white/10">
                    <div>
                        <span className="inline-block rounded-full bg-[#08738C]/10 px-3 py-1 text-[11px] font-semibold text-[#08738C] dark:bg-cyan-500/15 dark:text-cyan-300">
                            جزئیات خدمت
                        </span>
                        <h3
                            id="service-modal-title"
                            className="mt-2.5 text-xl font-black text-slate-900 dark:text-white"
                        >
                            {service.title}
                        </h3>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="بستن پنجره جزئیات"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-100/80 text-slate-700 transition hover:bg-slate-200 dark:border-white/15 dark:bg-white/10 dark:text-slate-200 dark:hover:bg-white/15"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                <p className="mt-4 text-sm leading-8 text-slate-600 dark:text-slate-300">
                    {service.fullDescription || service.shortDescription}
                </p>

                {Array.isArray(service.highlights) && service.highlights.length > 0 && (
                    <ul className="mt-5 space-y-2.5">
                        {service.highlights.map((point, index) => (
                            <li
                                key={`${point}-${index}`}
                                className="flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 sm:text-sm"
                            >
                                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#08738C] dark:text-cyan-400" />
                                <span>{point}</span>
                            </li>
                        ))}
                    </ul>
                )}

                <div className="mt-7 flex flex-wrap items-center justify-end gap-3">
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/10"
                    >
                        بستن
                    </button>

                    <Link
                        href={`/contact?service=${service.id}`}
                        onClick={onClose}
                        className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-violet-500 via-indigo-400 to-cyan-400 px-5 py-2.5 text-xs font-bold text-slate-950 shadow-md shadow-cyan-500/20 transition hover:brightness-105"
                    >
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>درخواست مشاوره برای این خدمت</span>
                    </Link>
                </div>
            </div>
        </div>
    );
}