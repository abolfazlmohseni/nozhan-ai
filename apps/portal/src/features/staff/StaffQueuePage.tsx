import { useCallback, useEffect, useState } from "react";
import { Play, RefreshCw, Send } from "lucide-react";
import { portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { extractItems, formatDateFa } from "../../shared/security/url";
import { useBusy } from "../../shared/hooks/useBusy";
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

interface StaffTask {
    id: string;
    title?: string;
    name?: string;
    description?: string;
    status?: string;
    locked?: boolean;
    order?: number;
    projectName?: string;
    dueAt?: string;
}

export default function StaffQueuePage() {
    const [tasks, setTasks] = useState<StaffTask[]>([]);
    const [loading, setLoading] = useState(true);
    const { isBusy, run } = useBusy();
    const [feedback, setFeedback] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);
    const [submitTaskId, setSubmitTaskId] = useState<string | null>(null);
    const [reportNote, setReportNote] = useState("");

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const res = await portalApi<unknown>(API.staff.myTasks);
            setTasks(extractItems<StaffTask>(res));
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در دریافت صف کارها" });
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    const handleStart = async (tid: string) => {
        await run(`start-${tid}`, async () => {
            try {
                await portalApi(API.staff.startTask(tid), { method: "POST" });
                setFeedback({ type: "success", text: "اجرای تسک آغاز شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "امکان شروع این تسک وجود ندارد" });
            }
        });
    };

    const handleSubmit = async () => {
        if (!submitTaskId) return;
        await run(`submit-${submitTaskId}`, async () => {
            try {
                await portalApi(API.staff.submitTask(submitTaskId), {
                    method: "POST",
                    body: JSON.stringify({ note: reportNote.trim() || undefined }),
                });
                setSubmitTaskId(null);
                setReportNote("");
                setFeedback({ type: "success", text: "گزارش انجام کار ارسال و تسک تحویل داده شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در تحویل تسک" });
            }
        });
    };

    return (
        <div>
            <SectionHeader
                title="صف کارهای من"
                subtitle="تسک‌های متوالی اختصاص‌یافته به شما با کنترل ترتیب و وضعیت اصلاح"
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

            {loading ? (
                <LoadingInline />
            ) : tasks.length === 0 ? (
                <GlassCard>
                    <EmptyState title="تسک فعالی در صف شما نیست" />
                </GlassCard>
            ) : (
                <div className="space-y-3">
                    {tasks.map((t, idx) => (
                        <GlassCard key={t.id} className="flex flex-wrap items-center justify-between gap-4 p-5">
                            <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="rounded-lg bg-slate-200/80 px-2 py-0.5 text-xs font-black text-slate-700 dark:bg-white/10 dark:text-slate-200">
                                        #{t.order ?? idx + 1}
                                    </span>
                                    <h3 className="text-base font-black text-slate-900 dark:text-white">
                                        {t.title || t.name || t.id}
                                    </h3>
                                    <StatusBadge status={t.status} />
                                </div>
                                {t.description && (
                                    <p className="mt-1.5 text-xs leading-6 text-slate-600 dark:text-slate-300">
                                        {t.description}
                                    </p>
                                )}
                                <p className="mt-1 text-[11px] text-slate-400">
                                    {t.projectName ? `${t.projectName} · ` : ""}
                                    موعد: {formatDateFa(t.dueAt)}
                                </p>
                            </div>
                            <div className="flex gap-2">
                                <Button
                                    size="sm"
                                    variant="secondary"
                                    disabled={t.locked}
                                    loading={isBusy(`start-${t.id}`)}
                                    onClick={() => void handleStart(t.id)}
                                >
                                    <Play className="h-3.5 w-3.5" />
                                    شروع کار
                                </Button>
                                <Button
                                    size="sm"
                                    disabled={t.locked}
                                    onClick={() => setSubmitTaskId(t.id)}
                                >
                                    <Send className="h-3.5 w-3.5" />
                                    تحویل گزارش
                                </Button>
                            </div>
                        </GlassCard>
                    ))}
                </div>
            )}

            <Modal open={Boolean(submitTaskId)} onClose={() => setSubmitTaskId(null)} title="ثبت گزارش و تحویل تسک">
                <div className="space-y-4">
                    <Field label="یادداشت گزارش">
                        <Textarea
                            value={reportNote}
                            onChange={(e) => setReportNote(e.target.value)}
                            placeholder="شرح اقدامات انجام‌شده..."
                        />
                    </Field>
                    <div className="flex justify-end gap-2">
                        <Button variant="secondary" onClick={() => setSubmitTaskId(null)}>انصراف</Button>
                        <Button loading={Boolean(submitTaskId && isBusy(`submit-${submitTaskId}`))} onClick={() => void handleSubmit()}>ارسال نهایی</Button>
                    </div>
                </div>
            </Modal>
        </div>
    );
}
