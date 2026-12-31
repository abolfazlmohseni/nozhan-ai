"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Code2, Globe, Link2, Mail } from "lucide-react";
import {
    getFooterConfig,
    type FooterConfigData,
} from "@/features/marketing/api/marketingApi";
import {
    FOOTER_COMPANY_LINKS,
    FOOTER_CONTACT_INFO,
    FOOTER_SERVICES_LINKS,
} from "@/features/marketing/data/footerData";

export function SiteFooter() {
    const [copiedEmail, setCopiedEmail] = useState(false);
    const [footer, setFooter] = useState<FooterConfigData>({
        servicesLinks: FOOTER_SERVICES_LINKS,
        companyLinks: FOOTER_COMPANY_LINKS,
        contact: FOOTER_CONTACT_INFO,
    });

    useEffect(() => {
        let active = true;
        getFooterConfig().then((remote) => {
            if (active && remote) setFooter(remote);
        });
        return () => {
            active = false;
        };
    }, []);

    const handleCopyEmail = async () => {
        try {
            await navigator.clipboard.writeText(footer.contact.email);
            setCopiedEmail(true);
            setTimeout(() => setCopiedEmail(false), 1600);
        } catch {
            setCopiedEmail(false);
        }
    };

    return (
        <footer
            aria-label="فوتر سایت"
            className="relative mx-auto max-w-6xl px-4 pt-2 pb-10 sm:px-6 sm:pb-12"
        >
            {/* خط افقی گرادیانتی بالای فوتر */}
            <div
                aria-hidden="true"
                className="h-px w-full bg-gradient-to-r from-transparent via-indigo-400/50 to-cyan-400/50 dark:via-indigo-500/45 dark:to-cyan-400/45"
            />

            {/* بدنه اصلی ۴ ستونه */}
            <div className="grid grid-cols-1 gap-10 py-12 text-right sm:grid-cols-2 lg:grid-cols-12 lg:gap-8 lg:py-14">
                {/* ستون برند (۴ ستون) */}
                <div className="lg:col-span-4">
                    <div className="flex items-center justify-start gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 via-indigo-500 to-purple-600 text-base font-black text-slate-950 shadow-md shadow-indigo-500/20">
                            N
                        </div>

                        <div className="text-right">
                            <div className="text-base font-black text-slate-900 dark:text-white">
                                نوژان تک
                            </div>
                            <div className="font-mono text-[9px] font-semibold tracking-widest text-slate-400 uppercase dark:text-slate-500">
                                NOZHAN TECH
                            </div>
                        </div>
                    </div>

                    <p className="mt-4 max-w-xs text-xs leading-7 text-slate-500 dark:text-slate-400">
                        طراحی و توسعهٔ وب‌سایت با وردپرس و کدنویسی اختصاصی؛ سریع، امن و
                        آمادهٔ فردا.
                    </p>

                    {/* دکمه‌های آیکون تعاملی زیر برند */}
                    <div className="mt-5 flex items-center justify-start gap-2">
                        <Link
                            href="/#portfolio"
                            aria-label="لینک نمونه‌کارها"
                            className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200/90 bg-white/80 text-slate-500 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#08738C]/50 hover:text-[#08738C] dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-400 dark:hover:border-cyan-400/40 dark:hover:text-cyan-300"
                        >
                            <Link2 className="h-3.5 w-3.5" />
                        </Link>

                        <button
                            type="button"
                            onClick={handleCopyEmail}
                            title={
                                copiedEmail
                                    ? `کپی شد: ${footer.contact.email}`
                                    : footer.contact.email
                            }
                            aria-label="کپی ایمیل نوژان تک"
                            className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200/90 bg-white/80 text-slate-500 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#08738C]/50 hover:text-[#08738C] dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-400 dark:hover:border-cyan-400/40 dark:hover:text-cyan-300"
                        >
                            {copiedEmail ? (
                                <Check className="h-3.5 w-3.5 text-emerald-500" />
                            ) : (
                                <Mail className="h-3.5 w-3.5" />
                            )}
                        </button>

                        <Link
                            href="/services"
                            aria-label="توسعه و کدنویسی"
                            className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200/90 bg-white/80 text-slate-500 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#08738C]/50 hover:text-[#08738C] dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-400 dark:hover:border-cyan-400/40 dark:hover:text-cyan-300"
                        >
                            <Code2 className="h-3.5 w-3.5" />
                        </Link>

                        <Link
                            href="/"
                            aria-label="وب‌سایت نوژان تک"
                            className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200/90 bg-white/80 text-slate-500 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#08738C]/50 hover:text-[#08738C] dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-400 dark:hover:border-cyan-400/40 dark:hover:text-cyan-300"
                        >
                            <Globe className="h-3.5 w-3.5" />
                        </Link>
                    </div>
                </div>

                {/* ستون خدمات (۳ ستون) */}
                <div className="lg:col-span-3">
                    <h3 className="text-xs font-extrabold text-slate-900 dark:text-white sm:text-sm">
                        خدمات
                    </h3>
                    <ul className="mt-4 space-y-2.5">
                        {footer.servicesLinks.map((item) => (
                            <li key={item.label}>
                                <Link
                                    href={item.href}
                                    className="inline-block text-xs font-medium text-slate-500 transition-all duration-200 hover:translate-x-[-2px] hover:text-[#08738C] dark:text-slate-400 dark:hover:text-cyan-300"
                                >
                                    {item.label}
                                </Link>
                            </li>
                        ))}
                    </ul>
                </div>

                {/* ستون شرکت (۲ ستون) */}
                <div className="lg:col-span-2">
                    <h3 className="text-xs font-extrabold text-slate-900 dark:text-white sm:text-sm">
                        شرکت
                    </h3>
                    <ul className="mt-4 space-y-2.5">
                        {footer.companyLinks.map((item) => (
                            <li key={item.label}>
                                <Link
                                    href={item.href}
                                    className="inline-block text-xs font-medium text-slate-500 transition-all duration-200 hover:translate-x-[-2px] hover:text-[#08738C] dark:text-slate-400 dark:hover:text-cyan-300"
                                >
                                    {item.label}
                                </Link>
                            </li>
                        ))}
                    </ul>
                </div>

                {/* ستون تماس با ما (۳ ستون) */}
                <div className="lg:col-span-3">
                    <h3 className="text-xs font-extrabold text-slate-900 dark:text-white sm:text-sm">
                        تماس با ما
                    </h3>
                    <ul className="mt-4 space-y-2.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                        <li>
                            <a
                                href={footer.contact.phoneHref}
                                className="inline-block transition-colors hover:text-[#08738C] dark:hover:text-cyan-300"
                            >
                                {footer.contact.phoneDisplay}
                            </a>
                        </li>
                        <li>
                            <button
                                type="button"
                                onClick={handleCopyEmail}
                                className="font-mono text-[11px] transition-colors hover:text-[#08738C] dark:hover:text-cyan-300"
                            >
                                {copiedEmail ? "کپی شد!" : footer.contact.email}
                            </button>
                        </li>
                        <li>
                            <span>{footer.contact.location}</span>
                        </li>
                    </ul>
                    <div className="mt-5">
                        <Link
                            href="/login"
                            className="inline-flex items-center justify-center rounded-xl border border-slate-200/90 bg-white/80 px-4 py-2 text-xs font-bold text-slate-800 shadow-2xs transition hover:border-[#08738C]/50 hover:text-[#08738C] dark:border-white/15 dark:bg-white/5 dark:text-slate-100 dark:hover:border-cyan-400/40 dark:hover:text-cyan-300"
                        >
                            ورود به پنل کاربری
                        </Link>
                    </div>
                </div>
            </div>

            {/* خط جداکننده و نوار کپی‌رایت */}
            <div className="border-t border-slate-200/80 pt-6 dark:border-white/[0.07]">
                <div className="flex flex-col items-center justify-between gap-3 text-[11px] font-medium text-slate-400 dark:text-slate-500 sm:flex-row">
                    <p className="text-center sm:text-right">
                        ساخته‌شده با <span className="text-rose-500">♥</span> و کد، توسط تیم
                        نوژان تک
                    </p>

                    <p className="text-center sm:text-left">
                        © ۱۴۰۵ نوژان تک. تمامی حقوق محفوظ است.
                    </p>
                </div>
            </div>
        </footer>
    );
}