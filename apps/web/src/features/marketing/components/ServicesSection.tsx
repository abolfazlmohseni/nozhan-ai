"use client";

import { useEffect, useState } from "react";
import { getServicesList } from "../api/marketingApi";
import { SERVICES_LIST, type ServiceItem } from "../data/services";
import { ServiceCard } from "./ServiceCard";
import { ServiceDetailModal } from "./ServiceDetailModal";

export function ServicesSection({
    initialServices,
}: {
    initialServices?: ServiceItem[];
}) {
    const [services, setServices] = useState<ServiceItem[]>(
        initialServices?.length ? initialServices : SERVICES_LIST
    );
    const [selectedService, setSelectedService] = useState<ServiceItem | null>(null);

    useEffect(() => {
        if (initialServices?.length) return;
        getServicesList().then(setServices).catch(() => { });
    }, [initialServices]);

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
                    از ایده تا اجرا، در کنار شما هستیم
                </p>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
                {services.map((service, index) => (
                    <ServiceCard
                        key={service.id || `service-${index}`}
                        service={service}
                        onSelect={(item) => setSelectedService(item)}
                    />
                ))}
            </div>

            <ServiceDetailModal
                service={selectedService}
                onClose={() => setSelectedService(null)}
            />
        </section>
    );
}
