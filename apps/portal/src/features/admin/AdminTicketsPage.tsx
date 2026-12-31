import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ArrowRightLeft, Hand, Headphones, RefreshCw, Send } from "lucide-react";
import { extractItems, portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { useBusy } from "../../shared/hooks/useBusy";
import { DepartmentSelect } from "../../shared/components/Pickers";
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

export default function AdminTicketsPage() {
    const [tickets, setTickets] = useState<Array<Record<string, unknown>>>([]);
    const [loading, setLoading] = useState(true);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const { isBusy, run } = useBusy();

    const [transferId, setTransferId] = useState<string | null>(null);
    const [deptId, setDeptId] = useState("");
    const [replyId, setReplyId] = useState<string | null>(null);
    const [replyBody, setReplyBody] = useState("");

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const res = await portalApi<unknown>(API.admin.tickets);
            setTickets(extractItems(res));
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در دریافت تیکت‌ها" });
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    const handleClaim = async (id: string) => {
        await run(`claim-${id}`, async () => {
            try {
                await portalApi(API.admin.claimTicket(id), { method: "POST" });
                setFeedback({ type: "success", text: "تیکت به شما اختصاص یافت." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در برداشتن تیکت" });
            }
        });
    };

    const handleTransfer = async (e: FormEvent) => {
        e.preventDefault();
        if (!transferId || !deptId) return;
        await run(`transfer-${transferId}`, async () => {
            try {
                await portalApi(API.admin.transferTicket(transferId), {
                    method: "POST",
                    body: JSON.stringify({ departmentId: deptId }),
                });
                setTransferId(null);
                setDeptId("");
                setFeedback({ type: "success", text: "تیکت به دپارتمان جدید منتقل شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در انتقال تیکت" });
            }
        });
    };

    const handleReply = async (e: FormEvent) => {
        e.preventDefault();
        if (!replyId) return;
        await run(`reply-${replyId}`, async () => {
            try {
                await portalApi(API.admin.ticketMessages(replyId), {
                    method: "POST",
                    body: JSON.stringify({ body: replyBody.trim() }),
                });
                setReplyId(null);
                setReplyBody("");
                setFeedback({ type: "success", text: "پاسخ تیکت ارسال شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ارسال پاسخ" });
            }
        });
    };

    return (
        <div className="space-y-6">
            <SectionHeader
                title="تیکت‌های پشتیبانی"
                subtitle="برداشتن تیکت، انتقال به دپارتمان با نام و ارسال پاسخ با وضعیت مستقل هر دکمه."
                actions={
                    <Button variant="secondary" size="sm" loading={isBusy("refresh")} onClick={() => void run("refresh", load)}>
                        <RefreshCw className="h-4 w-4" /> بروزرسانی
                    </Button>
                }
            />
            {feedback && (
                <FeedbackBanner type={feedback.type} message={feedback.text} onDismiss={() => setFeedback(null)} />
            )}
            <GlassCard>
                <h2 className="mb-4 flex items-center gap-2 text-base font-black text-slate-900 dark:text-white">
                    <Headphones className="h-5 w-5 text-[#08738C] dark:text-cyan-400" />
                    تیکت‌ها ({tickets.length})
                </h2>
                {loading ? <LoadingInline /> : tickets.length === 0 ? <EmptyState title="تیکتی یافت نشد" /> : (
                    <div className="space-y-3">
                        {tickets.map((t) => {
                            const id = String(t.id ?? "");
                            return (
                                <div key={id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/70 bg-white/60 p-4 dark:border-white/10 dark:bg-white/[0.03]">
                                    <div>
                                        <p className="text-sm font-black text-slate-900 dark:text-white">{String(t.subject ?? t.title ?? id)}</p>
                                        <div className="mt-1 flex flex-wrap items-center gap-2">
                                            <StatusBadge status={String(t.status ?? "OPEN")} />
                                            {Boolean(t.priority) && <span className="text-xs text-slate-500">{String(t.priority)}</span>}
                                        </div>
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                        <Button size="sm" variant="secondary" loading={isBusy(`claim-${id}`)} onClick={() => void handleClaim(id)}>
                                            <Hand className="h-3.5 w-3.5" /> برداشتن
                                        </Button>
                                        <Button size="sm" variant="secondary" onClick={() => setTransferId(id)}>
                                            <ArrowRightLeft className="h-3.5 w-3.5" /> انتقال
                                        </Button>
                                        <Button size="sm" onClick={() => setReplyId(id)}>
                                            <Send className="h-3.5 w-3.5" /> پاسخ
                                        </Button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </GlassCard>

            <Modal open={Boolean(transferId)} onClose={() => setTransferId(null)} title="انتقال تیکت به دپارتمان">
                <form onSubmit={handleTransfer} className="space-y-4">
                    <Field label="انتخاب دپارتمان مقصد">
                        <DepartmentSelect value={deptId} onChange={setDeptId} required />
                    </Field>
                    <div className="flex justify-end gap-2">
                        <Button variant="secondary" type="button" onClick={() => setTransferId(null)}>انصراف</Button>
                        <Button type="submit" disabled={!deptId} loading={Boolean(transferId && isBusy(`transfer-${transferId}`))}>انتقال تیکت</Button>
                    </div>
                </form>
            </Modal>

            <Modal open={Boolean(replyId)} onClose={() => setReplyId(null)} title="پاسخ به تیکت">
                <form onSubmit={handleReply} className="space-y-4">
                    <Field label="متن پاسخ">
                        <Textarea value={replyBody} onChange={(e) => setReplyBody(e.target.value)} required />
                    </Field>
                    <div className="flex justify-end gap-2">
                        <Button variant="secondary" type="button" onClick={() => setReplyId(null)}>انصراف</Button>
                        <Button type="submit" loading={Boolean(replyId && isBusy(`reply-${replyId}`))}>ارسال پاسخ</Button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
