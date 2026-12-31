import { useCallback, useEffect, useState } from "react";
import { GraduationCap, Play, RefreshCw } from "lucide-react";
import { extractItems, portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { useAuth } from "../../shared/auth/authContext";
import { useBusy } from "../../shared/hooks/useBusy";
import {
    Button,
    EmptyState,
    FeedbackBanner,
    GlassCard,
    LoadingInline,
    SectionHeader,
    StatusBadge,
} from "../../shared/components/UiPrimitives";

export default function ClientAcademyPage() {
    const { activeProjectId } = useAuth();
    const [status, setStatus] = useState<Record<string, unknown> | null>(null);
    const [tutorials, setTutorials] = useState<Array<Record<string, unknown>>>([]);
    const [loading, setLoading] = useState(true);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const { isBusy, run } = useBusy();

    const load = useCallback(async () => {
        if (!activeProjectId) {
            setLoading(false);
            return;
        }
        setLoading(true);
        try {
            const [sRes, tRes] = await Promise.allSettled([
                portalApi<Record<string, unknown>>(API.projects.academyStatus(activeProjectId)),
                portalApi<unknown>(API.projects.academyTutorials(activeProjectId)),
            ]);
            if (sRes.status === "fulfilled") setStatus(sRes.value);
            if (tRes.status === "fulfilled") setTutorials(extractItems(tRes.value));
        } finally {
            setLoading(false);
        }
    }, [activeProjectId]);

    useEffect(() => {
        void load();
    }, [load]);

    const markWatched = async (tid: string) => {
        if (!activeProjectId) return;
        await run(`watch-${tid}`, async () => {
            try {
                await portalApi(API.projects.tutorialProgress(activeProjectId, tid), {
                    method: "POST",
                    body: JSON.stringify({ completed: true, progressPercent: 100 }),
                });
                setFeedback({ type: "success", text: "پیشرفت مشاهده آموزش ثبت شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ثبت پیشرفت" });
            }
        });
    };

    return (
        <div className="space-y-6">
            <SectionHeader
                title="آکادمی و ویدیوهای آموزشی"
                subtitle="دسترسی به آموزش‌های اختصاصی فعال‌شده برای پلن و پروژه شما."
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
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <h2 className="flex items-center gap-2 text-base font-black text-slate-900 dark:text-white">
                        <GraduationCap className="h-5 w-5 text-[#08738C] dark:text-cyan-400" />
                        دوره‌ها و آموزش‌ها ({tutorials.length})
                    </h2>
                    {status && <StatusBadge status={status.unlocked ? "ACTIVE" : "PENDING"} />}
                </div>
                {!activeProjectId ? (
                    <EmptyState title="پروژه فعالی انتخاب نشده است" />
                ) : loading ? (
                    <LoadingInline />
                ) : tutorials.length === 0 ? (
                    <EmptyState title="هنوز آموزشی برای این پروژه فعال نشده است" />
                ) : (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        {tutorials.map((t) => {
                            const tid = String(t.id ?? "");
                            return (
                                <div key={tid} className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200/70 bg-white/60 p-4 dark:border-white/10 dark:bg-white/[0.03]">
                                    <div>
                                        <p className="text-sm font-black text-slate-900 dark:text-white">{String(t.title ?? tid)}</p>
                                        {Boolean(t.description) && (
                                            <p className="mt-1 text-xs leading-6 text-slate-500 dark:text-slate-400">{String(t.description)}</p>
                                        )}
                                    </div>
                                    <div className="flex justify-end">
                                        <Button size="sm" variant="secondary" loading={isBusy(`watch-${tid}`)} onClick={() => void markWatched(tid)}>
                                            <Play className="h-3.5 w-3.5" /> علامت‌گذاری به‌عنوان دیده‌شده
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
