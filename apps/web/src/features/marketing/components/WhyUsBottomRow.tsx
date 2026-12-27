"use client";

import { useState } from "react";
import { CloudUpload, LayoutGrid } from "lucide-react";
import { cn } from "@/lib/cn";
import type { WhyUsConfigData } from "../api/marketingApi";

interface CmsRowItem {
    id: string;
    label: string;
    published: boolean;
}

const INITIAL_CMS_ITEMS: CmsRowItem[] = [
    { id: "guide", label: "مقاله: راهنمای طراحی سایت", published: true },
    { id: "pack", label: "محصول: پکیج وردپرس حرفه‌ای", published: false },
    { id: "about", label: "صفحه: درباره ما", published: true },
];

export function WhyUsBottomRow({ config }: { config?: WhyUsConfigData }) {
    const [cmsItems, setCmsItems] = useState<CmsRowItem[]>(
        config?.cmsItems?.length ? config.cmsItems : INITIAL_CMS_ITEMS
    );
    const storagePercent = config?.storagePercent ?? 42;
    const backupStatusLabel = config?.backupStatusLabel ?? "100% synced";

    const toggleStatus = (id: string) => {
        setCmsItems((prev) =>
            prev.map((item) =>
                item.id === id ? { ...item, published: !item.published } : item
            )
        );
    };

    return (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:gap-6">
            <div className="group flex flex-col justify-between rounded-3xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50/80 via-white/90 to-purple-50/75 p-6 text-right shadow-[0_10px_30px_rgba(15,23,42,0.04)] backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:border-indigo-300/90 sm:p-7 lg:col-span-7 dark:border-white/10 dark:bg-gradient-to-br dark:from-[#12122b]/88 dark:via-[#0d1226]/88 dark:to-[#15112c]/88 dark:shadow-none dark:hover:border-indigo-400/25">
                <div>
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100/90 text-indigo-700 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3 dark:bg-indigo-500/15 dark:text-indigo-300">
                        <LayoutGrid className="h-4 w-4 stroke-[2]" />
                    </div>
                    <h3 className="mt-5 text-base font-extrabold text-slate-900 sm:text-lg dark:text-white">
                        پنل مدیریت ساده
                    </h3>
                    <p className="mt-2 text-xs leading-7 text-slate-600 sm:text-[13px] dark:text-slate-300/90">
                        محتوا، محصولات و سفارش‌ها را خودتان بدون دانش فنی مدیریت کنید؛ پنل ما روان و فارسی است.
                    </p>
                </div>

                <div className="mt-5 space-y-2.5">
                    {cmsItems.map((item) => (
                        <button
                            key={item.id}
                            type="button"
                            onClick={() => toggleStatus(item.id)}
                            title="برای تغییر وضعیت کلیک کنید"
                            className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white/85 px-3.5 py-2.5 text-right transition-all duration-200 hover:border-indigo-300 hover:bg-white dark:border-white/10 dark:bg-white/[0.04] dark:hover:border-white/20 dark:hover:bg-white/[0.07]"
                        >
                            <span
                                className={cn(
                                    "rounded-md px-2.5 py-0.5 text-[11px] font-semibold transition-colors",
                                    item.published
                                        ? "bg-emerald-500/15 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
                                        : "bg-amber-500/15 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300"
                                )}
                            >
                                {item.published ? "منتشر شد" : "در حال بررسی"}
                            </span>

                            <div className="flex items-center gap-2.5">
                                <span className="text-xs font-medium text-slate-700 sm:text-[13px] dark:text-slate-200">
                                    {item.label}
                                </span>
                                <span
                                    className={cn(
                                        "h-2 w-2 shrink-0 rounded-full",
                                        item.published ? "bg-indigo-500" : "bg-amber-400"
                                    )}
                                />
                            </div>
                        </button>
                    ))}
                </div>
            </div>

            <div className="group flex flex-col justify-between rounded-3xl border border-amber-200/80 bg-gradient-to-br from-amber-50/75 via-white/90 to-rose-50/75 p-6 text-right shadow-[0_10px_30px_rgba(15,23,42,0.04)] backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:border-amber-300/90 sm:p-7 lg:col-span-5 dark:border-white/10 dark:bg-gradient-to-br dark:from-[#211518]/88 dark:via-[#0d1226]/88 dark:to-[#171126]/88 dark:shadow-none dark:hover:border-amber-400/25">
                <div>
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100/90 text-amber-700 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3 dark:bg-amber-500/15 dark:text-amber-300">
                        <CloudUpload className="h-4 w-4 stroke-[2]" />
                    </div>
                    <h3 className="mt-5 text-base font-extrabold text-slate-900 sm:text-lg dark:text-white">
                        بک‌آپ و آپدیت خودکار
                    </h3>
                    <p className="mt-2 text-xs leading-7 text-slate-600 sm:text-[13px] dark:text-slate-300/90">
                        هر شب از سایت شما نسخه پشتیبان تهیه می‌شود و به‌روزرسانی‌ها بدون خرابی انجام می‌شوند.
                    </p>
                </div>

                <div className="mt-6 space-y-3.5">
                    <div>
                        <div className="mb-1.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                            <span>فضای ذخیره‌سازی</span>
                            <span className="font-mono text-[10px] opacity-80">{storagePercent}%</span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-white/10">
                            <div
                                style={{ width: `${storagePercent}%` }}
                                className="h-full rounded-full bg-gradient-to-r from-amber-500 to-orange-400 transition-all duration-500"
                            />
                        </div>
                    </div>

                    <div>
                        <div className="mb-1.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                            <span>آخرین بکاپ</span>
                            <span className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400">
                                {backupStatusLabel}
                            </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-white/10">
                            <div className="h-full w-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-transform duration-300 group-hover:scale-x-[1.01]" />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
