import { useCallback, useEffect, useState } from "react";
import { MessageSquareText, RefreshCw } from "lucide-react";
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
    Select,
    StatusBadge,
} from "../../shared/components/UiPrimitives";

const QUOTE_STATUSES = ["NEW", "REVIEWING", "CONTACTED", "QUOTED", "WON", "LOST"];

export default function AdminQuotesPage() {
    const [quotes, setQuotes] = useState<Array<Record<string, unknown>>>([]);
    const [loading, setLoading] = useState(true);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const { isBusy, run } = useBusy();

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const res = await portalApi<unknown>(API.admin.quoteRequests);
            setQuotes(extractItems(res));
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در دریافت درخواست‌های مشاوره" });
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    const updateStatus = async (id: string, status: string) => {
        await run(`status-${id}`, async () => {
            try {
                await portalApi(API.admin.quoteStatus(id), {
                    method: "PATCH",
                    body: JSON.stringify({ status }),
                });
                setFeedback({ type: "success", text: "وضعیت درخواست مشاوره بروزرسانی شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در تغییر وضعیت" });
            }
        });
    };

    return (
        <div className="space-y-6">
            <SectionHeader
                title="درخواست‌های مشاوره و استعلام (CRM)"
                subtitle="پیگیری سرنخ‌های ثبت‌شده از فرم تماس سایت عمومی."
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
                    <MessageSquareText className="h-5 w-5 text-[#08738C] dark:text-cyan-400" />
                    فهرست درخواست‌ها ({quotes.length})
                </h2>
                {loading ? <LoadingInline /> : quotes.length === 0 ? <EmptyState title="درخواستی یافت نشد" /> : (
                    <div className="space-y-3">
                        {quotes.map((q) => {
                            const id = String(q.id ?? "");
                            const status = String(q.status ?? "NEW");
                            return (
                                <div key={id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/70 bg-white/60 p-4 dark:border-white/10 dark:bg-white/[0.03]">
                                    <div>
                                        <p className="text-sm font-black text-slate-900 dark:text-white">{String(q.fullName ?? q.name ?? id)}</p>
                                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                                            <StatusBadge status={status} />
                                            <span dir="ltr">{String(q.phone ?? q.email ?? "")}</span>
                                        </div>
                                        {Boolean(q.message) && (
                                            <p className="mt-2 text-xs leading-6 text-slate-600 dark:text-slate-300">{String(q.message)}</p>
                                        )}
                                    </div>
                                    <Select
                                        value={status}
                                        disabled={isBusy(`status-${id}`)}
                                        onChange={(e) => void updateStatus(id, e.target.value)}
                                        className="w-auto min-w-[140px] py-1.5 text-xs"
                                    >
                                        {QUOTE_STATUSES.map((s) => (
                                            <option key={s} value={s}>{s}</option>
                                        ))}
                                    </Select>
                                </div>
                            );
                        })}
                    </div>
                )}
            </GlassCard>
        </div>
    );
}
