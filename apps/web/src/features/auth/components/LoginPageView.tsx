"use client";

import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
    type ClipboardEvent,
    type FormEvent,
    type KeyboardEvent,
    type MouseEvent,
} from "react";
import Link from "next/link";
import { getInMemoryAccessToken } from "@/lib/api/client";
import { buildPortalRedirectUrl } from "@/lib/security/url";
import {
    ArrowLeft,
    Check,
    CheckCircle2,
    ChevronRight,
    Clock,
    Fingerprint,
    KeyRound,
    MessageSquare,
    Send,
    ShieldCheck,
    Smartphone,
} from "lucide-react";
import { cn } from "@/lib/cn";
import {
    formatMobileForDisplay,
    isValidIranMobile,
    normalizeIranMobile,
    sendLoginOtp,
    verifyLoginOtp,
    type OtpChannel,
} from "../api/authApi";
import {
    LOGIN_FLOATING_BADGES,
    LOGIN_HERO_CONTENT,
    LOGIN_SECURITY_ITEMS,
    type LoginSecurityItem,
} from "../data/loginData";
import {
    extractSixDigitCode,
    useSmsOtpAutofill,
} from "../hooks/useSmsOtpAutofill";
import { useAuthSession } from "../hooks/useAuthSession";

type LoginStep = "phone" | "code";

