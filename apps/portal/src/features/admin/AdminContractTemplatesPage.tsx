import { useCallback, useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, FileSpreadsheet, PlusCircle, RefreshCw } from "lucide-react";
import { extractItems, portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { useBusy } from "../../shared/hooks/useBusy";
import { PlanSelect, ServiceSelect } from "../../shared/components/Pickers";
import { formatDateFa } from "../../shared/security/url";
import {
    Button,
    DataTable,
    EmptyState,
    FeedbackBanner,
    Field,
    GlassCard,
    Input,
    LoadingInline,
    Modal,
    SectionHeader,
    StatusBadge,
    Textarea,
} from "../../shared/components/UiPrimitives";

export default function AdminContractTemplatesPage() {
    const [serviceId, setServiceId] = useState("");
    const [planId, setPlanId] = useState("");
    const [addOpen, setAddOpen] = useState(false);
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
                setAddOpen(false);
                setFeedback({
                    type: "success",
                    text: "نسخه جدید قالب قرارداد ثبت شد. برای فعال‌سازی روی دکمه «انتشار و فعال‌سازی» کلیک کنید.",
                });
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
                    <div className="flex flex-wrap gap-2">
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
                        <Button size="sm" disabled={!planId} onClick={() => setAddOpen(true)}>
                            <PlusCircle className="h-4 w-4" />
                            ثبت نسخه جدید قالب
                        </Button>
                    </div>
                }
            />

            {feedback && (
                <FeedbackBanner type={feedback.type} message={feedback.text} onDismiss={() => setFeedback(null)} />
            )}

            <GlassCard>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <Field label="۱. انتخاب خدمت">
                        <ServiceSelect
                            value={serviceId}
                            onChange={(v) => {
                                setServiceId(v);
                                setPlanId("");
                            }}
                        />
                    </Field>
                    <Field label="۲. انتخاب پلن">
                        <PlanSelect value={planId} onChange={setPlanId} serviceId={serviceId || undefined} required />
                    </Field>
                </div>
            </GlassCard>

            <GlassCard>
                <h2 className="mb-4 flex items-center gap-2 text-base font-black text-zinc-900 dark:text-white">
                    <FileSpreadsheet className="h-5 w-5 text-zinc-700 dark:text-zinc-200" />
                    نسخه‌های ثبت‌شده ({versions.length})
                </h2>
                {!planId ? (
                    <EmptyState title="ابتدا خدمت و پلن را انتخاب کنید" />
                ) : loading ? (
                    <LoadingInline />
                ) : versions.length === 0 ? (
                    <EmptyState
                        title="هنوز قالبی برای این پلن ثبت نشده است"
                        description="با کلیک روی دکمه «ثبت نسخه جدید قالب» متن پیش‌نویس قرارداد این پلن را ایجاد کنید."
                        action={
                            <Button size="sm" onClick={() => setAddOpen(true)}>
                                <PlusCircle className="h-4 w-4" />
                                ثبت نسخه جدید قالب
                            </Button>
                        }
                    />
                ) : (
                    <DataTable headers={["شماره نسخه", "عنوان قالب", "وضعیت", "تاریخ انتشار", "عملیات"]}>
                        {versions.map((v) => {
                            const vid = String(v.id ?? "");
                            const published = Boolean(v.publishedAt);
                            return (
                                <tr key={vid} className="transition hover:bg-zinc-900/[0.02] dark:hover:bg-white/[0.02]">
                                    <td className="px-4 py-3 font-mono text-xs text-zinc-600 dark:text-zinc-300">
                                        نسخه {String(v.version ?? "—")}
                                    </td>
                                    <td className="px-4 py-3 font-bold text-zinc-900 dark:text-white">
                                        {String(v.title ?? "—")}
                                    </td>
                                    <td className="px-4 py-3">
                                        <StatusBadge status={published ? "PUBLISHED" : "DRAFT"} />
                                    </td>
                                    <td className="px-4 py-3 text-xs text-zinc-500 dark:text-zinc-400">
                                        {published ? formatDateFa(String(v.publishedAt)) : "پیش‌نویس"}
                                    </td>
                                    <td className="px-4 py-3">
                                        {published ? (
                                            <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                                                نسخه فعال
                                            </span>
                                        ) : (
                                            <Button
                                                size="sm"
                                                loading={isBusy(`publish-${vid}`)}
                                                onClick={() => void handlePublish(vid)}
                                            >
                                                <CheckCircle2 className="h-3.5 w-3.5" />
                                                انتشار و فعال‌سازی
                                            </Button>
                                        )}
                                    </td>
                                </tr>
                            );
                        })}
                    </DataTable>
                )}
            </GlassCard>

            <Modal
                open={addOpen}
                onClose={() => setAddOpen(false)}
                title="ثبت نسخه جدید قالب قرارداد"
                maxWidth="max-w-3xl"
            >
                <form onSubmit={handleCreate} className="space-y-4">
                    <Field label="عنوان قالب قرارداد">
                        <Input
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder="مثلاً: قرارداد رسمی سئو نسخه ۱"
                            required
                        />
                    </Field>
                    <Field label="متن قالب قرارداد">
                        <Textarea
                            value={body}
                            onChange={(e) => setBody(e.target.value)}
                            className="min-h-[280px]"
                            required
                            placeholder="متن و بندهای قرارداد را بنویسید..."
                        />
                    </Field>
                    <div className="flex justify-end gap-2 pt-2">
                        <Button type="button" variant="secondary" onClick={() => setAddOpen(false)}>
                            انصراف
                        </Button>
                        <Button type="submit" disabled={!planId} loading={isBusy("create-template")}>
                            <PlusCircle className="h-4 w-4" />
                            ذخیره پیش‌نویس نسخه جدید
                        </Button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
