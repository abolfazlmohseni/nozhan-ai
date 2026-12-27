"use client";

import { useEffect, useState, type MouseEvent } from "react";
import { Star } from "lucide-react";
import { cn } from "@/lib/cn";
import { getTestimonials } from "../api/marketingApi";
import {
    TESTIMONIALS_LIST,
    type TestimonialItem,
} from "../data/teamAndTestimonials";

function TestimonialCard({ item }: { item: TestimonialItem }) {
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
                "group relative flex h-full flex-col justify-between overflow-hidden rounded-3xl border p-6 text-right backdrop-blur-xl transition-all duration-300 hover:-translate-y-1.5 sm:p-7",
                item.featured
                    ? "border-indigo-300/85 bg-gradient-to-b from-indigo-100/85 via-purple-100/70 to-sky-100/80 shadow-[0_18px_44px_rgba(99,102,241,0.14)] lg:-translate-y-2 lg:hover:-translate-y-3 dark:border-indigo-400/35 dark:bg-gradient-to-b dark:from-[#382368]/90 dark:via-[#231946]/90 dark:to-[#13142c]/92 dark:shadow-[0_18px_44px_rgba(79,70,229,0.22)]"
                    : "border-slate-200/85 bg-white/90 shadow-[0_12px_32px_rgba(15,23,42,0.04)] hover:border-slate-300 dark:border-white/10 dark:bg-[#0d1226]/85 dark:shadow-none dark:hover:border-white/20"
            )}
        >
            <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-px rounded-3xl transition-opacity duration-300"
                style={{
                    opacity: spotlight.active ? 1 : 0,
                    background: `radial-gradient(260px circle at ${spotlight.x}px ${spotlight.y}px, ${item.glowRgba}, transparent 72%)`,
                }}
            />

            <div className="relative z-10">
                <div className="flex flex-col items-end gap-2">
                    <div className="flex items-center gap-0.5 text-amber-400">
                        {Array.from({ length: item.rating }).map((_, idx) => (
                            <Star
                                key={idx}
                                className="h-3.5 w-3.5 fill-amber-400 text-amber-400 transition-transform duration-200 group-hover:scale-110"
                            />
                        ))}
                    </div>
                    <span
                        aria-hidden="true"
                        className={cn(
                            "font-serif text-xl font-black leading-none select-none transition-transform duration-300 group-hover:-translate-y-0.5",
                            item.quoteColorClass
                        )}
                    >
                        &ldquo;&rdquo;
                    </span>
                </div>

                <p className="mt-3 text-xs leading-7 text-slate-600 sm:text-[13px] dark:text-slate-200/90">
                    {item.quote}
                </p>
            </div>

            <div className="relative z-10 mt-6 border-t border-slate-200/80 pt-4 dark:border-white/10">
                <div className="flex items-center justify-end gap-3">
                    <div className="text-right">
                        <h3 className="text-xs font-extrabold text-slate-900 sm:text-sm dark:text-white">
                            {item.author}
                        </h3>
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            {item.role}
                        </p>
                    </div>

                    <div
                        className={cn(
                            "flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-xs font-black text-slate-950 shadow-xs transition-transform duration-300 group-hover:scale-105",
                            item.avatarGradientClass
                        )}
                    >
                        {item.initial}
                    </div>
                </div>
            </div>
        </div>
    );
}

export function TestimonialsSection({
    initialTestimonials,
}: {
    initialTestimonials?: TestimonialItem[];
}) {
    const [items, setItems] = useState<TestimonialItem[]>(
        initialTestimonials?.length ? initialTestimonials : TESTIMONIALS_LIST
    );

    useEffect(() => {
        if (initialTestimonials?.length) return;
        getTestimonials().then(setItems).catch(() => { });
    }, [initialTestimonials]);

    return (
        <section
            id="testimonials"
            aria-labelledby="testimonials-heading"
            className="relative mx-auto max-w-6xl px-4 pt-6 pb-24 sm:px-6 sm:pt-10 sm:pb-32"
        >
            <div className="mx-auto max-w-2xl text-center">
                <div className="inline-flex items-center rounded-full border border-[#08738C]/20 bg-[#08738C]/8 px-4 py-1 text-xs font-semibold text-[#08738C] dark:border-cyan-400/25 dark:bg-cyan-950/40 dark:text-cyan-300">
                    نظرات مشتریان
                </div>
                <h2
                    id="testimonials-heading"
                    className="mt-4 text-3xl font-black leading-tight tracking-tight text-slate-900 sm:text-4xl lg:text-[42px] dark:text-white"
                >
                    مشتریان ما چه می‌گویند؟
                </h2>
                <p className="mt-3 text-xs font-medium text-slate-500 sm:text-sm dark:text-slate-400">
                    رضایت شما، بزرگ‌ترین پروژهٔ ماست
                </p>
            </div>

            <div className="mt-12 grid grid-cols-1 items-stretch gap-6 lg:grid-cols-3 lg:gap-6">
                {items.map((item) => (
                    <TestimonialCard key={item.id} item={item} />
                ))}
            </div>
        </section>
    );
}
