import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, PackagePlus, RefreshCw } from "lucide-react";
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

export default function AdminCustomPackagesPage() {
    const [packages, setPackages] = useState<Array<Record<string, unknown>>>([]);
    const [loading, setLoading] = useState(true);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const { isBusy, run } = useBusy();

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const res = await portalApi<unknown>(API.admin.customPackages);
            setPackages(extractItems(res));
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در دریافت پکیج‌های سفارشی" });
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    const handleFinalize = async (id: string) => {
        await run(`finalize-${id}`, async () => {
            try {
                await portalApi(API.admin.finalizeCustomPackage(id), { method: "POST", body: JSON.stringify({}) });
                setFeedback({ type: "success", text: "پکیج سفارشی نهایی شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در نهایی‌سازی پکیج" });
            }
        });
    };

    return (
        <div className="space-y-6">
            <SectionHeader
                title="پکیج‌های سفارشی مشتریان"
                subtitle="بررسی، پیکربندی و نهایی‌سازی پکیج‌های اختصاصی درخواست‌شده."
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
                    <PackagePlus className="h-5 w-5 text-[#08738C] dark:text-cyan-400" />
                    فهرست پکیج‌ها ({packages.length})
                </h2>
                {loading ? (
                    <LoadingInline />
                ) : packages.length === 0 ? (
                    <EmptyState title="پکیج سفارشی ثبت نشده است" />
                ) : (
                    <div className="space-y-3">
                        {packages.map((p) => {
                            const id = String(p.id ?? "");
                            return (
                                <div key={id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/70 bg-white/60 p-4 dark:border-white/10 dark:bg-white/[0.03]">
                                    <div>
                                        <p className="text-sm font-black text-slate-900 dark:text-white">
                                            {String(p.title ?? p.name ?? id)}
                                        </p>
                                        <div className="mt-1 flex flex-wrap items-center gap-2">
                                            <StatusBadge status={String(p.status ?? "DRAFT")} />
                                            {p.totalAmount !== undefined && (
                                                <span className="text-xs text-slate-500">
                                                    {Number(p.totalAmount).toLocaleString("fa-IR")} ریال
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                    <Button
                                        size="sm"
                                        loading={isBusy(`finalize-${id}`)}
                                        onClick={() => void handleFinalize(id)}
                                    >
                                        <CheckCircle2 className="h-3.5 w-3.5" />
                                        نهایی‌سازی
                                    </Button>
                                </div>
                            );
                        })}
                    </div>
                )}
            </GlassCard>
        </div>
    );
}
