import { useCallback, useEffect, useState } from "react";
import { Check, RefreshCw, Smartphone, X } from "lucide-react";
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

export default function AdminPhoneChangesPage() {
    const [requests, setRequests] = useState<Array<Record<string, unknown>>>([]);
    const [loading, setLoading] = useState(true);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const { isBusy, run } = useBusy();

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const res = await portalApi<unknown>(API.admin.phoneChangeRequests);
            setRequests(extractItems(res));
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در دریافت درخواست‌ها" });
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    const review = async (id: string, decision: "APPROVE" | "REJECT") => {
        await run(`${decision}-${id}`, async () => {
            try {
                await portalApi(API.admin.reviewPhoneChange(id), {
                    method: "POST",
                    body: JSON.stringify({ decision }),
                });
                setFeedback({ type: "success", text: decision === "APPROVE" ? "درخواست تغییر شماره تایید شد." : "درخواست رد شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در بررسی درخواست" });
            }
        });
    };

    return (
        <div className="space-y-6">
            <SectionHeader
                title="درخواست‌های تغییر شماره موبایل"
                subtitle="بررسی و تایید یا رد درخواست‌های تغییر شماره ثبت‌شده توسط کاربران."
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
                    <Smartphone className="h-5 w-5 text-[#08738C] dark:text-cyan-400" />
                    صف بررسی ({requests.length})
                </h2>
                {loading ? <LoadingInline /> : requests.length === 0 ? <EmptyState title="درخواستی یافت نشد" /> : (
                    <div className="space-y-3">
                        {requests.map((r) => {
                            const id = String(r.id ?? "");
                            return (
                                <div key={id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/70 p-4 dark:border-white/10">
                                    <div>
                                        <p className="text-sm font-black text-slate-900 dark:text-white" dir="ltr">
                                            {String(r.oldPhone ?? "")} ← {String(r.newPhone ?? "")}
                                        </p>
                                        <div className="mt-1">
                                            <StatusBadge status={String(r.status ?? "PENDING")} />
                                        </div>
                                    </div>
                                    <div className="flex gap-2">
                                        <Button size="sm" loading={isBusy(`APPROVE-${id}`)} onClick={() => void review(id, "APPROVE")}>
                                            <Check className="h-3.5 w-3.5" /> تایید
                                        </Button>
                                        <Button size="sm" variant="danger" loading={isBusy(`REJECT-${id}`)} onClick={() => void review(id, "REJECT")}>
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
