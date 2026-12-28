"use client";

import { useEffect, useState, type MouseEvent } from "react";
import Link from "next/link";
import {
    ArrowLeft,
    Check,
    ChevronLeft,
    Clock,
    Monitor,
    Play,
    Smartphone,
    Star,
    Tablet,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { getTemplateDetail } from "../api/templatesApi";
import type { TemplateDetailItem } from "../data/templateDetailData";

type PreviewDeviceMode = "desktop" | "tablet" | "mobile";

interface TemplateHeroSectionProps {
    template: TemplateDetailItem;
    onOpenDemo?: () => void;
}

export function TemplateHeroSection({
    template: initialTemplate,
    onOpenDemo,
}: TemplateHeroSectionProps) {
    const [template, setTemplate] = useState<TemplateDetailItem>(initialTemplate);
    const [deviceMode, setDeviceMode] = useState<PreviewDeviceMode>("desktop");

    useEffect(() => {
        let active = true;
        getTemplateDetail(initialTemplate.slug).then((remote) => {
            if (active && remote) setTemplate(remote);
        });
        return () => {
            active = false;
        };
    }, [initialTemplate.slug]);
    const [spotlight, setSpotlight] = useState<{
        x: number;
        y: number;
        active: boolean;
    }>({ x: 0, y: 0, active: false });

    const handlePreviewMouseMove = (e: MouseEvent<HTMLDivElement>) => {
        const rect = e.currentTarget.getBoundingClientRect();
        setSpotlight({
            x: e.clientX - rect.left,
            y: e.clientY - rect.top,
            active: true,
        });
    };

    const handleDemoAction = () => {
        if (onOpenDemo) {
            onOpenDemo();
            return;
        }
        const target = document.getElementById("template-demo-preview");
        target?.scrollIntoView({ behavior: "smooth", block: "center" });
    };

    return (
        <section
            aria-labelledby="template-detail-title"
            className="relative mx-auto max-w-6xl px-4 pt-6 pb-16 sm:px-6 sm:pt-10 sm:pb-24"
        >
            {/* مسیر ناوبری (Breadcrumb) بالا */}
            <nav
                aria-label="مسیر صفحه"
                className="mb-6 flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400"
            >
                <Link
                    href="/"
                    className="transition-colors hover:text-slate-900 dark:hover:text-white"
                >
                    خانه
                </Link>
                <ChevronLeft className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
                <Link
                    href={template.breadcrumbParentHref}
                    className="transition-colors hover:text-slate-900 dark:hover:text-white"
                >
                    {template.breadcrumbParentLabel}
                </Link>
                <ChevronLeft className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
                <span className="font-bold text-slate-900 dark:text-white">
                    {template.title}
                </span>
            </nav>

            {/* گرید دو ستونه: پیش‌نمایش در چپ، اطلاعات و اقدام در راست (در RTL) */}
            <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-10">
                {/* ستون راست: بج‌ها، عنوان، آمار، امکانات و باکس قیمت */}
                <div className="text-right lg:col-span-6">
                    {/* بج‌های دسته‌بندی */}
                    <div className="flex flex-wrap items-center gap-2">
                        {template.badges.map((badge) => (
                            <span
                                key={badge.id}
                                className={cn(
                                    "inline-flex items-center rounded-full px-3 py-1 text-[11px] font-bold transition-transform duration-200 hover:-translate-y-0.5",
                                    badge.variant === "featured" &&
                                    "bg-gradient-to-r from-indigo-500 via-purple-500 to-cyan-400 text-slate-950 shadow-xs dark:text-white",
                                    badge.variant === "woocommerce" &&
                                    "border border-purple-400/30 bg-purple-500/10 text-purple-700 dark:text-purple-300",
                                    badge.variant === "wordpress" &&
                                    "border border-teal-500/30 bg-teal-500/10 text-teal-800 dark:text-teal-300"
                                )}
                            >
                                {badge.label}
                            </span>
                        ))}
                    </div>

                    {/* عنوان و توضیح قالب */}
                    <h1
                        id="template-detail-title"
                        className="mt-4 text-3xl font-black leading-tight tracking-tight text-slate-900 dark:text-white sm:text-4xl"
                    >
                        {template.title}
                    </h1>

                    <p className="mt-3 text-xs leading-7 text-slate-600 dark:text-slate-300/90 sm:text-sm">
                        {template.description}
                    </p>

                    {/* باکس آمار سه‌ستونه */}
                    <div className="mt-6 grid grid-cols-3 divide-x divide-x-reverse divide-slate-200/80 rounded-2xl border border-slate-200/85 bg-white/85 py-3.5 text-center shadow-2xs backdrop-blur-md dark:divide-white/10 dark:border-white/10 dark:bg-[#0d1226]/85">
                        {template.stats.map((stat) => (
                            <div
                                key={stat.id}
                                className="group flex flex-col items-center justify-center px-2 transition-transform duration-200 hover:-translate-y-0.5"
                            >
                                <span
                                    className={cn(
                                        "font-mono text-base font-black sm:text-lg",
                                        stat.valueColorClass
                                    )}
                                >
                                    {stat.value}
                                </span>
                                <span className="mt-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                    {stat.label}
                                </span>
                            </div>
                        ))}
                    </div>

                    {/* لیست ویژگی‌های برجسته */}
                    <ul className="mt-6 space-y-2.5">
                        {template.highlights.map((item) => (
                            <li
                                key={item}
                                className="group flex items-center gap-2.5 text-xs font-semibold text-slate-700 transition-transform duration-200 hover:translate-x-[-2px] dark:text-slate-200 sm:text-sm"
                            >
                                <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-emerald-500 dark:text-emerald-400">
                                    <Check className="h-4 w-4 stroke-[2.8]" />
                                </span>
                                <span>{item}</span>
                            </li>
                        ))}
                    </ul>

                    {/* باکس فراخوان اقدام (CTA) و قیمت */}
                    <div className="mt-7 rounded-3xl border border-cyan-400/50 bg-white/90 p-5 shadow-[0_14px_38px_rgba(56,189,248,0.1)] backdrop-blur-xl transition-all duration-300 hover:border-cyan-400/80 dark:border-cyan-400/30 dark:bg-[#0d1226]/90 dark:shadow-[0_18px_45px_rgba(0,0,0,0.45)] sm:p-6">
                        <h2 className="text-base font-black text-slate-900 dark:text-white sm:text-lg">
                            {template.pricingBox.title}
                        </h2>
                        <p className="mt-1.5 text-xs leading-6 text-slate-500 dark:text-slate-400">
                            {template.pricingBox.description}
                        </p>

                        <div className="mt-5 flex flex-col gap-3">
                            <Link
                                href={template.pricingBox.primaryCtaHref}
                                className="group flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 via-sky-400 to-indigo-500 px-5 py-3 text-sm font-extrabold text-slate-950 shadow-[0_10px_26px_rgba(56,189,248,0.28)] transition-all duration-200 hover:-translate-y-0.5 hover:brightness-105"
                            >
                                <span>{template.pricingBox.primaryCtaLabel}</span>
                                <ArrowLeft className="h-4 w-4 stroke-[2.5] transition-transform duration-200 group-hover:-translate-x-1" />
                            </Link>

                            <button
                                type="button"
                                onClick={handleDemoAction}
                                className="group flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200/90 bg-slate-50/90 px-5 py-2.5 text-xs font-bold text-slate-800 transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-400/50 hover:bg-white dark:border-white/12 dark:bg-[#131a33]/90 dark:text-slate-200 dark:hover:border-cyan-400/40 dark:hover:bg-[#192242]"
                            >
                                <Play className="h-3.5 w-3.5 fill-current text-slate-700 transition-transform duration-200 group-hover:scale-110 dark:text-slate-200" />
                                <span>{template.pricingBox.secondaryCtaLabel}</span>
                            </button>
                        </div>

                        <div className="mt-4 flex items-center gap-1.5 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                            <Clock className="h-3.5 w-3.5 shrink-0" />
                            <span>{template.pricingBox.responseTimeNote}</span>
                        </div>
                    </div>
                </div>

                {/* ستون چپ: قاب گرادیانتی نمایش تعاملی قالب و دستگاه‌ها */}
                <div className="lg:col-span-6">
                    <div
                        id="template-demo-preview"
                        onMouseMove={handlePreviewMouseMove}
                        onMouseLeave={() =>
                            setSpotlight((prev) => ({ ...prev, active: false }))
                        }
                        className="group relative overflow-hidden rounded-[32px] border border-slate-200/80 bg-gradient-to-br from-cyan-100/85 via-sky-50/80 to-purple-100/85 p-5 shadow-[0_20px_50px_rgba(15,23,42,0.06)] backdrop-blur-xl transition-all duration-300 dark:border-white/10 dark:bg-gradient-to-br dark:from-[#092b3d]/95 dark:via-[#121836]/95 dark:to-[#2a154d]/95 dark:shadow-[0_24px_60px_rgba(0,0,0,0.5)] sm:p-7"
                    >
                        {/* هاله نوری دنبال‌کننده موس */}
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute -inset-px rounded-[32px] transition-opacity duration-300"
                            style={{
                                opacity: spotlight.active ? 1 : 0,
                                background: `radial-gradient(320px circle at ${spotlight.x}px ${spotlight.y}px, rgba(56, 189, 248, 0.2), transparent 72%)`,
                            }}
                        />

                        {/* بج‌های بالایی: دمو تعاملی و نسخه */}
                        <div className="relative z-10 flex items-center justify-between gap-2">
                            <button
                                type="button"
                                onClick={handleDemoAction}
                                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white/95 px-3 py-1 text-[11px] font-bold text-slate-800 shadow-2xs backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 dark:border-white/12 dark:bg-[#131a33]/90 dark:text-slate-100"
                            >
                                <Play className="h-3 w-3 fill-current" />
                                <span>{template.demoBadgeLabel}</span>
                            </button>

                            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white/95 px-3 py-1 font-mono text-[11px] font-bold text-slate-800 shadow-2xs backdrop-blur-md dark:border-white/12 dark:bg-[#131a33]/90 dark:text-slate-100">
                                <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                                <span>{template.versionLabel}</span>
                            </span>
                        </div>

                        {/* ماکت مرورگر و دستگاه‌های واکنش‌گرا */}
                        <div className="relative z-10 mt-5 pt-1 pb-4">
                            <div
                                dir="ltr"
                                className={cn(
                                    "mx-auto rounded-2xl border border-white/80 bg-white/95 p-3 shadow-xl transition-all duration-300 dark:border-white/12 dark:bg-[#11172f]/95 sm:p-4",
                                    deviceMode === "desktop" && "max-w-full",
                                    deviceMode === "tablet" && "max-w-md",
                                    deviceMode === "mobile" && "max-w-xs"
                                )}
                            >
                                {/* نوار بالای مرورگر + نوار آدرس + دکمه‌های تغییر حالت نمایشگر */}
                                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-1.5">
                                        <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                                        <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                                        <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                                    </div>

                                    <div className="rounded-lg border border-slate-200/80 bg-slate-100/80 px-3 py-1 font-mono text-[10px] font-semibold text-slate-500 dark:border-white/10 dark:bg-white/[0.05] dark:text-slate-400">
                                        {template.demoUrl}
                                    </div>

                                    <div className="flex items-center gap-1 rounded-lg border border-slate-200/80 bg-slate-100/80 p-0.5 dark:border-white/10 dark:bg-white/[0.05]">
                                        <button
                                            type="button"
                                            aria-label="نمایش موبایل"
                                            onClick={() => setDeviceMode("mobile")}
                                            className={cn(
                                                "rounded-md p-1 transition-colors",
                                                deviceMode === "mobile"
                                                    ? "bg-cyan-400 text-slate-950"
                                                    : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
                                            )}
                                        >
                                            <Smartphone className="h-3.5 w-3.5" />
                                        </button>
                                        <button
                                            type="button"
                                            aria-label="نمایش تبلت"
                                            onClick={() => setDeviceMode("tablet")}
                                            className={cn(
                                                "rounded-md p-1 transition-colors",
                                                deviceMode === "tablet"
                                                    ? "bg-cyan-400 text-slate-950"
                                                    : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
                                            )}
                                        >
                                            <Tablet className="h-3.5 w-3.5" />
                                        </button>
                                        <button
                                            type="button"
                                            aria-label="نمایش دسکتاپ"
                                            onClick={() => setDeviceMode("desktop")}
                                            className={cn(
                                                "rounded-md p-1 transition-colors",
                                                deviceMode === "desktop"
                                                    ? "bg-cyan-400 text-slate-950"
                                                    : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
                                            )}
                                        >
                                            <Monitor className="h-3.5 w-3.5" />
                                        </button>
                                    </div>
                                </div>

                                {/* هدر فرضی داخل ماکت */}
                                <div className="mb-3 flex items-center justify-between gap-2">
                                    <span className="h-2.5 w-10 rounded-full bg-indigo-400/70" />
                                    <div className="flex items-center gap-2">
                                        <span className="h-1.5 w-6 rounded-full bg-slate-200 dark:bg-white/15" />
                                        <span className="h-1.5 w-6 rounded-full bg-slate-200 dark:bg-white/15" />
                                        <span className="h-1.5 w-6 rounded-full bg-slate-200 dark:bg-white/15" />
                                    </div>
                                    <span className="h-3 w-7 rounded-md bg-slate-200 dark:bg-white/15" />
                                </div>

                                {/* بنر گرادیانتی داخل ماکت */}
                                <div className="flex h-28 flex-col justify-between rounded-2xl bg-gradient-to-r from-cyan-400 via-sky-400 to-indigo-500 p-4 shadow-sm sm:h-32">
                                    <div className="ml-auto space-y-2">
                                        <div className="h-2.5 w-32 rounded-full bg-white/90" />
                                        <div className="h-2 w-20 rounded-full bg-white/65" />
                                    </div>
                                    <div className="ml-auto h-5 w-16 rounded-lg bg-white/90" />
                                </div>

                                {/* کارت‌های زیر بنر */}
                                <div className="mt-3 grid grid-cols-3 gap-2.5">
                                    <div className="rounded-xl border border-slate-100 bg-slate-50/90 p-2 dark:border-white/10 dark:bg-white/[0.04]">
                                        <div className="h-12 rounded-lg bg-gradient-to-br from-purple-300 via-pink-200 to-indigo-300 dark:from-purple-500/40 dark:to-indigo-500/40" />
                                        <div className="mt-2 h-1.5 w-10 rounded-full bg-slate-200 dark:bg-white/15" />
                                    </div>
                                    <div className="rounded-xl border border-slate-100 bg-slate-50/90 p-2 dark:border-white/10 dark:bg-white/[0.04]">
                                        <div className="h-12 rounded-lg bg-gradient-to-br from-emerald-200 via-teal-200 to-cyan-300 dark:from-teal-500/40 dark:to-cyan-500/40" />
                                        <div className="mt-2 h-1.5 w-12 rounded-full bg-slate-200 dark:bg-white/15" />
                                    </div>
                                    <div className="rounded-xl border border-slate-100 bg-slate-50/90 p-2 dark:border-white/10 dark:bg-white/[0.04]">
                                        <div className="h-12 rounded-lg bg-gradient-to-br from-amber-200 via-rose-200 to-purple-300 dark:from-indigo-500/40 dark:to-purple-500/40" />
                                        <div className="mt-2 h-1.5 w-9 rounded-full bg-slate-200 dark:bg-white/15" />
                                    </div>
                                </div>
                            </div>

                            {/* کارت‌های شناور تبلت و موبایل در پایین-راست ماکت (در RTL) */}
                            <div
                                dir="ltr"
                                className="pointer-events-none relative z-20 -mt-12 mr-auto flex max-w-xs items-end justify-end gap-2.5 pr-1 sm:-mt-14"
                            >
                                <div className="w-32 rounded-2xl border border-white/80 bg-white/95 p-2 shadow-xl transition-transform duration-300 group-hover:-translate-y-1 dark:border-white/15 dark:bg-[#131a33]/95 sm:w-36">
                                    <div className="h-14 rounded-xl bg-gradient-to-br from-purple-400 via-fuchsia-400 to-indigo-500" />
                                    <div className="mt-2 grid grid-cols-3 gap-1">
                                        <span className="h-6 rounded-md bg-slate-100 dark:bg-white/10" />
                                        <span className="h-6 rounded-md bg-slate-100 dark:bg-white/10" />
                                        <span className="h-6 rounded-md bg-slate-100 dark:bg-white/10" />
                                    </div>
                                </div>

                                <div className="w-20 rounded-2xl border border-white/80 bg-white/95 p-1.5 shadow-2xl transition-transform duration-300 group-hover:-translate-y-1.5 dark:border-white/15 dark:bg-[#131a33]/95 sm:w-24">
                                    <div className="mx-auto mb-1 h-1 w-5 rounded-full bg-slate-200 dark:bg-white/15" />
                                    <div className="h-11 rounded-lg bg-gradient-to-br from-cyan-400 via-sky-400 to-indigo-500" />
                                    <div className="mt-1.5 grid grid-cols-2 gap-1">
                                        <span className="h-5 rounded-sm bg-purple-200/80 dark:bg-purple-500/30" />
                                        <span className="h-5 rounded-sm bg-cyan-200/80 dark:bg-cyan-500/30" />
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* بج وضعیت پایین کادر */}
                        <div className="relative z-10 flex justify-start">
                            <div className="inline-flex items-center gap-2 rounded-full border border-slate-200/80 bg-white/95 px-3.5 py-1.5 text-[11px] font-bold text-slate-800 shadow-2xs backdrop-blur-md dark:border-white/12 dark:bg-[#131a33]/90 dark:text-slate-100">
                                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                                <span>{template.liveStatusLabel}</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}