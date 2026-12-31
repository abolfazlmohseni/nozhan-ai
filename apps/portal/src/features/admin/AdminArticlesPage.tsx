import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Newspaper, PlusCircle, RefreshCw, Send, Trash2 } from "lucide-react";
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
    StatusBadge,
    Textarea,
} from "../../shared/components/UiPrimitives";

export default function AdminArticlesPage() {
    const [articles, setArticles] = useState<Array<Record<string, unknown>>>([]);
    const [loading, setLoading] = useState(true);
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
                        مقاله جدید
                    </h2>
                    <form onSubmit={handleCreate} className="space-y-3">
                        <Field label="عنوان مقاله"><Input value={title} onChange={(e) => setTitle(e.target.value)} required /></Field>
                        <Field label="نامک انگلیسی (Slug)"><Input value={slug} onChange={(e) => setSlug(e.target.value)} dir="ltr" placeholder="seo-guide-2026" required /></Field>
                        <Field label="خلاصه کوتاه"><Input value={excerpt} onChange={(e) => setExcerpt(e.target.value)} /></Field>
                        <Field label="متن کامل مقاله"><Textarea value={body} onChange={(e) => setBody(e.target.value)} className="min-h-[160px]" required /></Field>
                        <Button type="submit" loading={isBusy("create-article")} className="w-full">ذخیره مقاله</Button>
                    </form>
                </GlassCard>

                <GlassCard className="xl:col-span-3">
                    <h2 className="mb-4 flex items-center gap-2 text-base font-black text-slate-900 dark:text-white">
                        <Newspaper className="h-5 w-5 text-[#08738C] dark:text-cyan-400" />
                        فهرست مقالات ({articles.length})
                    </h2>
                    {loading ? <LoadingInline /> : articles.length === 0 ? <EmptyState title="مقاله‌ای ثبت نشده است" /> : (
                        <div className="space-y-3">
                            {articles.map((a) => {
                                const id = String(a.id ?? "");
                                return (
                                    <div key={id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/70 p-4 dark:border-white/10">
                                        <div>
                                            <p className="text-sm font-black text-slate-900 dark:text-white">{String(a.title ?? id)}</p>
                                            <div className="mt-1 flex items-center gap-2">
                                                <StatusBadge status={String(a.status ?? (a.isPublished ? "PUBLISHED" : "DRAFT"))} />
                                                <span className="text-xs text-slate-500" dir="ltr">{String(a.slug ?? "")}</span>
                                            </div>
                                        </div>
                                        <div className="flex gap-2">
                                            <Button size="sm" variant="secondary" loading={isBusy(`pub-${id}`)} onClick={() => void handlePublish(id)}>
                                                <Send className="h-3.5 w-3.5" /> انتشار
                                            </Button>
                                            <Button size="sm" variant="danger" loading={isBusy(`del-${id}`)} onClick={() => void handleDelete(id)}>
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </Button>
                                        </div>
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
