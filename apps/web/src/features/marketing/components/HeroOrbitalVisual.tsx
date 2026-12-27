"use client";

interface HeroOrbitalVisualProps {
    aiTitle?: string;
    aiSubtitle?: string;
    uptimeValue?: string;
    uptimeSubtitle?: string;
}

export function HeroOrbitalVisual({
    aiTitle = "AI",
    aiSubtitle = "دستیار هوشمند",
    uptimeValue = "۹۹.۹٪",
    uptimeSubtitle = "آپتایم سرویس‌ها",
}: HeroOrbitalVisualProps) {
    return (
        <div className="relative mx-auto flex h-[340px] w-full max-w-[430px] items-center justify-center sm:h-[420px] lg:h-[450px]">
            <div className="pointer-events-none absolute h-[310px] w-[310px] rounded-full border border-dashed border-sky-400/35 sm:h-[385px] sm:w-[385px] dark:border-cyan-400/25" />

            <div className="animate-orbit-slow pointer-events-none absolute h-[255px] w-[255px] rounded-full border border-violet-400/35 sm:h-[315px] sm:w-[315px] dark:border-violet-400/30">
                <span className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full bg-[#08738C] shadow-[0_0_12px_rgba(34,211,238,0.85)] dark:bg-cyan-400" />
                <span className="absolute top-1/2 -right-1.5 h-2.5 w-2.5 -translate-y-1/2 rounded-full bg-violet-500 shadow-[0_0_10px_rgba(139,92,246,0.8)]" />
            </div>

            <div className="animate-orbit-reverse pointer-events-none absolute h-[215px] w-[215px] rounded-full border border-cyan-300/30 sm:h-[265px] sm:w-[265px] dark:border-white/10">
                <span className="absolute -bottom-1.5 left-1/3 h-2.5 w-2.5 rounded-full bg-cyan-500 shadow-[0_0_10px_rgba(6,182,212,0.8)] dark:bg-cyan-300" />
            </div>

            <div className="pointer-events-none absolute h-52 w-52 rounded-full bg-gradient-to-tr from-violet-600/30 via-cyan-400/25 to-fuchsia-500/20 blur-2xl sm:h-64 sm:w-64" />

            <div
                className="relative flex h-44 w-44 items-center justify-center rounded-full shadow-[0_20px_60px_rgba(30,27,75,0.35)] sm:h-56 sm:w-56 dark:shadow-[0_20px_70px_rgba(76,29,149,0.55)]"
                style={{
                    background:
                        "radial-gradient(circle at 52% 58%, #38bdf8 0%, #2563eb 28%, #4c1d95 58%, #16092b 86%, #090414 100%)",
                }}
            >
                <div className="pointer-events-none absolute top-4 left-6 h-12 w-20 -rotate-25 rounded-full bg-white/30 blur-md dark:bg-white/20" />
            </div>

            <div className="absolute top-7 left-1 rounded-2xl border border-slate-200/90 bg-white/90 px-4 py-2.5 text-right shadow-[0_12px_30px_rgba(15,23,42,0.08)] backdrop-blur-xl sm:top-9 sm:left-2 sm:px-5 sm:py-3 dark:border-white/12 dark:bg-[#0d1328]/85 dark:shadow-xl">
                <p className="text-sm font-extrabold text-[#1e1b63] sm:text-base dark:text-indigo-300">
                    {aiTitle}
                </p>
                <p className="mt-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {aiSubtitle}
                </p>
            </div>

            <div className="absolute right-2 bottom-6 rounded-2xl border border-slate-200/90 bg-white/90 px-4 py-2.5 text-right shadow-[0_12px_30px_rgba(15,23,42,0.08)] backdrop-blur-xl sm:right-4 sm:bottom-8 sm:px-5 sm:py-3 dark:border-white/12 dark:bg-[#0d1328]/85 dark:shadow-xl">
                <p
                    dir="ltr"
                    className="text-right text-sm font-extrabold text-[#1e1b63] sm:text-base dark:text-indigo-300"
                >
                    {uptimeValue}
                </p>
                <p className="mt-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {uptimeSubtitle}
                </p>
            </div>
        </div>
    );
}
