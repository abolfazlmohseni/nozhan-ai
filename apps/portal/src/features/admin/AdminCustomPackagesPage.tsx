import { useCallback, useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, PackagePlus, Plus, RefreshCw, SlidersHorizontal, Trash2 } from "lucide-react";
import { extractItems, portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import {
    MILESTONE_PRESETS,
    normalizeExistingMilestones,
    resolvePortalError,
    sumMilestones,
    validateMilestoneDrafts,
    type MilestoneDraft,
} from "../../shared/api/errorMessages";
import { slugifyLatin } from "../../shared/constants/billing";
import { useBusy } from "../../shared/hooks/useBusy";
import {
    Button,
    EmptyState,
    FeedbackBanner,
    Field,
    GlassCard,
    Input,
    LoadingInline,
    Modal,
    SectionHeader,
    Select,
    StatusBadge,
    Textarea,
    cn,
} from "../../shared/components/UiPrimitives";

type CustomerType = "INDIVIDUAL" | "ORGANIZATION";

function MilestoneEditor({
    rows,
    onChange,
}: {
    rows: MilestoneDraft[];
    onChange: (next: MilestoneDraft[]) => void;
}) {
    const total = sumMilestones(rows);

    return (
        <div className="space-y-3 rounded-2xl border border-[var(--border-card)] bg-zinc-50/70 p-4 dark:bg-white/[0.025]">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-black text-zinc-900 dark:text-white">
                    مراحل پرداخت (مایل‌استون‌ها)
                </p>
                <span
                    className={cn(
                        "rounded-lg px-2.5 py-1 text-xs font-black tabular-nums",
                        total === 100
                            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                            : "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                    )}
                >
                    مجموع: {total}٪ {total === 100 ? "✓" : "(باید ۱۰۰٪ باشد)"}
                </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
                {MILESTONE_PRESETS.map((preset) => (
                    <button
                        key={preset.label}
                        type="button"
                        onClick={() => onChange(preset.rows.map((r) => ({ ...r })))}
                        className="cursor-pointer rounded-lg border border-[var(--border-card)] bg-white px-2.5 py-1 text-[11px] font-bold text-zinc-700 transition hover:bg-zinc-100 dark:bg-black/40 dark:text-zinc-200 dark:hover:bg-white/10"
                    >
                        الگوی {preset.label}
                    </button>
                ))}
            </div>

            <div className="space-y-2.5">
                {rows.map((row, idx) => (
                    <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-12 sm:items-end">
                        <div className="sm:col-span-3">
                            <Field label={idx === 0 ? "کد انگلیسی" : ""}>
                                <Input
                                    value={row.code}
                                    onChange={(e) => {
                                        const next = [...rows];
                                        next[idx] = { ...row, code: e.target.value };
                                        onChange(next);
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
                                    value={row.title}
                                    onChange={(e) => {
                                        const next = [...rows];
                                        next[idx] = { ...row, title: e.target.value };
                                        onChange(next);
                                    }}
                                    placeholder="مثلاً: پیش‌پرداخت شروع پروژه"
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
                                    value={row.percentage}
                                    onChange={(e) => {
                                        const next = [...rows];
                                        next[idx] = { ...row, percentage: Number(e.target.value) };
                                        onChange(next);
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
                                aria-label="حذف مرحله"
                                disabled={rows.length <= 1}
                                onClick={() => onChange(rows.filter((_, i) => i !== idx))}
                                className="w-full"
                            >
                                <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                        </div>
                    </div>
                ))}
            </div>

            <Button
                variant="secondary"
                size="sm"
                type="button"
                onClick={() =>
                    onChange([
                        ...rows,
                        { code: `step-${rows.length + 1}`, title: "", percentage: 0 },
                    ])
                }
            >
                <Plus className="h-3.5 w-3.5" />
                افزودن مرحله
            </Button>
        </div>
    );
}

export default function AdminCustomPackagesPage() {
    const [packages, setPackages] = useState<Array<Record<string, unknown>>>([]);
    const [loading, setLoading] = useState(true);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const { isBusy, run } = useBusy();

    // Configure modal state
    const [configureTarget, setConfigureTarget] = useState<Record<string, unknown> | null>(null);
    const [cfgTitle, setCfgTitle] = useState("");
    const [cfgNotes, setCfgNotes] = useState("");
    const [cfgDiscount, setCfgDiscount] = useState("0");
    const [cfgDeliveryDays, setCfgDeliveryDays] = useState("30");
    const [cfgRevisions, setCfgRevisions] = useState("1");
    const [cfgCustomerType, setCfgCustomerType] = useState<CustomerType>("INDIVIDUAL");
    const [cfgOfficialTax, setCfgOfficialTax] = useState(false);
    const [cfgMilestones, setCfgMilestones] = useState<MilestoneDraft[]>([]);
    const [cfgError, setCfgError] = useState<string | null>(null);

    // Finalize modal state
    const [finalizeTarget, setFinalizeTarget] = useState<Record<string, unknown> | null>(null);
    const [finCustomerType, setFinCustomerType] = useState<CustomerType>("INDIVIDUAL");
    const [finContractTitle, setFinContractTitle] = useState("");
    const [finCreateInvoice, setFinCreateInvoice] = useState(false);
    const [finIssueInvoice, setFinIssueInvoice] = useState(true);
    const [finMilestones, setFinMilestones] = useState<MilestoneDraft[]>([]);
    const [finError, setFinError] = useState<string | null>(null);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const res = await portalApi<unknown>(API.admin.customPackages);
            setPackages(extractItems(res));
        } catch (err) {
            setFeedback({
                type: "error",
                text: resolvePortalError(err, "خطا در دریافت پکیج‌های سفارشی"),
            });
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    const openConfigure = (pkg: Record<string, unknown>) => {
        setConfigureTarget(pkg);
        setCfgTitle(String(pkg.title ?? ""));
        setCfgNotes(typeof pkg.notes === "string" ? pkg.notes : "");
        setCfgDiscount(String(pkg.discountAmount ?? 0));
        setCfgDeliveryDays(String(pkg.estimatedDeliveryDays ?? 30));
        setCfgRevisions(String(pkg.revisions ?? 1));
        setCfgCustomerType(pkg.customerType === "ORGANIZATION" ? "ORGANIZATION" : "INDIVIDUAL");
        setCfgOfficialTax(Boolean(pkg.requiresOfficialTaxInvoice));
        setCfgMilestones(normalizeExistingMilestones(pkg.milestones));
        setCfgError(null);
    };

    const openFinalize = (pkg: Record<string, unknown>) => {
        setFinalizeTarget(pkg);
        const title = String(pkg.title ?? "");
        setFinCustomerType(pkg.customerType === "ORGANIZATION" ? "ORGANIZATION" : "INDIVIDUAL");
        setFinContractTitle(title ? `قرارداد ${title}` : "");
        setFinCreateInvoice(false);
        setFinIssueInvoice(true);
        setFinMilestones(normalizeExistingMilestones(pkg.milestones));
        setFinError(null);
    };

    const handleConfigureSubmit = async (e: FormEvent) => {
        e.preventDefault();
        if (!configureTarget) return;
        const id = String(configureTarget.id ?? "");
        setCfgError(null);

        const msCheck = validateMilestoneDrafts(cfgMilestones);
        if (!msCheck.ok) {
            setCfgError(msCheck.error ?? "مراحل پرداخت نامعتبر است.");
            return;
        }

        const discountNum = Number(cfgDiscount || 0);
        const deliveryDaysNum = Number(cfgDeliveryDays || 0);
        const revisionsNum = Number(cfgRevisions || 0);

        if (!Number.isSafeInteger(discountNum) || discountNum < 0) {
            setCfgError("مبلغ تخفیف باید عدد صحیح غیرمنفی باشد.");
            return;
        }
        if (!Number.isSafeInteger(deliveryDaysNum) || deliveryDaysNum < 1) {
            setCfgError("مدت زمان تحویل باید عدد صحیح بزرگ‌تر از صفر باشد.");
            return;
        }
        if (!Number.isSafeInteger(revisionsNum) || revisionsNum < 0) {
            setCfgError("تعداد اصلاحیه باید عدد صحیح غیرمنفی باشد.");
            return;
        }

        await run(`configure-${id}`, async () => {
            try {
                await portalApi(API.admin.configureCustomPackage(id), {
                    method: "PATCH",
                    body: JSON.stringify({
                        title: cfgTitle.trim() || undefined,
                        notes: cfgNotes.trim(),
                        discountAmount: discountNum,
                        deliveryDays: deliveryDaysNum,
                        revisions: revisionsNum,
                        customerType: cfgCustomerType,
                        requiresOfficialTaxInvoice: cfgOfficialTax,
                        milestones: msCheck.payload,
                    }),
                });
                setConfigureTarget(null);
                setFeedback({ type: "success", text: "تنظیمات و مراحل پرداخت پکیج ذخیره شد." });
                await load();
            } catch (err) {
                setCfgError(resolvePortalError(err, "خطا در ذخیره پیکربندی پکیج"));
            }
        });
    };

    const handleFinalizeSubmit = async (e: FormEvent) => {
        e.preventDefault();
        if (!finalizeTarget) return;
        const id = String(finalizeTarget.id ?? "");
        setFinError(null);

        const msCheck = validateMilestoneDrafts(finMilestones);
        if (!msCheck.ok) {
            setFinError(msCheck.error ?? "برای نهایی‌سازی باید مراحل پرداخت با مجموع ۱۰۰٪ مشخص شوند.");
            return;
        }

        await run(`finalize-${id}`, async () => {
            try {
                const res = await portalApi<{
                    contract?: { contractNo?: string };
                    invoice?: { invoiceNo?: string } | null;
                }>(API.admin.finalizeCustomPackage(id), {
                    method: "POST",
                    body: JSON.stringify({
                        customerType: finCustomerType,
                        contractTitle: finContractTitle.trim() || undefined,
                        createInvoice: finCreateInvoice,
                        issueInvoice: finCreateInvoice ? finIssueInvoice : false,
                        milestones: msCheck.payload?.map((m, idx) => ({
                            ...m,
                            code: slugifyLatin(m.code) || `step-${idx + 1}`,
                        })),
                    }),
                });
                setFinalizeTarget(null);
                const contractNo = res?.contract?.contractNo;
                const invoiceNo = res?.invoice?.invoiceNo;
                const parts = ["پکیج سفارشی با موفقیت نهایی شد و قرارداد صادر گردید."];
                if (contractNo) parts.push(`شماره قرارداد: ${contractNo}`);
                if (invoiceNo) parts.push(`شماره فاکتور: ${invoiceNo}`);
                setFeedback({ type: "success", text: parts.join(" — ") });
                await load();
            } catch (err) {
                setFinError(resolvePortalError(err, "خطا در نهایی‌سازی پکیج سفارشی"));
            }
        });
    };

    return (
        <div className="space-y-6">
            <SectionHeader
                title="پکیج‌های سفارشی مشتریان"
                subtitle="بررسی، پیکربندی تخفیف و مراحل پرداخت (۱۰۰٪)، و نهایی‌سازی پکیج‌های اختصاصی جهت صدور قرارداد."
                actions={
                    <Button
                        variant="secondary"
                        size="sm"
                        loading={isBusy("refresh")}
                        onClick={() => void run("refresh", load)}
                    >
                        <RefreshCw className="h-4 w-4" />
                        بروزرسانی
                    </Button>
                }
            />
            {feedback && (
                <FeedbackBanner
                    type={feedback.type}
                    message={feedback.text}
                    onDismiss={() => setFeedback(null)}
                />
            )}
            <GlassCard>
                <h2 className="mb-4 flex items-center gap-2 text-base font-black text-zinc-900 dark:text-white">
                    <PackagePlus className="h-5 w-5 text-zinc-700 dark:text-zinc-200" />
                    فهرست پکیج‌ها ({packages.length})
                </h2>
                {loading ? (
                    <LoadingInline />
                ) : packages.length === 0 ? (
                    <EmptyState title="پکیج سفارشی ثبت نشده است" />
                ) : (
                    <div className="space-y-3">
                        {packages.map((p) => {
                            const id = String(p.id ?? "");
                            const status = String(p.status ?? "DRAFT");
                            const isFinalized = status === "CONTRACT_CREATED" || Boolean(p.contractId);
                            const isCancelled = status === "CANCELLED";
                            const canAct = !isFinalized && !isCancelled;
                            const milestones = Array.isArray(p.milestones)
                                ? (p.milestones as Array<Record<string, unknown>>)
                                : [];
                            const msSum = milestones.reduce(
                                (sum, m) => sum + (Number(m.percentage) || 0),
                                0
                            );

                            return (
                                <div
                                    key={id}
                                    className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border-card)] bg-zinc-50/80 p-4 dark:bg-white/[0.025]"
                                >
                                    <div className="min-w-0 space-y-1.5">
                                        <p className="text-sm font-black text-zinc-900 dark:text-white">
                                            {String(p.title ?? p.name ?? id)}
                                        </p>
                                        <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400">
                                            <StatusBadge status={status} />
                                            {p.totalAmount !== undefined && (
                                                <span className="font-bold text-zinc-700 tabular-nums dark:text-zinc-200">
                                                    {Number(p.totalAmount).toLocaleString("fa-IR")} ریال
                                                </span>
                                            )}
                                            {Boolean(p.customerName || p.customerPhone) && (
                                                <span>
                                                    مشتری:{" "}
                                                    {[p.customerName, p.customerPhone]
                                                        .filter(Boolean)
                                                        .join(" — ")}
                                                </span>
                                            )}
                                            <span>
                                                مراحل پرداخت:{" "}
                                                {milestones.length > 0
                                                    ? `${milestones.length} مرحله (مجموع ${msSum}٪)`
                                                    : "تعریف نشده"}
                                            </span>
                                            {p.estimatedDeliveryDays !== undefined && p.estimatedDeliveryDays !== null && (
                                                <span>تحویل: {String(p.estimatedDeliveryDays)} روز</span>
                                            )}
                                        </div>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2">
                                        {canAct ? (
                                            <>
                                                <Button
                                                    variant="secondary"
                                                    size="sm"
                                                    onClick={() => openConfigure(p)}
                                                >
                                                    <SlidersHorizontal className="h-3.5 w-3.5" />
                                                    پیکربندی
                                                </Button>
                                                <Button
                                                    size="sm"
                                                    onClick={() => openFinalize(p)}
                                                >
                                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                                    نهایی‌سازی
                                                </Button>
                                            </>
                                        ) : isFinalized ? (
                                            <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                                                قرارداد صادر شده
                                            </span>
                                        ) : (
                                            <span className="text-xs font-bold text-zinc-500">
                                                لغو شده
                                            </span>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </GlassCard>

            {/* Configure Modal */}
            <Modal
                open={Boolean(configureTarget)}
                onClose={() => setConfigureTarget(null)}
                title="پیکربندی پکیج سفارشی"
                maxWidth="max-w-2xl"
            >
                <form onSubmit={handleConfigureSubmit} className="space-y-4">
                    {cfgError && (
                        <FeedbackBanner type="error" message={cfgError} onDismiss={() => setCfgError(null)} />
                    )}
                    <Field label="عنوان پکیج">
                        <Input value={cfgTitle} onChange={(e) => setCfgTitle(e.target.value)} required />
                    </Field>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <Field label="مبلغ تخفیف (ریال)">
                            <Input
                                type="number"
                                min={0}
                                value={cfgDiscount}
                                onChange={(e) => setCfgDiscount(e.target.value)}
                                dir="ltr"
                            />
                        </Field>
                        <Field label="زمان تحویل (روز)">
                            <Input
                                type="number"
                                min={1}
                                value={cfgDeliveryDays}
                                onChange={(e) => setCfgDeliveryDays(e.target.value)}
                                dir="ltr"
                                required
                            />
                        </Field>
                        <Field label="تعداد اصلاحیه مجاز">
                            <Input
                                type="number"
                                min={0}
                                value={cfgRevisions}
                                onChange={(e) => setCfgRevisions(e.target.value)}
                                dir="ltr"
                                required
                            />
                        </Field>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <Field label="نوع مشتری">
                            <Select
                                value={cfgCustomerType}
                                onChange={(e) => setCfgCustomerType(e.target.value as CustomerType)}
                            >
                                <option value="INDIVIDUAL">حقیقی (شخص)</option>
                                <option value="ORGANIZATION">حقوقی (شرکت/سازمان)</option>
                            </Select>
                        </Field>
                        <label className="flex cursor-pointer items-center gap-2 self-end pb-2.5 text-xs font-bold text-zinc-700 dark:text-zinc-200">
                            <input
                                type="checkbox"
                                checked={cfgOfficialTax}
                                onChange={(e) => setCfgOfficialTax(e.target.checked)}
                                className="h-4 w-4 accent-zinc-900 dark:accent-white"
                            />
                            نیاز به فاکتور رسمی و محاسبه مالیات
                        </label>
                    </div>
                    <Field label="یادداشت مدیر (اختیاری)">
                        <Textarea value={cfgNotes} onChange={(e) => setCfgNotes(e.target.value)} />
                    </Field>

                    <MilestoneEditor rows={cfgMilestones} onChange={setCfgMilestones} />

                    <div className="flex justify-end gap-2 pt-2">
                        <Button variant="secondary" type="button" onClick={() => setConfigureTarget(null)}>
                            انصراف
                        </Button>
                        <Button
                            type="submit"
                            loading={Boolean(
                                configureTarget && isBusy(`configure-${String(configureTarget.id)}`)
                            )}
                        >
                            ذخیره پیکربندی
                        </Button>
                    </div>
                </form>
            </Modal>

            {/* Finalize Modal */}
            <Modal
                open={Boolean(finalizeTarget)}
                onClose={() => setFinalizeTarget(null)}
                title="نهایی‌سازی پکیج و صدور قرارداد"
                maxWidth="max-w-2xl"
            >
                <form onSubmit={handleFinalizeSubmit} className="space-y-4">
                    {finError && (
                        <FeedbackBanner type="error" message={finError} onDismiss={() => setFinError(null)} />
                    )}
                    <p className="rounded-xl border border-[var(--border-card)] bg-zinc-50/70 px-3.5 py-2.5 text-xs leading-6 text-zinc-600 dark:bg-white/[0.03] dark:text-zinc-300">
                        برای نهایی‌سازی و ایجاد قرارداد رسمی، تعریف مراحل پرداخت (مایل‌استون‌ها) با مجموع دقیقاً ۱۰۰٪ الزامی است.
                    </p>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <Field label="عنوان قرارداد">
                            <Input
                                value={finContractTitle}
                                onChange={(e) => setFinContractTitle(e.target.value)}
                                placeholder="مثلاً: قرارداد طراحی سایت اختصاصی"
                            />
                        </Field>
                        <Field label="نوع مشتری">
                            <Select
                                value={finCustomerType}
                                onChange={(e) => setFinCustomerType(e.target.value as CustomerType)}
                            >
                                <option value="INDIVIDUAL">حقیقی (شخص)</option>
                                <option value="ORGANIZATION">حقوقی (شرکت/سازمان)</option>
                            </Select>
                        </Field>
                    </div>

                    <div className="flex flex-wrap gap-5">
                        <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-zinc-700 dark:text-zinc-200">
                            <input
                                type="checkbox"
                                checked={finCreateInvoice}
                                onChange={(e) => setFinCreateInvoice(e.target.checked)}
                                className="h-4 w-4 accent-zinc-900 dark:accent-white"
                            />
                            صدور همزمان پیش‌فاکتور/فاکتور
                        </label>
                        {finCreateInvoice && (
                            <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-zinc-700 dark:text-zinc-200">
                                <input
                                    type="checkbox"
                                    checked={finIssueInvoice}
                                    onChange={(e) => setFinIssueInvoice(e.target.checked)}
                                    className="h-4 w-4 accent-zinc-900 dark:accent-white"
                                />
                                انتشار فوری فاکتور برای مشتری
                            </label>
                        )}
                    </div>

                    <MilestoneEditor rows={finMilestones} onChange={setFinMilestones} />

                    <div className="flex justify-end gap-2 pt-2">
                        <Button variant="secondary" type="button" onClick={() => setFinalizeTarget(null)}>
                            انصراف
                        </Button>
                        <Button
                            type="submit"
                            loading={Boolean(
                                finalizeTarget && isBusy(`finalize-${String(finalizeTarget.id)}`)
                            )}
                        >
                            <CheckCircle2 className="h-4 w-4" />
                            نهایی‌سازی و صدور قرارداد
                        </Button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
