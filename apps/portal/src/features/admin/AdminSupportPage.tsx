import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Hand, Plus, RefreshCw, Send } from "lucide-react";
import { portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { extractItems } from "../../shared/security/url";
import {
    Button,
    EmptyState,
    FeedbackBanner,
    Field,
    GlassCard,
    Input,
    LoadingInline,
    SectionHeader,
    StatusBadge,
    Tabs,
    Textarea,
} from "../../shared/components/UiPrimitives";

export default function AdminSupportPage() {
    const [tab, setTab] = useState("tickets");
    const [tickets, setTickets] = useState<Array<Record<string, unknown>>>([]);
    const [departments, setDepartments] = useState<Array<Record<string, unknown>>>([]);
    const [selectedTicketId, setSelectedTicketId] = useState("");
    const [replyBody, setReplyBody] = useState("");
    const [internalNote, setInternalNote] = useState(false);
    const [transferDeptId, setTransferDeptId] = useState("");
    const [deptName, setDeptName] = useState("");
    const [deptSlug, setDeptSlug] = useState("");
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [feedback, setFeedback] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const [tRes, dRes] = await Promise.allSettled([
                portalApi<unknown>(API.admin.tickets),
                portalApi<unknown>(API.admin.supportDepartments),
            ]);
            if (tRes.status === "fulfilled") setTickets(extractItems(tRes.value));
            if (dRes.status === "fulfilled") setDepartments(extractItems(dRes.value));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    const handleClaim = async (id: string) => {
        setBusy(true);
        try {
            await portalApi(API.admin.claimTicket(id), { method: "POST" });
            setFeedback({ type: "success", text: "تیکت به شما اختصاص داده شد." });
            await load();
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در تخصیص تیکت" });
        } finally {
            setBusy(false);
        }
    };

    const handleTransfer = async (id: string) => {
        if (!transferDeptId.trim()) return;
        setBusy(true);
        try {
            await portalApi(API.admin.transferTicket(id), {
                method: "POST",
                body: JSON.stringify({ departmentId: transferDeptId.trim() }),
            });
            setFeedback({ type: "success", text: "تیکت به دپارتمان جدید منتقل شد." });
            await load();
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در انتقال تیکت" });
        } finally {
            setBusy(false);
        }
    };

    const handleReply = async (e: FormEvent) => {
        e.preventDefault();
        if (!selectedTicketId || !replyBody.trim()) return;
        setBusy(true);
        try {
            await portalApi(API.admin.ticketMessages(selectedTicketId), {
                method: "POST",
                body: JSON.stringify({ body: replyBody.trim(), isInternal: internalNote }),
            });
            setReplyBody("");
            setFeedback({ type: "success", text: internalNote ? "یادداشت داخلی ثبت شد." : "پاسخ ارسال شد." });
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ارسال پیام" });
        } finally {
            setBusy(false);
        }
    };

    const handleCreateDept = async (e: FormEvent) => {
        e.preventDefault();
        setBusy(true);
        try {
            await portalApi(API.admin.supportDepartments, {
                method: "POST",
                body: JSON.stringify({ name: deptName.trim(), slug: deptSlug.trim() || undefined }),
            });
            setDeptName("");
            setDeptSlug("");
            setFeedback({ type: "success", text: "دپارتمان جدید ایجاد شد." });
            await load();
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ایجاد دپارتمان" });
        } finally {
            setBusy(false);
        }
    };

    return (
        <div>
            <SectionHeader
                title="پشتیبانی، صف تیکت‌ها و دپارتمان‌ها"
                subtitle="برداشت تیکت (Claim)، انتقال بین دپارتمان‌ها، پاسخ عمومی و یادداشت داخلی"
                actions={
                    <Button variant="secondary" onClick={() => void load()}>
                        <RefreshCw className="h-4 w-4" />
                        بروزرسانی
                    </Button>
                }
            />
            {feedback && (
                <FeedbackBanner type={feedback.type} message={feedback.text} onDismiss={() => setFeedback(null)} />
            )}

            <Tabs
                active={tab}
                onChange={setTab}
                tabs={[
                    { id: "tickets", label: "صف تیکت‌ها", badge: tickets.length },
                    { id: "departments", label: "دپارتمان‌ها", badge: departments.length },
                ]}
            />

            {loading ? (
                <LoadingInline />
            ) : tab === "tickets" ? (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                    <GlassCard>
                        {tickets.length === 0 ? <EmptyState title="تیکتی در صف نیست" /> : (
                            <div className="space-y-2.5">
                                {tickets.map((t, i) => {
                                    const id = String(t.id ?? i);
                                    return (
                                        <div key={id} className={`rounded-2xl border p-3.5 ${selectedTicketId === id ? "border-cyan-400/60 bg-cyan-500/10" : "border-slate-200/70 dark:border-white/10"}`}>
                                            <div className="flex items-center justify-between gap-2">
                                                <button type="button" className="text-right text-sm font-bold text-slate-900 dark:text-white" onClick={() => setSelectedTicketId(id)}>
                                                    {String(t.subject ?? id)}
                                                </button>
                                                <StatusBadge status={String(t.status ?? "")} />
                                            </div>
                                            <div className="mt-2 flex flex-wrap gap-2">
                                                <Button size="sm" variant="secondary" onClick={() => void handleClaim(id)}>
                                                    <Hand className="h-3.5 w-3.5" /> برداشت
                                                </Button>
                                                <Button size="sm" variant="ghost" onClick={() => void handleTransfer(id)}>
                                                    انتقال به دپارتمان
                                                </Button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </GlassCard>

                    <GlassCard>
                        <h2 className="mb-3 text-base font-black text-slate-900 dark:text-white">پاسخ / یادداشت داخلی</h2>
                        <div className="mb-3">
                            <Field label="شناسه دپارتمان مقصد (برای انتقال)">
                                <Input value={transferDeptId} onChange={(e) => setTransferDeptId(e.target.value)} dir="ltr" />
                            </Field>
                        </div>
                        <form onSubmit={handleReply} className="space-y-3">
                            <Field label="شناسه تیکت فعال">
                                <Input value={selectedTicketId} onChange={(e) => setSelectedTicketId(e.target.value)} dir="ltr" required />
                            </Field>
                            <Field label="متن پیام">
                                <Textarea value={replyBody} onChange={(e) => setReplyBody(e.target.value)} required />
                            </Field>
                            <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                                <input type="checkbox" checked={internalNote} onChange={(e) => setInternalNote(e.target.checked)} />
                                ثبت به‌صورت یادداشت داخلی (فقط تیم)
                            </label>
                            <Button type="submit" loading={busy}>
                                <Send className="h-4 w-4" /> ارسال
                            </Button>
                        </form>
                    </GlassCard>
                </div>
            ) : (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                    <GlassCard>
                        <h2 className="mb-3 text-base font-black text-slate-900 dark:text-white">ایجاد دپارتمان</h2>
                        <form onSubmit={handleCreateDept} className="space-y-3">
                            <Field label="نام دپارتمان"><Input value={deptName} onChange={(e) => setDeptName(e.target.value)} required /></Field>
                            <Field label="اسلاگ (اختیاری)"><Input value={deptSlug} onChange={(e) => setDeptSlug(e.target.value)} dir="ltr" /></Field>
                            <Button type="submit" loading={busy}><Plus className="h-4 w-4" /> ایجاد</Button>
                        </form>
                    </GlassCard>
                    <GlassCard>
                        <h2 className="mb-3 text-base font-black text-slate-900 dark:text-white">دپارتمان‌های فعال</h2>
                        {departments.length === 0 ? <EmptyState title="دپارتمانی تعریف نشده" /> : (
                            <div className="space-y-2">
                                {departments.map((d, i) => (
                                    <div key={String(d.id ?? i)} className="rounded-2xl border border-slate-200/70 p-3 dark:border-white/10">
                                        <p className="text-sm font-bold text-slate-900 dark:text-white">{String(d.name ?? d.title ?? d.id)}</p>
                                        <p className="text-xs text-slate-500" dir="ltr">{String(d.id ?? "")}</p>
                                    </div>
                                ))}
                            </div>
                        )}
                    </GlassCard>
                </div>
            )}
        </div>
    );
}
