import Link from "next/link";
import type { HomeConfigData } from "../api/marketingApi";
import { HeroOrbitalVisual } from "./HeroOrbitalVisual";

export function HeroSection({ config }: { config?: HomeConfigData["hero"] }) {
    const badge = config?.badge ?? "نسل جدید راهکارهای دیجیتال";
    const titleLine1 = config?.titleLine1 ?? "ساخت آینده،";
    const titleHighlight = config?.titleHighlight ?? "با فناوری امروز";
    const description =
        config?.description ??
        "نوژان تک با ترکیب هوش مصنوعی، طراحی مدرن و مهندسی دقیق، محصولات دیجیتالی می‌سازد که برای فردا آماده‌اند؛ سریع، امن و بی‌نقص.";
    const primaryHref = config?.primaryCtaHref ?? "/contact?start=1";
    const primaryLabel = config?.primaryCtaLabel ?? "شروع همکاری";
    const secondaryHref = config?.secondaryCtaHref ?? "#portfolio";
    const secondaryLabel = config?.secondaryCtaLabel ?? "مشاهده نمونه‌کارها";

    return (
        <section className="relative overflow-x-clip pt-8 pb-16 sm:pt-12 sm:pb-24">
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(to_right,rgba(15,23,42,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(15,23,42,0.035)_1px,transparent_1px)] bg-[size:64px_64px] dark:bg-[linear-gradient(to_right,rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.03)_1px,transparent_1px)]"
            />

            <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:gap-8">
                <div className="order-1 flex flex-col items-start text-right lg:order-1 lg:col-span-6">
                    <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/25 bg-white/80 px-4 py-1.5 text-xs font-medium text-[#08738C] shadow-2xs backdrop-blur-md dark:border-cyan-400/20 dark:bg-cyan-950/35 dark:text-cyan-300">
                        <span className="h-2 w-2 rounded-full bg-[#08738C] dark:bg-cyan-400" />
                        <span>{badge}</span>
                    </div>

                    <h1 className="mt-6 text-4xl font-black leading-[1.2] tracking-tight text-slate-900 sm:text-5xl lg:text-[54px] dark:text-white">
                        <span className="block">{titleLine1}</span>
                        <span className="mt-1 block bg-gradient-to-l from-fuchsia-600 via-indigo-500 to-[#08738C] bg-clip-text text-transparent dark:from-fuchsia-400 dark:via-violet-400 dark:to-cyan-400">
                            {titleHighlight}
                        </span>
                    </h1>

                    <p className="mt-5 max-w-xl text-sm leading-8 text-slate-600 sm:text-base dark:text-slate-300">
                        {description}
                    </p>

                    <div className="mt-8 flex flex-wrap items-center gap-3.5 sm:gap-4">
                        <Link
                            href={primaryHref}
                            className="rounded-xl bg-gradient-to-l from-violet-400/95 via-indigo-300 to-cyan-300 px-7 py-3.5 text-sm font-bold text-slate-900 shadow-[0_10px_28px_rgba(34,211,238,0.3)] transition hover:brightness-105 active:scale-[0.98] dark:from-violet-500 dark:via-indigo-400 dark:to-cyan-400 dark:text-slate-950"
                        >
                            {primaryLabel}
                        </Link>

                        <Link
                            href={secondaryHref}
                            className="rounded-xl border border-slate-200/90 bg-white/90 px-6 py-3.5 text-sm font-semibold text-slate-800 shadow-2xs backdrop-blur-md transition hover:bg-slate-50 active:scale-[0.98] dark:border-white/15 dark:bg-[#111830]/80 dark:text-slate-100 dark:hover:bg-white/10"
                        >
                            {secondaryLabel}
                        </Link>
                    </div>
                </div>

                <div className="order-2 lg:order-2 lg:col-span-6">
                    <HeroOrbitalVisual
                        aiTitle={config?.aiCardTitle}
                        aiSubtitle={config?.aiCardSubtitle}
                        uptimeValue={config?.uptimeValue}
                        uptimeSubtitle={config?.uptimeSubtitle}
                    />
                </div>
            </div>
        </section>
    );
}
