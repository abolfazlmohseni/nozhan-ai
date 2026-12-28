"use client";

import {
    useEffect,
    useMemo,
    useRef,
    useState,
    type ChangeEvent,
    type FormEvent,
} from "react";
import Link from "next/link";
import {
    ArrowLeft,
    Building2,
    Calendar,
    Check,
    CheckCircle2,
    Clock,
    Cpu,
    FileText,
    Globe,
    Lock,
    Mail,
    MapPin,
    MessageCircle,
    MessageSquare,
    Phone,
    RefreshCw,
    Search,
    Share2,
    ShoppingCart,
    Upload,
    User,
    Video,
    X,
} from "lucide-react";
import { cn } from "@/lib/cn";
import {
    getConsultationFormData,
    submitConsultationRequest,
} from "../api/contactApi";
import {
    CONSULTATION_FORM_SECTION_DATA,
    type ConsultationFormSectionData,
    type ConsultationTypeOption,
} from "../data/consultationFormData";

interface ConsultationFormSectionProps {
    initialData?: ConsultationFormSectionData;
}

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_EXTENSIONS = ["pdf", "png", "jpg", "jpeg", "webp", "zip"];

function renderTypeIcon(iconKey: ConsultationTypeOption["iconKey"]) {
    switch (iconKey) {
        case "globe":
            return <Globe className="h-4 w-4" />;
        case "search":
            return <Search className="h-4 w-4" />;
        case "share":
            return <Share2 className="h-4 w-4" />;
        case "cart":
            return <ShoppingCart className="h-4 w-4" />;
        case "refresh":
            return <RefreshCw className="h-4 w-4" />;
        case "cpu":
            return <Cpu className="h-4 w-4" />;
    }
}

function renderMethodIcon(
    key: ConsultationFormSectionData["methods"][number]["iconKey"]
) {
    switch (key) {
        case "phone":
            return <Phone className="h-4 w-4" />;
        case "video":
            return <Video className="h-4 w-4" />;
        case "message":
            return <MessageSquare className="h-4 w-4" />;
        case "map":
            return <MapPin className="h-4 w-4" />;
    }
}

