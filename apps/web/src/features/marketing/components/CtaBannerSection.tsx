import Link from "next/link";
import type { HomeConfigData } from "../api/marketingApi";

export function CtaBannerSection({
    config,
}: {
    config?: HomeConfigData["ctaBanner"];
}) {
    const title = config?.title ?? "آماده‌اید پروژه‌تان را وارد آینده کنیم؟";
    const subtitle =
        config?.subtitle ??
        "یک جلسهٔ مشاورهٔ رایگان رزرو کنید و مسیر رشد کسب‌وکارتان را با ما ترسیم کنید.";
    const ctaLabel = config?.ctaLabel ?? "رزرو مشاوره رایگان";
    const ctaHref = config?.ctaHref ?? "/contact";

    return (
        <section
            aria-labelledby="cta-banner-heading"
            className="relative mx-auto max-w-6xl px-4 pt-2 pb-24 sm:px-6 sm:pt-4 sm:pb-28"
        >
            <div className="group relative overflow-hidden rounded-[28px] border border-indigo-200/80 bg-gradient-to-l from-cyan-100/80 via-indigo-100/75 to-purple-200/80 px-6 py-12 text-center shadow-[0_16px_42px_rgba(99,102,241,0.1)] backdrop-blur-xl transition-all duration-300 hover:shadow-[0_22px_50px_rgba(99,102,241,0.16)] sm:px-10 sm:py-16 dark:border-white/12 dark:bg-gradient-to-l dark:from-[#0c2735]/90 dark:via-[#19183b]/92 dark:to-[#321944]/92 dark:shadow-[0_20px_50px_rgba(0,0,0,0.45)]">
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-24 left-1/2 h-56 w-80 -translate-x-1/2 rounded-full bg-cyan-400/20 blur-3xl transition-transform duration-500 group-hover:scale-125 dark:bg-cyan-400/15"
                />

                <div className="relative z-10 mx-auto max-w-2xl">
                    <h2
                        id="cta-banner-heading"
                        className="text-2xl font-black leading-tight tracking-tight text-slate-900 sm:text-4xl dark:text-white"
                    >
                        {title}
                    </h2>

                    <p className="mt-3.5 text-xs font-medium leading-7 text-slate-600 sm:text-sm dark:text-slate-300">
                        {subtitle}
                    </p>

                    <div className="mt-7 flex justify-center">
                        <Link
                            href={ctaHref}
                            className="inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-indigo-500 via-purple-500 to-cyan-400 px-6 py-3 text-xs font-bold text-slate-950 shadow-[0_8px_24px_rgba(99,102,241,0.28)] transition-all duration-250 hover:-translate-y-0.5 hover:brightness-105 hover:shadow-[0_12px_30px_rgba(34,211,238,0.35)] sm:text-sm"
                        >
                            {ctaLabel}
                        </Link>
                    </div>
                </div>
            </div>
        </section>
    );
}