function formatCountdown(totalSeconds: number): string {
    const safe = Math.max(0, totalSeconds);
    const mins = Math.floor(safe / 60);
    const secs = safe % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function renderSecurityIcon(iconKey: LoginSecurityItem["iconKey"]) {
    switch (iconKey) {
        case "shield":
            return (
                <ShieldCheck className="h-4 w-4 text-emerald-500 dark:text-emerald-400" />
            );
        case "key":
            return (
                <KeyRound className="h-4 w-4 text-indigo-500 dark:text-indigo-400" />
            );
        case "fingerprint":
            return (
                <Fingerprint className="h-4 w-4 text-cyan-500 dark:text-cyan-400" />
            );
    }
}

export function LoginPageView() {
    // اتصال به سشن واقعی
    const { me, loading: sessionLoading, refreshMe } = useAuthSession();

    const [step, setStep] = useState<LoginStep>("phone");
    const [mobileDigits, setMobileDigits] = useState<string>("");
    const [otpDigits, setOtpDigits] = useState<string[]>(["", "", "", "", "", ""]);
    const [countdown, setCountdown] = useState<number>(102);
    const [isSending, setIsSending] = useState<boolean>(false);
    const [isVerifying, setIsVerifying] = useState<boolean>(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    // تغییر ۲: نگهداری requestId خطای بک‌اند
    const [errorRequestId, setErrorRequestId] = useState<string | null>(null);
    const [statusMsg, setStatusMsg] = useState<string | null>(null);
    const [cardSpotlight, setCardSpotlight] = useState<{
        x: number;
        y: number;
        active: boolean;
    }>({ x: 0, y: 0, active: false });

    const otpInputRefs = useRef<Array<HTMLInputElement | null>>([]);
    const sendingRef = useRef(false);
    const verifyingRef = useRef(false);

    const mobileValid = useMemo(
        () => isValidIranMobile(mobileDigits),
        [mobileDigits]
    );

    const formattedMobile = useMemo(
        () => formatMobileForDisplay(mobileDigits),
        [mobileDigits]
    );

    const fullOtpCode = useMemo(() => otpDigits.join(""), [otpDigits]);

    // اگر کاربر قبلاً وارد شده، مستقیم به پورتال داشبوردها برود
    useEffect(() => {
        if (!sessionLoading && me?.user) {
            const target = buildPortalRedirectUrl(
                "/",
                getInMemoryAccessToken() ?? undefined
            );
            window.location.replace(target);
        }
    }, [sessionLoading, me]);

    const applyIncomingCode = useCallback((rawCode: string) => {
        const clean = extractSixDigitCode(rawCode);
        if (!clean) return;

        const nextDigits = ["", "", "", "", "", ""];
        for (let i = 0; i < Math.min(6, clean.length); i++) {
            nextDigits[i] = clean[i];
        }
        setOtpDigits(nextDigits);
        setErrorMsg(null);
        setErrorRequestId(null);

        const focusIndex = Math.min(5, clean.length);
        requestAnimationFrame(() => {
            otpInputRefs.current[focusIndex]?.focus();
        });
    }, []);

    useSmsOtpAutofill(step === "code", applyIncomingCode);

    useEffect(() => {
        if (step !== "code" || countdown <= 0) return;
        const timer = setInterval(() => {
            setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
        }, 1000);
        return () => clearInterval(timer);
    }, [step, countdown]);

    useEffect(() => {
        if (step === "code") {
            const t = setTimeout(() => {
                otpInputRefs.current[0]?.focus();
            }, 60);
            return () => clearTimeout(t);
        }
    }, [step]);

    const handleRequestOtp = async (channel: OtpChannel = "sms") => {
        if (sendingRef.current) return;
        setErrorMsg(null);
        setErrorRequestId(null);
        setStatusMsg(null);

        if (!mobileValid) {
            setErrorMsg(
                "لطفاً یک شمارهٔ موبایل معتبر ۱۱ رقمی (مانند ۰۹۱۲۳۴۵۶۷۸۹) وارد کنید."
            );
            return;
        }

        sendingRef.current = true;
        setIsSending(true);
        try {
            const res = await sendLoginOtp(mobileDigits, channel);
            if (!res.ok) {
                if (res.code === "AUTH_OTP_RESEND_TOO_SOON") {
                    setCountdown((prev) => (prev > 0 ? prev : 60));
                    setStep("code");
                    setStatusMsg(
                        "کد تأیید به‌تازگی برای این شماره ارسال شده است. اگر پیامک را دریافت کرده‌اید، همان کد ۶ رقمی را وارد کنید."
                    );
                    return;
                }
                setErrorMsg(res.message || "ارسال کد تأیید ناموفق بود.");
                setErrorRequestId(res.requestId ?? null);
                return;
            }

            setOtpDigits(["", "", "", "", "", ""]);
            setCountdown(res.expiresInSeconds || 102);
            setStep("code");
            if (channel !== "sms") {
                setStatusMsg(
                    channel === "telegram"
                        ? "درخواست ورود از طریق ربات تلگرام ارسال شد."
                        : "درخواست ورود از طریق پیام‌رسان بله ارسال شد."
                );
            }
        } finally {
            sendingRef.current = false;
            setIsSending(false);
        }
    };

    const handlePhoneSubmit = async (e: FormEvent) => {
        e.preventDefault();
        await handleRequestOtp("sms");
    };

    const handleOtpDigitChange = (index: number, rawValue: string) => {
        const clean = extractSixDigitCode(rawValue);

        if (clean.length > 1) {
            applyIncomingCode(clean);
            return;
        }

        const singleDigit = clean.slice(0, 1);
        setOtpDigits((prev) => {
            const next = [...prev];
            next[index] = singleDigit;
            return next;
        });
        setErrorMsg(null);
        setErrorRequestId(null);

        if (singleDigit && index < 5) {
            otpInputRefs.current[index + 1]?.focus();
        }
    };

    const handleOtpKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
        if (e.key === "Backspace") {
            if (otpDigits[index]) {
                setOtpDigits((prev) => {
                    const next = [...prev];
                    next[index] = "";
                    return next;
                });
            } else if (index > 0) {
                otpInputRefs.current[index - 1]?.focus();
                setOtpDigits((prev) => {
                    const next = [...prev];
                    next[index - 1] = "";
                    return next;
                });
            }
        } else if (e.key === "ArrowLeft" && index < 5) {
            otpInputRefs.current[index + 1]?.focus();
        } else if (e.key === "ArrowRight" && index > 0) {
            otpInputRefs.current[index - 1]?.focus();
        }
    };

    const handleOtpPaste = (e: ClipboardEvent<HTMLInputElement>) => {
        e.preventDefault();
        const pasted = e.clipboardData.getData("text");
        applyIncomingCode(pasted);
    };

    const handleVerifySubmit = async (e: FormEvent) => {
        e.preventDefault();
        if (verifyingRef.current) return;
        setErrorMsg(null);
        setErrorRequestId(null);

        if (fullOtpCode.length < 6) {
            setErrorMsg("لطفاً کد تأیید ۶ رقمی را کامل وارد کنید.");
            return;
        }

        verifyingRef.current = true;
        setIsVerifying(true);
        try {
            const res = await verifyLoginOtp(mobileDigits, fullOtpCode);
            if (!res.ok) {
                setErrorMsg(res.message || "کد واردشده صحیح نیست.");
                setErrorRequestId(res.requestId ?? null);
                return;
            }

            await refreshMe();
            const target = buildPortalRedirectUrl(
                res.redirectTo || "/",
                res.accessToken || getInMemoryAccessToken() || undefined
            );
            window.location.replace(target);
        } finally {
            verifyingRef.current = false;
            setIsVerifying(false);
        }
    };

    const handleCardMouseMove = (e: MouseEvent<HTMLDivElement>) => {
        const rect = e.currentTarget.getBoundingClientRect();
        setCardSpotlight({
            x: e.clientX - rect.left,
            y: e.clientY - rect.top,
            active: true,
        });
    };

    return (
        <div className="relative flex min-h-dvh flex-col justify-between px-4 py-4 sm:px-8 lg:h-dvh lg:justify-center lg:overflow-hidden lg:px-10 lg:py-4">
            {/* نوار بالای صفحه: لوگو راست، بازگشت به وب‌سایت چپ */}
            <div className="relative z-10 mx-auto mb-3.5 flex w-full max-w-6xl shrink-0 items-center justify-between lg:mb-4">
                <Link
                    href="/"
                    className="group flex items-center gap-2.5 text-right transition-opacity hover:opacity-90"
                >
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 via-indigo-500 to-purple-600 font-mono text-sm font-black text-white shadow-md">
                        N
                    </span>
                    <span className="flex flex-col">
                        <span className="text-xs font-black text-slate-900 dark:text-white sm:text-sm">
                            نوژان تک
                        </span>
                        <span className="font-mono text-[9px] tracking-wider text-slate-500 dark:text-slate-400">
                            NOZHAN TECH
                        </span>
                    </span>
                </Link>

                <Link
                    href="/"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white/90 px-3 py-1.5 text-xs font-bold text-slate-700 shadow-2xs backdrop-blur-md transition-all duration-200 hover:-translate-x-0.5 hover:border-slate-300 hover:bg-slate-100 hover:text-slate-950 dark:border-white/12 dark:bg-[#11172f]/90 dark:text-slate-200 dark:hover:border-white/30 dark:hover:bg-white dark:hover:text-slate-950"
                >
                    <ChevronRight className="h-3.5 w-3.5" />
                    <span>بازگشت به وب‌سایت</span>
                </Link>
            </div>

            {/* بدنه اصلی دو ستونه با ارتفاع یکسان و هم‌راستا */}
            <main className="relative z-10 mx-auto grid w-full max-w-6xl grid-cols-1 items-stretch gap-5 lg:grid-cols-12 lg:gap-6">
                {/* ستون راست: کارت فرم ورود / کد تأیید */}
                <div className="flex lg:col-span-5">
                    <div
                        onMouseMove={handleCardMouseMove}
                        onMouseLeave={() =>
                            setCardSpotlight((prev) => ({ ...prev, active: false }))
                        }
                        className="relative flex w-full flex-col justify-between overflow-hidden rounded-[26px] border border-slate-200/85 bg-white/92 p-5 text-right shadow-[0_20px_50px_rgba(15,23,42,0.07)] backdrop-blur-2xl transition-all duration-300 dark:border-white/12 dark:bg-[#0d1226]/92 dark:shadow-[0_24px_60px_rgba(0,0,0,0.5)] sm:p-6"
                    >
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute -inset-px rounded-[26px] transition-opacity duration-300"
                            style={{
                                opacity: cardSpotlight.active ? 1 : 0,
                                background: `radial-gradient(280px circle at ${cardSpotlight.x}px ${cardSpotlight.y}px, rgba(56, 189, 248, 0.14), transparent 72%)`,
                            }}
                        />

                        {/* نوار پیشرفت و نشانگر مرحله */}
                        <div className="relative z-10 flex items-center justify-between gap-3">
                            {step === "code" ? (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setStep("phone");
                                        setErrorMsg(null);
                                        setErrorRequestId(null);
                                    }}
                                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200/80 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:bg-white dark:hover:text-slate-950"
                                >
                                    <ChevronRight className="h-3 w-3" />
                                    <span>ویرایش شماره</span>
                                </button>
                            ) : (
                                <span className="w-16" />
                            )}

                            <div className="flex items-center gap-1.5">
                                <span
                                    className={cn(
                                        "h-1.5 rounded-full transition-all duration-300",
                                        step === "phone"
                                            ? "w-7 bg-gradient-to-r from-cyan-400 to-indigo-500"
                                            : "w-4 bg-cyan-400/60"
                                    )}
                                />
                                <span
                                    className={cn(
                                        "h-1.5 rounded-full transition-all duration-300",
                                        step === "code"
                                            ? "w-7 bg-gradient-to-r from-cyan-400 to-indigo-500"
                                            : "w-4 bg-slate-200 dark:bg-white/15"
                                    )}
                                />
                            </div>

                            <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                                {step === "phone" ? "مرحله ۱ از ۲" : "مرحله ۲ از ۲"}
                            </span>
                        </div>

                        {/* محتوای اصلی فرم */}
                        <div className="relative z-10 my-auto py-2">
                            <div className="flex justify-center">
                                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-400 via-sky-400 to-indigo-500 text-slate-950 shadow-md">
                                    {step === "phone" ? (
                                        <Smartphone className="h-5 w-5 stroke-[2.2]" />
                                    ) : (
                                        <MessageSquare className="h-5 w-5 stroke-[2.2]" />
                                    )}
                                </div>
                            </div>

                            {step === "phone" ? (
                                <form onSubmit={handlePhoneSubmit} className="mt-4">
                                    <div className="text-center">
                                        <h1 className="text-xl font-black text-slate-900 dark:text-white sm:text-2xl">
                                            ورود یا ثبت‌نام
                                        </h1>
                                        <p className="mt-1.5 text-xs leading-6 text-slate-500 dark:text-slate-400">
                                            شمارهٔ موبایل خود را وارد کنید؛ کد تأیید ۶ رقمی برایتان
                                            پیامک می‌شود.
                                        </p>
                                    </div>

                                    <div className="mt-5">
                                        <label
                                            htmlFor="login-mobile-input"
                                            className="block text-xs font-bold text-slate-700 dark:text-slate-200"
                                        >
                                            شمارهٔ موبایل
                                        </label>

                                        <div
                                            dir="ltr"
                                            className={cn(
                                                "mt-1.5 flex items-center justify-between rounded-xl border bg-slate-50/90 px-3 py-2 transition-all duration-200 focus-within:ring-2 dark:bg-[#11172f]/90",
                                                mobileValid
                                                    ? "border-cyan-400/80 focus-within:ring-cyan-400/30 dark:border-cyan-400/50"
                                                    : "border-slate-200 focus-within:border-indigo-400 focus-within:ring-indigo-400/25 dark:border-white/12"
                                            )}
                                        >
                                            <span className="rounded-lg bg-slate-200/75 px-2.5 py-1 font-mono text-xs font-bold text-slate-700 dark:bg-white/[0.06] dark:text-slate-300">
                                                +۹۸
                                            </span>

                                            <input
                                                id="login-mobile-input"
                                                type="tel"
                                                inputMode="tel"
                                                autoComplete="tel-national"
                                                value={formattedMobile}
                                                onChange={(e) => {
                                                    const normalized = normalizeIranMobile(
                                                        e.target.value
                                                    );
                                                    setMobileDigits(normalized);
                                                    setErrorMsg(null);
                                                    setErrorRequestId(null);
                                                }}
                                                placeholder="912 345 6789"
                                                className="w-full bg-transparent px-3 text-center font-mono text-sm font-extrabold tracking-wider text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white dark:placeholder:text-slate-500"
                                            />

                                            <span
                                                className={cn(
                                                    "flex h-5 w-5 shrink-0 items-center justify-center rounded-full transition-colors",
                                                    mobileValid
                                                        ? "bg-emerald-500 text-white"
                                                        : "bg-slate-200 text-slate-400 dark:bg-white/10 dark:text-slate-500"
                                                )}
                                            >
                                                <Check className="h-3 w-3 stroke-[3]" />
                                            </span>
                                        </div>

                                        <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-slate-400 dark:text-slate-500">
                                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-500" />
                                            <span>
                                                فقط شمارهٔ متعلق به خودتان را وارد کنید؛ کد به همین شماره
                                                پیامک می‌شود.
                                            </span>
                                        </p>
                                    </div>

                                    {errorMsg ? (
                                        <div className="mt-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-300">
                                            <p>{errorMsg}</p>
                                            {errorRequestId ? (
                                                <p dir="ltr" className="mt-0.5 font-mono text-[10px] opacity-80">
                                                    Request ID: {errorRequestId}
                                                </p>
                                            ) : null}
                                        </div>
                                    ) : null}

                                    <button
                                        type="submit"
                                        disabled={isSending}
                                        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 via-sky-400 to-indigo-500 px-5 py-2.5 text-sm font-extrabold text-slate-950 shadow-[0_10px_28px_rgba(56,189,248,0.3)] transition-all duration-200 hover:-translate-y-0.5 hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
                                    >
                                        <span>
                                            {isSending ? "در حال ارسال کد..." : "دریافت کد تأیید"}
                                        </span>
                                        <ArrowLeft className="h-4 w-4 stroke-[2.5]" />
                                    </button>

                                    {mobileValid ? (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setErrorMsg(null);
                                                setErrorRequestId(null);
                                                setStatusMsg("کد ۶ رقمی پیامک‌شده به این شماره را وارد کنید.");
                                                setStep("code");
                                            }}
                                            className="mt-2 w-full text-center text-[11px] font-semibold text-[#08738C] underline-offset-4 transition hover:underline dark:text-cyan-400"
                                        >
                                            کد پیامک‌شده را دارم
                                        </button>
                                    ) : null}

                                    <div className="mt-4 flex items-center gap-3">
                                        <span className="h-px flex-1 bg-slate-200/80 dark:bg-white/10" />
                                        <span className="shrink-0 whitespace-nowrap text-[11px] font-medium text-slate-400 dark:text-slate-500">
                                            یا ورود با ربات
                                        </span>
                                        <span className="h-px flex-1 bg-slate-200/80 dark:bg-white/10" />
                                    </div>

                                    <div className="mt-3 grid grid-cols-2 gap-2.5">
                                        <button
                                            type="button"
                                            onClick={() => handleRequestOtp("telegram")}
                                            disabled={isSending}
                                            className="flex items-center justify-center gap-2 rounded-xl border border-slate-200/90 bg-white/90 px-3 py-2 text-xs font-bold text-slate-800 transition-all duration-200 hover:-translate-y-0.5 hover:border-sky-400/50 dark:border-white/10 dark:bg-[#131a33]/90 dark:text-slate-200 dark:hover:border-sky-400/40"
                                        >
                                            <span className="flex h-5 w-5 items-center justify-center rounded-md bg-sky-500 text-white">
                                                <Send className="h-3 w-3" />
                                            </span>
                                            <span className="whitespace-nowrap">تلگرام</span>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => handleRequestOtp("bale")}
                                            disabled={isSending}
                                            className="flex items-center justify-center gap-2 rounded-xl border border-slate-200/90 bg-white/90 px-3 py-2 text-xs font-bold text-slate-800 transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-400/50 dark:border-white/10 dark:bg-[#131a33]/90 dark:text-slate-200 dark:hover:border-emerald-400/40"
                                        >
                                            <span className="flex h-5 w-5 items-center justify-center rounded-md bg-emerald-500 text-white">
                                                <MessageSquare className="h-3 w-3" />
                                            </span>
                                            <span className="whitespace-nowrap">بله</span>
                                        </button>
                                    </div>
                                </form>
                            ) : (
                                <form onSubmit={handleVerifySubmit} className="mt-4">
                                    <div className="text-center">
                                        <h1 className="text-xl font-black text-slate-900 dark:text-white sm:text-2xl">
                                            کد تأیید را وارد کنید
                                        </h1>
                                        <p className="mt-1.5 text-xs leading-6 text-slate-500 dark:text-slate-400">
                                            کد ۶ رقمی برای شمارهٔ{" "}
                                            <span
                                                dir="ltr"
                                                className="inline-block font-mono font-bold text-slate-800 dark:text-slate-200"
                                            >
                                                0{formattedMobile}
                                            </span>{" "}
                                            ارسال شد. آن را در کادرهای زیر وارد کنید.
                                        </p>
                                    </div>

                                    <div dir="ltr" className="mt-5 grid grid-cols-6 gap-2">
                                        {otpDigits.map((digit, index) => (
                                            <input
                                                key={index}
                                                ref={(el) => {
                                                    otpInputRefs.current[index] = el;
                                                }}
                                                type="text"
                                                inputMode="numeric"
                                                pattern="[0-9]*"
                                                maxLength={6}
                                                autoComplete={index === 0 ? "one-time-code" : "off"}
                                                aria-label={`رقم ${index + 1} کد تأیید`}
                                                value={digit}
                                                onChange={(e) =>
                                                    handleOtpDigitChange(index, e.target.value)
                                                }
                                                onKeyDown={(e) => handleOtpKeyDown(index, e)}
                                                onPaste={handleOtpPaste}
                                                className={cn(
                                                    "h-11 w-full rounded-xl border text-center font-mono text-base font-black transition-all duration-150 focus:scale-105 focus:outline-none focus:ring-2",
                                                    digit
                                                        ? "border-cyan-400 bg-cyan-50/70 text-slate-900 ring-cyan-400/20 dark:border-cyan-400/70 dark:bg-cyan-500/10 dark:text-white"
                                                        : "border-slate-200 bg-slate-50/90 text-slate-900 focus:border-cyan-400 focus:ring-cyan-400/30 dark:border-white/12 dark:bg-[#11172f]/90 dark:text-white"
                                                )}
                                            />
                                        ))}
                                    </div>

                                    <div className="mt-3 flex justify-center">
                                        <div className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-slate-100/80 px-3 py-1 text-[11px] font-semibold text-slate-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300">
                                            <Clock className="h-3.5 w-3.5 text-cyan-500 dark:text-cyan-400" />
                                            <span>ارسال مجدد کد تا</span>
                                            <span className="font-mono font-bold">
                                                {formatCountdown(countdown)}
                                            </span>
                                        </div>
                                    </div>

                                    {statusMsg ? (
                                        <p className="mt-2.5 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 text-center text-xs font-medium text-cyan-800 dark:text-cyan-200">
                                            {statusMsg}
                                        </p>
                                    ) : null}

                                    {errorMsg ? (
                                        <div className="mt-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-center text-xs font-medium text-rose-600 dark:text-rose-300">
                                            <p>{errorMsg}</p>
                                            {errorRequestId ? (
                                                <p dir="ltr" className="mt-0.5 font-mono text-[10px] opacity-80">
                                                    Request ID: {errorRequestId}
                                                </p>
                                            ) : null}
                                        </div>
                                    ) : null}

                                    <button
                                        type="submit"
                                        disabled={isVerifying}
                                        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 via-sky-400 to-indigo-500 px-5 py-2.5 text-sm font-extrabold text-slate-950 shadow-[0_10px_28px_rgba(56,189,248,0.3)] transition-all duration-200 hover:-translate-y-0.5 hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
                                    >
                                        <span>
                                            {isVerifying ? "در حال بررسی کد..." : "تأیید و ورود"}
                                        </span>
                                        <Check className="h-4 w-4 stroke-[2.8]" />
                                    </button>

                                    <div className="mt-3 text-center text-xs text-slate-500 dark:text-slate-400">
                                        <span>کد را دریافت نکردید؟ </span>
                                        <button
                                            type="button"
                                            disabled={countdown > 0 || isSending}
                                            onClick={() => handleRequestOtp("sms")}
                                            className={cn(
                                                "font-bold underline-offset-4 transition-colors",
                                                countdown > 0 || isSending
                                                    ? "cursor-not-allowed text-slate-400 dark:text-slate-600"
                                                    : "text-cyan-600 hover:underline dark:text-cyan-400"
                                            )}
                                        >
                                            ارسال مجدد
                                        </button>
                                    </div>

                                    <div className="mt-3.5 flex items-start gap-2 rounded-xl border border-amber-400/35 bg-amber-50/80 p-2.5 text-[11px] leading-5 text-amber-900 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-300">
                                        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-emerald-400" />
                                        <span>
                                            این کد را هرگز با کسی در میان نگذارید؛ کارکنان نوژان تک
                                            هیچ‌وقت کد را از شما نمی‌پرسند.
                                        </span>
                                    </div>
                                </form>
                            )}
                        </div>

                        <p className="relative z-10 text-center text-[10px] leading-4 text-slate-400 dark:text-slate-500">
                            با ادامه، شرایط خدمات و سیاست حریم خصوصی نوژان تک را می‌پذیرید.
                        </p>
                    </div>
                </div>

                {/* ستون چپ: باکس پنل مشتریان نوژان تک */}
                <div className="flex lg:col-span-7">
                    <div className="relative flex w-full flex-col justify-between overflow-hidden rounded-[26px] border border-slate-200/80 bg-gradient-to-br from-cyan-100/80 via-sky-50/85 to-indigo-100/85 p-5 shadow-[0_20px_50px_rgba(15,23,42,0.06)] dark:border-white/10 dark:bg-gradient-to-br dark:from-[#092b3d]/95 dark:via-[#121836]/95 dark:to-[#2a154d]/95 dark:shadow-[0_24px_60px_rgba(0,0,0,0.5)] sm:p-6">
                        <div className="relative z-10 text-right">
                            <div className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/25 bg-white/75 px-3 py-0.5 text-[11px] font-bold text-[#08738C] dark:border-cyan-400/25 dark:bg-cyan-500/10 dark:text-cyan-300">
                                <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
                                <span>{LOGIN_HERO_CONTENT.badge}</span>
                            </div>

                            <h2 className="mt-2.5 text-xl font-black leading-snug text-slate-900 dark:text-white sm:text-2xl">
                                {LOGIN_HERO_CONTENT.titleLine1}
                                <span className="mt-0.5 block bg-gradient-to-l from-indigo-600 via-sky-600 to-cyan-600 bg-clip-text text-transparent dark:from-purple-300 dark:via-indigo-200 dark:to-cyan-300">
                                    {LOGIN_HERO_CONTENT.titleLine2}
                                </span>
                            </h2>

                            <p className="mt-2 max-w-md text-xs leading-5 text-slate-600 dark:text-slate-300/90">
                                {LOGIN_HERO_CONTENT.description}
                            </p>
                        </div>

                        <div className="relative z-10 my-3 py-1">
                            <div
                                dir="ltr"
                                className="relative mx-auto grid max-w-md grid-cols-12 items-end gap-2.5"
                            >
                                <div className="col-span-8 rounded-2xl border border-white/70 bg-white/95 p-2.5 shadow-lg dark:border-white/12 dark:bg-[#11172f]/95">
                                    <div className="mb-2 flex items-center gap-1">
                                        <span className="h-2 w-2 rounded-full bg-rose-400" />
                                        <span className="h-2 w-2 rounded-full bg-amber-400" />
                                        <span className="h-2 w-2 rounded-full bg-emerald-400" />
                                    </div>
                                    <div className="h-12 rounded-xl bg-gradient-to-r from-cyan-400 via-sky-400 to-indigo-500 p-2">
                                        <div className="h-1.5 w-16 rounded-full bg-white/85" />
                                        <div className="mt-1.5 h-1.5 w-10 rounded-full bg-white/65" />
                                    </div>
                                    <div className="mt-2 grid grid-cols-3 gap-1.5">
                                        <div className="h-8 rounded-lg bg-slate-100 dark:bg-white/[0.05]" />
                                        <div className="h-8 rounded-lg bg-slate-100 dark:bg-white/[0.05]" />
                                        <div className="h-8 rounded-lg bg-slate-100 dark:bg-white/[0.05]" />
                                    </div>
                                </div>

                                <div className="col-span-4 rounded-2xl border border-white/70 bg-white/95 p-2 shadow-xl dark:border-white/12 dark:bg-[#11172f]/95">
                                    <div className="mx-auto mb-1.5 h-1 w-5 rounded-full bg-slate-200 dark:bg-white/15" />
                                    <div className="h-8 rounded-lg bg-gradient-to-br from-teal-400 to-cyan-500" />
                                    <div className="mt-1.5 grid grid-cols-2 gap-1">
                                        <div className="h-6 rounded-md bg-indigo-100 dark:bg-indigo-500/20" />
                                        <div className="h-6 rounded-md bg-purple-100 dark:bg-purple-500/20" />
                                        <div className="h-6 rounded-md bg-cyan-100 dark:bg-cyan-500/20" />
                                        <div className="h-6 rounded-md bg-pink-100 dark:bg-pink-500/20" />
                                    </div>
                                </div>

                                <div className="col-span-6 -mt-3 rounded-2xl border border-white/70 bg-white/95 p-2 shadow-lg dark:border-white/12 dark:bg-[#11172f]/95">
                                    <div className="mb-1.5 flex items-center gap-1">
                                        <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
                                        <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                                    </div>
                                    <div className="grid grid-cols-3 gap-1">
                                        <div className="h-7 rounded-lg bg-gradient-to-br from-cyan-300 to-indigo-400" />
                                        <div className="h-7 rounded-lg bg-gradient-to-br from-indigo-400 to-purple-500" />
                                        <div className="h-7 rounded-lg bg-gradient-to-br from-purple-400 to-pink-400" />
                                    </div>
                                </div>
                            </div>

                            {LOGIN_FLOATING_BADGES.map((badge) => (
                                <div
                                    key={badge.id}
                                    className={cn(
                                        "pointer-events-none absolute hidden items-center gap-1.5 rounded-2xl border border-slate-200/80 bg-white/95 px-2.5 py-1 text-[10px] font-extrabold text-slate-800 shadow-md backdrop-blur-md dark:border-white/12 dark:bg-[#141c36]/95 dark:text-slate-100 sm:flex",
                                        badge.positionClass
                                    )}
                                >
                                    <span
                                        className={cn(
                                            "flex h-4 w-4 items-center justify-center rounded-full text-[9px]",
                                            badge.accentClass
                                        )}
                                    >
                                        ★
                                    </span>
                                    <span>{badge.label}</span>
                                </div>
                            ))}
                        </div>

                        <div className="relative z-10 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                            {LOGIN_SECURITY_ITEMS.map((item) => (
                                <div
                                    key={item.id}
                                    className="flex items-center justify-between rounded-2xl border border-white/75 bg-white/80 px-3 py-2.5 shadow-2xs backdrop-blur-md dark:border-white/10 dark:bg-white/[0.04]"
                                >
                                    <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200">
                                        {item.title}
                                    </span>
                                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-slate-100 dark:bg-white/[0.06]">
                                        {renderSecurityIcon(item.iconKey)}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
}
