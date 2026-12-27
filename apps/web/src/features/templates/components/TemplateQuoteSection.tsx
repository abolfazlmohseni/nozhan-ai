"use client";

import { useEffect, useState, type FormEvent, type MouseEvent } from "react";
import {
    ArrowLeft,
    Check,
    CheckCircle2,
    Lock,
    Mail,
    Phone,
} from "lucide-react";
import { cn } from "@/lib/cn";
import {
    getTemplateQuoteConfig,
    submitTemplateQuoteRequest,
} from "../api/templatesApi";
import {
    TEMPLATE_QUOTE_SECTION_DATA,
    type TemplateQuoteSectionData,
} from "../data/templateQuoteData";

interface TemplateQuoteSectionProps {
    slug?: string;
    templateTitle?: string;
}

export function TemplateQuoteSection({
    slug = "arta",
    templateTitle = "قالب آرتا",
}: TemplateQuoteSectionProps) {
    const [config, setConfig] = useState<TemplateQuoteSectionData>(
        TEMPLATE_QUOTE_SECTION_DATA
    );
    const [fullName, setFullName] = useState<string>("");
    const [phone, setPhone] = useState<string>("");
    const [email, setEmail] = useState<string>("");
    const [selectedServices, setSelectedServices] = useState<string[]>(() =>
        TEMPLATE_QUOTE_SECTION_DATA.serviceOptions
            .filter((opt) => opt.defaultSelected)
            .map((opt) => opt.id)
    );
    const [notes, setNotes] = useState<string>("");
    const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [successMsg, setSuccessMsg] = useState<string | null>(null);
    const [spotlight, setSpotlight] = useState<{
        x: number;
        y: number;
        active: boolean;
    }>({ x: 0, y: 0, active: false });

    useEffect(() => {
        let mounted = true;
        getTemplateQuoteConfig(slug).then((remote) => {
            if (!mounted || !remote) return;
            setConfig(remote);
            const defaults = remote.serviceOptions
                .filter((opt) => opt.defaultSelected)
                .map((opt) => opt.id);
            if (defaults.length > 0) {
                setSelectedServices(defaults);
            }
        });
        return () => {
            mounted = false;
        };
    }, [slug]);

    const toggleService = (id: string) => {
        setSelectedServices((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
        );
    };

    const handleBoxMouseMove = (e: MouseEvent<HTMLDivElement>) => {
        const rect = e.currentTarget.getBoundingClientRect();
        setSpotlight({
            x: e.clientX - rect.left,
            y: e.clientY - rect.top,
            active: true,
        });
    };

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        setErrorMsg(null);
        setSuccessMsg(null);

        if (!fullName.trim() || !phone.trim()) {
            setErrorMsg("لطفاً نام و نام خانوادگی و شمارهٔ تماس را وارد کنید.");
            return;
        }

        setIsSubmitting(true);
        try {
            const selectedLabels = config.serviceOptions
                .filter((opt) => selectedServices.includes(opt.id))
                .map((opt) => opt.label);

            const res = await submitTemplateQuoteRequest({
                templateSlug: slug,
                fullName: fullName.trim(),
                phone: phone.trim(),
                email: email.trim() || undefined,
                services: selectedLabels,
                notes: notes.trim() || undefined,
            });

            if (res.ok) {
                setSuccessMsg(res.message);
                setFullName("");
                setPhone("");
                setEmail("");
                setNotes("");
            } else {
                setErrorMsg(res.message || "خطایی در ارسال درخواست رخ داد.");
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <section
            id="quote-request"
            aria-labelledby="template-quote-heading"
            className="relative mx-auto max-w-6xl px-4 pt-6 pb-24 sm:px-6 sm:pt-10 sm:pb-32"
        >
            <div
                onMouseMove={handleBoxMouseMove}
                onMouseLeave={() =>
                    setSpotlight((prev) => ({ ...prev, active: false }))
                }
                className="relative overflow-hidden rounded-[32px] border border-slate-200/80 bg-gradient-to-br from-cyan-100/80 via-sky-50/75 to-purple-100/85 p-5 shadow-[0_20px_55px_rgba(15,23,42,0.06)] backdrop-blur-xl transition-all duration-300 dark:border-white/10 dark:bg-gradient-to-br dark:from-[#092838]/95 dark:via-[#111733]/95 dark:to-[#241345]/95 dark:shadow-[0_24px_65px_rgba(0,0,0,0.5)] sm:p-8 lg:p-10"
            >
                {/* هاله نوری دنبال‌کننده موس */}
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-px rounded-[32px] transition-opacity duration-300"
                    style={{
                        opacity: spotlight.active ? 1 : 0,
                        background: `radial-gradient(360px circle at ${spotlight.x}px ${spotlight.y}px, rgba(56, 189, 248, 0.16), transparent 72%)`,
                    }}
                />

                <div className="relative z-10 grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-10">
                    {/* ستون راست: معرفی، ۳ مرحله و راه‌های تماس مستقیم */}
                    <div className="text-right lg:col-span-5">
                        <div className="inline-flex items-center gap-1.5 rounded-full border border-teal-500/25 bg-white/80 px-3.5 py-1 text-xs font-bold text-teal-800 shadow-2xs dark:border-teal-400/25 dark:bg-teal-500/10 dark:text-teal-300">
                            <span className="h-1.5 w-1.5 rounded-full bg-teal-500 dark:bg-teal-400" />
                            <span>{config.badge}</span>
                        </div>

                        <h2
                            id="template-quote-heading"
                            className="mt-4 text-2xl font-black leading-snug tracking-tight text-slate-900 dark:text-white sm:text-3xl lg:text-[32px]"
                        >
                            {config.headingPrefix}{" "}
                            <span className="bg-gradient-to-l from-indigo-600 via-sky-600 to-cyan-600 bg-clip-text text-transparent dark:from-purple-300 dark:via-indigo-200 dark:to-cyan-300">
                                {templateTitle}
                            </span>{" "}
                            {config.headingSuffix}
                        </h2>

                        <p className="mt-3 text-xs leading-6 text-slate-600 dark:text-slate-300/90 sm:text-sm">
                            {config.description}
                        </p>

                        {/* ۳ گام فرآیند برآورد قیمت */}
                        <div className="mt-6 space-y-4">
                            {config.steps.map((step) => (
                                <div
                                    key={step.id}
                                    className="group flex items-start gap-3.5 rounded-2xl p-2 transition-all duration-200 hover:-translate-x-1 hover:bg-white/60 dark:hover:bg-white/[0.03]"
                                >
                                    <span
                                        className={cn(
                                            "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br text-xs font-black text-white shadow-xs transition-transform duration-200 group-hover:scale-105",
                                            step.badgeGradientClass
                                        )}
                                    >
                                        {step.stepNumber}
                                    </span>
                                    <div>
                                        <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                                            {step.title}
                                        </h3>
                                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                                            {step.description}
                                        </p>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* راه‌های تماس مستقیم پایین ستون راست */}
                        <div className="mt-7 flex flex-wrap items-center gap-2.5">
                            <a
                                href={config.contactChips.phoneHref}
                                className="inline-flex items-center gap-2 rounded-xl border border-slate-200/85 bg-white/90 px-3.5 py-2 font-mono text-xs font-bold text-slate-800 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-400/60 dark:border-white/10 dark:bg-[#131a33]/90 dark:text-slate-200 dark:hover:border-cyan-400/40"
                            >
                                <Phone className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                                <span dir="ltr">{config.contactChips.phone}</span>
                            </a>

                            <a
                                href={config.contactChips.emailHref}
                                className="inline-flex items-center gap-2 rounded-xl border border-slate-200/85 bg-white/90 px-3.5 py-2 font-mono text-xs font-bold text-slate-800 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-400/60 dark:border-white/10 dark:bg-[#131a33]/90 dark:text-slate-200 dark:hover:border-indigo-400/40"
                            >
                                <Mail className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                                <span dir="ltr">{config.contactChips.email}</span>
                            </a>
                        </div>
                    </div>

                    {/* ستون چپ: کارت فرم درخواست قیمت */}
                    <div className="lg:col-span-7">
                        <form
                            onSubmit={handleSubmit}
                            className="rounded-[26px] border border-slate-200/85 bg-white/95 p-5 text-right shadow-[0_18px_45px_rgba(15,23,42,0.06)] backdrop-blur-2xl dark:border-white/12 dark:bg-[#0d1226]/95 dark:shadow-[0_22px_55px_rgba(0,0,0,0.45)] sm:p-7"
                        >
                            <div>
                                <h3 className="text-lg font-black text-slate-900 dark:text-white sm:text-xl">
                                    {config.formTitle}
                                </h3>
                                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                                    {config.formSubtitle}
                                </p>
                            </div>

                            {/* نام و نام خانوادگی + شماره تماس */}
                            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div>
                                    <label
                                        htmlFor="quote-fullname"
                                        className="block text-xs font-bold text-slate-700 dark:text-slate-200"
                                    >
                                        نام و نام خانوادگی
                                    </label>
                                    <input
                                        id="quote-fullname"
                                        type="text"
                                        value={fullName}
                                        onChange={(e) => {
                                            setFullName(e.target.value);
                                            setErrorMsg(null);
                                        }}
                                        placeholder="مثلاً علی رضایی"
                                        className="mt-1.5 w-full rounded-xl border border-slate-200/90 bg-slate-50/85 px-3.5 py-2.5 text-xs font-medium text-slate-900 placeholder:text-slate-400 transition-all duration-200 focus:border-cyan-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-cyan-400/25 dark:border-white/12 dark:bg-[#11172f]/90 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-cyan-400/70"
                                    />
                                </div>

                                <div>
                                    <label
                                        htmlFor="quote-phone"
                                        className="block text-xs font-bold text-slate-700 dark:text-slate-200"
                                    >
                                        شمارهٔ تماس
                                    </label>
                                    <input
                                        id="quote-phone"
                                        type="tel"
                                        dir="ltr"
                                        value={phone}
                                        onChange={(e) => {
                                            setPhone(e.target.value);
                                            setErrorMsg(null);
                                        }}
                                        placeholder="۰۹۱۲ ۱۲۳ ۴۵۶۷"
                                        className="mt-1.5 w-full rounded-xl border border-slate-200/90 bg-slate-50/85 px-3.5 py-2.5 text-right font-mono text-xs font-semibold text-slate-900 placeholder:text-slate-400 transition-all duration-200 focus:border-cyan-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-cyan-400/25 dark:border-white/12 dark:bg-[#11172f]/90 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-cyan-400/70"
                                    />
                                </div>
                            </div>

                            {/* ایمیل اختیاری */}
                            <div className="mt-4">
                                <label
                                    htmlFor="quote-email"
                                    className="block text-xs font-bold text-slate-700 dark:text-slate-200"
                                >
                                    ایمیل (اختیاری)
                                </label>
                                <input
                                    id="quote-email"
                                    type="email"
                                    dir="ltr"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder="name@example.com"
                                    className="mt-1.5 w-full rounded-xl border border-slate-200/90 bg-slate-50/85 px-3.5 py-2.5 text-left font-mono text-xs font-medium text-slate-900 placeholder:text-slate-400 transition-all duration-200 focus:border-cyan-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-cyan-400/25 dark:border-white/12 dark:bg-[#11172f]/90 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-cyan-400/70"
                                />
                            </div>

                            {/* خدمات موردنیاز */}
                            <div className="mt-4">
                                <span className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                                    خدمات موردنیاز
                                </span>

                                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                                    {config.serviceOptions.map((option) => {
                                        const isSelected = selectedServices.includes(option.id);
                                        return (
                                            <button
                                                key={option.id}
                                                type="button"
                                                onClick={() => toggleService(option.id)}
                                                className={cn(
                                                    "inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition-all duration-200 hover:-translate-y-0.5",
                                                    isSelected
                                                        ? "border-indigo-400/80 bg-indigo-50/90 text-indigo-900 shadow-2xs dark:border-indigo-400/60 dark:bg-indigo-500/15 dark:text-indigo-200"
                                                        : "border-slate-200/90 bg-slate-50/80 text-slate-600 hover:border-slate-300 hover:bg-slate-100/80 dark:border-white/10 dark:bg-[#121833]/80 dark:text-slate-300 dark:hover:border-white/20"
                                                )}
                                            >
                                                {isSelected ? (
                                                    <Check className="h-3.5 w-3.5 stroke-[2.8] text-indigo-600 dark:text-indigo-400" />
                                                ) : null}
                                                <span>{option.label}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* توضیحات پروژه */}
                            <div className="mt-4">
                                <label
                                    htmlFor="quote-notes"
                                    className="block text-xs font-bold text-slate-700 dark:text-slate-200"
                                >
                                    توضیحات پروژه
                                </label>
                                <textarea
                                    id="quote-notes"
                                    rows={3}
                                    value={notes}
                                    onChange={(e) => setNotes(e.target.value)}
                                    placeholder="نیازهای خود را بنویسید..."
                                    className="mt-1.5 w-full resize-none rounded-xl border border-slate-200/90 bg-slate-50/85 px-3.5 py-2.5 text-xs font-medium leading-6 text-slate-900 placeholder:text-slate-400 transition-all duration-200 focus:border-cyan-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-cyan-400/25 dark:border-white/12 dark:bg-[#11172f]/90 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-cyan-400/70"
                                />
                            </div>

                            {errorMsg ? (
                                <p className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-600 dark:text-rose-300">
                                    {errorMsg}
                                </p>
                            ) : null}

                            {successMsg ? (
                                <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                                    <span>{successMsg}</span>
                                </div>
                            ) : null}

                            {/* دکمه ارسال */}
                            <button
                                type="submit"
                                disabled={isSubmitting}
                                className="group mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 via-sky-400 to-indigo-500 px-5 py-3 text-sm font-extrabold text-slate-950 shadow-[0_10px_28px_rgba(56,189,248,0.28)] transition-all duration-200 hover:-translate-y-0.5 hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                <span>
                                    {isSubmitting ? "در حال ارسال..." : config.submitLabel}
                                </span>
                                <ArrowLeft className="h-4 w-4 stroke-[2.5] transition-transform duration-200 group-hover:-translate-x-1" />
                            </button>

                            {/* یادداشت محرمانگی پایین فرم */}
                            <div className="mt-3 flex items-center justify-center gap-1.5 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                                <Lock className="h-3.5 w-3.5 shrink-0" />
                                <span>{config.privacyNote}</span>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        </section>
    );
}