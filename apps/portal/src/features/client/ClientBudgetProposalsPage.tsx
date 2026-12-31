import { useCallback, useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, RefreshCw, WalletCards, XCircle } from "lucide-react";
import { extractItems, portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { useAuth } from "../../shared/auth/authContext";
import { useBusy } from "../../shared/hooks/useBusy";
import { BUDGET_PROPOSAL_STATUS_LABELS } from "../../shared/constants/billing";
import {
    Button,
    EmptyState,
    FeedbackBanner,
    Field,
    GlassCard,
    LoadingInline,
    Modal,
    SectionHeader,
    StatusBadge,
    Textarea,
} from "../../shared/components/UiPrimitives";

export default function ClientBudgetProposalsPage() {
    const { activeProjectId } = useAuth();
    const [proposals, setProposals] = useState<Array<Record<string, unknown>>>([]);
    const [loading, setLoading] = useState(true);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const { isBusy, run } = useBusy();

    const [decisionTarget, setDecisionTarget] = useState<{ id: string; action: "approve" | "reject" } | null>(null);
    const [note, setNote] = useState("");

    const load = useCallback(async () => {
        if (!activeProjectId) {
            setProposals([]);
            setLoading(false);
            return;
        }
        setLoading(true);
        try {
            const res = await portalApi<unknown>(API.projects.budgetProposals(activeProjectId));
            setProposals(extractItems(res));
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در دریافت پروپوزال‌های هزینه" });
        } finally {
            setLoading(false);
        }
    }, [activeProjectId]);

    useEffect(() => {
        void load();
    }, [load]);

    const handleDecision = async (e: FormEvent) => {
        e.preventDefault();
        if (!activeProjectId || !decisionTarget) return;
        const { id, action } = decisionTarget;
        await run(`${action}-${id}`, async () => {
            try {
                const url =
                    action === "approve"
                        ? API.projects.approveBudgetProposal(activeProjectId, id)
                        : API.projects.rejectBudgetProposal(activeProjectId, id);
                await portalApi(url, {
                    method: "POST",
                    body: JSON.stringify({ note: note.trim() || undefined }),
                });
                setDecisionTarget(null);
                setNote("");
                setFeedback({
                    type: "success",
                    text:
                        action === "approve"
                            ? "پروپوزال تایید شد و فاکتور مستقل برای پرداخت در بخش مالی صادر گردید."
                            : "پروپوزال رد شد.",
                });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ثبت تصمیم" });
            }
        });
    };

    return (
        <div className="space-y-6">
            <SectionHeader
                title="پروپوزال هزینه‌های جانبی پروژه"
                subtitle="پیشنهادهای خارج از قرارداد (رپورتاژ، بک‌لینک، کمپین تبلیغاتی و...) را بررسی و تایید یا رد کنید."
                actions={
                    <Button variant="secondary" size="sm" loading={isBusy("refresh")} onClick={() => void run("refresh", load)}>
                        <RefreshCw className="h-4 w-4" />
                        بروزرسانی
                    </Button>
                }
            />

            {feedback && (
                <FeedbackBanner type={feedback.type} message={feedback.text} onDismiss={() => setFeedback(null)} />
            )}

            <GlassCard>
                <h2 className="mb-4 flex items-center gap-2 text-base font-black text-slate-900 dark:text-white">
                    <WalletCards className="h-5 w-5 text-[#08738C] dark:text-cyan-400" />
                    فهرست پروپوزال‌ها ({proposals.length})
                </h2>
                {!activeProjectId ? (
                    <EmptyState title="پروژه فعالی انتخاب نشده است" description="از نوار بالایی یک پروژه انتخاب کنید." />
                ) : loading ? (
                    <LoadingInline />
                ) : proposals.length === 0 ? (
                    <EmptyState title="هیچ پروپوزال هزینه جانبی برای این پروژه ثبت نشده است" />
                ) : (
                    <div className="space-y-4">
                        {proposals.map((p) => {
                            const id = String(p.id ?? "");
                            const status = String(p.status ?? "");
                            const items = Array.isArray(p.items) ? (p.items as Array<Record<string, unknown>>) : [];
                            return (
                                <div key={id} className="space-y-3 rounded-2xl border border-slate-200/70 bg-white/60 p-5 dark:border-white/10 dark:bg-white/[0.03]">
                                    <div className="flex flex-wrap items-start justify-between gap-3">
                                        <div>
                                            <p className="text-base font-black text-slate-900 dark:text-white">
                                                {String(p.title ?? id)}
                                            </p>
                                            <div className="mt-1.5 flex flex-wrap items-center gap-2">
                                                <StatusBadge status={status} />
                                                <span className="text-xs text-slate-500">
                                                    {BUDGET_PROPOSAL_STATUS_LABELS[status] ?? status}
                                                </span>
                                                <span className="rounded-lg bg-cyan-500/10 px-2.5 py-0.5 text-xs font-black text-[#08738C] dark:text-cyan-300">
                                                    مبلغ کل: {Number(p.totalAmount ?? 0).toLocaleString("fa-IR")} {String(p.currency ?? "IRR")}
                                                </span>
                                            </div>
                                        </div>
                                        {status === "AWAITING_CLIENT_APPROVAL" && (
                                            <div className="flex flex-wrap gap-2">
                                                <Button size="sm" onClick={() => setDecisionTarget({ id, action: "approve" })}>
                                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                                    تایید و صدور فاکتور
                                                </Button>
                                                <Button size="sm" variant="danger" onClick={() => setDecisionTarget({ id, action: "reject" })}>
                                                    <XCircle className="h-3.5 w-3.5" />
                                                    رد کردن
                                                </Button>
                                            </div>
                                        )}
                                    </div>
                                    {Boolean(p.summary) && (
                                        <p className="text-sm leading-7 text-slate-600 dark:text-slate-300">{String(p.summary)}</p>
                                    )}
                                    {items.length > 0 && (
                                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                            {items.map((item, idx) => (
                                                <div key={idx} className="rounded-xl border border-slate-200/70 bg-slate-50/70 p-3 text-xs dark:border-white/10 dark:bg-white/[0.02]">
                                                    <p className="font-bold text-slate-800 dark:text-slate-100">{String(item.title ?? "")}</p>
                                                    <p className="mt-1 text-slate-500">
                                                        تعداد: {String(item.qty ?? 1)} × {Number(item.unitPrice ?? 0).toLocaleString("fa-IR")} ریال
                                                    </p>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </GlassCard>

            <Modal
                open={Boolean(decisionTarget)}
                onClose={() => setDecisionTarget(null)}
                title={decisionTarget?.action === "approve" ? "تایید پروپوزال و صدور فاکتور مستقل" : "رد پروپوزال"}
            >
                <form onSubmit={handleDecision} className="space-y-4">
                    {decisionTarget?.action === "approve" && (
                        <p className="rounded-2xl border border-amber-300/60 bg-amber-50/80 p-3 text-xs leading-6 text-amber-900 dark:border-amber-400/30 dark:bg-amber-950/30 dark:text-amber-200">
                            با تایید این پروپوزال، یک فاکتور مستقل خارج از قرارداد اصلی صادر می‌شود. توجه: طبق سیاست امنیتی سرور، تایید مالی تنها با IP ایران مجاز است.
                        </p>
                    )}
                    <Field label="یادداشت شما (اختیاری)">
                        <Textarea value={note} onChange={(e) => setNote(e.target.value)} />
                    </Field>
                    <div className="flex justify-end gap-2">
                        <Button variant="secondary" type="button" onClick={() => setDecisionTarget(null)}>انصراف</Button>
                        <Button
                            type="submit"
                            variant={decisionTarget?.action === "reject" ? "danger" : "primary"}
                            loading={Boolean(decisionTarget && isBusy(`${decisionTarget.action}-${decisionTarget.id}`))}
                        >
                            {decisionTarget?.action === "approve" ? "تایید نهایی" : "ثبت رد"}
                        </Button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
