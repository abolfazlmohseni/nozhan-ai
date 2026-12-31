import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Pencil, PlusCircle, RefreshCw, Sparkles, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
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
    Modal,
    SectionHeader,
    StatusBadge,
    Textarea,
} from "../../shared/components/UiPrimitives";

const SERVICE_ERROR_MAP: Record<string, string> = {
    INVALID_TITLE: "عنوان خدمت الزامی است و حداکثر باید ۱۵۰ کاراکتر باشد.",
    INVALID_SLUG: "نامک انگلیسی (Slug) نامعتبر است. فقط حروف کوچک انگلیسی، عدد و خط تیره مجاز است.",
    INVALID_SUMMARY: "خلاصه کوتاه خدمت الزامی است (حداکثر ۵۰۰ کاراکتر).",
    INVALID_DESCRIPTION: "توضیحات کامل خدمت الزامی است.",
    SERVICE_SLUG_EXISTS: "خدمتی با این نامک انگلیسی قبلاً ثبت شده است.",
    SERVICE_NOT_FOUND: "خدمت موردنظر یافت نشد.",
};

function friendlyServiceError(err: unknown, fallback: string): string {
    const raw = err instanceof Error ? err.message : "";
    return SERVICE_ERROR_MAP[raw] ?? (raw || fallback);
}

function parseFeatures(text: string): string[] {
    return text
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);
}

interface ServiceFormState {
    title: string;
    slug: string;
    summary: string;
    description: string;
    icon: string;
    imageUrl: string;
    featuresText: string;
    sortOrder: string;
    isPublished: boolean;
    isFeatured: boolean;
}

const EMPTY_FORM: ServiceFormState = {
    title: "",
    slug: "",
    summary: "",
    description: "",
    icon: "",
    imageUrl: "",
    featuresText: "",
    sortOrder: "0",
    isPublished: true,
    isFeatured: false,
};

function buildPayload(form: ServiceFormState): { payload?: Record<string, unknown>; error?: string } {
    const title = form.title.trim();
    const cleanSlug = slugifyLatin(form.slug || title);
    const summary = form.summary.trim();
    const description = form.description.trim();

    if (!title || title.length > 150) {
        return { error: "عنوان خدمت الزامی است و نباید بیشتر از ۱۵۰ کاراکتر باشد." };
    }
    if (!cleanSlug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(cleanSlug)) {
        return { error: "لطفاً نامک انگلیسی معتبر (مثل technical-seo) وارد کنید." };
    }
    if (!summary || summary.length > 500) {
        return { error: "خلاصه کوتاه خدمت الزامی است (حداکثر ۵۰۰ کاراکتر)." };
    }
    if (!description) {
        return { error: "توضیحات کامل خدمت الزامی است. می‌توانید یک پاراگراف کوتاه برای شروع بنویسید." };
    }

    const parsedOrder = Number(form.sortOrder);
    const features = parseFeatures(form.featuresText);

    const payload: Record<string, unknown> = {
        title,
        slug: cleanSlug,
        summary,
        description,
        isPublished: form.isPublished,
        isFeatured: form.isFeatured,
        sortOrder: Number.isFinite(parsedOrder) ? Math.trunc(parsedOrder) : 0,
    };
    if (form.icon.trim()) payload.icon = form.icon.trim();
    if (form.imageUrl.trim()) payload.imageUrl = form.imageUrl.trim();
    if (features.length > 0) payload.features = features;

    return { payload };
}

