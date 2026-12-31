import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { ServiceItem } from "../data/services";
import { ServiceCard } from "./ServiceCard";

export function ServicesSection({
    initialServices,
}: {
    initialServices: ServiceItem[];
}) {
    return (
        <section
            id="services"
            aria-labelledby="services-heading"
            className="relative mx-auto max-w-6xl px-4 pt-8 pb-24 sm:px-6 sm:pt-12 sm:pb-32"
        >
            <div className="mx-auto max-w-2xl text-center">
                <div className="inline-flex items-center rounded-full border border-[#08738C]/20 bg-[#08738C]/8 px-4 py-1 text-xs font-semibold text-[#08738C] dark:border-cyan-400/25 dark:bg-cyan-950/40 dark:text-cyan-300">
                    خدمات ما
                </div>
                <h2
                    id="services-heading"
                    className="mt-4 text-3xl font-black leading-tight tracking-tight text-slate-900 sm:text-4xl lg:text-[42px] dark:text-white"
                >
                    هر آنچه برای رشد دیجیتال لازم دارید
                </h2>
                <p className="mt-3 text-xs font-medium text-slate-500 sm:text-sm dark:text-slate-400">
                    از ایده تا اجرا، در کنار شما هستیم — روی هر خدمت کلیک کنید تا صفحه اختصاصی آن را ببینید
                </p>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
                {initialServices.map((service, index) => (
                    <ServiceCard
                        key={service.id || `service-${index}`}
                        service={service}
                    />
                ))}
            </div>

            <div className="mt-10 flex justify-center">
                <Link
                    href="/services"
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200/90 bg-white/90 px-6 py-2.5 text-xs font-bold text-slate-800 shadow-2xs backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-[#08738C]/40 hover:text-[#08738C] dark:border-white/12 dark:bg-[#11172f]/90 dark:text-slate-200 dark:hover:border-cyan-400/40 dark:hover:text-cyan-300"
                >
                    <span>مشاهده همه خدمات و پلن‌ها</span>
                    <ArrowLeft className="h-3.5 w-3.5" />
                </Link>
            </div>
        </section>
    );
}
