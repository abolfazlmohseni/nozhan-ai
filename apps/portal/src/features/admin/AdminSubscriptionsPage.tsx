import { useCallback, useEffect, useState, type FormEvent } from "react";
import { CalendarClock, Pause, Play, PlusCircle, RefreshCw } from "lucide-react";
import { extractItems, portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { resolvePortalError } from "../../shared/api/errorMessages";
import { useAuth } from "../../shared/auth/authContext";
import { useBusy } from "../../shared/hooks/useBusy";
import { BILLING_PERIOD_OPTIONS, formatBillingPeriod } from "../../shared/constants/billing";
import { CompanySelect, PlanSelect, ProjectSelect, useKnownCompanies } from "../../shared/components/Pickers";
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
} from "../../shared/components/UiPrimitives";

export default function AdminSubscriptionsPage() {
    const { activeCompanyId } = useAuth();
    const knownCompanies = useKnownCompanies();
    const [subscriptions, setSubscriptions] = useState<Array<Record<string, unknown>>>([]);
    const [loading, setLoading] = useState(false);
    const [feedback, setFeedback] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);
    const { isBusy, run } = useBusy();

    const [companyId, setCompanyId] = useState(activeCompanyId || knownCompanies[0]?.id || "");
    const [projectId, setProjectId] = useState("");
    const [servicePlanId, setServicePlanId] = useState("");
    const [title, setTitle] = useState("");
    const [billingPeriod, setBillingPeriod] = useState("MONTHLY");
    const [customIntervalValue, setCustomIntervalValue] = useState("30");
    const [price, setPrice] = useState("0");
    const [graceDays, setGraceDays] = useState("7");
    const [startsAt, setStartsAt] = useState("");
    const [autoSuspendExempt, setAutoSuspendExempt] = useState(false);

    const isCustom = billingPeriod === "CUSTOM_DAYS" || billingPeriod === "CUSTOM_MONTHS";

    // Backend provides GET /companies/:companyId/subscriptions (no global GET /admin/billing/subscriptions).
    const load = useCallback(async (cid: string) => {
        if (!cid) {
            setSubscriptions([]);
            return;
        }
        setLoading(true);
        try {
            const res = await portalApi<unknown>(API.companies.subscriptions(cid));
            setSubscriptions(extractItems(res));
        } catch (err) {
            setSubscriptions([]);
            setFeedback({
                type: "error",
                text: resolvePortalError(err, "خطا در دریافت اشتراک‌های این شرکت"),
            });
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load(companyId);
    }, [companyId, load]);

    const handleCreate = async (e: FormEvent) => {
        e.preventDefault();
        if (!companyId) return;
        setFeedback(null);
        await run("create-sub", async () => {
            try {
                const payload: Record<string, unknown> = {
                    companyId,
                    title: title.trim(),
                    billingPeriod,
                    price: Number(price || 0),
                    currency: "IRR",
                    graceDays: Number(graceDays || 7),
                };
                if (projectId) payload.projectId = projectId;
                if (servicePlanId) payload.servicePlanId = servicePlanId;
                if (isCustom) payload.customIntervalValue = Number(customIntervalValue);
                if (startsAt) payload.startsAt = new Date(`${startsAt}T00:00:00.000Z`).toISOString();
                if (autoSuspendExempt) payload.autoSuspendExempt = true;

                const created = await portalApi<Record<string, unknown>>(API.admin.subscriptions, {
                    method: "POST",
                    body: JSON.stringify(payload),
                });
                if (created && created.id) {
                    setSubscriptions((prev) => [created, ...prev.filter((x) => x.id !== created.id)]);
                }
                setTitle("");
                setStartsAt("");
                setAutoSuspendExempt(false);
                setFeedback({ type: "success", text: "اشتراک دوره‌ای جدید ایجاد شد." });
                await load(companyId);
            } catch (err) {
                setFeedback({ type: "error", text: resolvePortalError(err, "خطا در ایجاد اشتراک") });
            }
        });
    };

    const action = async (id: string, kind: "renew" | "suspend" | "unsuspend") => {
        await run(`${kind}-${id}`, async () => {
            try {
                const url =
                    kind === "renew"
                        ? API.admin.renewSubscription(id)
                        : kind === "suspend"
                          ? API.admin.suspendSubscription(id)
                          : API.admin.unsuspendSubscription(id);
                await portalApi(url, { method: "POST", body: JSON.stringify({}) });
                setFeedback({
                    type: "success",
                    text:
                        kind === "renew"
                            ? "اشتراک تمدید شد."
                            : kind === "suspend"
                              ? "اشتراک تعلیق شد."
                              : "اشتراک دوباره فعال شد.",
                });
                await load(companyId);
            } catch (err) {
                setFeedback({ type: "error", text: resolvePortalError(err, "خطا در عملیات اشتراک") });
            }
        });
    };

    return (
        <div className="space-y-6">
            <SectionHeader
                title="اشتراک‌های دوره‌ای"
                subtitle="ایجاد و مدیریت اشتراک‌های هفتگی، ماهانه، فصلی، سالانه و سفارشی برای هر شرکت."
                actions={
                    <Button
                        variant="secondary"
                        size="sm"
                        disabled={!companyId}
                        loading={isBusy("refresh")}
                        onClick={() => void run("refresh", () => load(companyId))}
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
                <h2 className="mb-4 flex items-center gap-2 text-base font-black text-zinc-900 dark:text-white">
                    <PlusCircle className="h-5 w-5 text-zinc-700 dark:text-zinc-200" />
                    ثبت اشتراک جدید
                </h2>
                <form onSubmit={handleCreate} className="space-y-4">
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                        <Field label="شرکت (لیست اشتراک‌های این شرکت نمایش داده می‌شود)">
                            <CompanySelect
                                value={companyId}
                                onChange={(v) => {
                                    setCompanyId(v);
                                    setProjectId("");
                                }}
                                required
                            />
                        </Field>
                        <Field label="پروژه (اختیاری)">
                            <ProjectSelect value={projectId} onChange={setProjectId} companyId={companyId} />
                        </Field>
                        <Field label="پلن مرتبط (اختیاری)">
                            <PlanSelect value={servicePlanId} onChange={setServicePlanId} />
                        </Field>
                    </div>
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
                        <Field label="عنوان اشتراک">
                            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="مثلاً: پشتیبانی سئو" required />
                        </Field>
                        <Field label="دوره صورتحساب">
                            <Select value={billingPeriod} onChange={(e) => setBillingPeriod(e.target.value)}>
                                {BILLING_PERIOD_OPTIONS.map((o) => (
                                    <option key={o.value} value={o.value}>{o.label}</option>
                                ))}
                            </Select>
                        </Field>
                        {isCustom && (
                            <Field label={billingPeriod === "CUSTOM_DAYS" ? "تعداد روز (۱ تا ۳۶۵)" : "تعداد ماه (۱ تا ۶۰)"}>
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
                        <Field label="مبلغ هر دوره (ریال)">
                            <Input type="number" min={0} value={price} onChange={(e) => setPrice(e.target.value)} dir="ltr" required />
                        </Field>
                        <Field label="مهلت پرداخت (روز)">
                            <Input type="number" min={0} max={90} value={graceDays} onChange={(e) => setGraceDays(e.target.value)} dir="ltr" />
                        </Field>
                        <Field label="تاریخ شروع (اختیاری)">
                            <Input type="date" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} dir="ltr" />
                        </Field>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-zinc-700 dark:text-zinc-200">
                            <input
                                type="checkbox"
                                checked={autoSuspendExempt}
                                onChange={(e) => setAutoSuspendExempt(e.target.checked)}
                                className="h-4 w-4 accent-zinc-900 dark:accent-white"
                            />
                            معاف از تعلیق خودکار در صورت تاخیر پرداخت
                        </label>
                        <Button type="submit" disabled={!companyId} loading={isBusy("create-sub")}>
                            ایجاد اشتراک
                        </Button>
                    </div>
                </form>
            </GlassCard>

            <GlassCard>
                <h2 className="mb-4 flex items-center gap-2 text-base font-black text-zinc-900 dark:text-white">
                    <CalendarClock className="h-5 w-5 text-zinc-700 dark:text-zinc-200" />
                    اشتراک‌های ثبت‌شده ({subscriptions.length})
                </h2>
                {!companyId ? (
                    <EmptyState title="ابتدا یک شرکت انتخاب کنید" description="لیست اشتراک‌ها بر اساس شرکت انتخاب‌شده از سرور دریافت می‌شود." />
                ) : loading ? (
                    <LoadingInline />
                ) : subscriptions.length === 0 ? (
                    <EmptyState title="اشتراکی برای این شرکت یافت نشد" />
                ) : (
                    <div className="space-y-3">
                        {subscriptions.map((s) => {
                            const id = String(s.id ?? "");
                            const status = String(s.status ?? "ACTIVE");
                            return (
                                <div key={id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-card)] bg-zinc-50/80 p-4 dark:bg-white/[0.025]">
                                    <div>
                                        <p className="text-sm font-black text-zinc-900 dark:text-white">{String(s.title ?? id)}</p>
                                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                                            <StatusBadge status={status} />
                                            <span className="rounded-lg border border-[var(--border-card)] bg-zinc-100 px-2 py-0.5 font-bold text-zinc-700 dark:bg-white/[0.06] dark:text-zinc-200">
                                                {formatBillingPeriod(String(s.billingPeriod ?? ""), Number(s.customIntervalValue) || null)}
                                            </span>
                                            <span className="font-bold text-zinc-600 tabular-nums dark:text-zinc-300">
                                                {Number(s.price ?? 0).toLocaleString("fa-IR")} {String(s.currency ?? "IRR")}
                                            </span>
                                        </div>
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                        <Button size="sm" variant="secondary" loading={isBusy(`renew-${id}`)} onClick={() => void action(id, "renew")}>
                                            تمدید دوره
                                        </Button>
                                        {status === "SUSPENDED" ? (
                                            <Button size="sm" loading={isBusy(`unsuspend-${id}`)} onClick={() => void action(id, "unsuspend")}>
                                                <Play className="h-3.5 w-3.5" /> فعال‌سازی
                                            </Button>
                                        ) : (
                                            <Button size="sm" variant="danger" loading={isBusy(`suspend-${id}`)} onClick={() => void action(id, "suspend")}>
                                                <Pause className="h-3.5 w-3.5" /> تعلیق
                                            </Button>
                                        )}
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
