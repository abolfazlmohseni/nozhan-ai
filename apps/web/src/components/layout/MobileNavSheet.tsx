"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpLeft, ChevronDown, LogIn, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { LOGIN_CTA, NAV_ITEMS } from "@/constants/navigation";
import { useSiteBrand } from "./SiteConfigProvider";

interface MobileNavSheetProps {
    open: boolean;
    pathname: string;
    onClose: () => void;
}

export function MobileNavSheet({ open, pathname, onClose }: MobileNavSheetProps) {
    const brand = useSiteBrand();
    const [expanded, setExpanded] = useState<string | null>(null);

    useEffect(() => {
        if (!open) return;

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
    }, [open, onClose]);

    return (
        <div
            aria-hidden={!open}
            className={cn(
                "fixed inset-0 z-50 transition-opacity duration-300 md:hidden",
                open ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
            )}
        >
            {/* پس‌زمینه مات */}
            <div
                onClick={onClose}
                className="absolute inset-0 bg-slate-900/20 backdrop-blur-[2px] transition-opacity dark:bg-slate-950/65"
            />

            {/* پاپ‌آپ شیشه‌ای از پایین به بالا */}
            <div
                role="dialog"
                aria-modal="true"
                aria-label="منوی صفحات"
                className={cn(
                    "absolute inset-x-0 bottom-0 max-h-[84vh] overflow-y-auto rounded-t-3xl border-t border-white/80 bg-white/92 p-5 pb-8 text-slate-900 shadow-[0_-14px_40px_rgba(15,23,42,0.12)] ring-1 ring-slate-900/5 backdrop-blur-2xl transition-transform duration-300 ease-out dark:border-white/15 dark:bg-[#0b1021]/95 dark:text-white dark:ring-white/10 dark:shadow-2xl",
                    open ? "translate-y-0" : "translate-y-full"
                )}
            >
                {/* دستگیره بالایی شیت */}
                <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-slate-300/90 dark:bg-white/20" />

                {/* هدر داخلی شیت */}
                <div className="mb-5 flex items-center justify-between border-b border-slate-200/80 pb-3.5 dark:border-white/10">
                    <div className="flex items-center gap-2.5">
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-cyan-400 via-sky-500 to-violet-500 text-sm font-extrabold text-slate-950 shadow-2xs">
                            {brand.logoLetter}
                        </span>
                        <div className="leading-tight">
                            <p className="text-sm font-bold text-slate-900 dark:text-white">
                                {brand.brandName}
                            </p>
                            <p className="text-[10px] tracking-wider text-slate-400 dark:text-slate-400">
                                {brand.brandEnglish}
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="بستن منو"
                        className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200/90 bg-white/80 text-slate-700 shadow-2xs transition hover:bg-white dark:border-white/15 dark:bg-white/10 dark:text-slate-200 dark:hover:bg-white/15"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                {/* لیست صفحات با زیرمنوی بازشونده */}
                <nav aria-label="صفحات موبایل" className="space-y-1.5">
                    {NAV_ITEMS.map((item) => {
                        const isActive =
                            item.href === "/"
                                ? pathname === "/"
                                : !item.href.includes("#") &&
                                  (pathname === item.href ||
                                      pathname.startsWith(`${item.href}/`));
                        const hasChildren = Boolean(item.children?.length);
                        const isOpen = expanded === item.label;

                        if (!hasChildren) {
                            return (
                                <Link
                                    key={item.label}
                                    href={item.href}
                                    onClick={onClose}
                                    className={cn(
                                        "flex items-center justify-between rounded-2xl px-4 py-3 text-sm font-medium transition",
                                        isActive
                                            ? "bg-[#08738C]/10 font-semibold text-[#08738C] dark:bg-cyan-500/15 dark:text-cyan-400"
                                            : "text-slate-700 hover:bg-white/70 hover:text-slate-950 dark:text-slate-200 dark:hover:bg-white/10 dark:hover:text-white"
                                    )}
                                >
                                    <span>{item.label}</span>
                                    <ArrowUpLeft className="h-4 w-4 opacity-60" />
                                </Link>
                            );
                        }

                        return (
                            <div key={item.label} className="rounded-2xl bg-slate-50/70 dark:bg-white/[0.03]">
                                <button
                                    type="button"
                                    onClick={() =>
                                        setExpanded((prev) => (prev === item.label ? null : item.label))
                                    }
                                    className={cn(
                                        "flex w-full cursor-pointer items-center justify-between rounded-2xl px-4 py-3 text-sm font-medium transition",
                                        isActive
                                            ? "font-semibold text-[#08738C] dark:text-cyan-400"
                                            : "text-slate-700 dark:text-slate-200"
                                    )}
                                >
                                    <span>{item.label}</span>
                                    <ChevronDown
                                        className={cn(
                                            "h-4 w-4 transition-transform duration-200",
                                            isOpen && "rotate-180"
                                        )}
                                    />
                                </button>
                                {isOpen && (
                                    <div className="space-y-1 px-3 pb-3">
                                        {item.children?.map((sub) => (
                                            <Link
                                                key={sub.href}
                                                href={sub.href}
                                                onClick={onClose}
                                                className={cn(
                                                    "flex items-center justify-between rounded-xl px-3 py-2.5 text-xs font-semibold transition",
                                                    pathname === sub.href
                                                        ? "bg-white text-[#08738C] shadow-2xs dark:bg-white/10 dark:text-cyan-300"
                                                        : "text-slate-600 hover:bg-white/70 dark:text-slate-300 dark:hover:bg-white/[0.06]"
                                                )}
                                            >
                                                <span>{sub.label}</span>
                                                <ArrowUpLeft className="h-3.5 w-3.5 opacity-55" />
                                            </Link>
                                        ))}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </nav>

                {/* دکمه ورود به پنل */}
                <div className="mt-5 pt-2">
                    <Link
                        href={LOGIN_CTA.href}
                        onClick={onClose}
                        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-violet-400/90 via-indigo-300 to-cyan-300 px-5 py-3.5 text-sm font-bold text-slate-900 shadow-[0_8px_22px_rgba(34,211,238,0.28)] transition hover:brightness-105 active:scale-[0.99] dark:from-violet-500 dark:via-indigo-400 dark:to-cyan-400 dark:text-slate-950"
                    >
                        <LogIn className="h-4 w-4" />
                        <span>{LOGIN_CTA.label}</span>
                    </Link>
                </div>
            </div>
        </div>
    );
}