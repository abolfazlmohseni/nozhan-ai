import { useCallback, useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, FileSpreadsheet, PlusCircle, RefreshCw } from "lucide-react";
import { extractItems, portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { useBusy } from "../../shared/hooks/useBusy";
import { PlanSelect, ServiceSelect } from "../../shared/components/Pickers";
import { formatDateFa } from "../../shared/security/url";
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

export default function AdminContractTemplatesPage() {
    const [serviceId, setServiceId] = useState("");
    const [planId, setPlanId] = useState("");
    const [title, setTitle] = useState("");
    const [body, setBody] = useState("");
    const [versions, setVersions] = useState<Array<Record<string, unknown>>>([]);
    const [loading, setLoading] = useState(false);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const { isBusy, run } = useBusy();

    const load = useCallback(async (pid: string) => {
        if (!pid) {
            setVersions([]);
            return;
        }
        setLoading(true);
        try {
            const res = await portalApi<unknown>(API.admin.planTemplates(pid));
            setVersions(extractItems(res));
        } catch (err) {
            setVersions([]);
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در دریافت نسخه‌های قالب" });
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load(planId);
    }, [planId, load]);

    const handleCreate = async (e: FormEvent) => {
        e.preventDefault();
        if (!planId) return;
        setFeedback(null);
        await run("create-template", async () => {
            try {
                const created = await portalApi<Record<string, unknown>>(API.admin.planTemplates(planId), {
                    method: "POST",
                    body: JSON.stringify({
                        title: title.trim(),
                        body: body.trim(),
                        content: body.trim(),
                    }),
                });
                if (created && created.id) {
                    setVersions((prev) => [created, ...prev.filter((v) => v.id !== created.id)]);
                }
                setTitle("");
                setBody("");
                setFeedback({ type: "success", text: "نسخه جدید قالب قرارداد ثبت شد. برای فعال‌سازی روی دکمه «انتشار نسخه» کلیک کنید." });
                await load(planId);
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ثبت قالب قرارداد" });
            }
        });
    };

    const handlePublish = async (versionId: string) => {
        if (!planId) return;
        setFeedback(null);
        await run(`publish-${versionId}`, async () => {
            try {
                await portalApi(API.admin.publishPlanTemplate(planId, versionId), { method: "POST" });
                setFeedback({ type: "success", text: "این نسخه قالب قرارداد منتشر و فعال شد." });
                await load(planId);
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در انتشار نسخه" });
            }
        });
    };

    return (
        <div className="space-y-6">
            <SectionHeader
                title="قالب‌های قرارداد پلن"
                subtitle="ایجاد نسخه‌های قالب قرارداد اختصاصی هر پلن، مشاهده نسخه‌ها و انتشار نسخه نهایی."
                actions={
                    <Button
                        variant="secondary"
                        size="sm"
                        disabled={!planId}
                        loading={isBusy("refresh")}
                        onClick={() => void run("refresh", () => load(planId))}
                    >
                        <RefreshCw className="h-4 w-4" />
                        بروزرسانی
                    </Button>
                }
            />
            {feedback && (
                <FeedbackBanner type={feedback.type} message={feedback.text} onDismiss={() => setFeedback(null)} />
            )}

            <GlassCard>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <Field label="۱. انتخاب خدمت">
                        <ServiceSelect value={serviceId} onChange={(v) => { setServiceId(v); setPlanId(""); }} />
                    </Field>
                    <Field label="۲. انتخاب پلن">
                        <PlanSelect value={planId} onChange={setPlanId} serviceId={serviceId || undefined} required />
                    </Field>
                </div>
            </GlassCard>

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
                <GlassCard className="xl:col-span-3">
                    <h2 className="mb-4 flex items-center gap-2 text-base font-black text-zinc-900 dark:text-white">
                        <FileSpreadsheet className="h-5 w-5 text-zinc-700 dark:text-zinc-200" />
                        ثبت نسخه جدید قالب قرارداد
                    </h2>
                    <form onSubmit={handleCreate} className="space-y-4">
                        <Field label="عنوان قالب قرارداد">
                            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="مثلاً: قرارداد رسمی سئو نسخه ۱" required />
                        </Field>
                        <Field label="متن قالب قرارداد">
                            <Textarea value={body} onChange={(e) => setBody(e.target.value)} className="min-h-[260px]" required placeholder="متن و بندهای قرارداد را بنویسید..." />
                        </Field>
                        <div className="flex justify-end">
                            <Button type="submit" disabled={!planId} loading={isBusy("create-template")}>
                                <PlusCircle className="h-4 w-4" />
                                ذخیره پیش‌نویس نسخه جدید
                            </Button>
                        </div>
                    </form>
                </GlassCard>

                <GlassCard className="xl:col-span-2">
                    <h2 className="mb-4 text-base font-black text-zinc-900 dark:text-white">
                        نسخه‌های ثبت‌شده ({versions.length})
                    </h2>
                    {!planId ? (
                        <EmptyState title="ابتدا خدمت و پلن را انتخاب کنید" />
                    ) : loading ? (
                        <LoadingInline />
                    ) : versions.length === 0 ? (
                        <EmptyState title="هنوز قالبی برای این پلن ثبت نشده است" />
                    ) : (
                        <div className="space-y-3">
                            {versions.map((v) => {
                                const vid = String(v.id ?? "");
                                const published = Boolean(v.publishedAt);
                                return (
                                    <div key={vid} className="space-y-2 rounded-2xl border border-[var(--border-card)] bg-zinc-50/80 p-4 dark:bg-white/[0.025]">
                                        <div className="flex items-start justify-between gap-2">
                                            <div>
                                                <p className="text-sm font-black text-zinc-900 dark:text-white">
                                                    نسخه {String(v.version ?? "—")} — {String(v.title ?? "")}
                                                </p>
                                                <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                                                    {published ? `منتشرشده: ${formatDateFa(String(v.publishedAt))}` : "پیش‌نویس"}
                                                </p>
                                            </div>
                                            <StatusBadge status={published ? "PUBLISHED" : "DRAFT"} />
                                        </div>
                                        {!published && (
                                            <Button
                                                size="sm"
                                                loading={isBusy(`publish-${vid}`)}
                                                onClick={() => void handlePublish(vid)}
                                            >
                                                <CheckCircle2 className="h-3.5 w-3.5" />
                                                انتشار و فعال‌سازی
                                            </Button>
                                        )}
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
