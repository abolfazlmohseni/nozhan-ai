export interface ProcessStepItem {
    id: string;
    stepNumber: string;
    title: string;
    description: string;
    numberLightClass: string;
    numberDarkClass: string;
    barGradientClass: string;
    glowRgba: string;
}

export const PROCESS_STEPS: ProcessStepItem[] = [
    {
        id: "discovery",
        stepNumber: "۰۱",
        title: "مشاوره و تحلیل",
        description: "نیازها، هدف‌ها و مخاطبان شما را دقیق بررسی می‌کنیم.",
        numberLightClass: "text-[#08738C]",
        numberDarkClass: "dark:text-cyan-400",
        barGradientClass: "from-[#08738C] to-cyan-400",
        glowRgba: "rgba(8, 115, 140, 0.24)",
    },
    {
        id: "design",
        stepNumber: "۰۲",
        title: "طراحی UI/UX",
        description:
            "پیش‌نمایش تعاملی و طراحی اختصاصی، پیش از نوشتن حتی یک خط کد.",
        numberLightClass: "text-indigo-800",
        numberDarkClass: "dark:text-indigo-400",
        barGradientClass: "from-indigo-600 to-sky-400",
        glowRgba: "rgba(99, 102, 241, 0.24)",
    },
    {
        id: "development",
        stepNumber: "۰۳",
        title: "توسعه و کدنویسی",
        description:
            "پیاده‌سازی با وردپرس یا کد اختصاصی، با تمرکز بر سرعت و امنیت.",
        numberLightClass: "text-purple-800",
        numberDarkClass: "dark:text-purple-400",
        barGradientClass: "from-purple-600 to-indigo-400",
        glowRgba: "rgba(147, 51, 234, 0.24)",
    },
    {
        id: "launch",
        stepNumber: "۰۴",
        title: "تست و راه‌اندازی",
        description:
            "تست کامل، بهینه‌سازی نهایی، انتشار و پشتیبانی پس از تحویل.",
        numberLightClass: "text-rose-800",
        numberDarkClass: "dark:text-pink-400",
        barGradientClass: "from-pink-600 to-rose-400",
        glowRgba: "rgba(219, 39, 119, 0.24)",
    },
];