export function ConsultationFormSection({
    initialData = CONSULTATION_FORM_SECTION_DATA,
}: ConsultationFormSectionProps) {
    const [data, setData] = useState<ConsultationFormSectionData>(initialData);
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const [selectedTypes, setSelectedTypes] = useState<string[]>(["new-website"]);
    const [businessName, setBusinessName] = useState("");
    const [industry, setIndustry] = useState("");
    const [websiteUrl, setWebsiteUrl] = useState("");
    const [projectStatus, setProjectStatus] = useState("new-idea");
    const [budget, setBudget] = useState("۲۰ تا ۴۰ میلیون");
    const [timeline, setTimeline] = useState("تا ۱ ماه");
    const [selectedGoals, setSelectedGoals] = useState<string[]>([
        "جذب مشتری",
        "افزایش فروش",
    ]);
    const [notes, setNotes] = useState("");
    const [attachment, setAttachment] = useState<File | null>(null);
    const [fileError, setFileError] = useState<string | null>(null);

    const [method, setMethod] = useState<"phone" | "video" | "chat" | "in-person">(
        "phone"
    );
    const [preferredDay, setPreferredDay] = useState("سه‌شنبه");
    const [timeSlot, setTimeSlot] = useState("عصر ۱۵ تا ۱۸");
    const [fullName, setFullName] = useState("");
    const [phone, setPhone] = useState("");
    const [email, setEmail] = useState("");
    const [preferredMessenger, setPreferredMessenger] = useState("واتساپ");
    const [consent, setConsent] = useState(true);

    const [copiedKey, setCopiedKey] = useState<"phone" | "email" | null>(null);
    const [formError, setFormError] = useState<string | null>(null);
    const [errorRequestId, setErrorRequestId] = useState<string | null>(null);
    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [submittedRef, setSubmittedRef] = useState<string | null>(null);

    useEffect(() => {
        let mounted = true;
        getConsultationFormData().then((remote) => {
            if (mounted && remote) setData(remote);
        });
        return () => {
            mounted = false;
        };
    }, []);

    const step1Done = selectedTypes.length > 0;
    const step2Done =
        businessName.trim().length >= 2 && selectedGoals.length > 0;
    const step3Done =
        fullName.trim().length >= 2 && /^09\d{9}$/.test(phone.replace(/\s+/g, ""));

    const completionPercent = useMemo(() => {
        let score = 15;
        if (step1Done) score += 25;
        if (businessName.trim().length >= 2) score += 10;
        if (industry) score += 5;
        if (selectedGoals.length > 0) score += 10;
        if (fullName.trim().length >= 2) score += 10;
        if (/^09\d{9}$/.test(phone.replace(/\s+/g, ""))) score += 15;
        if (consent) score += 10;
        return Math.min(100, score);
    }, [step1Done, businessName, industry, selectedGoals.length, fullName, phone, consent]);

    const toggleType = (id: string) => {
        setSelectedTypes((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
        );
    };

    const toggleGoal = (goal: string) => {
        setSelectedGoals((prev) =>
            prev.includes(goal) ? prev.filter((item) => item !== goal) : [...prev, goal]
        );
    };

    const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        setFileError(null);
        if (!file) return;

        const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
        if (!ALLOWED_EXTENSIONS.includes(ext)) {
            setFileError("فرمت مجاز: PDF، PNG، JPG، WEBP یا ZIP است.");
            return;
        }
        if (file.size > MAX_FILE_BYTES) {
            setFileError("حداکثر حجم مجاز فایل ۵ مگابایت است.");
            return;
        }
        setAttachment(file);
    };

    const handleCopy = async (key: "phone" | "email", value: string) => {
        try {
            await navigator.clipboard?.writeText(value);
        } catch {
            // بدون خطا ادامه می‌دهد
        }
        setCopiedKey(key);
        setTimeout(() => setCopiedKey(null), 1600);
    };

    const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setFormError(null);
        setFormError(null);
        setErrorRequestId(null);
        setFieldErrors({});
        if (selectedTypes.length === 0) {
            setFormError("حداقل یک نوع مشاوره را انتخاب کنید.");
            return;
        }
        if (fullName.trim().length < 2) {
            setFormError("لطفاً نام و نام خانوادگی را وارد کنید.");
            return;
        }
        const cleanPhone = phone.replace(/\s+/g, "");
        if (!/^09\d{9}$/.test(cleanPhone)) {
            setFormError("شماره موبایل معتبر (مانند ۰۹۱۲۳۴۵۶۷۸۹) وارد کنید.");
            return;
        }
        if (!consent) {
            setFormError("تأیید قوانین حریم خصوصی برای ثبت درخواست الزامی است.");
            return;
        }

        setIsSubmitting(true);
        const result = await submitConsultationRequest({
            types: selectedTypes,
            businessName: businessName.trim(),
            industry,
            websiteUrl: websiteUrl.trim(),
            projectStatus,
            budget,
            timeline,
            goals: selectedGoals,
            notes: notes.trim(),
            attachmentName: attachment?.name,
            method,
            preferredDay,
            timeSlot,
            fullName: fullName.trim(),
            phone: cleanPhone,
            email: email.trim(),
            preferredMessenger,
            consent,
        });
        setIsSubmitting(false);

        if (result.ok) {
            setSubmittedRef(result.referenceCode ?? "ثبت شد");
        } else {
            setFormError(result.message || "خطا در ارسال درخواست. دوباره تلاش کنید.");
            if (result.requestId) {
                setErrorRequestId(result.requestId);
            }
            if (result.fieldErrors?.length) {
                const mapped: Record<string, string> = {};
                for (const fe of result.fieldErrors) {
                    mapped[fe.field] = fe.message || fe.code;
                }
                setFieldErrors(mapped);
            }
        }
    };

    return (
        <section
            id="consultation-form"
            aria-labelledby="consultation-heading"
            className="relative mx-auto max-w-6xl px-4 pt-6 pb-28 sm:px-6 sm:pt-10 sm:pb-36"
        >
            {/* هدر سکشن */}
            <div className="mx-auto max-w-2xl text-center">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/20 bg-cyan-500/10 px-4 py-1 text-xs font-bold text-[#08738C] dark:border-cyan-400/25 dark:bg-cyan-500/10 dark:text-cyan-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
                    <span>{data.badge}</span>
                </div>

                <h2
                    id="consultation-heading"
                    className="mt-4 text-3xl font-black leading-tight tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:text-[42px]"
                >
                    {data.heading}
                </h2>

                <p className="mt-2.5 text-xs font-medium text-slate-500 dark:text-slate-400 sm:text-sm">
                    {data.subtitle}
                </p>
            </div>

            {/* نوار پیشرفت ۳ مرحله‌ای */}
            <div className="mt-8 rounded-[24px] border border-slate-200/85 bg-white/90 p-4 shadow-[0_14px_38px_rgba(15,23,42,0.05)] backdrop-blur-xl dark:border-white/10 dark:bg-[#0d1328]/92 sm:p-5">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-center">
                    <div className="order-2 flex items-center justify-between gap-3 md:order-1 md:col-span-3">
                        <span className="rounded-xl border border-cyan-500/25 bg-cyan-500/10 px-3.5 py-1.5 text-xs font-black text-cyan-700 dark:border-cyan-400/25 dark:text-cyan-300">
                            {completionPercent}٪ تکمیل شده
                        </span>
                    </div>

                    <div className="order-1 grid grid-cols-3 gap-3 md:order-2 md:col-span-9">
                        {[
                            {
                                num: 1,
                                title: "نوع مشاوره",
                                sub: "انتخاب موضوع",
                                done: step1Done,
                            },
                            {
                                num: 2,
                                title: "اطلاعات پروژه",
                                sub: "کسب‌وکار، بودجه و هدف",
                                done: step2Done,
                            },
                            {
                                num: 3,
                                title: "زمان و تماس",
                                sub: "روش و ساعت مشاوره",
                                done: step3Done,
                            },
                        ].map((s) => (
                            <div
                                key={s.num}
                                className="flex items-center justify-end gap-2.5 text-right"
                            >
                                <div className="min-w-0">
                                    <div className="truncate text-xs font-black text-slate-900 dark:text-white">
                                        {s.title}
                                    </div>
                                    <div className="hidden truncate text-[10px] text-slate-500 dark:text-slate-400 sm:block">
                                        {s.sub}
                                    </div>
                                </div>
                                <span
                                    className={cn(
                                        "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-black transition-colors",
                                        s.done
                                            ? "bg-emerald-500 text-white"
                                            : "bg-indigo-500/15 text-indigo-600 dark:bg-indigo-500/25 dark:text-indigo-300"
                                    )}
                                >
                                    {s.done ? <Check className="h-4 w-4 stroke-[3]" /> : s.num}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>

                <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-white/10">
                    <div
                        className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-sky-400 to-indigo-500 transition-all duration-300"
                        style={{ width: `${completionPercent}%` }}
                    />
                </div>
            </div>

            {/* بدنه اصلی: ستون کناری (راست در دسکتاپ) و فرم چندبخشی (چپ در دسکتاپ) */}
            <div className="mt-7 grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
                {/* ستون کناری اطلاعات و راهنما */}
                <aside className="order-2 space-y-5 lg:order-2 lg:col-span-4">
                    {/* بعد از ارسال چه می‌شود */}
                    <div className="rounded-[24px] border border-slate-200/85 bg-white/90 p-5 text-right shadow-[0_12px_32px_rgba(15,23,42,0.04)] backdrop-blur-xl dark:border-white/10 dark:bg-[#0d1328]/92">
                        <h3 className="text-sm font-black text-slate-900 dark:text-white">
                            بعد از ارسال چه می‌شود؟
                        </h3>
                        <ol className="mt-4 space-y-3.5">
                            {data.timelineSteps.map((item) => (
                                <li key={item.step} className="flex items-start justify-end gap-3">
                                    <div>
                                        <div className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                                            {item.title}
                                        </div>
                                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                            {item.description}
                                        </p>
                                    </div>
                                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cyan-500/15 text-[11px] font-black text-cyan-700 dark:text-cyan-300">
                                        {item.step}
                                    </span>
                                </li>
                            ))}
                        </ol>
                    </div>

                    {/* اطلاعات تماس */}
                    <div className="rounded-[24px] border border-slate-200/85 bg-white/90 p-5 text-right shadow-[0_12px_32px_rgba(15,23,42,0.04)] backdrop-blur-xl dark:border-white/10 dark:bg-[#0d1328]/92">
                        <h3 className="text-sm font-black text-slate-900 dark:text-white">
                            اطلاعات تماس
                        </h3>
                        <div className="mt-4 space-y-3 text-xs">
                            <button
                                type="button"
                                onClick={() => handleCopy("phone", data.contactInfo.phone)}
                                className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-slate-200/70 bg-slate-50/80 px-3 py-2.5 text-slate-700 transition hover:border-cyan-400/50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200"
                            >
                                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-cyan-600 dark:text-cyan-400">
                                    {copiedKey === "phone" ? (
                                        <>
                                            <Check className="h-3.5 w-3.5 text-emerald-500" />
                                            <span>کپی شد</span>
                                        </>
                                    ) : (
                                        <Phone className="h-3.5 w-3.5" />
                                    )}
                                </span>
                                <span dir="ltr" className="font-extrabold">
                                    {data.contactInfo.phone}
                                </span>
                            </button>

                            <button
                                type="button"
                                onClick={() => handleCopy("email", data.contactInfo.email)}
                                className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-slate-200/70 bg-slate-50/80 px-3 py-2.5 text-slate-700 transition hover:border-cyan-400/50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200"
                            >
                                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                                    {copiedKey === "email" ? (
                                        <>
                                            <Check className="h-3.5 w-3.5 text-emerald-500" />
                                            <span>کپی شد</span>
                                        </>
                                    ) : (
                                        <Mail className="h-3.5 w-3.5" />
                                    )}
                                </span>
                                <span dir="ltr" className="font-bold">
                                    {data.contactInfo.email}
                                </span>
                            </button>

                            <div className="flex items-center justify-end gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                                <span>{data.contactInfo.address}</span>
                                <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                            </div>

                            <div className="flex items-center justify-end gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                                <span>{data.contactInfo.workingHours}</span>
                                <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                            </div>
                        </div>
                    </div>

                    {/* مشاوره فوری واتساپ */}
                    <div className="rounded-[24px] border border-emerald-400/30 bg-gradient-to-br from-emerald-500/15 via-teal-500/10 to-cyan-500/10 p-5 text-right backdrop-blur-xl dark:border-emerald-400/25 dark:from-emerald-950/70 dark:to-[#0c1a2e]/90">
                        <h3 className="text-sm font-black text-slate-900 dark:text-white">
                            {data.urgentCard.title}
                        </h3>
                        <p className="mt-1.5 text-[11px] leading-5 text-slate-600 dark:text-slate-300">
                            {data.urgentCard.description}
                        </p>
                        <Link
                            href={data.urgentCard.href}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-500 px-4 py-3 text-xs font-extrabold text-slate-950 shadow-sm transition hover:-translate-y-0.5 hover:brightness-105"
                        >
                            <MessageCircle className="h-4 w-4" />
                            <span>{data.urgentCard.ctaLabel}</span>
                            <ArrowLeft className="h-3.5 w-3.5" />
                        </Link>
                    </div>
                </aside>

                {/* فرم اصلی چندبخشی */}
                <form
                    onSubmit={handleSubmit}
                    className="order-1 space-y-6 lg:order-1 lg:col-span-8"
                >
                    {submittedRef && (
                        <div className="flex items-start justify-between gap-4 rounded-[24px] border border-emerald-400/40 bg-emerald-500/12 p-5 text-right text-emerald-900 dark:text-emerald-200">
                            <div className="flex items-start gap-3">
                                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" />
                                <div>
                                    <div className="text-sm font-black">
                                        درخواست مشاوره با موفقیت ثبت شد (کد پیگیری:{" "}
                                        <span dir="ltr">{submittedRef}</span>)
                                    </div>
                                    <p className="mt-1 text-xs opacity-90">
                                        کارشناس ما در روز {preferredDay} و بازه {timeSlot} با شما تماس
                                        می‌گیرد.
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSubmittedRef(null)}
                                className="cursor-pointer rounded-xl border border-emerald-500/30 px-3 py-1 text-xs font-bold"
                            >
                                بستن
                            </button>
                        </div>
                    )}

                    {/* بخش ۱: نوع مشاوره */}
                    <div className="rounded-[26px] border border-slate-200/85 bg-white/90 p-5 text-right shadow-[0_14px_36px_rgba(15,23,42,0.04)] backdrop-blur-xl dark:border-white/10 dark:bg-[#0d1328]/92 sm:p-6">
                        <div className="flex items-center justify-end gap-2.5">
                            <div>
                                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                                    نوع مشاوره
                                </h3>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                    می‌توانی بیش از یک مورد را انتخاب کنی
                                </p>
                            </div>
                            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-cyan-500/15 text-xs font-black text-cyan-700 dark:text-cyan-300">
                                ۱
                            </span>
                        </div>

                        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
                            {data.consultationTypes.map((item) => {
                                const active = selectedTypes.includes(item.id);
                                return (
                                    <button
                                        key={item.id}
                                        type="button"
                                        onClick={() => toggleType(item.id)}
                                        className={cn(
                                            "group relative flex cursor-pointer flex-col items-end rounded-2xl border p-4 text-right transition-all duration-200 hover:-translate-y-0.5",
                                            active
                                                ? "border-cyan-400/80 bg-cyan-500/[0.08] ring-2 ring-cyan-400/35 dark:border-cyan-400/60 dark:bg-cyan-400/[0.1]"
                                                : "border-slate-200/80 bg-slate-50/60 hover:border-cyan-400/45 dark:border-white/10 dark:bg-white/[0.03]"
                                        )}
                                    >
                                        <div className="flex w-full items-center justify-between">
                                            <span
                                                className={cn(
                                                    "flex h-5 w-5 items-center justify-center rounded-md border text-[10px]",
                                                    active
                                                        ? "border-cyan-500 bg-cyan-500 text-white"
                                                        : "border-slate-300 dark:border-white/20"
                                                )}
                                            >
                                                {active && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                                            </span>
                                            <span
                                                className={cn(
                                                    "flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-xs",
                                                    item.accentClass
                                                )}
                                            >
                                                {renderTypeIcon(item.iconKey)}
                                            </span>
                                        </div>
                                        <div className="mt-3 text-xs font-black text-slate-900 dark:text-white">
                                            {item.title}
                                        </div>
                                        <div className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                                            {item.subtitle}
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* بخش ۲: اطلاعات کسب‌وکار و پروژه */}
                    <div className="rounded-[26px] border border-slate-200/85 bg-white/90 p-5 text-right shadow-[0_14px_36px_rgba(15,23,42,0.04)] backdrop-blur-xl dark:border-white/10 dark:bg-[#0d1328]/92 sm:p-6">
                        <div className="flex items-center justify-end gap-2.5">
                            <div>
                                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                                    اطلاعات کسب‌وکار و پروژه
                                </h3>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                    کمی درباره برند، بودجه و هدف بگو
                                </p>
                            </div>
                            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-500/15 text-xs font-black text-indigo-700 dark:text-indigo-300">
                                ۲
                            </span>
                        </div>

                        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div>
                                <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200">
                                    نام کسب‌وکار
                                </label>
                                <div className="relative">
                                    <input
                                        type="text"
                                        value={businessName}
                                        onChange={(e) => setBusinessName(e.target.value)}
                                        placeholder="مثلاً فروشگاه پوشاک مهرگان"
                                        className="w-full rounded-xl border border-slate-200/90 bg-white px-3.5 py-2.5 pr-9 text-xs text-slate-900 outline-none transition focus:border-cyan-400 dark:border-white/10 dark:bg-[#111834] dark:text-white"
                                    />
                                    <Building2 className="pointer-events-none absolute top-3 right-3 h-4 w-4 text-slate-400" />
                                </div>
                            </div>

                            <div>
                                <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200">
                                    حوزه فعالیت
                                </label>
                                <select
                                    value={industry}
                                    onChange={(e) => setIndustry(e.target.value)}
                                    className="w-full rounded-xl border border-slate-200/90 bg-white px-3.5 py-2.5 text-xs text-slate-900 outline-none transition focus:border-cyan-400 dark:border-white/10 dark:bg-[#111834] dark:text-white"
                                >
                                    {data.industries.map((opt) => (
                                        <option key={opt.label} value={opt.value}>
                                            {opt.label}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200">
                                    آدرس سایت یا صفحه فعلی (اختیاری)
                                </label>
                                <input
                                    type="url"
                                    dir="ltr"
                                    value={websiteUrl}
                                    onChange={(e) => setWebsiteUrl(e.target.value)}
                                    placeholder="https://example.ir"
                                    className="w-full rounded-xl border border-slate-200/90 bg-white px-3.5 py-2.5 text-left text-xs text-slate-900 outline-none transition focus:border-cyan-400 dark:border-white/10 dark:bg-[#111834] dark:text-white"
                                />
                            </div>

                            <div>
                                <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200">
                                    وضعیت پروژه
                                </label>
                                <select
                                    value={projectStatus}
                                    onChange={(e) => setProjectStatus(e.target.value)}
                                    className="w-full rounded-xl border border-slate-200/90 bg-white px-3.5 py-2.5 text-xs text-slate-900 outline-none transition focus:border-cyan-400 dark:border-white/10 dark:bg-[#111834] dark:text-white"
                                >
                                    {data.projectStatuses.map((opt) => (
                                        <option key={opt.value} value={opt.value}>
                                            {opt.label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {/* بودجه، زمان‌بندی و هدف */}
                        <div className="mt-5 space-y-4">
                            <div>
                                <div className="mb-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                                    بودجه تقریبی
                                </div>
                                <div className="flex flex-wrap justify-end gap-2">
                                    {data.budgetRanges.map((b) => (
                                        <button
                                            key={b}
                                            type="button"
                                            onClick={() => setBudget(b)}
                                            className={cn(
                                                "cursor-pointer rounded-xl border px-3 py-1.5 text-[11px] font-bold transition",
                                                budget === b
                                                    ? "border-cyan-400 bg-cyan-500/15 text-cyan-700 dark:text-cyan-300"
                                                    : "border-slate-200/80 bg-slate-50 text-slate-600 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-300"
                                            )}
                                        >
                                            {b}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div>
                                <div className="mb-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                                    زمان‌بندی مدنظر
                                </div>
                                <div className="flex flex-wrap justify-end gap-2">
                                    {data.timelines.map((t) => (
                                        <button
                                            key={t}
                                            type="button"
                                            onClick={() => setTimeline(t)}
                                            className={cn(
                                                "cursor-pointer rounded-xl border px-3 py-1.5 text-[11px] font-bold transition",
                                                timeline === t
                                                    ? "border-indigo-400 bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                                                    : "border-slate-200/80 bg-slate-50 text-slate-600 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-300"
                                            )}
                                        >
                                            {t}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div>
                                <div className="mb-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                                    هدف اصلی
                                </div>
                                <div className="flex flex-wrap justify-end gap-2">
                                    {data.goals.map((g) => {
                                        const active = selectedGoals.includes(g);
                                        return (
                                            <button
                                                key={g}
                                                type="button"
                                                onClick={() => toggleGoal(g)}
                                                className={cn(
                                                    "cursor-pointer rounded-xl border px-3 py-1.5 text-[11px] font-bold transition",
                                                    active
                                                        ? "border-emerald-400 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                                        : "border-slate-200/80 bg-slate-50 text-slate-600 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-300"
                                                )}
                                            >
                                                {g}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div>
                                <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-200">
                                    <span dir="ltr" className="text-[11px] text-slate-400">
                                        {notes.length}/500
                                    </span>
                                    <span>توضیحات و نیازهای پروژه</span>
                                </div>
                                <textarea
                                    rows={3}
                                    maxLength={500}
                                    value={notes}
                                    onChange={(e) => setNotes(e.target.value)}
                                    placeholder="هرچه می‌خواهی بگو؛ مثلاً امکانات موردنیاز، سایت‌های نمونه، چالش‌های فعلی..."
                                    className="w-full rounded-xl border border-slate-200/90 bg-white p-3.5 text-xs text-slate-900 outline-none transition focus:border-cyan-400 dark:border-white/10 dark:bg-[#111834] dark:text-white"
                                />
                            </div>

                            {/* آپلود فایل پیوست */}
                            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-slate-300/90 bg-slate-50/70 px-4 py-3.5 dark:border-white/15 dark:bg-white/[0.03]">
                                <div className="flex items-center gap-2">
                                    <input
                                        ref={fileInputRef}
                                        type="file"
                                        accept=".pdf,.png,.jpg,.jpeg,.webp,.zip"
                                        onChange={handleFileChange}
                                        className="hidden"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => fileInputRef.current?.click()}
                                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:border-cyan-400 dark:border-white/15 dark:bg-[#131b38] dark:text-slate-200"
                                    >
                                        <Upload className="h-3.5 w-3.5" />
                                        <span>انتخاب فایل</span>
                                    </button>
                                    {attachment && (
                                        <button
                                            type="button"
                                            onClick={() => setAttachment(null)}
                                            className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-rose-500/12 px-2.5 py-1.5 text-[11px] font-bold text-rose-600 dark:text-rose-300"
                                        >
                                            <X className="h-3 w-3" />
                                            <span>حذف</span>
                                        </button>
                                    )}
                                </div>

                                <div className="flex items-center gap-2.5 text-right">
                                    <div>
                                        <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                                            {attachment
                                                ? attachment.name
                                                : "فایل نیازمندی یا نمونه مدنظر را اضافه کن"}
                                        </div>
                                        <div className="text-[10px] text-slate-500 dark:text-slate-400">
                                            تصویر یا فایل ZIP، حداکثر ۵ مگابایت، PDF
                                        </div>
                                    </div>
                                    <FileText className="h-5 w-5 text-cyan-500" />
                                </div>
                            </div>
                            {fileError && (
                                <p className="text-xs font-bold text-rose-500">{fileError}</p>
                            )}
                        </div>
                    </div>

                    {/* بخش ۳: نحوه و زمان مشاوره + اطلاعات تماس */}
                    <div className="rounded-[26px] border border-slate-200/85 bg-white/90 p-5 text-right shadow-[0_14px_36px_rgba(15,23,42,0.04)] backdrop-blur-xl dark:border-white/10 dark:bg-[#0d1328]/92 sm:p-6">
                        <div className="flex items-center justify-end gap-2.5">
                            <div>
                                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                                    نحوه و زمان مشاوره
                                </h3>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                    روش، روز و ساعتی که برایت مناسب است
                                </p>
                            </div>
                            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500/15 text-xs font-black text-emerald-700 dark:text-emerald-300">
                                ۳
                            </span>
                        </div>

                        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                            {data.methods.map((m) => {
                                const active = method === m.id;
                                return (
                                    <button
                                        key={m.id}
                                        type="button"
                                        onClick={() => setMethod(m.id)}
                                        className={cn(
                                            "flex cursor-pointer flex-col items-center gap-2 rounded-2xl border p-3.5 text-xs font-bold transition",
                                            active
                                                ? "border-cyan-400 bg-cyan-500/15 text-cyan-700 dark:text-cyan-300"
                                                : "border-slate-200/80 bg-slate-50/70 text-slate-600 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-300"
                                        )}
                                    >
                                        {renderMethodIcon(m.iconKey)}
                                        <span>{m.label}</span>
                                    </button>
                                );
                            })}
                        </div>

                        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div>
                                <div className="mb-2 flex items-center justify-end gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                                    <span>روز ترجیحی</span>
                                    <Calendar className="h-3.5 w-3.5 text-slate-400" />
                                </div>
                                <div className="flex flex-wrap justify-end gap-1.5">
                                    {data.preferredDays.map((day) => (
                                        <button
                                            key={day}
                                            type="button"
                                            onClick={() => setPreferredDay(day)}
                                            className={cn(
                                                "cursor-pointer rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition",
                                                preferredDay === day
                                                    ? "border-cyan-400 bg-cyan-500/15 text-cyan-700 dark:text-cyan-300"
                                                    : "border-slate-200/80 bg-slate-50 text-slate-600 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-300"
                                            )}
                                        >
                                            {day}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div>
                                <div className="mb-2 flex items-center justify-end gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                                    <span>بازه زمانی</span>
                                    <Clock className="h-3.5 w-3.5 text-slate-400" />
                                </div>
                                <div className="flex flex-wrap justify-end gap-1.5">
                                    {data.timeSlots.map((slot) => (
                                        <button
                                            key={slot}
                                            type="button"
                                            onClick={() => setTimeSlot(slot)}
                                            className={cn(
                                                "cursor-pointer rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition",
                                                timeSlot === slot
                                                    ? "border-indigo-400 bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                                                    : "border-slate-200/80 bg-slate-50 text-slate-600 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-300"
                                            )}
                                        >
                                            {slot}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>

                        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div>
                                <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200">
                                    نام و نام خانوادگی
                                </label>
                                <div className="relative">
                                    <input
                                        type="text"
                                        required
                                        value={fullName}
                                        onChange={(e) => setFullName(e.target.value)}
                                        placeholder="مثلاً علی رضایی"
                                        className="w-full rounded-xl border border-slate-200/90 bg-white px-3.5 py-2.5 pr-9 text-xs text-slate-900 outline-none transition focus:border-cyan-400 dark:border-white/10 dark:bg-[#111834] dark:text-white"
                                    />
                                    <User className="pointer-events-none absolute top-3 right-3 h-4 w-4 text-slate-400" />
                                </div>
                            </div>

                            <div>
                                <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200">
                                    شماره موبایل
                                </label>
                                <div className="relative">
                                    <input
                                        type="tel"
                                        required
                                        dir="ltr"
                                        value={phone}
                                        onChange={(e) => setPhone(e.target.value)}
                                        placeholder="09123456789"
                                        className="w-full rounded-xl border border-slate-200/90 bg-white px-3.5 py-2.5 pr-9 text-left text-xs text-slate-900 outline-none transition focus:border-cyan-400 dark:border-white/10 dark:bg-[#111834] dark:text-white"
                                    />
                                    <Phone className="pointer-events-none absolute top-3 right-3 h-4 w-4 text-slate-400" />
                                </div>
                            </div>

                            <div>
                                <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200">
                                    ایمیل (اختیاری)
                                </label>
                                <input
                                    type="email"
                                    dir="ltr"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder="name@example.com"
                                    className="w-full rounded-xl border border-slate-200/90 bg-white px-3.5 py-2.5 text-left text-xs text-slate-900 outline-none transition focus:border-cyan-400 dark:border-white/10 dark:bg-[#111834] dark:text-white"
                                />
                            </div>

                            <div>
                                <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200">
                                    پیام‌رسان ترجیحی برای پیگیری
                                </label>
                                <select
                                    value={preferredMessenger}
                                    onChange={(e) => setPreferredMessenger(e.target.value)}
                                    className="w-full rounded-xl border border-slate-200/90 bg-white px-3.5 py-2.5 text-xs text-slate-900 outline-none transition focus:border-cyan-400 dark:border-white/10 dark:bg-[#111834] dark:text-white"
                                >
                                    {data.preferredMessengers.map((m) => (
                                        <option key={m} value={m}>
                                            {m}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <label className="mt-5 flex cursor-pointer items-center justify-end gap-2.5 text-xs text-slate-600 dark:text-slate-300">
                            <span>{data.consentText}</span>
                            <input
                                type="checkbox"
                                checked={consent}
                                onChange={(e) => setConsent(e.target.checked)}
                                className="h-4 w-4 rounded accent-cyan-500"
                            />
                        </label>

                        {formError && (
                            <div className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-bold text-rose-600 dark:text-rose-300">
                                <p>{formError}</p>
                                {errorRequestId && (
                                    <p dir="ltr" className="mt-1 font-mono text-[10px] opacity-80">
                                        Request ID: {errorRequestId}
                                    </p>
                                )}
                            </div>
                        )}


                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="group mt-5 flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400 via-sky-400 to-indigo-500 px-6 py-4 text-sm font-black text-slate-950 shadow-[0_14px_34px_rgba(56,189,248,0.34)] transition-all duration-200 hover:-translate-y-0.5 hover:brightness-105 disabled:opacity-60"
                        >
                            <span>
                                {isSubmitting ? "در حال ارسال درخواست..." : "ارسال درخواست مشاوره"}
                            </span>
                            <ArrowLeft className="h-4 w-4 stroke-[2.5] transition-transform duration-200 group-hover:-translate-x-1" />
                        </button>

                        <div className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                            <Lock className="h-3.5 w-3.5" />
                            <span>{data.privacyNote}</span>
                        </div>
                    </div>
                </form>
            </div>
        </section>
    );
}
