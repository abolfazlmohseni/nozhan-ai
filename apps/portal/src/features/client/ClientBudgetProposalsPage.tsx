import { useCallback, useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, RefreshCw, WalletCards, XCircle } from "lucide-react";
import { extractItems, portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { resolvePortalError } from "../../shared/api/errorMessages";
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
            setFeedback({ type: "error", text: resolvePortalError(err, "خطا در دریافت پروپوزال‌های هزینه") });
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
                setFeedback({ type: "error", text: resolvePortalError(err, "خطا در ثبت تصمیم") });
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
                                    {(Boolean(p.description) || Boolean(p.summary)) && (
                                        <p className="text-sm leading-7 text-zinc-600 dark:text-zinc-300">
                                            {String(p.description ?? p.summary)}
                                        </p>
                                    )}
                                    {Boolean(p.periodLabel) && (
                                        <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                                            دوره: {String(p.periodLabel)}
                                        </p>
                                    )}
                                    {items.length > 0 && (
                                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                            {items.map((item, idx) => (
                                                <div key={idx} className="rounded-xl border border-[var(--border-card)] bg-zinc-50/70 p-3 text-xs dark:bg-white/[0.02]">
                                                    <p className="font-bold text-zinc-900 dark:text-zinc-100">{String(item.title ?? "")}</p>
                                                    {(Boolean(item.mediaName) || Boolean(item.targetUrl)) && (
                                                        <p className="mt-0.5 text-zinc-500 dark:text-zinc-400">
                                                            {String(item.mediaName ?? "")}
                                                            {item.mediaName && item.targetUrl ? " — " : ""}
                                                            {Boolean(item.targetUrl) && (
                                                                <span dir="ltr">{String(item.targetUrl)}</span>
                                                            )}
                                                        </p>
                                                    )}
                                                    <p className="mt-1 text-zinc-500 dark:text-zinc-400">
                                                        تعداد: {String(item.qty ?? 1)} × {Number(item.unitPrice ?? 0).toLocaleString("fa-IR")} ریال
                                                    </p>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                    {Boolean(p.executionReportText) && (
                                        <div className="space-y-1.5 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] p-3 text-xs text-emerald-900 dark:text-emerald-200">
                                            <p className="font-bold">گزارش اجرای نهایی:</p>
                                            <p className="leading-6">{String(p.executionReportText)}</p>
                                            {Array.isArray(p.publishedUrls) && p.publishedUrls.length > 0 && (
                                                <div className="flex flex-wrap gap-3 pt-1">
                                                    {(p.publishedUrls as Array<Record<string, unknown>>).map((link, lIdx) => (
                                                        <a
                                                            key={lIdx}
                                                            href={String(link.url ?? "#")}
                                                            target="_blank"
                                                            rel="noreferrer"
                                                            className="underline underline-offset-4 hover:opacity-80"
                                                        >
                                                            {String(link.title ?? link.url ?? "مشاهده لینک")}
                                                        </a>
                                                    ))}
                                                </div>
                                            )}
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
