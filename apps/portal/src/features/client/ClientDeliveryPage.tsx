import { useCallback, useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, RefreshCcw, RefreshCw, Truck } from "lucide-react";
import { extractItems, portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { useAuth } from "../../shared/auth/authContext";
import { useBusy } from "../../shared/hooks/useBusy";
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
    Textarea,
} from "../../shared/components/UiPrimitives";

export default function ClientDeliveryPage() {
    const { activeProjectId } = useAuth();
    const [delivery, setDelivery] = useState<Record<string, unknown> | null>(null);
    const [revisions, setRevisions] = useState<Array<Record<string, unknown>>>([]);
    const [clientRequests, setClientRequests] = useState<Array<Record<string, unknown>>>([]);
    const [clientTasks, setClientTasks] = useState<Array<Record<string, unknown>>>([]);
    const [loading, setLoading] = useState(true);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const { isBusy, run } = useBusy();

    const [revTitle, setRevTitle] = useState("");
    const [revDesc, setRevDesc] = useState("");

    const load = useCallback(async () => {
        if (!activeProjectId) {
            setLoading(false);
            return;
        }
        setLoading(true);
        try {
            const [dRes, rRes, crRes, ctRes] = await Promise.allSettled([
                portalApi<Record<string, unknown>>(API.projects.delivery(activeProjectId)),
                portalApi<unknown>(API.projects.revisions(activeProjectId)),
                portalApi<unknown>(API.projects.clientRequests(activeProjectId)),
                portalApi<unknown>(API.projects.clientTasks(activeProjectId)),
            ]);
            if (dRes.status === "fulfilled") setDelivery(dRes.value);
            if (rRes.status === "fulfilled") setRevisions(extractItems(rRes.value));
            if (crRes.status === "fulfilled") setClientRequests(extractItems(crRes.value));
            if (ctRes.status === "fulfilled") setClientTasks(extractItems(ctRes.value));
        } finally {
            setLoading(false);
        }
    }, [activeProjectId]);

    useEffect(() => {
        void load();
    }, [load]);

    const handleAccept = async () => {
        if (!activeProjectId) return;
        await run("accept-project", async () => {
            try {
                await portalApi(API.projects.accept(activeProjectId), { method: "POST" });
                setFeedback({ type: "success", text: "تحویل پروژه با موفقیت تایید شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در تایید تحویل" });
            }
        });
    };

    const handleRequestRevision = async (e: FormEvent) => {
        e.preventDefault();
        if (!activeProjectId) return;
        await run("create-rev", async () => {
            try {
                await portalApi(API.projects.revisions(activeProjectId), {
                    method: "POST",
                    body: JSON.stringify({ title: revTitle.trim(), description: revDesc.trim() }),
                });
                setRevTitle("");
                setRevDesc("");
                setFeedback({ type: "success", text: "درخواست اصلاحیه ثبت شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ثبت اصلاحیه" });
            }
        });
    };

    const handleCancelRev = async (rid: string) => {
        if (!activeProjectId) return;
        await run(`cancel-${rid}`, async () => {
            try {
                await portalApi(API.projects.cancelRevision(activeProjectId, rid), { method: "POST" });
                setFeedback({ type: "success", text: "درخواست اصلاحیه لغو شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در لغو اصلاحیه" });
            }
        });
    };

    const handleTaskDecision = async (tid: string, approve: boolean) => {
        if (!activeProjectId) return;
        await run(`task-${tid}-${approve ? "ok" : "rev"}`, async () => {
            try {
                const url = approve
                    ? API.projects.approveClientTask(activeProjectId, tid)
                    : API.projects.reviseClientTask(activeProjectId, tid);
                await portalApi(url, { method: "POST", body: JSON.stringify({}) });
                setFeedback({ type: "success", text: approve ? "تسک تایید شد." : "درخواست اصلاح برای تسک ثبت شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در بررسی تسک" });
            }
        });
    };

    return (
        <div className="space-y-6">
            <SectionHeader
                title="تحویل پروژه، ریویژن‌ها و تسک‌ها"
                subtitle="پیگیری وضعیت تحویل، تایید نهایی، ثبت اصلاحیه و بررسی تسک‌های قابل نمایش پروژه فعال."
                actions={
                    <div className="flex flex-wrap gap-2">
                        <Button size="sm" disabled={!activeProjectId} loading={isBusy("accept-project")} onClick={() => void handleAccept()}>
                            <CheckCircle2 className="h-4 w-4" /> تایید نهایی تحویل
                        </Button>
                        <Button variant="secondary" size="sm" loading={isBusy("refresh")} onClick={() => void run("refresh", load)}>
                            <RefreshCw className="h-4 w-4" /> بروزرسانی
                        </Button>
                    </div>
                }
            />
            {feedback && (
                <FeedbackBanner type={feedback.type} message={feedback.text} onDismiss={() => setFeedback(null)} />
            )}

            {!activeProjectId ? (
                <GlassCard><EmptyState title="پروژه فعالی انتخاب نشده است" description="از نوار بالایی یک پروژه انتخاب کنید." /></GlassCard>
            ) : loading ? (
                <GlassCard><LoadingInline /></GlassCard>
            ) : (
                <>
                    {delivery && (
                        <GlassCard>
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div className="flex items-center gap-2.5">
                                    <Truck className="h-5 w-5 text-[#08738C] dark:text-cyan-400" />
                                    <span className="text-sm font-black text-slate-900 dark:text-white">وضعیت فعلی تحویل پروژه</span>
                                </div>
                                <StatusBadge status={String(delivery.status ?? "IN_PROGRESS")} />
                            </div>
                        </GlassCard>
                    )}

                    <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                        <GlassCard className="space-y-4">
                            <h2 className="flex items-center gap-2 text-base font-black text-slate-900 dark:text-white">
                                <RefreshCcw className="h-5 w-5 text-[#08738C] dark:text-cyan-400" />
                                درخواست اصلاحیه (ریویژن)
                            </h2>
                            <form onSubmit={handleRequestRevision} className="space-y-3">
                                <Field label="عنوان اصلاحیه"><Input value={revTitle} onChange={(e) => setRevTitle(e.target.value)} required /></Field>
                                <Field label="شرح دقیق"><Textarea value={revDesc} onChange={(e) => setRevDesc(e.target.value)} required /></Field>
                                <Button type="submit" loading={isBusy("create-rev")}>ثبت درخواست اصلاحیه</Button>
                            </form>
                            <div className="space-y-2 border-t border-slate-200/70 pt-4 dark:border-white/10">
                                {revisions.length === 0 ? <EmptyState title="درخواست اصلاحیه‌ای ثبت نشده است" /> : revisions.map((r) => {
                                    const rid = String(r.id ?? "");
                                    return (
                                        <div key={rid} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/70 p-3 dark:border-white/10">
                                            <div>
                                                <p className="text-sm font-bold text-slate-900 dark:text-white">{String(r.title ?? rid)}</p>
                                                <div className="mt-1"><StatusBadge status={String(r.status ?? "PENDING")} /></div>
                                            </div>
                                            <Button variant="danger" size="sm" loading={isBusy(`cancel-${rid}`)} onClick={() => void handleCancelRev(rid)}>
                                                لغو
                                            </Button>
                                        </div>
                                    );
                                })}
                            </div>
                        </GlassCard>

                        <GlassCard className="space-y-4">
                            <h2 className="text-base font-black text-slate-900 dark:text-white">تسک‌های قابل تایید ({clientTasks.length})</h2>
                            {clientTasks.length === 0 ? <EmptyState title="تسکی برای بررسی وجود ندارد" /> : (
                                <div className="space-y-3">
                                    {clientTasks.map((t) => {
                                        const tid = String(t.id ?? "");
                                        return (
                                            <div key={tid} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/70 p-3 dark:border-white/10">
                                                <div>
                                                    <p className="text-sm font-bold text-slate-900 dark:text-white">{String(t.title ?? tid)}</p>
                                                    <div className="mt-1"><StatusBadge status={String(t.status ?? "REVIEW")} /></div>
                                                </div>
                                                <div className="flex gap-2">
                                                    <Button size="sm" loading={isBusy(`task-${tid}-ok`)} onClick={() => void handleTaskDecision(tid, true)}>تایید</Button>
                                                    <Button size="sm" variant="secondary" loading={isBusy(`task-${tid}-rev`)} onClick={() => void handleTaskDecision(tid, false)}>اصلاح</Button>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}

                            {clientRequests.length > 0 && (
                                <div className="space-y-2 border-t border-slate-200/70 pt-4 dark:border-white/10">
                                    <p className="text-xs font-black text-slate-600 dark:text-slate-300">درخواست‌های تیم از شما ({clientRequests.length})</p>
                                    {clientRequests.map((cr) => (
                                        <div key={String(cr.id)} className="rounded-xl border border-slate-200/70 p-3 text-sm dark:border-white/10">
                                            <p className="font-bold text-slate-900 dark:text-white">{String(cr.title ?? cr.id)}</p>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </GlassCard>
                    </div>
                </>
            )}
        </div>
    );
}
