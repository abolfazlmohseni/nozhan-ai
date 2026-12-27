import type { HomeConfigData } from "../api/marketingApi";
import { WhyUsTopRow } from "./WhyUsTopRow";
import { WhyUsMiddleRow } from "./WhyUsMiddleRow";
import { WhyUsBottomRow } from "./WhyUsBottomRow";

export function WhyUsSection({ config }: { config?: HomeConfigData["whyUs"] }) {
    return (
        <section
            aria-labelledby="why-us-heading"
            className="relative mx-auto max-w-6xl px-4 pt-6 pb-24 sm:px-6 sm:pt-10 sm:pb-32"
        >
            <div className="mx-auto max-w-2xl text-center">
                <div className="inline-flex items-center rounded-full border border-[#08738C]/20 bg-[#08738C]/8 px-4 py-1 text-xs font-semibold text-[#08738C] dark:border-cyan-400/25 dark:bg-cyan-950/40 dark:text-cyan-300">
                    چرا نوژان تک؟
                </div>
                <h2
                    id="why-us-heading"
                    className="mt-4 text-3xl font-black leading-tight tracking-tight text-slate-900 sm:text-4xl lg:text-[42px] dark:text-white"
                >
                    همه چیز برای رشد کسب‌وکار شما
                </h2>
                <p className="mt-3 text-xs font-medium text-slate-500 sm:text-sm dark:text-slate-400">
                    هر سایتی که می‌سازیم، با این استانداردها تحویل داده می‌شود
                </p>
            </div>

            <div className="mt-12 space-y-5 lg:space-y-6">
                <WhyUsTopRow config={config} />
                <WhyUsMiddleRow config={config} />
                <WhyUsBottomRow config={config} />
            </div>
        </section>
    );
}
