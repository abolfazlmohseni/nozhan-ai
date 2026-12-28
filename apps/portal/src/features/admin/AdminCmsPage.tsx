import { useCallback, useEffect, useState, type FormEvent } from "react";
import { RefreshCw, Save, Trash2 } from "lucide-react";
import { portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { extractItems } from "../../shared/security/url";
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
    Tabs,
    Textarea,
} from "../../shared/components/UiPrimitives";

export default function AdminCmsPage() {
    const [tab, setTab] = useState("content");
    const [contentKey, setContentKey] = useState("hero");
    const [contentJson, setContentJson] = useState("{}");
    const [pageKey, setPageKey] = useState("home");
    const [pageJson, setPageJson] = useState("{}");
    const [quotes, setQuotes] = useState<Array<Record<string, unknown>>>([]);
    const [articles, setArticles] = useState<Array<Record<string, unknown>>>([]);
    const [forms, setForms] = useState<Array<Record<string, unknown>>>([]);
    const [submissions, setSubmissions] = useState<Array<Record<string, unknown>>>([]);
    const [articleTitle, setArticleTitle] = useState("");
    const [articleSlug, setArticleSlug] = useState("");
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [feedback, setFeedback] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const [qRes, aRes, fRes, subRes] = await Promise.allSettled([
                portalApi<unknown>(API.admin.quoteRequests),
                portalApi<unknown>(API.admin.articles),
                portalApi<unknown>(API.admin.forms),
                portalApi<unknown>(API.admin.formSubmissions),
            ]);
            if (qRes.status === "fulfilled") setQuotes(extractItems(qRes.value));
            if (aRes.status === "fulfilled") setArticles(extractItems(aRes.value));
            if (fRes.status === "fulfilled") setForms(extractItems(fRes.value));
            if (subRes.status === "fulfilled") setSubmissions(extractItems(subRes.value));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    const loadContentSection = async () => {
        setBusy(true);
        try {
            const data = await portalApi(API.admin.publicContentKey(contentKey));
            setContentJson(JSON.stringify(data, null, 2));
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در دریافت محتوا" });
        } finally {
            setBusy(false);
        }
    };

    const saveContentSection = async () => {
        setBusy(true);
        try {
            await portalApi(API.admin.publicContentKey(contentKey), {
                method: "PUT",
                body: contentJson,
            });
            setFeedback({ type: "success", text: `محتوای «${contentKey}» ذخیره شد.` });
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ذخیره محتوا" });
        } finally {
            setBusy(false);
        }
    };

    const savePageSetting = async () => {
        setBusy(true);
        try {
            await portalApi(API.admin.pageSettingKey(pageKey), {
                method: "PUT",
                body: pageJson,
            });
            setFeedback({ type: "success", text: `تنظیمات صفحه «${pageKey}» ذخیره شد.` });
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ذخیره تنظیمات صفحه" });
        } finally {
            setBusy(false);
        }
    };

    const updateQuoteStatus = async (id: string, status: string) => {
        setBusy(true);
        try {
            await portalApi(API.admin.quoteStatus(id), {
                method: "PATCH",
                body: JSON.stringify({ status }),
            });
            setFeedback({ type: "success", text: "وضعیت درخواست مشاوره بروزرسانی شد." });
            await load();
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در تغییر وضعیت" });
        } finally {
            setBusy(false);
        }
    };

    const handleCreateArticle = async (e: FormEvent) => {
        e.preventDefault();
        setBusy(true);
        try {
            await portalApi(API.admin.articles, {
                method: "POST",
                body: JSON.stringify({ title: articleTitle.trim(), slug: articleSlug.trim() }),
            });
            setArticleTitle("");
            setArticleSlug("");
            setFeedback({ type: "success", text: "مقاله ایجاد شد." });
            await load();
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ایجاد مقاله" });
        } finally {
            setBusy(false);
        }
    };

    return (
        <div>
            <SectionHeader
                title="محتوای عمومی، CRM مشاوره، مقالات و فرم‌ها"
                subtitle="ویرایش کلیدهای سایت عمومی، مدیریت درخواست‌های مشاوره، بلاگ و فرم‌ساز پویا"
                actions={
                    <Button variant="secondary" onClick={() => void load()}>
                        <RefreshCw className="h-4 w-4" />
                        بروزرسانی
                    </Button>
                }
            />
            {feedback && (
                <FeedbackBanner type={feedback.type} message={feedback.text} onDismiss={() => setFeedback(null)} />
            )}

            <Tabs
                active={tab}
                onChange={setTab}
                tabs={[
                    { id: "content", label: "محتوای صفحات عمومی" },
                    { id: "quotes", label: "درخواست‌های مشاوره (CRM)", badge: quotes.length },
                    { id: "articles", label: "مقالات", badge: articles.length },
                    { id: "forms", label: "فرم‌ها و ارسال‌ها", badge: forms.length },
                ]}
            />

            {loading ? (
                <LoadingInline />
            ) : tab === "content" ? (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                    <GlassCard className="space-y-3">
                        <h2 className="text-base font-black text-slate-900 dark:text-white">
                            بخش‌های محتوای عمومی (Public Content)
                        </h2>
                        <div className="flex items-end gap-2">
                            <div className="flex-1">
                                <Field label="کلید محتوا (site, hero, services, pricing, portfolio, templates, team, testimonials, faqs, process, seo)">
                                    <Input value={contentKey} onChange={(e) => setContentKey(e.target.value)} dir="ltr" />
                                </Field>
                            </div>
                            <Button variant="secondary" loading={busy} onClick={() => void loadContentSection()}>خواندن</Button>
                        </div>
                        <Textarea value={contentJson} onChange={(e) => setContentJson(e.target.value)} dir="ltr" className="min-h-[240px] font-mono text-xs" />
                        <Button loading={busy} onClick={() => void saveContentSection()}>
                            <Save className="h-4 w-4" /> ذخیره محتوا
                        </Button>
                    </GlassCard>

                    <GlassCard className="space-y-3">
                        <h2 className="text-base font-black text-slate-900 dark:text-white">
                            تنظیمات صفحات (Page Settings)
                        </h2>
                        <Field label="کلید صفحه (home, services, about, contact, ...)">
                            <Input value={pageKey} onChange={(e) => setPageKey(e.target.value)} dir="ltr" />
                        </Field>
                        <Textarea value={pageJson} onChange={(e) => setPageJson(e.target.value)} dir="ltr" className="min-h-[240px] font-mono text-xs" />
                        <Button loading={busy} onClick={() => void savePageSetting()}>
                            <Save className="h-4 w-4" /> ذخیره تنظیمات صفحه
                        </Button>
                    </GlassCard>
                </div>
            ) : tab === "quotes" ? (
                <GlassCard>
                    {quotes.length === 0 ? <EmptyState title="درخواست مشاوره‌ای ثبت نشده" /> : (
                        <div className="space-y-2.5">
                            {quotes.map((q, i) => {
                                const id = String(q.id ?? i);
                                return (
                                    <div key={id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/70 p-3.5 dark:border-white/10">
                                        <div>
                                            <p className="text-sm font-bold text-slate-900 dark:text-white">
                                                {String(q.fullName ?? q.name ?? q.phone ?? id)}
                                            </p>
                                            <p className="text-xs text-slate-500">{String(q.phone ?? "")} · {String(q.subject ?? q.requestType ?? "")}</p>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <StatusBadge status={String(q.status ?? "NEW")} />
                                            <Button size="sm" variant="secondary" onClick={() => void updateQuoteStatus(id, "CONTACTED")}>تماس گرفته شد</Button>
                                            <Button size="sm" onClick={() => void updateQuoteStatus(id, "WON")}>تبدیل به مشتری</Button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </GlassCard>
            ) : tab === "articles" ? (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                    <GlassCard>
                        <h2 className="mb-3 text-base font-black text-slate-900 dark:text-white">ایجاد مقاله جدید</h2>
                        <form onSubmit={handleCreateArticle} className="space-y-3">
                            <Field label="عنوان"><Input value={articleTitle} onChange={(e) => setArticleTitle(e.target.value)} required /></Field>
                            <Field label="اسلاگ"><Input value={articleSlug} onChange={(e) => setArticleSlug(e.target.value)} dir="ltr" required /></Field>
                            <Button type="submit" loading={busy}>ثبت مقاله</Button>
                        </form>
                    </GlassCard>
                    <GlassCard>
                        <h2 className="mb-3 text-base font-black text-slate-900 dark:text-white">لیست مقالات</h2>
                        {articles.length === 0 ? <EmptyState title="مقاله‌ای یافت نشد" /> : (
                            <div className="space-y-2">
                                {articles.map((a, i) => {
                                    const id = String(a.id ?? i);
                                    return (
                                        <div key={id} className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200/70 p-3 dark:border-white/10">
                                            <div>
                                                <p className="text-sm font-bold text-slate-900 dark:text-white">{String(a.title ?? id)}</p>
                                                <StatusBadge status={String(a.status ?? "DRAFT")} />
                                            </div>
                                            <div className="flex gap-1.5">
                                                <Button size="sm" variant="secondary" onClick={() => void portalApi(API.admin.publishArticle(id), { method: "POST" }).then(load)}>انتشار</Button>
                                                <Button size="sm" variant="danger" onClick={() => void portalApi(API.admin.article(id), { method: "DELETE" }).then(load)}>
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
            ) : (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                    <GlassCard>
                        <h2 className="mb-3 text-base font-black text-slate-900 dark:text-white">فرم‌های تعریف‌شده</h2>
                        {forms.length === 0 ? <EmptyState title="فرمی تعریف نشده" /> : (
                            <div className="space-y-2">
                                {forms.map((f, i) => (
                                    <div key={String(f.id ?? i)} className="flex items-center justify-between rounded-2xl border border-slate-200/70 p-3 dark:border-white/10">
                                        <span className="text-sm font-bold">{String(f.title ?? f.name ?? f.id)}</span>
                                        <StatusBadge status={String(f.status ?? "")} />
                                    </div>
                                ))}
                            </div>
                        )}
                    </GlassCard>
                    <GlassCard>
                        <h2 className="mb-3 text-base font-black text-slate-900 dark:text-white">ارسال‌های دریافت‌شده</h2>
                        {submissions.length === 0 ? <EmptyState title="ارسالی یافت نشد" /> : (
                            <div className="space-y-2">
                                {submissions.map((s, i) => (
                                    <div key={String(s.id ?? i)} className="flex items-center justify-between rounded-2xl border border-slate-200/70 p-3 dark:border-white/10">
                                        <span className="text-xs font-bold" dir="ltr">{String(s.id ?? i)}</span>
                                        <StatusBadge status={String(s.status ?? "")} />
                                    </div>
                                ))}
                            </div>
                        )}
                    </GlassCard>
                </div>
            )}
        </div>
    );
}
