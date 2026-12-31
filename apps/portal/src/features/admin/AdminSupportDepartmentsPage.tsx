import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Building2, PlusCircle, RefreshCw, Trash2 } from "lucide-react";
import { extractItems, portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { useBusy } from "../../shared/hooks/useBusy";
import { slugifyLatin } from "../../shared/constants/billing";
import {
    Button,
    EmptyState,
    FeedbackBanner,
    Field,
    GlassCard,
    Input,
    LoadingInline,
    SectionHeader,
    Textarea,
} from "../../shared/components/UiPrimitives";

export default function AdminSupportDepartmentsPage() {
    const [departments, setDepartments] = useState<Array<Record<string, unknown>>>([]);
    const [loading, setLoading] = useState(true);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const { isBusy, run } = useBusy();

    const [name, setName] = useState("");
    const [code, setCode] = useState("");
    const [description, setDescription] = useState("");

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const res = await portalApi<unknown>(API.admin.supportDepartments);
            setDepartments(extractItems(res));
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در دریافت دپارتمان‌ها" });
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    const handleCreate = async (e: FormEvent) => {
        e.preventDefault();
        setFeedback(null);
        await run("create-dept", async () => {
            try {
                await portalApi(API.admin.supportDepartments, {
                    method: "POST",
                    body: JSON.stringify({
                        name: name.trim(),
                        code: slugifyLatin(code || name),
                        description: description.trim() || undefined,
                    }),
                });
                setName("");
                setCode("");
                setDescription("");
                setFeedback({ type: "success", text: "دپارتمان جدید ایجاد شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ایجاد دپارتمان" });
            }
        });
    };

    const handleDelete = async (id: string) => {
        await run(`del-${id}`, async () => {
            try {
                await portalApi(API.admin.supportDepartment(id), { method: "DELETE" });
                setFeedback({ type: "success", text: "دپارتمان حذف شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در حذف دپارتمان" });
            }
        });
    };

    return (
        <div className="space-y-6">
            <SectionHeader
                title="دپارتمان‌های پشتیبانی"
                subtitle="ایجاد و مدیریت بخش‌های تخصصی برای دسته‌بندی و ارجاع تیکت‌ها."
                actions={
                    <Button variant="secondary" size="sm" loading={isBusy("refresh")} onClick={() => void run("refresh", load)}>
                        <RefreshCw className="h-4 w-4" /> بروزرسانی
                    </Button>
                }
            />
            {feedback && (
                <FeedbackBanner type={feedback.type} message={feedback.text} onDismiss={() => setFeedback(null)} />
            )}

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
                <GlassCard className="xl:col-span-2">
                    <h2 className="mb-4 flex items-center gap-2 text-base font-black text-slate-900 dark:text-white">
                        <PlusCircle className="h-5 w-5 text-[#08738C] dark:text-cyan-400" />
                        افزودن دپارتمان
                    </h2>
                    <form onSubmit={handleCreate} className="space-y-4">
                        <Field label="نام دپارتمان"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="مثلاً: پشتیبانی فنی" required /></Field>
                        <Field label="کد انگلیسی"><Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="technical" dir="ltr" required /></Field>
                        <Field label="توضیحات (اختیاری)"><Textarea value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
                        <Button type="submit" loading={isBusy("create-dept")} className="w-full">ایجاد دپارتمان</Button>
                    </form>
                </GlassCard>

                <GlassCard className="xl:col-span-3">
                    <h2 className="mb-4 flex items-center gap-2 text-base font-black text-slate-900 dark:text-white">
                        <Building2 className="h-5 w-5 text-[#08738C] dark:text-cyan-400" />
                        فهرست دپارتمان‌ها ({departments.length})
                    </h2>
                    {loading ? <LoadingInline /> : departments.length === 0 ? <EmptyState title="دپارتمانی تعریف نشده است" /> : (
                        <div className="space-y-3">
                            {departments.map((d) => {
                                const id = String(d.id ?? "");
                                return (
                                    <div key={id} className="flex items-center justify-between rounded-2xl border border-slate-200/70 p-4 dark:border-white/10">
                                        <div>
                                            <p className="text-sm font-black text-slate-900 dark:text-white">{String(d.name ?? id)}</p>
                                            <p className="text-xs text-slate-500" dir="ltr">{String(d.code ?? "")}</p>
                                        </div>
                                        <Button variant="danger" size="sm" loading={isBusy(`del-${id}`)} onClick={() => void handleDelete(id)}>
                                            <Trash2 className="h-3.5 w-3.5" />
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
