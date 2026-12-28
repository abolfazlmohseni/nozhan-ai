"use client";

import { useEffect, useMemo, useState, type MouseEvent } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/cn";
import { getServicePlansByCategory } from "../api/servicesApi";
import {
    SERVICE_CATEGORY_TABS,
    type ServiceCategoryKey,
    type ServiceCategoryTabItem,
    type ServicePlanCardItem,
} from "../data/servicePlansData";

function ServicePlanCard({ plan }: { plan: ServicePlanCardItem }) {
    const [spotlight, setSpotlight] = useState<{ x: number; y: number; active: boolean }>({
        x: 0,
        y: 0,
        active: false,
    });

    const handleMouseMove = (event: MouseEvent<HTMLDivElement>) => {
        const rect = event.currentTarget.getBoundingClientRect();
        setSpotlight({
            x: event.clientX - rect.left,
            y: event.clientY - rect.top,
            active: true,
        });
    };

    return (
        <div
            onMouseMove={handleMouseMove}
            onMouseLeave={() => setSpotlight((prev) => ({ ...prev, active: false }))}
            className={cn(
                "group relative flex h-full flex-col justify-between rounded-3xl border p-6 text-right backdrop-blur-xl transition-all duration-300 hover:-translate-y-1.5 sm:p-7",
                plan.featured
                    ? "border-indigo-400/75 bg-gradient-to-b from-indigo-100/80 via-purple-50/70 to-sky-100/80 shadow-[0_18px_45px_rgba(99,102,241,0.14)] dark:border-indigo-400/40 dark:bg-gradient-to-b dark:from-[#2b1a4d]/95 dark:via-[#181538]/92 dark:to-[#0f1329]/95 dark:shadow-[0_18px_48px_rgba(79,70,229,0.24)] lg:-translate-y-2 lg:hover:-translate-y-3"
                    : "border-slate-200/85 bg-white/90 shadow-[0_12px_32px_rgba(15,23,42,0.04)] hover:border-slate-300 dark:border-white/10 dark:bg-[#0d1226]/85 dark:shadow-none dark:hover:border-white/20"
            )}
        >
            {/* هاله نوری دنبال‌کننده موس */}
            <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-px overflow-hidden rounded-3xl transition-opacity duration-300"
                style={{
                    opacity: spotlight.active ? 1 : 0,
                    background: `radial-gradient(270px circle at ${spotlight.x}px ${spotlight.y}px, ${plan.glowRgba}, transparent 72%)`,
                }}
            />

            {/* نوار رنگی ظریف بالای کارت */}
            <div
                aria-hidden="true"
                className={cn(
                    "mx-auto -mt-6 mb-4 h-1 w-28 rounded-full bg-gradient-to-r opacity-90 transition-all duration-300 group-hover:w-36 sm:-mt-7",
                    plan.topAccentClass
                )}
            />

            {/* بج شناور پرفروش‌ترین روی لبه بالای کارت وسط */}
            {plan.topPill ? (
                <div className="pointer-events-none absolute -top-3.5 left-1/2 z-20 -translate-x-1/2">
                    <span className="inline-flex items-center rounded-full bg-gradient-to-r from-indigo-500 via-purple-500 to-cyan-400 px-3.5 py-1 text-[11px] font-bold text-slate-950 shadow-md">
                        {plan.topPill}
                    </span>
                </div>
            ) : null}

            <div className="relative z-10">
                {/* بج کوچک سمت چپ بالا */}
                <div className="flex justify-end">
                    <span
                        className={cn(
                            "inline-flex items-center rounded-full px-3 py-0.5 text-[10px] font-semibold",
                            plan.featured
                                ? "bg-indigo-600/90 text-white dark:bg-indigo-500/85 dark:text-white"
                                : "bg-slate-100 text-slate-600 dark:bg-white/[0.06] dark:text-slate-300"
                        )}
                    >
                        {plan.tagLabel}
                    </span>
                </div>

                {/* عنوان پلن و توضیح کوتاه */}
                <h3 className="mt-2 text-lg font-black text-slate-900 dark:text-white">
                    {plan.title}
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {plan.subtitle}
                </p>

                {/* قیمت پلن */}
                <div className="mt-5 flex items-baseline justify-start gap-1.5">
                    <span
                        className={cn(
                            "text-xl font-black tracking-tight sm:text-2xl",
                            plan.priceColorClass
                        )}
                    >
                        {plan.priceAmount}
                    </span>
                    <span className="text-xs font-medium text-slate-400 dark:text-slate-500">
                        {plan.pricePrefix}
                    </span>
                </div>

                {/* خط جداکننده و لیست امکانات */}
                <ul className="mt-5 space-y-3 border-t border-slate-200/80 pt-5 dark:border-white/10">
                    {plan.features.map((feature) => (
                        <li
                            key={feature}
                            className="flex items-center gap-2.5 text-xs font-medium text-slate-700 transition-transform duration-200 group-hover:translate-x-[-2px] dark:text-slate-200"
                        >
                            <Check className="h-4 w-4 shrink-0 stroke-[2.4] text-emerald-500 dark:text-emerald-400" />
                            <span>{feature}</span>
                        </li>
                    ))}
                </ul>
            </div>

            {/* مبنای قیمت در پایین کارت */}
            <div className="relative z-10 mt-6 pt-2 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                {plan.priceBasis}
            </div>
        </div>
    );
}