function ServiceFormFields({
    form,
    onChange,
}: {
    form: ServiceFormState;
    onChange: (patch: Partial<ServiceFormState>) => void;
}) {
    return (
        <div className="space-y-4">
            <Field label="عنوان خدمت *">
                <Input
                    value={form.title}
                    onChange={(e) => onChange({ title: e.target.value })}
                    placeholder="مثلاً: سئو تخصصی سایت‌ها"
                    required
                />
            </Field>
            <Field label="نامک انگلیسی (Slug) *" hint="فقط حروف کوچک انگلیسی، عدد و خط تیره">
                <Input
                    value={form.slug}
                    onChange={(e) => onChange({ slug: e.target.value })}
                    placeholder="technical-seo"
                    dir="ltr"
                    required
                />
            </Field>
            <Field label="خلاصه کوتاه *" hint="حداکثر ۵۰۰ کاراکتر — در کارت‌های صفحه اصلی و فهرست خدمات نمایش داده می‌شود">
                <Textarea
                    value={form.summary}
                    onChange={(e) => onChange({ summary: e.target.value })}
                    placeholder="یک یا دو جمله درباره ارزش اصلی این خدمت..."
                    className="min-h-[76px]"
                    required
                />
            </Field>
            <Field label="توضیحات کامل *" hint="الزامی در بک‌اند — شرح کامل نحوه اجرا، خروجی‌ها و مزایا">
                <Textarea
                    value={form.description}
                    onChange={(e) => onChange({ description: e.target.value })}
                    placeholder="توضیحات کامل خدمت، مراحل انجام کار و آنچه مشتری دریافت می‌کند..."
                    className="min-h-[120px]"
                    required
                />
            </Field>
            <Field label="ویژگی‌های کلیدی (هر خط یک مورد)" hint="اختیاری">
                <Textarea
                    value={form.featuresText}
                    onChange={(e) => onChange({ featuresText: e.target.value })}
                    placeholder={"آنالیز تکنیکال کامل\nبهینه‌سازی سرعت و Core Web Vitals\nگزارش ماهانه رشد"}
                    className="min-h-[84px]"
                />
            </Field>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="آیکون (اختیاری)" hint="مثلاً sparkles یا rocket">
                    <Input
                        value={form.icon}
                        onChange={(e) => onChange({ icon: e.target.value })}
                        placeholder="trending-up"
                        dir="ltr"
                    />
                </Field>
                <Field label="ترتیب نمایش">
                    <Input
                        type="number"
                        value={form.sortOrder}
                        onChange={(e) => onChange({ sortOrder: e.target.value })}
                        dir="ltr"
                    />
                </Field>
            </div>
            <Field label="آدرس تصویر کاور (اختیاری)">
                <Input
                    value={form.imageUrl}
                    onChange={(e) => onChange({ imageUrl: e.target.value })}
                    placeholder="https://..."
                    dir="ltr"
                />
            </Field>
            <div className="flex flex-wrap gap-5 pt-1">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-zinc-700 dark:text-zinc-200">
                    <input
                        type="checkbox"
                        checked={form.isPublished}
                        onChange={(e) => onChange({ isPublished: e.target.checked })}
                        className="h-4 w-4 accent-zinc-900 dark:accent-white"
                    />
                    منتشر شده در سایت
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-zinc-700 dark:text-zinc-200">
                    <input
                        type="checkbox"
                        checked={form.isFeatured}
                        onChange={(e) => onChange({ isFeatured: e.target.checked })}
                        className="h-4 w-4 accent-zinc-900 dark:accent-white"
                    />
                    خدمت ویژه
                </label>
            </div>
        </div>
    );
}

