import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Newspaper, PlusCircle, RefreshCw, Send, Trash2 } from "lucide-react";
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
    StatusBadge,
    Textarea,
} from "../../shared/components/UiPrimitives";

export default function AdminArticlesPage() {
    const [articles, setArticles] = useState<Array<Record<string, unknown>>>([]);
    const [loading, setLoading] = useState(true);
    const [addOpen, setAddOpen] = useState(false);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const { isBusy, run } = useBusy();

    const [title, setTitle] = useState("");
    const [slug, setSlug] = useState("");
    const [excerpt, setExcerpt] = useState("");
    const [body, setBody] = useState("");

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const res = await portalApi<unknown>(API.admin.articles);
            setArticles(extractItems(res));
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در دریافت مقالات" });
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
        await run("create-article", async () => {
            try {
                await portalApi(API.admin.articles, {
                    method: "POST",
                    body: JSON.stringify({
                        title: title.trim(),
                        slug: slugifyLatin(slug || title),
                        excerpt: excerpt.trim() || undefined,
                        body: body.trim(),
                        content: body.trim(),
                    }),
                });
                setTitle("");
                setSlug("");
                setExcerpt("");
                setBody("");
                setAddOpen(false);
                setFeedback({ type: "success", text: "مقاله جدید ذخیره شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ثبت مقاله" });
            }
        });
    };

    const handlePublish = async (id: string) => {
        await run(`pub-${id}`, async () => {
            try {
                await portalApi(API.admin.publishArticle(id), { method: "POST" });
                setFeedback({ type: "success", text: "مقاله منتشر شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در انتشار مقاله" });
            }
        });
    };

    const handleDelete = async (id: string) => {
        await run(`del-${id}`, async () => {
            try {
                await portalApi(API.admin.article(id), { method: "DELETE" });
                setFeedback({ type: "success", text: "مقاله حذف شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در حذف مقاله" });
            }
        });
    };

    return (
        <div className="space-y-6">
            <SectionHeader
                title="مقالات وبلاگ"
                subtitle="نگارش، انتشار و مدیریت مقالات آموزشی و خبری."
                actions={
                    <div className="flex flex-wrap gap-2">
                        <Button variant="secondary" size="sm" loading={isBusy("refresh")} onClick={() => void run("refresh", load)}>
                            <RefreshCw className="h-4 w-4" />
                            بروزرسانی
                        </Button>
                        <Button size="sm" onClick={() => setAddOpen(true)}>
                            <PlusCircle className="h-4 w-4" />
                            مقاله جدید
                        </Button>
                    </div>
                }
            />

            {feedback && (
                <FeedbackBanner type={feedback.type} message={feedback.text} onDismiss={() => setFeedback(null)} />
            )}

            <GlassCard>
                <h2 className="mb-4 flex items-center gap-2 text-base font-black text-zinc-900 dark:text-white">
                    <Newspaper className="h-5 w-5 text-zinc-700 dark:text-zinc-200" />
                    فهرست مقالات ({articles.length})
                </h2>
                {loading ? (
                    <LoadingInline />
                ) : articles.length === 0 ? (
                    <EmptyState
                        title="مقاله‌ای ثبت نشده است"
                        description="با کلیک روی دکمه «مقاله جدید» اولین مقاله وبلاگ را بنویسید."
                        action={
                            <Button size="sm" onClick={() => setAddOpen(true)}>
                                <PlusCircle className="h-4 w-4" />
                                مقاله جدید
                            </Button>
                        }
                    />
                ) : (
                    <DataTable headers={["عنوان مقاله", "نامک (Slug)", "خلاصه", "وضعیت", "عملیات"]}>
                        {articles.map((a) => {
                            const id = String(a.id ?? "");
                            return (
                                <tr key={id} className="transition hover:bg-zinc-900/[0.02] dark:hover:bg-white/[0.02]">
                                    <td className="px-4 py-3 font-bold text-zinc-900 dark:text-white">
                                        {String(a.title ?? id)}
                                    </td>
                                    <td className="px-4 py-3 font-mono text-xs text-zinc-500 dark:text-zinc-400" dir="ltr">
                                        {String(a.slug ?? "—")}
                                    </td>
                                    <td className="max-w-xs truncate px-4 py-3 text-xs text-zinc-600 dark:text-zinc-300">
                                        {String(a.excerpt ?? "—")}
                                    </td>
                                    <td className="px-4 py-3">
                                        <StatusBadge status={String(a.status ?? (a.isPublished ? "PUBLISHED" : "DRAFT"))} />
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="flex flex-wrap gap-2">
                                            <Button
                                                size="sm"
                                                variant="secondary"
                                                loading={isBusy(`pub-${id}`)}
                                                onClick={() => void handlePublish(id)}
                                            >
                                                <Send className="h-3.5 w-3.5" />
                                                انتشار
                                            </Button>
                                            <Button
                                                size="sm"
                                                variant="danger"
                                                loading={isBusy(`del-${id}`)}
                                                onClick={() => void handleDelete(id)}
                                                aria-label="حذف مقاله"
                                            >
                                                <Trash2 className="h-3.5 w-3.5" />
                                                حذف
                                            </Button>
                                        </div>
                                    </td>
                                </tr>
                            );
                        })}
                    </DataTable>
                )}
            </GlassCard>

            <Modal open={addOpen} onClose={() => setAddOpen(false)} title="نگارش مقاله جدید" maxWidth="max-w-3xl">
                <form onSubmit={handleCreate} className="space-y-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Field label="عنوان مقاله">
                            <Input value={title} onChange={(e) => setTitle(e.target.value)} required />
                        </Field>
                        <Field label="نامک انگلیسی (Slug)">
                            <Input
                                value={slug}
                                onChange={(e) => setSlug(e.target.value)}
                                dir="ltr"
                                placeholder="seo-guide-2026"
                                required
                            />
                        </Field>
                    </div>
                    <Field label="خلاصه کوتاه">
                        <Input value={excerpt} onChange={(e) => setExcerpt(e.target.value)} />
                    </Field>
                    <Field label="متن کامل مقاله">
                        <Textarea
                            value={body}
                            onChange={(e) => setBody(e.target.value)}
                            className="min-h-[240px]"
                            required
                        />
                    </Field>
                    <div className="flex justify-end gap-2 pt-2">
                        <Button type="button" variant="secondary" onClick={() => setAddOpen(false)}>
                            انصراف
                        </Button>
                        <Button type="submit" loading={isBusy("create-article")}>
                            <PlusCircle className="h-4 w-4" />
                            ذخیره مقاله
                        </Button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