export function ServicePlansSection() {
    const [tabs, setTabs] = useState<ServiceCategoryTabItem[]>(SERVICE_CATEGORY_TABS);
    const [activeTabKey, setActiveTabKey] =
        useState<ServiceCategoryKey>("wordpress");

    useEffect(() => {
        let active = true;
        getServicePlansByCategory().then((remote) => {
            if (active && remote.length > 0) setTabs(remote);
        });
        return () => {
            active = false;
        };
    }, []);

    const currentCategory = useMemo(() => {
        return tabs.find((tab) => tab.key === activeTabKey) ?? tabs[0];
    }, [tabs, activeTabKey]);

    return (
        <section
            id="plans"
            aria-labelledby="service-plans-heading"
            className="relative mx-auto max-w-6xl px-4 pt-6 pb-24 sm:px-6 sm:pt-10 sm:pb-32"
        >
            {/* هدر وسط‌چین */}
            <div className="mx-auto max-w-2xl text-center">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/20 bg-cyan-500/10 px-4 py-1 text-xs font-semibold text-[#08738C] dark:border-cyan-400/25 dark:bg-cyan-500/10 dark:text-cyan-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
                    <span>پکیج‌ها</span>
                </div>

                <h2
                    id="service-plans-heading"
                    className="mt-4 text-3xl font-black leading-tight tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:text-[42px]"
                >
                    پلن متناسب با نیازتان را انتخاب کنید
                </h2>

                <p className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400 sm:text-sm">
                    یک خدمت را انتخاب کنید تا امکانات و قیمت شروع سه پلن آن را مقایسه
                    کنید.
                </p>

                {/* نوار تب‌های انتخاب خدمت */}
                <div
                    role="tablist"
                    aria-label="انتخاب نوع خدمت"
                    className="mx-auto mt-7 inline-flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-slate-200/85 bg-white/85 p-1.5 shadow-xs backdrop-blur-md dark:border-white/10 dark:bg-[#0d1226]/85"
                >
                    {tabs.map((tab) => {
                        const isSelected = tab.key === activeTabKey;
                        return (
                            <button
                                key={tab.key}
                                type="button"
                                role="tab"
                                aria-selected={isSelected}
                                onClick={() => setActiveTabKey(tab.key)}
                                className={cn(
                                    "rounded-xl px-5 py-2 text-xs font-bold transition-all duration-200 sm:text-sm",
                                    isSelected
                                        ? "bg-gradient-to-r from-cyan-400 via-indigo-400 to-purple-500 text-slate-950 shadow-sm dark:from-cyan-400 dark:via-indigo-500 dark:to-purple-500 dark:text-white"
                                        : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/[0.05] dark:hover:text-white"
                                )}
                            >
                                {tab.label}
                            </button>
                        );
                    })}
                </div>

                {/* عنوان توضیحی زیر تب‌ها */}
                <p className="mt-4 text-xs font-medium text-slate-500 dark:text-slate-400">
                    {currentCategory.subHeading}
                </p>
            </div>

            {/* گرید ۳ پلن (ترتیب راست به چپ: اقتصادی -> متوسط -> حرفه‌ای) */}
            <div className="mt-12 grid grid-cols-1 items-stretch gap-6 lg:grid-cols-3 lg:gap-6">
                <ServicePlanCard plan={currentCategory.plans[0]} />
                <ServicePlanCard plan={currentCategory.plans[1]} />
                <ServicePlanCard plan={currentCategory.plans[2]} />
            </div>

            {/* یادداشت پایین پلن‌ها */}
            <p className="mt-8 text-center text-[11px] font-medium text-slate-400 dark:text-slate-500">
                قیمت‌ها نمونه‌اند و با توجه به نیاز و محدودهٔ کار نهایی می‌شوند.
            </p>
        </section>
    );
}