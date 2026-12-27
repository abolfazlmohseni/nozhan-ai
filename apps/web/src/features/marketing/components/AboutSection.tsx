import { Check } from "lucide-react";
import type { HomeConfigData } from "../api/marketingApi";
import { ABOUT_FEATURES } from "../data/techAndAbout";
import { AboutCodeEditorCard } from "./AboutCodeEditorCard";

export function AboutSection({ config }: { config?: HomeConfigData["about"] }) {
    const badge = config?.badge ?? "درباره نوژان تک";
    const titleLine1 = config?.titleLine1 ?? "ما فقط سایت نمی‌سازیم؛ تجربهٔ";
    const titleLine2 = config?.titleLine2 ?? "دیجیتال طراحی می‌کنیم";
    const description =
        config?.description ??
        "نوژان تک یک تیم تخصصی طراحی و توسعهٔ وب است. هر جا سرعت و مدیریت آسان لازم باشد با وردپرس می‌سازیم، و هر جا پروژه منطق سفارشی، امنیت و مقیاس‌پذیری بالا بخواهد با کدنویسی اختصاصی وارد میدان می‌شویم.";
    const features = config?.features?.length ? config.features : ABOUT_FEATURES;

    return (
        <section
            aria-labelledby="about-heading"
            className="relative mx-auto max-w-6xl px-4 pt-6 pb-20 sm:px-6 sm:pt-10 sm:pb-28"
        >
            <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
                <div className="order-1 flex flex-col items-start text-right lg:order-1 lg:col-span-6">
                    <div className="inline-flex items-center rounded-full border border-[#08738C]/25 bg-[#08738C]/8 px-4 py-1 text-xs font-semibold text-[#08738C] dark:border-cyan-400/25 dark:bg-cyan-950/40 dark:text-cyan-300">
                        {badge}
                    </div>

                    <h2
                        id="about-heading"
                        className="mt-5 text-3xl font-black leading-[1.28] tracking-tight text-slate-900 sm:text-4xl lg:text-[42px] dark:text-white"
                    >
                        <span className="block">{titleLine1}</span>
                        <span className="mt-1 block">{titleLine2}</span>
                    </h2>

                    <p className="mt-5 text-sm leading-8 text-slate-600 sm:text-[15px] dark:text-slate-300">
                        {description}
                    </p>

                    <ul className="mt-6 space-y-3.5">
                        {features.map((feature) => (
                            <li
                                key={feature.id}
                                className="group flex items-center gap-3 text-xs font-medium text-slate-700 transition-colors hover:text-slate-950 sm:text-sm dark:text-slate-200 dark:hover:text-white"
                            >
                                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#08738C]/40 bg-[#08738C]/10 text-[#08738C] transition-transform duration-200 group-hover:scale-110 dark:border-cyan-400/40 dark:bg-cyan-500/15 dark:text-cyan-300">
                                    <Check className="h-3 w-3 stroke-[2.5]" />
                                </span>
                                <span>{feature.text}</span>
                            </li>
                        ))}
                    </ul>
                </div>

                <div className="order-2 lg:order-2 lg:col-span-6">
                    <AboutCodeEditorCard snippet={config?.codeSnippet} />
                </div>
            </div>
        </section>
    );
}
