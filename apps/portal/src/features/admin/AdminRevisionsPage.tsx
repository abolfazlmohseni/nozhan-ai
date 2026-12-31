import { useCallback, useEffect, useState } from "react";
import { Check, Play, RefreshCcw, RefreshCw, X } from "lucide-react";
import { extractItems, portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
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

export default function AdminRevisionsPage() {
    const [revisions, setRevisions] = useState<Array<Record<string, unknown>>>([]);
    const [loading, setLoading] = useState(true);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const { isBusy, run } = useBusy();

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const res = await portalApi<unknown>(API.admin.revisions);
            setRevisions(extractItems(res));
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در دریافت ریویژن‌ها" });
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    const doAction = async (id: string, kind: "start" | "deliver" | "reject") => {
        await run(`${kind}-${id}`, async () => {
            try {
                const url =
                    kind === "start"
                        ? API.admin.startRevision(id)
                        : kind === "deliver"
                          ? API.admin.deliverRevision(id)
                          : API.admin.rejectRevision(id);
                await portalApi(url, { method: "POST", body: JSON.stringify({}) });
                setFeedback({
                    type: "success",
                    text:
                        kind === "start"
                            ? "اصلاحیه شروع شد."
                            : kind === "deliver"
                              ? "اصلاحیه تحویل داده شد."
                              : "درخواست اصلاحیه رد شد.",
                });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در عملیات ریویژن" });
            }
        });
    };

    return (
        <div className="space-y-6">
            <SectionHeader
                title="صف ریویژن‌ها و اصلاحیه‌ها"
                subtitle="مدیریت درخواست‌های اصلاحیه ثبت‌شده توسط مشتریان با وضعیت مستقل هر دکمه."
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
                    <RefreshCcw className="h-5 w-5 text-[#08738C] dark:text-cyan-400" />
                    درخواست‌های اصلاحیه ({revisions.length})
                </h2>
                {loading ? (
                    <LoadingInline />
                ) : revisions.length === 0 ? (
                    <EmptyState title="درخواست اصلاحیه‌ای یافت نشد" />
                ) : (
                    <div className="space-y-3">
                        {revisions.map((r) => {
                            const id = String(r.id ?? "");
                            return (
                                <div key={id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/70 bg-white/60 p-4 dark:border-white/10 dark:bg-white/[0.03]">
                                    <div>
                                        <p className="text-sm font-black text-slate-900 dark:text-white">{String(r.title ?? r.description ?? id)}</p>
                                        <div className="mt-1">
                                            <StatusBadge status={String(r.status ?? "PENDING")} />
                                        </div>
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                        <Button size="sm" variant="secondary" loading={isBusy(`start-${id}`)} onClick={() => void doAction(id, "start")}>
                                            <Play className="h-3.5 w-3.5" /> شروع
                                        </Button>
                                        <Button size="sm" loading={isBusy(`deliver-${id}`)} onClick={() => void doAction(id, "deliver")}>
                                            <Check className="h-3.5 w-3.5" /> تحویل
                                        </Button>
                                        <Button size="sm" variant="danger" loading={isBusy(`reject-${id}`)} onClick={() => void doAction(id, "reject")}>
                                            <X className="h-3.5 w-3.5" /> رد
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
