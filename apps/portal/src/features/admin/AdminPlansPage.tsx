import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Layers, Plus, PlusCircle, RefreshCw, Trash2 } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { extractItems, portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { resolvePortalError } from "../../shared/api/errorMessages";
import { useBusy } from "../../shared/hooks/useBusy";
import {
    BILLING_PERIOD_OPTIONS,
    formatBillingPeriod,
    slugifyLatin,
} from "../../shared/constants/billing";
import { ServiceSelect } from "../../shared/components/Pickers";
import {
    Button,
    EmptyState,
    FeedbackBanner,
    Field,
    GlassCard,
    Input,
    LoadingInline,
    SectionHeader,
    Select,
    StatusBadge,
    Textarea,
    cn,
} from "../../shared/components/UiPrimitives";

interface MilestoneRow {
    code: string;
    title: string;
    percentage: number;
}

export default function AdminPlansPage() {
    const [params] = useSearchParams();
    const [serviceId, setServiceId] = useState(params.get("serviceId") ?? "");
    const [categories, setCategories] = useState<Array<Record<string, unknown>>>([]);
    const [plans, setPlans] = useState<Array<Record<string, unknown>>>([]);
    const [loading, setLoading] = useState(false);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const { isBusy, run } = useBusy();

    // Visual Create Plan form fields (NO raw JSON!)
    const [name, setName] = useState("");
    const [slug, setSlug] = useState("");
    const [categoryId, setCategoryId] = useState("");
    const [description, setDescription] = useState("");
    const [billingType, setBillingType] = useState<"FIXED" | "FROM" | "CUSTOM">("FIXED");
    const [price, setPrice] = useState("50000000");
    const [currency, setCurrency] = useState("IRR");
    const [isRecurring, setIsRecurring] = useState(false);
    const [billingPeriod, setBillingPeriod] = useState("");
    const [customIntervalValue, setCustomIntervalValue] = useState("30");
    const [deliveryDays, setDeliveryDays] = useState("30");
    const [revisions, setRevisions] = useState("3");
    const [supportDurationMonths, setSupportDurationMonths] = useState("3");
    const [monthlyTicketLimit, setMonthlyTicketLimit] = useState("");
    const [isPublished, setIsPublished] = useState(true);
    const [isFeatured, setIsFeatured] = useState(false);

    // Features visual builder
    const [featureInput, setFeatureInput] = useState("");
    const [features, setFeatures] = useState<string[]>([]);

    // Milestones visual builder (optional on create, must sum to 100%)
    const [useMilestones, setUseMilestones] = useState(false);
    const [milestones, setMilestones] = useState<MilestoneRow[]>([
        { code: "deposit", title: "پیش‌پرداخت شروع پروژه", percentage: 50 },
        { code: "final", title: "تسویه نهایی تحویل", percentage: 50 },
    ]);

    const milestoneSum = milestones.reduce((acc, m) => acc + (Number(m.percentage) || 0), 0);

    const loadServiceData = useCallback(async (sid: string) => {
        if (!sid) {
            setPlans([]);
            setCategories([]);
            return;
        }
        setLoading(true);
        try {
            const [sRes, cRes] = await Promise.allSettled([
                portalApi<unknown>(API.admin.services),
                portalApi<unknown>(API.admin.serviceCategories(sid)),
            ]);
            if (sRes.status === "fulfilled") {
                const services = extractItems(sRes.value);
                const target = services.find((s) => String(s.id ?? "") === sid);
                setPlans(Array.isArray(target?.plans) ? (target.plans as Array<Record<string, unknown>>) : []);
            }
            if (cRes.status === "fulfilled") {
                setCategories(extractItems(cRes.value));
            }
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadServiceData(serviceId);
    }, [serviceId, loadServiceData]);

    const addFeature = () => {
        const clean = featureInput.trim();
        if (!clean || features.includes(clean)) return;
        setFeatures([...features, clean]);
        setFeatureInput("");
    };

    const addMilestoneRow = () => {
        setMilestones([...milestones, { code: `step-${milestones.length + 1}`, title: "", percentage: 0 }]);
    };

    const handleCreatePlan = async (e: FormEvent) => {
        e.preventDefault();
        if (!serviceId) {
            setFeedback({ type: "error", text: "لطفاً ابتدا یک خدمت را از منوی بالا انتخاب کنید." });
            return;
        }
        const cleanSlug = slugifyLatin(slug || name);
        if (!cleanSlug) {
            setFeedback({ type: "error", text: "نامک انگلیسی (Slug) الزامی است و فقط می‌تواند شامل حروف کوچک انگلیسی، عدد و خط تیره باشد." });
            return;
        }
        if (billingType !== "CUSTOM" && (!price || Number(price) < 0 || !Number.isSafeInteger(Number(price)))) {
            setFeedback({ type: "error", text: "برای پلن‌های با قیمت ثابت یا شروع از قیمت، مبلغ باید عدد صحیح غیرمنفی باشد." });
            return;
        }
        const isCustomInterval = billingPeriod === "CUSTOM_DAYS" || billingPeriod === "CUSTOM_MONTHS";
        if (isRecurring && !billingPeriod) {
            setFeedback({ type: "error", text: "برای پلن دوره‌ای، انتخاب دوره پرداخت الزامی است." });
            return;
        }
        if (isCustomInterval && (!Number.isSafeInteger(Number(customIntervalValue)) || Number(customIntervalValue) < 1)) {
            setFeedback({ type: "error", text: "مقدار بازه سفارشی باید عدد صحیح بزرگ‌تر از صفر باشد." });
            return;
        }
        if (useMilestones && milestoneSum !== 100) {
            setFeedback({ type: "error", text: `مجموع درصد مراحل پرداخت باید دقیقاً ۱۰۰٪ باشد (مجموع فعلی: ${milestoneSum}٪).` });
            return;
        }

        setFeedback(null);
        await run("create-plan", async () => {
            try {
                const payload: Record<string, unknown> = {
                    name: name.trim(),
                    slug: cleanSlug,
                    billingType,
                    currency: currency.trim().toUpperCase(),
                    isRecurring,
                    isPublished,
                    isFeatured,
                };
                if (categoryId) payload.categoryId = categoryId;
                if (description.trim()) payload.description = description.trim();
                if (billingType !== "CUSTOM") payload.price = Number(price);
                else if (price.trim()) payload.price = Number(price);
                if (isRecurring && billingPeriod) {
                    payload.billingPeriod = billingPeriod;
                    if (isCustomInterval) {
                        payload.customIntervalValue = Number(customIntervalValue);
                    }
                } else {
                    payload.billingPeriod = null;
                    payload.customIntervalValue = null;
                }
                if (deliveryDays.trim() !== "") payload.deliveryDays = Number(deliveryDays);
                if (revisions.trim() !== "") payload.revisions = Number(revisions);
                if (supportDurationMonths.trim() !== "") payload.supportDurationMonths = Number(supportDurationMonths);
                if (monthlyTicketLimit.trim() !== "") payload.monthlyTicketLimit = Number(monthlyTicketLimit);
                if (features.length > 0) payload.features = features;
                if (useMilestones) {
                    payload.milestones = milestones.map((m, idx) => ({
                        code: slugifyLatin(m.code) || `step-${idx + 1}`,
                        title: m.title.trim(),
                        percentage: Number(m.percentage),
                        sortOrder: idx + 1,
                    }));
                }

                await portalApi(API.admin.servicePlans(serviceId), {
                    method: "POST",
                    body: JSON.stringify(payload),
                });
                setName("");
                setSlug("");
                setDescription("");
                setFeatures([]);
                setFeedback({ type: "success", text: "پلن جدید با موفقیت ایجاد شد." });
                await loadServiceData(serviceId);
            } catch (err) {
                setFeedback({ type: "error", text: resolvePortalError(err, "خطا در ایجاد پلن") });
            }
        });
    };

    const handleDeletePlan = async (planId: string) => {
        if (!serviceId) return;
        await run(`del-plan-${planId}`, async () => {
            try {
                await portalApi(API.admin.servicePlan(serviceId, planId), { method: "DELETE" });
                setFeedback({ type: "success", text: "پلن حذف شد." });
                await loadServiceData(serviceId);
            } catch (err) {
                setFeedback({ type: "error", text: resolvePortalError(err, "خطا در حذف پلن") });
            }
        });
    };

    return (
        <div className="space-y-6">
            <SectionHeader
                title="پلن‌ها و مایل‌استون‌های پرداخت"
                subtitle="ایجاد پلن با فرم بصری استاندارد، پشتیبانی کامل از دوره‌های پرداخت منعطف و مراحل پرداخت ۱۰۰ درصدی."
                actions={
                    <Button
                        variant="secondary"
                        size="sm"
                        disabled={!serviceId}
                        loading={isBusy("refresh")}
                        onClick={() => void run("refresh", () => loadServiceData(serviceId))}
                    >
                        <RefreshCw className="h-4 w-4" />
                        بروزرسانی
                    </Button>
                }
            />

            {feedback && (
                <FeedbackBanner type={feedback.type} message={feedback.text} onDismiss={() => setFeedback(null)} />
            )}

            <GlassCard>
                <Field label="انتخاب خدمت برای مدیریت پلن‌ها">
                    <ServiceSelect value={serviceId} onChange={setServiceId} />
                </Field>
            </GlassCard>

            <GlassCard>
                <h2 className="mb-5 flex items-center gap-2 text-base font-black text-slate-900 dark:text-white">
                    <PlusCircle className="h-5 w-5 text-[#08738C] dark:text-cyan-400" />
                    ایجاد پلن جدید
                </h2>
                <form onSubmit={handleCreatePlan} className="space-y-6">
                    {/* Basic Info */}
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                        <Field label="نام پلن">
                            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="مثلاً: پلن رشد سئو" required />
                        </Field>
                        <Field label="نامک انگلیسی (Slug)" hint="الزامی — فقط حروف کوچک انگلیسی، عدد و خط تیره">
                            <Input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="seo-growth" dir="ltr" required />
                        </Field>
                        <Field label="دسته‌بندی (اختیاری)">
                            <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                                <option value="">بدون دسته‌بندی</option>
                                {categories.map((c) => (
                                    <option key={String(c.id)} value={String(c.id)}>
                                        {String(c.title ?? c.name ?? c.slug ?? c.id)}
                                    </option>
                                ))}
                            </Select>
                        </Field>
                    </div>

                    <Field label="توضیحات پلن (اختیاری)">
                        <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="توضیح مختصر درباره این پلن و مخاطب آن..." />
                    </Field>

                    {/* Pricing & Flexible Billing Period */}
                    <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-white/10 dark:bg-white/[0.03]">
                        <p className="text-xs font-black text-slate-800 dark:text-slate-100">قیمت‌گذاری و دوره پرداخت</p>
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                            <Field label="نوع قیمت‌گذاری">
                                <Select value={billingType} onChange={(e) => setBillingType(e.target.value as "FIXED" | "FROM" | "CUSTOM")}>
                                    <option value="FIXED">قیمت ثابت (FIXED)</option>
                                    <option value="FROM">شروع قیمت از (FROM)</option>
                                    <option value="CUSTOM">توافقی / استعلامی (CUSTOM)</option>
                                </Select>
                            </Field>
                            <Field label={billingType === "CUSTOM" ? "قیمت پایه (اختیاری)" : "مبلغ پلن"}>
                                <Input
                                    type="number"
                                    min={0}
                                    value={price}
                                    onChange={(e) => setPrice(e.target.value)}
                                    dir="ltr"
                                    required={billingType !== "CUSTOM"}
                                />
                            </Field>
                            <Field label="واحد پول (۳ تا ۱۰ حرف بزرگ انگلیسی)">
                                <Select value={currency} onChange={(e) => setCurrency(e.target.value)}>
                                    <option value="IRR">IRR (ریال)</option>
                                    <option value="TOMAN">TOMAN (تومان)</option>
                                    <option value="USD">USD (دلار)</option>
                                    <option value="EUR">EUR (یورو)</option>
                                </Select>
                            </Field>
                        </div>

                        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                            <label className="flex cursor-pointer items-center gap-2 self-end pb-2.5 text-sm font-bold text-slate-800 dark:text-slate-100">
                                <input
                                    type="checkbox"
                                    checked={isRecurring}
                                    onChange={(e) => {
                                        setIsRecurring(e.target.checked);
                                        if (e.target.checked && !billingPeriod) setBillingPeriod("MONTHLY");
                                    }}
                                    className="h-4 w-4 accent-[#08738C]"
                                />
                                پرداخت دوره‌ای (اشتراکی)
                            </label>
                            {isRecurring && (
                                <Field label="دوره صورتحساب">
                                    <Select value={billingPeriod} onChange={(e) => setBillingPeriod(e.target.value)}>
                                        <option value="">انتخاب دوره...</option>
                                        {BILLING_PERIOD_OPTIONS.map((o) => (
                                            <option key={o.value} value={o.value}>{o.label}</option>
                                        ))}
                                    </Select>
                                </Field>
                            )}
                            {isRecurring && (billingPeriod === "CUSTOM_DAYS" || billingPeriod === "CUSTOM_MONTHS") && (
                                <Field label={billingPeriod === "CUSTOM_DAYS" ? "تعداد روز بازه سفارشی" : "تعداد ماه بازه سفارشی"}>
                                    <Input
                                        type="number"
                                        min={1}
                                        max={billingPeriod === "CUSTOM_DAYS" ? 365 : 60}
                                        value={customIntervalValue}
                                        onChange={(e) => setCustomIntervalValue(e.target.value)}
                                        dir="ltr"
                                        required
                                    />
                                </Field>
                            )}
                        </div>
                    </div>

                    {/* Delivery & Support Quotas */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        <Field label="زمان تحویل (روز)">
                            <Input type="number" min={0} value={deliveryDays} onChange={(e) => setDeliveryDays(e.target.value)} dir="ltr" />
                        </Field>
                        <Field label="تعداد اصلاحیه مجاز">
                            <Input type="number" min={0} value={revisions} onChange={(e) => setRevisions(e.target.value)} dir="ltr" />
                        </Field>
                        <Field label="مدت پشتیبانی (ماه)">
                            <Input type="number" min={0} max={120} value={supportDurationMonths} onChange={(e) => setSupportDurationMonths(e.target.value)} dir="ltr" />
                        </Field>
                        <Field label="سقف تیکت ماهانه (اختیاری)">
                            <Input type="number" min={1} value={monthlyTicketLimit} onChange={(e) => setMonthlyTicketLimit(e.target.value)} dir="ltr" placeholder="نامحدود" />
                        </Field>
                    </div>

                    {/* Features Builder */}
                    <div className="space-y-3">
                        <p className="text-xs font-black text-slate-800 dark:text-slate-100">امکانات و ویژگی‌های پلن</p>
                        <div className="flex gap-2">
                            <Input
                                value={featureInput}
                                onChange={(e) => setFeatureInput(e.target.value)}
                                placeholder="مثلاً: گزارش ماهانه اختصاصی"
                                onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                        e.preventDefault();
                                        addFeature();
                                    }
                                }}
                            />
                            <Button variant="secondary" type="button" onClick={addFeature}>
                                <Plus className="h-4 w-4" />
                                افزودن
                            </Button>
                        </div>
                        {features.length > 0 && (
                            <div className="flex flex-wrap gap-2">
                                {features.map((f, idx) => (
                                    <span
                                        key={`${f}-${idx}`}
                                        className="inline-flex items-center gap-2 rounded-full border border-cyan-300/60 bg-cyan-500/10 px-3 py-1 text-xs font-bold text-[#08738C] dark:border-cyan-400/30 dark:text-cyan-300"
                                    >
                                        {f}
                                        <button
                                            type="button"
                                            onClick={() => setFeatures(features.filter((_, i) => i !== idx))}
                                            className="cursor-pointer opacity-70 hover:opacity-100"
                                            aria-label="حذف ویژگی"
                                        >
                                            ×
                                        </button>
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Visual Milestone Builder */}
                    <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-white/10 dark:bg-white/[0.03]">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="flex cursor-pointer items-center gap-2 text-sm font-bold text-slate-800 dark:text-slate-100">
                                <input
                                    type="checkbox"
                                    checked={useMilestones}
                                    onChange={(e) => setUseMilestones(e.target.checked)}
                                    className="h-4 w-4 accent-[#08738C]"
                                />
                                تعریف مراحل پرداخت (مایل‌استون‌ها)
                            </label>
                            {useMilestones && (
                                <span
                                    className={cn(
                                        "rounded-full px-3 py-1 text-xs font-black",
                                        milestoneSum === 100
                                            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                            : "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                                    )}
                                >
                                    مجموع درصد: {milestoneSum}٪ (باید ۱۰۰٪ باشد)
                                </span>
                            )}
                        </div>

                        {useMilestones && (
                            <div className="space-y-3 pt-2">
                                {milestones.map((m, idx) => (
                                    <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-12 sm:items-end">
                                        <div className="sm:col-span-3">
                                            <Field label={idx === 0 ? "کد انگلیسی مرحله" : ""}>
                                                <Input
                                                    value={m.code}
                                                    onChange={(e) => {
                                                        const next = [...milestones];
                                                        next[idx] = { ...m, code: e.target.value };
                                                        setMilestones(next);
                                                    }}
                                                    placeholder="deposit"
                                                    dir="ltr"
                                                    required
                                                />
                                            </Field>
                                        </div>
                                        <div className="sm:col-span-6">
                                            <Field label={idx === 0 ? "عنوان مرحله" : ""}>
                                                <Input
                                                    value={m.title}
                                                    onChange={(e) => {
                                                        const next = [...milestones];
                                                        next[idx] = { ...m, title: e.target.value };
                                                        setMilestones(next);
                                                    }}
                                                    placeholder="مثلاً: پیش‌پرداخت"
                                                    required
                                                />
                                            </Field>
                                        </div>
                                        <div className="sm:col-span-2">
                                            <Field label={idx === 0 ? "درصد" : ""}>
                                                <Input
                                                    type="number"
                                                    min={1}
                                                    max={100}
                                                    value={m.percentage}
                                                    onChange={(e) => {
                                                        const next = [...milestones];
                                                        next[idx] = { ...m, percentage: Number(e.target.value) };
                                                        setMilestones(next);
                                                    }}
                                                    dir="ltr"
                                                    required
                                                />
                                            </Field>
                                        </div>
                                        <div className="sm:col-span-1">
                                            <Button
                                                variant="danger"
                                                size="sm"
                                                type="button"
                                                disabled={milestones.length <= 1}
                                                onClick={() => setMilestones(milestones.filter((_, i) => i !== idx))}
                                                className="w-full"
                                            >
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </Button>
                                        </div>
                                    </div>
                                ))}
                                <Button variant="secondary" size="sm" type="button" onClick={addMilestoneRow}>
                                    <Plus className="h-3.5 w-3.5" />
                                    افزودن مرحله جدید
                                </Button>
                            </div>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200/70 pt-4 dark:border-white/10">
                        <div className="flex flex-wrap gap-5">
                            <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                                <input type="checkbox" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} className="h-4 w-4 accent-[#08738C]" />
                                انتشار فوری پلن
                            </label>
                            <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                                <input type="checkbox" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)} className="h-4 w-4 accent-[#08738C]" />
                                نمایش به‌عنوان پلن پیشنهادی
                            </label>
                        </div>
                        <Button type="submit" disabled={!serviceId} loading={isBusy("create-plan")}>
                            <PlusCircle className="h-4 w-4" />
                            ایجاد پلن
                        </Button>
                    </div>
                </form>
            </GlassCard>

            <GlassCard>
                <h2 className="mb-4 flex items-center gap-2 text-base font-black text-slate-900 dark:text-white">
                    <Layers className="h-5 w-5 text-[#08738C] dark:text-cyan-400" />
                    پلن‌های ثبت‌شده ({plans.length})
                </h2>
                {!serviceId ? (
                    <EmptyState title="ابتدا خدمت را انتخاب کنید" />
                ) : loading ? (
                    <LoadingInline />
                ) : plans.length === 0 ? (
                    <EmptyState title="هنوز پلنی برای این خدمت ایجاد نشده است" />
                ) : (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        {plans.map((p) => {
                            const pid = String(p.id ?? "");
                            return (
                                <div key={pid} className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/70 bg-white/60 p-4 dark:border-white/10 dark:bg-white/[0.03]">
                                    <div>
                                        <div className="flex items-start justify-between gap-2">
                                            <div>
                                                <p className="text-sm font-black text-slate-900 dark:text-white">{String(p.name ?? p.slug ?? pid)}</p>
                                                <p className="text-xs text-slate-500" dir="ltr">{String(p.slug ?? "")}</p>
                                            </div>
                                            <StatusBadge status={p.isPublished ? "PUBLISHED" : "DRAFT"} />
                                        </div>
                                        <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-600 dark:text-slate-300">
                                            <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-bold dark:bg-white/10">
                                                {p.price !== null && p.price !== undefined
                                                    ? `${Number(p.price).toLocaleString("fa-IR")} ${String(p.currency ?? "IRR")}`
                                                    : "توافقی"}
                                            </span>
                                            <span className="rounded-lg bg-cyan-500/10 px-2.5 py-1 font-bold text-[#08738C] dark:text-cyan-300">
                                                {p.isRecurring
                                                    ? formatBillingPeriod(String(p.billingPeriod ?? ""), Number(p.customIntervalValue) || null)
                                                    : "پرداخت یک‌باره"}
                                            </span>
                                        </div>
                                    </div>
                                    <div className="flex justify-end">
                                        <Button
                                            variant="danger"
                                            size="sm"
                                            loading={isBusy(`del-plan-${pid}`)}
                                            onClick={() => void handleDeletePlan(pid)}
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                            حذف پلن
                                        </Button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </GlassCard>
        </div>
    );
}
