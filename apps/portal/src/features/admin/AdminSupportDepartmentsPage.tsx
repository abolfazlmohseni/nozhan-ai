import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Building2, PlusCircle, RefreshCw, Trash2 } from "lucide-react";
import { extractItems, portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { useBusy } from "../../shared/hooks/useBusy";
import { slugifyLatin } from "../../shared/constants/billing";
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
    Textarea,
} from "../../shared/components/UiPrimitives";

export default function AdminSupportDepartmentsPage() {
    const [departments, setDepartments] = useState<Array<Record<string, unknown>>>([]);
    const [loading, setLoading] = useState(true);
    const [addOpen, setAddOpen] = useState(false);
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
                setAddOpen(false);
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
                    <div className="flex flex-wrap gap-2">
                        <Button variant="secondary" size="sm" loading={isBusy("refresh")} onClick={() => void run("refresh", load)}>
                            <RefreshCw className="h-4 w-4" />
                            بروزرسانی
                        </Button>
                        <Button size="sm" onClick={() => setAddOpen(true)}>
                            <PlusCircle className="h-4 w-4" />
                            افزودن دپارتمان
                        </Button>
                    </div>
                }
            />

            {feedback && (
                <FeedbackBanner type={feedback.type} message={feedback.text} onDismiss={() => setFeedback(null)} />
            )}

            <GlassCard>
                <h2 className="mb-4 flex items-center gap-2 text-base font-black text-zinc-900 dark:text-white">
                    <Building2 className="h-5 w-5 text-zinc-700 dark:text-zinc-200" />
                    فهرست دپارتمان‌ها ({departments.length})
                </h2>
                {loading ? (
                    <LoadingInline />
                ) : departments.length === 0 ? (
                    <EmptyState
                        title="دپارتمانی تعریف نشده است"
                        description="با کلیک روی دکمه «افزودن دپارتمان» اولین بخش پشتیبانی را تعریف کنید."
                        action={
                            <Button size="sm" onClick={() => setAddOpen(true)}>
                                <PlusCircle className="h-4 w-4" />
                                افزودن دپارتمان
                            </Button>
                        }
                    />
                ) : (
                    <DataTable headers={["نام دپارتمان", "کد انگلیسی", "توضیحات", "عملیات"]}>
                        {departments.map((d) => {
                            const id = String(d.id ?? "");
                            return (
                                <tr key={id} className="transition hover:bg-zinc-900/[0.02] dark:hover:bg-white/[0.02]">
                                    <td className="px-4 py-3 font-bold text-zinc-900 dark:text-white">
                                        {String(d.name ?? id)}
                                    </td>
                                    <td className="px-4 py-3 font-mono text-xs text-zinc-500 dark:text-zinc-400" dir="ltr">
                                        {String(d.code ?? "—")}
                                    </td>
                                    <td className="max-w-md px-4 py-3 text-xs text-zinc-600 dark:text-zinc-300">
                                        {String(d.description ?? "—")}
                                    </td>
                                    <td className="px-4 py-3">
                                        <Button
                                            variant="danger"
                                            size="sm"
                                            loading={isBusy(`del-${id}`)}
                                            onClick={() => void handleDelete(id)}
                                            aria-label="حذف دپارتمان"
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                            حذف
                                        </Button>
                                    </td>
                                </tr>
                            );
                        })}
                    </DataTable>
                )}
            </GlassCard>

            <Modal open={addOpen} onClose={() => setAddOpen(false)} title="افزودن دپارتمان پشتیبانی">
                <form onSubmit={handleCreate} className="space-y-4">
                    <Field label="نام دپارتمان">
                        <Input
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="مثلاً: پشتیبانی فنی"
                            required
                        />
                    </Field>
                    <Field label="کد انگلیسی">
                        <Input
                            value={code}
                            onChange={(e) => setCode(e.target.value)}
                            placeholder="technical"
                            dir="ltr"
                            required
                        />
                    </Field>
                    <Field label="توضیحات (اختیاری)">
                        <Textarea value={description} onChange={(e) => setDescription(e.target.value)} />
                    </Field>
                    <div className="flex justify-end gap-2 pt-2">
                        <Button type="button" variant="secondary" onClick={() => setAddOpen(false)}>
                            انصراف
                        </Button>
                        <Button type="submit" loading={isBusy("create-dept")}>
                            <PlusCircle className="h-4 w-4" />
                            ایجاد دپارتمان
                        </Button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
