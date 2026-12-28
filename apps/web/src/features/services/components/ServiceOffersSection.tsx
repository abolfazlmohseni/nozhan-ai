"use client";

import { useEffect, useState, type MouseEvent } from "react";
import Link from "next/link";
import { ArrowLeft, Camera, Code2, Globe, TrendingUp } from "lucide-react";
import { cn } from "@/lib/cn";
import { getServiceOffers } from "../api/servicesApi";
import {
    SERVICE_OFFER_CARDS,
    type ServiceOfferCardItem,
} from "../data/servicesSectionsData";

function renderServiceIcon(iconKey: ServiceOfferCardItem["iconKey"]) {
    switch (iconKey) {
        case "wordpress":
            return <Globe className="h-4 w-4 stroke-[2.2]" />;
        case "custom":
            return <Code2 className="h-4 w-4 stroke-[2.2]" />;
        case "seo":
            return <TrendingUp className="h-4 w-4 stroke-[2.2]" />;
        case "instagram":
            return <Camera className="h-4 w-4 stroke-[2.2]" />;
    }
}

function ServiceOfferCard({ item }: { item: ServiceOfferCardItem }) {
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
            id={item.anchorId}
            onMouseMove={handleMouseMove}
            onMouseLeave={() => setSpotlight((prev) => ({ ...prev, active: false }))}
            className={cn(
                "group relative flex h-full flex-col justify-between overflow-hidden rounded-3xl border p-5 text-right backdrop-blur-xl transition-all duration-300 hover:-translate-y-1.5 sm:p-6",
                item.featured
                    ? "border-indigo-300/85 bg-gradient-to-b from-indigo-100/75 via-white/95 to-sky-100/75 shadow-[0_14px_38px_rgba(99,102,241,0.1)] dark:border-indigo-400/35 dark:bg-gradient-to-b dark:from-[#261a4c]/90 dark:via-[#141733]/92 dark:to-[#0d1226]/95 dark:shadow-[0_16px_40px_rgba(79,70,229,0.2)]"
                    : "border-slate-200/85 bg-white/90 shadow-[0_10px_30px_rgba(15,23,42,0.04)] hover:border-slate-300 dark:border-white/10 dark:bg-[#0d1226]/85 dark:shadow-none dark:hover:border-white/20"
            )}
        >
            {/* هاله نوری دنبال‌کننده موس */}
            <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-px rounded-3xl transition-opacity duration-300"
                style={{
                    opacity: spotlight.active ? 1 : 0,
                    background: `radial-gradient(250px circle at ${spotlight.x}px ${spotlight.y}px, ${item.glowRgba}, transparent 72%)`,
                }}
            />

            <div className="relative z-10">
                {/* بج محبوب‌ترین (در صورت وجود) */}
                {item.badge ? (
                    <div className="mb-3 flex justify-end">
                        <span className="inline-flex items-center rounded-full bg-indigo-950/90 px-3 py-0.5 text-[10px] font-semibold text-indigo-100 dark:bg-indigo-950 dark:text-indigo-200">
                            {item.badge}
                        </span>
                    </div>
                ) : null}

                {/* آیکون گرد */}
                <div
                    className={cn(
                        "flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br shadow-md transition-transform duration-300 group-hover:scale-110",
                        item.iconBgClass
                    )}
                >
                    {renderServiceIcon(item.iconKey)}
                </div>

                {/* عنوان و توضیح */}
                <h3 className="mt-5 text-base font-extrabold text-slate-900 dark:text-white">
                    {item.title}
                </h3>

                <p className="mt-2.5 text-xs leading-7 text-slate-600 dark:text-slate-300/90">
                    {item.description}
                </p>
            </div>

            {/* دکمه فلش و لینک مشاهده پکیج‌ها */}
            <div className="relative z-10 mt-7 flex items-center justify-start gap-3">
                <Link
                    href={item.href}
                    aria-label={`مشاهده پکیج‌های ${item.title}`}
                    className="flex h-7 w-7 items-center justify-center rounded-full bg-teal-600 text-white shadow-xs transition-all duration-200 group-hover:-translate-x-1 dark:bg-teal-500 dark:text-slate-950"
                >
                    <ArrowLeft className="h-3.5 w-3.5 stroke-[2.5]" />
                </Link>

                <Link
                    href={item.href}
                    className="text-xs font-bold text-slate-800 transition-colors hover:text-[#08738C] dark:text-slate-200 dark:hover:text-cyan-300"
                >
                    مشاهده پکیج‌ها
                </Link>
            </div>
        </div>
    );
}

export function ServiceOffersSection() {
    const [offers, setOffers] = useState<ServiceOfferCardItem[]>(SERVICE_OFFER_CARDS);

    useEffect(() => {
        let active = true;
        getServiceOffers().then((remote) => {
            if (active && remote.length > 0) setOffers(remote);
        });
        return () => {
            active = false;
        };
    }, []);

    return (
        <section
            aria-labelledby="service-offers-heading"
            className="relative mx-auto max-w-6xl px-4 pt-6 pb-20 sm:px-6 sm:pt-10 sm:pb-24"
        >
            {/* هدر وسط‌چین */}
            <div className="mx-auto max-w-2xl text-center">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/20 bg-cyan-500/10 px-4 py-1 text-xs font-semibold text-[#08738C] dark:border-cyan-400/25 dark:bg-cyan-500/10 dark:text-cyan-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
                    <span>خدمات ما</span>
                </div>

                <h2
                    id="service-offers-heading"
                    className="mt-4 text-3xl font-black leading-tight tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:text-[42px]"
                >
                    برای هر مرحله از رشد، یک خدمت
                </h2>

                <p className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400 sm:text-sm">
                    از یک سایت وردپرسی تا توسعهٔ اختصاصی و جذب مخاطب
                </p>
            </div>

            {/* گرید ۴ ستونه خدمات */}
            <div className="mt-12 grid grid-cols-1 items-stretch gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {offers.map((item) => (
                    <ServiceOfferCard key={item.id} item={item} />
                ))}
            </div>
        </section>
    );
}