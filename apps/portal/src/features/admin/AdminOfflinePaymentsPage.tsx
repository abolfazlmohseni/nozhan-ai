import { useCallback, useEffect, useState } from "react";
import { Check, CreditCard, RefreshCw, X } from "lucide-react";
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

export default function AdminOfflinePaymentsPage() {
    const [payments, setPayments] = useState<Array<Record<string, unknown>>>([]);
    const [loading, setLoading] = useState(true);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const { isBusy, run } = useBusy();

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const res = await portalApi<unknown>(API.admin.offlinePayments);
            setPayments(extractItems(res));
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در دریافت فیش‌ها" });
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
                await portalApi(API.admin.reviewOfflinePayment(id), {
                    method: "POST",
                    body: JSON.stringify({ decision }),
                });
                setFeedback({ type: "success", text: decision === "APPROVE" ? "فیش پرداخت تایید شد." : "فیش پرداخت رد شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در بررسی فیش" });
            }
        });
    };

    return (
        <div className="space-y-6">
            <SectionHeader
                title="بررسی فیش‌های پرداخت آفلاین"
                subtitle="تایید یا رد رسیدهای کارت‌به‌کارت و واریز بانکی ثبت‌شده توسط مشتریان."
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
                    <CreditCard className="h-5 w-5 text-[#08738C] dark:text-cyan-400" />
                    صف بررسی فیش‌ها ({payments.length})
                </h2>
                {loading ? (
                    <LoadingInline />
                ) : payments.length === 0 ? (
                    <EmptyState title="فیش پرداختی در صف بررسی وجود ندارد" />
                ) : (
                    <div className="space-y-3">
                        {payments.map((p) => {
                            const id = String(p.id ?? "");
                            return (
                                <div key={id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/70 bg-white/60 p-4 dark:border-white/10 dark:bg-white/[0.03]">
                                    <div>
                                        <p className="text-sm font-black text-slate-900 dark:text-white">
                                            {Number(p.amount ?? 0).toLocaleString("fa-IR")} ریال
                                        </p>
                                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                                            <StatusBadge status={String(p.status ?? "PENDING")} />
                                            {Boolean(p.trackingCode) && (
                                                <span className="text-slate-500" dir="ltr">کد پیگیری: {String(p.trackingCode)}</span>
                                            )}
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
