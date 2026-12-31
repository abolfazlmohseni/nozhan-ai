import { useCallback, useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, CreditCard, Plus, PlusCircle, RefreshCw, Trash2, WalletCards } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { ApiError, extractItems, portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { useAuth } from "../../shared/auth/authContext";
import { useBusy } from "../../shared/hooks/useBusy";
import {
    BUDGET_PROPOSAL_CATEGORIES,
    BUDGET_PROPOSAL_STATUS_LABELS,
} from "../../shared/constants/billing";
import { CompanySelect, ProjectSelect, useKnownCompanies } from "../../shared/components/Pickers";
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
} from "../../shared/components/UiPrimitives";

interface ProposalItemRow {
    title: string;
    targetSite: string;
    qty: number;
    unitPrice: number;
}

export default function AdminBudgetProposalsPage() {
    const [params] = useSearchParams();
    const { activeCompanyId } = useAuth();
    const knownCompanies = useKnownCompanies();
    const [companyId, setCompanyId] = useState(
        params.get("companyId") || activeCompanyId || knownCompanies[0]?.id || ""
    );
    const [projectId, setProjectId] = useState(params.get("projectId") ?? "");
    const [proposals, setProposals] = useState<Array<Record<string, unknown>>>([]);
    const [loading, setLoading] = useState(false);
    const [endpointUnavailable, setEndpointUnavailable] = useState(false);
    const [feedback, setFeedback] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);
    const { isBusy, run } = useBusy();

    const [title, setTitle] = useState("");
    const [category, setCategory] = useState("REPORTAGE");
    const [summary, setSummary] = useState("");
    const [taxRatePercent, setTaxRatePercent] = useState("10");
    const [items, setItems] = useState<ProposalItemRow[]>([
        { title: "", targetSite: "", qty: 1, unitPrice: 0 },
    ]);

    const [completeTargetId, setCompleteTargetId] = useState<string | null>(null);
    const [reportText, setReportText] = useState("");
    const [reportLinkUrl, setReportLinkUrl] = useState("");
    const [reportLinkTitle, setReportLinkTitle] = useState("");

    const subtotal = items.reduce((s, r) => s + (Number(r.qty) || 0) * (Number(r.unitPrice) || 0), 0);
    const taxRateBps = Math.max(0, Math.min(10000, Math.round((Number(taxRatePercent) || 0) * 100)));
    const taxAmount = Math.round((subtotal * taxRateBps) / 10000);
    const total = subtotal + taxAmount;

    const load = useCallback(async (pid: string) => {
        if (!pid) {
            setProposals([]);
            setEndpointUnavailable(false);
            return;
        }
        setLoading(true);
        setEndpointUnavailable(false);
        try {
            const res = await portalApi<unknown>(API.admin.projectBudgetProposals(pid));
            setProposals(extractItems(res));
        } catch (err) {
            const msg = err instanceof Error ? err.message : "";
            const isMissingRoute =
                (err instanceof ApiError && err.status === 404) ||
                msg.includes("Cannot GET");
            if (isMissingRoute) {
                setProposals([]);
                setEndpointUnavailable(true);
            } else {
                setFeedback({ type: "error", text: msg || "خطا در دریافت پروپوزال‌ها" });
            }
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load(projectId);
    }, [projectId, load]);

    const handleCreate = async (e: FormEvent) => {
        e.preventDefault();
        if (!projectId) return;
        setFeedback(null);
        await run("create-proposal", async () => {
            try {
                await portalApi(API.admin.projectBudgetProposals(projectId), {
                    method: "POST",
                    body: JSON.stringify({
                        title: title.trim(),
                        category,
                        summary: summary.trim() || undefined,
                        taxRateBps,
                        currency: "IRR",
                        items: items.map((r) => ({
                            title: r.title.trim(),
                            targetSite: r.targetSite.trim() || undefined,
                            qty: Number(r.qty) || 1,
                            unitPrice: Number(r.unitPrice) || 0,
                        })),
                    }),
                });
                setTitle("");
                setSummary("");
                setItems([{ title: "", targetSite: "", qty: 1, unitPrice: 0 }]);
                setFeedback({ type: "success", text: "پروپوزال بودجه اضافی برای مشتری ارسال شد." });
                await load(projectId);
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ثبت پروپوزال" });
            }
        });
    };

    const handleMarkPaid = async (proposalId: string) => {
        await run(`mark-paid-${proposalId}`, async () => {
            try {
                await portalApi(API.admin.markBudgetProposalPaid(proposalId), { method: "POST" });
                setFeedback({ type: "success", text: "وضعیت پروپوزال به «پرداخت شده / در حال اجرا» تغییر کرد." });
                await load(projectId);
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در تغییر وضعیت" });
            }
        });
    };

    const handleComplete = async (e: FormEvent) => {
        e.preventDefault();
        if (!completeTargetId) return;
        await run(`complete-${completeTargetId}`, async () => {
            try {
                const payload: Record<string, unknown> = {
                    executionReportText: reportText.trim(),
                };
                if (reportLinkUrl.trim()) {
                    payload.executionLinks = [
                        { title: reportLinkTitle.trim() || "لینک گزارش اجرا", url: reportLinkUrl.trim() },
                    ];
                }
                await portalApi(API.admin.completeBudgetProposal(completeTargetId), {
                    method: "POST",
                    body: JSON.stringify(payload),
                });
                setCompleteTargetId(null);
                setReportText("");
                setReportLinkUrl("");
                setReportLinkTitle("");
                setFeedback({ type: "success", text: "گزارش اجرا ثبت و پروپوزال تکمیل شد." });
                await load(projectId);
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در تکمیل پروپوزال" });
            }
        });
    };

    return (
        <div className="space-y-6">
            <SectionHeader
                title="پروپوزال بودجه اضافی (هزینه‌های جانبی)"
                subtitle="ثبت رپورتاژ، بک‌لینک، کمپین تبلیغاتی و هزینه‌های خارج از قرارداد برای تایید و پرداخت مستقل مشتری."
                actions={
                    <Button variant="secondary" size="sm" disabled={!projectId} loading={isBusy("refresh")} onClick={() => void run("refresh", () => load(projectId))}>
                        <RefreshCw className="h-4 w-4" />
                        بروزرسانی
                    </Button>
                }
            />

            {endpointUnavailable && (
                <FeedbackBanner
                    type="info"
                    message="ماژول پروپوزال بودجه اضافی (/admin/projects/:projectId/budget-proposals) در نسخه فعلی بک‌اند موجود نیست. پس از مستقر شدن نسخه جدید بک‌اند، این صفحه به‌صورت خودکار فعال می‌شود."
                />
            )}

            {feedback && (
                <FeedbackBanner type={feedback.type} message={feedback.text} onDismiss={() => setFeedback(null)} />
            )}

            <GlassCard>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <Field label="۱. انتخاب شرکت">
                        <CompanySelect value={companyId} onChange={(v) => { setCompanyId(v); setProjectId(""); }} />
                    </Field>
                    <Field label="۲. انتخاب پروژه">
                        <ProjectSelect value={projectId} onChange={setProjectId} companyId={companyId} />
                    </Field>
                </div>
            </GlassCard>

            <GlassCard>
                <h2 className="mb-4 flex items-center gap-2 text-base font-black text-zinc-900 dark:text-white">
                    <PlusCircle className="h-5 w-5 text-zinc-700 dark:text-zinc-200" />
                    ثبت پروپوزال هزینه جانبی جدید
                </h2>
                <form onSubmit={handleCreate} className="space-y-4">
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                        <Field label="عنوان پروپوزال">
                            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="مثلاً: بسته رپورتاژ بهار" required />
                        </Field>
                        <Field label="دسته‌بندی">
                            <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                                {BUDGET_PROPOSAL_CATEGORIES.map((c) => (
                                    <option key={c.value} value={c.value}>{c.label}</option>
                                ))}
                            </Select>
                        </Field>
                        <Field label="مالیات (%)">
                            <Input type="number" min={0} max={100} value={taxRatePercent} onChange={(e) => setTaxRatePercent(e.target.value)} dir="ltr" />
                        </Field>
                    </div>
                    <Field label="توضیح و خلاصه برای مشتری (اختیاری)">
                        <Textarea value={summary} onChange={(e) => setSummary(e.target.value)} />
                    </Field>

                    <div className="space-y-3 rounded-2xl border border-[var(--border-card)] bg-zinc-50/70 p-4 dark:bg-white/[0.025]">
                        <p className="text-xs font-black text-zinc-800 dark:text-zinc-100">اقلام هزینه</p>
                        {items.map((row, idx) => (
                            <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-12 sm:items-end">
                                <div className="sm:col-span-4">
                                    <Field label={idx === 0 ? "شرح آیتم" : ""}>
                                        <Input
                                            value={row.title}
                                            onChange={(e) => {
                                                const next = [...items];
                                                next[idx] = { ...row, title: e.target.value };
                                                setItems(next);
                                            }}
                                            placeholder="مثلاً: رپورتاژ زومیت"
                                            required
                                        />
                                    </Field>
                                </div>
                                <div className="sm:col-span-3">
                                    <Field label={idx === 0 ? "سایت هدف (اختیاری)" : ""}>
                                        <Input
                                            value={row.targetSite}
                                            onChange={(e) => {
                                                const next = [...items];
                                                next[idx] = { ...row, targetSite: e.target.value };
                                                setItems(next);
                                            }}
                                            placeholder="zoomit.ir"
                                            dir="ltr"
                                        />
                                    </Field>
                                </div>
                                <div className="sm:col-span-1">
                                    <Field label={idx === 0 ? "تعداد" : ""}>
                                        <Input
                                            type="number"
                                            min={1}
                                            max={1000}
                                            value={row.qty}
                                            onChange={(e) => {
                                                const next = [...items];
                                                next[idx] = { ...row, qty: Number(e.target.value) };
                                                setItems(next);
                                            }}
                                            dir="ltr"
                                            required
                                        />
                                    </Field>
                                </div>
                                <div className="sm:col-span-3">
                                    <Field label={idx === 0 ? "قیمت واحد (ریال)" : ""}>
                                        <Input
                                            type="number"
                                            min={0}
                                            value={row.unitPrice}
                                            onChange={(e) => {
                                                const next = [...items];
                                                next[idx] = { ...row, unitPrice: Number(e.target.value) };
                                                setItems(next);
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
                                        disabled={items.length <= 1}
                                        onClick={() => setItems(items.filter((_, i) => i !== idx))}
                                        className="w-full"
                                    >
                                        <Trash2 className="h-3.5 w-3.5" />
                                    </Button>
                                </div>
                            </div>
                        ))}
                        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                            <Button
                                variant="secondary"
                                size="sm"
                                type="button"
                                onClick={() => setItems([...items, { title: "", targetSite: "", qty: 1, unitPrice: 0 }])}
                            >
                                <Plus className="h-3.5 w-3.5" />
                                افزودن ردیف
                            </Button>
                            <div className="text-left text-xs font-bold text-zinc-700 dark:text-zinc-200">
                                <span>جمع کل با مالیات: </span>
                                <span className="text-sm font-black text-zinc-950 tabular-nums dark:text-white">
                                    {total.toLocaleString("fa-IR")} ریال
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="flex justify-end">
                        <Button type="submit" disabled={!projectId || endpointUnavailable} loading={isBusy("create-proposal")}>
                            ارسال پروپوزال برای مشتری
                        </Button>
                    </div>
                </form>
            </GlassCard>

            <GlassCard>
                <h2 className="mb-4 flex items-center gap-2 text-base font-black text-zinc-900 dark:text-white">
                    <WalletCards className="h-5 w-5 text-zinc-700 dark:text-zinc-200" />
                    پروپوزال‌های ثبت‌شده ({proposals.length})
                </h2>
                {!projectId ? (
                    <EmptyState title="ابتدا پروژه را انتخاب کنید" />
                ) : loading ? (
                    <LoadingInline />
                ) : proposals.length === 0 ? (
                    <EmptyState title={endpointUnavailable ? "در انتظار استقرار ماژول در بک‌اند" : "پروپوزالی برای این پروژه ثبت نشده است"} />
                ) : (
                    <div className="space-y-3">
                        {proposals.map((p) => {
                            const id = String(p.id ?? "");
                            const status = String(p.status ?? "");
                            return (
                                <div key={id} className="rounded-2xl border border-[var(--border-card)] bg-zinc-50/80 p-4 dark:bg-white/[0.025]">
                                    <div className="flex flex-wrap items-start justify-between gap-3">
                                        <div>
                                            <p className="text-sm font-black text-zinc-900 dark:text-white">
                                                {String(p.title ?? id)}
                                                {Boolean(p.proposalNo) && (
                                                    <span className="mr-2 text-xs font-normal text-zinc-500" dir="ltr">({String(p.proposalNo)})</span>
                                                )}
                                            </p>
                                            <div className="mt-1.5 flex flex-wrap items-center gap-2">
                                                <StatusBadge status={status} />
                                                <span className="text-xs text-zinc-500">
                                                    {BUDGET_PROPOSAL_STATUS_LABELS[status] ?? status}
                                                </span>
                                                <span className="text-xs font-bold text-zinc-700 tabular-nums dark:text-zinc-200">
                                                    {Number(p.totalAmount ?? 0).toLocaleString("fa-IR")} {String(p.currency ?? "IRR")}
                                                </span>
                                            </div>
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            {status === "APPROVED_AWAITING_PAYMENT" && (
                                                <Button
                                                    size="sm"
                                                    loading={isBusy(`mark-paid-${id}`)}
                                                    onClick={() => void handleMarkPaid(id)}
                                                >
                                                    <CreditCard className="h-3.5 w-3.5" />
                                                    ثبت پرداخت و شروع اجرا
                                                </Button>
                                            )}
                                            {status === "PAID_IN_PROGRESS" && (
                                                <Button size="sm" onClick={() => setCompleteTargetId(id)}>
                                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                                    ثبت گزارش و تکمیل
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </GlassCard>

            <Modal
                open={Boolean(completeTargetId)}
                onClose={() => setCompleteTargetId(null)}
                title="ثبت گزارش اجرا و تکمیل پروپوزال"
            >
                <form onSubmit={handleComplete} className="space-y-4">
                    <Field label="گزارش اجرا">
                        <Textarea value={reportText} onChange={(e) => setReportText(e.target.value)} required placeholder="شرح اقدامات انجام‌شده و نتایج..." />
                    </Field>
                    <Field label="عنوان لینک گزارش (اختیاری)">
                        <Input value={reportLinkTitle} onChange={(e) => setReportLinkTitle(e.target.value)} placeholder="مشاهده رپورتاژ منتشرشده" />
                    </Field>
                    <Field label="آدرس لینک (اختیاری)">
                        <Input type="url" value={reportLinkUrl} onChange={(e) => setReportLinkUrl(e.target.value)} dir="ltr" placeholder="https://..." />
                    </Field>
                    <div className="flex justify-end gap-2">
                        <Button variant="secondary" type="button" onClick={() => setCompleteTargetId(null)}>انصراف</Button>
                        <Button type="submit" loading={Boolean(completeTargetId && isBusy(`complete-${completeTargetId}`))}>
                            ثبت و تکمیل
                        </Button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
