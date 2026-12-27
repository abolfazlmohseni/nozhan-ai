export interface ServiceStatMetricItem {
    id: string;
    value: string;
    label: string;
    valueColorClass: string;
    accentBarClass: string;
    glowRgba: string;
}

export const SERVICE_STATS_METRICS: ServiceStatMetricItem[] = [
    {
        id: "projects",
        value: "+120",
        label: "پروژه موفق",
        valueColorClass: "text-indigo-600 dark:text-indigo-300",
        accentBarClass: "bg-pink-500 dark:bg-rose-400",
        glowRgba: "rgba(236, 72, 153, 0.22)",
    },
    {
        id: "satisfaction",
        value: "98%",
        label: "رضایت مشتریان",
        valueColorClass: "text-indigo-600 dark:text-indigo-300",
        accentBarClass: "bg-emerald-500 dark:bg-emerald-400",
        glowRgba: "rgba(16, 185, 129, 0.22)",
    },
    {
        id: "support",
        value: "24/7",
        label: "پشتیبانی",
        valueColorClass: "text-[#08738C] dark:text-cyan-300",
        accentBarClass: "bg-indigo-500 dark:bg-indigo-400",
        glowRgba: "rgba(99, 102, 241, 0.22)",
    },
    {
        id: "experience",
        value: "5+",
        label: "سال تجربه",
        valueColorClass: "text-[#08738C] dark:text-indigo-300",
        accentBarClass: "bg-sky-500 dark:bg-cyan-400",
        glowRgba: "rgba(34, 211, 238, 0.24)",
    },
];