export default function AdminServicesPage() {
    const [services, setServices] = useState<Array<Record<string, unknown>>>([]);
    const [loading, setLoading] = useState(true);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const { isBusy, run } = useBusy();

    const [createForm, setCreateForm] = useState<ServiceFormState>(EMPTY_FORM);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editForm, setEditForm] = useState<ServiceFormState>(EMPTY_FORM);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const res = await portalApi<unknown>(API.admin.services);
            setServices(extractItems(res));
        } catch (err) {
            setFeedback({ type: "error", text: friendlyServiceError(err, "خطا در دریافت خدمات") });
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
        const { payload, error } = buildPayload(createForm);
        if (error || !payload) {
            setFeedback({ type: "error", text: error ?? "اطلاعات واردشده معتبر نیست." });
            return;
        }
        await run("create-service", async () => {
            try {
                await portalApi(API.admin.services, {
                    method: "POST",
                    body: JSON.stringify(payload),
                });
                setCreateForm(EMPTY_FORM);
                setFeedback({ type: "success", text: "خدمت جدید با موفقیت ایجاد شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: friendlyServiceError(err, "خطا در ایجاد خدمت") });
            }
        });
    };

    const openEdit = (s: Record<string, unknown>) => {
        setEditingId(String(s.id ?? ""));
        const feats = Array.isArray(s.features)
            ? s.features.map((f) => String(f ?? "")).filter(Boolean).join("\n")
            : "";
        setEditForm({
            title: String(s.title ?? s.name ?? ""),
            slug: String(s.slug ?? ""),
            summary: String(s.summary ?? ""),
            description: String(s.description ?? ""),
            icon: String(s.icon ?? ""),
            imageUrl: String(s.imageUrl ?? ""),
            featuresText: feats,
            sortOrder: String(s.sortOrder ?? 0),
            isPublished: Boolean(s.isPublished),
            isFeatured: Boolean(s.isFeatured),
        });
    };

    const handleUpdate = async (e: FormEvent) => {
        e.preventDefault();
        if (!editingId) return;
        setFeedback(null);
        const { payload, error } = buildPayload(editForm);
        if (error || !payload) {
            setFeedback({ type: "error", text: error ?? "اطلاعات واردشده معتبر نیست." });
            return;
        }
        await run("update-service", async () => {
            try {
                await portalApi(API.admin.service(editingId), {
                    method: "PATCH",
                    body: JSON.stringify(payload),
                });
                setEditingId(null);
                setFeedback({ type: "success", text: "خدمت با موفقیت ویرایش شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: friendlyServiceError(err, "خطا در ویرایش خدمت") });
            }
        });
    };

    const handleDelete = async (id: string) => {
        await run(`delete-${id}`, async () => {
            try {
                await portalApi(API.admin.service(id), { method: "DELETE" });
                setFeedback({ type: "success", text: "خدمت حذف شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: friendlyServiceError(err, "خطا در حذف خدمت") });
            }
        });
    };

    return (
        <div className="space-y-6">
            <SectionHeader
                title="مدیریت خدمات"
                subtitle="ایجاد، ویرایش و انتشار خدمات اصلی نمایش‌داده‌شده در سایت عمومی و کاتالوگ."
                actions={
                    <div className="flex flex-wrap gap-2">
                        <Link to="/admin/plans"><Button variant="secondary" size="sm">پلن‌ها و مایل‌استون‌ها</Button></Link>
                        <Link to="/admin/categories"><Button variant="secondary" size="sm">دسته‌بندی و قابلیت‌ها</Button></Link>
                        <Button variant="secondary" size="sm" loading={isBusy("refresh")} onClick={() => void run("refresh", load)}>
                            <RefreshCw className="h-4 w-4" />
                            بروزرسانی
                        </Button>
                    </div>
                }
            />

            {feedback && (
                <FeedbackBanner type={feedback.type} message={feedback.text} onDismiss={() => setFeedback(null)} />
            )}

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
                <GlassCard className="xl:col-span-2">
                    <h2 className="mb-4 flex items-center gap-2 text-base font-black text-zinc-900 dark:text-white">
                        <PlusCircle className="h-5 w-5 text-zinc-700 dark:text-zinc-200" />
                        ایجاد خدمت جدید
                    </h2>
                    <form onSubmit={handleCreate} className="space-y-4">
                        <ServiceFormFields
                            form={createForm}
                            onChange={(patch) => setCreateForm((prev) => ({ ...prev, ...patch }))}
                        />
                        <Button type="submit" loading={isBusy("create-service")} className="w-full">
                            ثبت خدمت
                        </Button>
                    </form>
                </GlassCard>

                <GlassCard className="xl:col-span-3">
                    <h2 className="mb-4 flex items-center gap-2 text-base font-black text-zinc-900 dark:text-white">
                        <Sparkles className="h-5 w-5 text-zinc-700 dark:text-zinc-200" />
                        فهرست خدمات ({services.length})
                    </h2>
                    {loading ? (
                        <LoadingInline />
                    ) : services.length === 0 ? (
                        <EmptyState title="هنوز خدمتی ثبت نشده است" description="از فرم کناری اولین خدمت را اضافه کنید." />
                    ) : (
                        <div className="space-y-3">
                            {services.map((s) => {
                                const id = String(s.id ?? "");
                                const plansCount = Array.isArray(s.plans) ? s.plans.length : 0;
                                return (
                                    <div
                                        key={id}
                                        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-card)] bg-zinc-50/80 p-4 dark:bg-white/[0.025]"
                                    >
                                        <div className="min-w-0 flex-1">
                                            <p className="text-sm font-black text-zinc-900 dark:text-white">
                                                {String(s.title ?? s.name ?? s.slug ?? id)}
                                            </p>
                                            {Boolean(s.summary) && (
                                                <p className="mt-1 line-clamp-1 text-xs text-zinc-500 dark:text-zinc-400">
                                                    {String(s.summary)}
                                                </p>
                                            )}
                                            <div className="mt-2 flex flex-wrap items-center gap-2">
                                                <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400" dir="ltr">
                                                    {String(s.slug ?? "")}
                                                </span>
                                                <StatusBadge status={s.isPublished ? "PUBLISHED" : "DRAFT"} />
                                                <span className="text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
                                                    {plansCount} پلن
                                                </span>
                                            </div>
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            <Button variant="secondary" size="sm" onClick={() => openEdit(s)}>
                                                <Pencil className="h-3.5 w-3.5" />
                                                ویرایش
                                            </Button>
                                            <Link to={`/admin/plans?serviceId=${encodeURIComponent(id)}`}>
                                                <Button variant="secondary" size="sm">پلن‌ها</Button>
                                            </Link>
                                            <Button
                                                variant="danger"
                                                size="sm"
                                                loading={isBusy(`delete-${id}`)}
                                                onClick={() => void handleDelete(id)}
                                                aria-label="حذف خدمت"
                                            >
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

            <Modal
                open={Boolean(editingId)}
                onClose={() => setEditingId(null)}
                title="ویرایش خدمت"
            >
                <form onSubmit={handleUpdate} className="space-y-4">
                    <ServiceFormFields
                        form={editForm}
                        onChange={(patch) => setEditForm((prev) => ({ ...prev, ...patch }))}
                    />
                    <div className="flex justify-end gap-2 pt-2">
                        <Button type="button" variant="secondary" onClick={() => setEditingId(null)}>
                            انصراف
                        </Button>
                        <Button type="submit" loading={isBusy("update-service")}>
                            ذخیره تغییرات
                        </Button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
