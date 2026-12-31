import { useCallback, useEffect, useState } from "react";
import { Check, FileQuestion, RefreshCw, Send } from "lucide-react";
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

export default function AdminFormsPage() {
    const [forms, setForms] = useState<Array<Record<string, unknown>>>([]);
    const [submissions, setSubmissions] = useState<Array<Record<string, unknown>>>([]);
    const [loading, setLoading] = useState(true);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const { isBusy, run } = useBusy();

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const [fRes, sRes] = await Promise.allSettled([
                portalApi<unknown>(API.admin.forms),
                portalApi<unknown>(API.admin.formSubmissions),
            ]);
            if (fRes.status === "fulfilled") setForms(extractItems(fRes.value));
            if (sRes.status === "fulfilled") setSubmissions(extractItems(sRes.value));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    const publishForm = async (id: string) => {
        await run(`pub-${id}`, async () => {
            try {
                await portalApi(API.admin.publishForm(id), { method: "POST" });
                setFeedback({ type: "success", text: "فرم منتشر شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در انتشار فرم" });
            }
        });
    };

    const approveSub = async (id: string) => {
        await run(`review-${id}`, async () => {
            try {
                await portalApi(API.admin.reviewFormSubmission(id), {
                    method: "POST",
                    body: JSON.stringify({ status: "APPROVED" }),
                });
                setFeedback({ type: "success", text: "پاسخ فرم تایید شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در بررسی پاسخ" });
            }
        });
    };

    return (
        <div className="space-y-6">
            <SectionHeader
                title="فرم‌های داینامیک و پاسخ‌ها"
                subtitle="مدیریت انتشار فرم‌ها و تایید اطلاعات ارسال‌شده توسط مشتریان."
                actions={
                    <Button variant="secondary" size="sm" loading={isBusy("refresh")} onClick={() => void run("refresh", load)}>
                        <RefreshCw className="h-4 w-4" /> بروزرسانی
                    </Button>
                }
            />
            {feedback && (
                <FeedbackBanner type={feedback.type} message={feedback.text} onDismiss={() => setFeedback(null)} />
            )}

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                <GlassCard>
                    <h2 className="mb-4 flex items-center gap-2 text-base font-black text-slate-900 dark:text-white">
                        <FileQuestion className="h-5 w-5 text-[#08738C] dark:text-cyan-400" />
                        فرم‌های تعریف‌شده ({forms.length})
                    </h2>
                    {loading ? <LoadingInline /> : forms.length === 0 ? <EmptyState title="فرمی یافت نشد" /> : (
                        <div className="space-y-3">
                            {forms.map((f) => {
                                const id = String(f.id ?? "");
                                return (
                                    <div key={id} className="flex items-center justify-between rounded-2xl border border-slate-200/70 p-4 dark:border-white/10">
                                        <div>
                                            <p className="text-sm font-black text-slate-900 dark:text-white">{String(f.title ?? f.name ?? id)}</p>
                                            <div className="mt-1"><StatusBadge status={String(f.status ?? "DRAFT")} /></div>
                                        </div>
                                        <Button size="sm" variant="secondary" loading={isBusy(`pub-${id}`)} onClick={() => void publishForm(id)}>
                                            <Send className="h-3.5 w-3.5" /> انتشار
                                        </Button>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </GlassCard>

                <GlassCard>
                    <h2 className="mb-4 text-base font-black text-slate-900 dark:text-white">پاسخ‌های ارسال‌شده ({submissions.length})</h2>
                    {loading ? <LoadingInline /> : submissions.length === 0 ? <EmptyState title="پاسخی ثبت نشده است" /> : (
                        <div className="space-y-3">
                            {submissions.map((s) => {
                                const id = String(s.id ?? "");
                                return (
                                    <div key={id} className="flex items-center justify-between rounded-2xl border border-slate-200/70 p-4 dark:border-white/10">
                                        <div>
                                            <p className="text-sm font-bold text-slate-900 dark:text-white">{String(s.formTitle ?? s.formId ?? id)}</p>
                                            <div className="mt-1"><StatusBadge status={String(s.status ?? "PENDING")} /></div>
                                        </div>
                                        <Button size="sm" loading={isBusy(`review-${id}`)} onClick={() => void approveSub(id)}>
                                            <Check className="h-3.5 w-3.5" /> تایید
                                        </Button>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </GlassCard>
            </div>
        </div>
    );
}
