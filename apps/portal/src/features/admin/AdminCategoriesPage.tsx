import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Layers, PlusCircle, RefreshCw, Tags, Trash2 } from "lucide-react";
import { extractItems, portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { useBusy } from "../../shared/hooks/useBusy";
import { slugifyLatin } from "../../shared/constants/billing";
import { ServiceSelect } from "../../shared/components/Pickers";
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

const CATEGORY_ERROR_MAP: Record<string, string> = {
    INVALID_TITLE: "عنوان دسته‌بندی الزامی است و حداکثر باید ۱۵۰ کاراکتر باشد.",
    INVALID_SLUG: "نامک انگلیسی (Slug) نامعتبر است. فقط حروف کوچک انگلیسی، عدد و خط تیره مجاز است.",
    INVALID_DESCRIPTION: "توضیحات نامعتبر است (حداکثر ۵۰۰ کاراکتر).",
    SERVICE_CATEGORY_SLUG_EXISTS: "دسته‌بندی با این نامک انگلیسی برای این خدمت قبلاً ثبت شده است.",
    INVALID_CAPABILITY_CODE: "کد انگلیسی قابلیت نامعتبر است (مثلاً multi-lang).",
    INVALID_CAPABILITY_NAME: "نام قابلیت الزامی است (حداکثر ۱۵۰ کاراکتر).",
    INVALID_UNIT_PRICE: "قیمت واحد باید عدد صحیح غیرمنفی باشد.",
    CAPABILITY_CODE_EXISTS: "قابلیتی با این کد برای این خدمت قبلاً ثبت شده است.",
};

function friendlyCategoryError(err: unknown, fallback: string): string {
    const raw = err instanceof Error ? err.message : "";
    return CATEGORY_ERROR_MAP[raw] ?? (raw || fallback);
}

export default function AdminCategoriesPage() {
    const [serviceId, setServiceId] = useState("");
    const [categories, setCategories] = useState<Array<Record<string, unknown>>>([]);
    const [capabilities, setCapabilities] = useState<Array<Record<string, unknown>>>([]);
    const [loading, setLoading] = useState(false);
    const [catModalOpen, setCatModalOpen] = useState(false);
    const [capModalOpen, setCapModalOpen] = useState(false);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const { isBusy, run } = useBusy();

    const [catName, setCatName] = useState("");
    const [catSlug, setCatSlug] = useState("");
    const [catDesc, setCatDesc] = useState("");

    const [capName, setCapName] = useState("");
    const [capCode, setCapCode] = useState("");
    const [capPrice, setCapPrice] = useState("0");

    const load = useCallback(async (sid: string) => {
        if (!sid) {
            setCategories([]);
            setCapabilities([]);
            return;
        }
        setLoading(true);
        try {
            const [cRes, capRes] = await Promise.allSettled([
                portalApi<unknown>(API.admin.serviceCategories(sid)),
                portalApi<unknown>(API.admin.serviceCapabilities(sid)),
            ]);
            if (cRes.status === "fulfilled") setCategories(extractItems(cRes.value));
            if (capRes.status === "fulfilled") setCapabilities(extractItems(capRes.value));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load(serviceId);
    }, [serviceId, load]);

    const handleCreateCategory = async (e: FormEvent) => {
        e.preventDefault();
        if (!serviceId) return;
        const cleanTitle = catName.trim();
        const cleanSlug = slugifyLatin((catSlug || catName).toLowerCase());
        if (!cleanTitle) {
            setFeedback({ type: "error", text: CATEGORY_ERROR_MAP.INVALID_TITLE });
            return;
        }
        if (!cleanSlug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(cleanSlug)) {
            setFeedback({ type: "error", text: CATEGORY_ERROR_MAP.INVALID_SLUG });
            return;
        }
        setFeedback(null);
        await run("create-category", async () => {
            try {
                await portalApi(API.admin.serviceCategories(serviceId), {
                    method: "POST",
                    body: JSON.stringify({
                        title: cleanTitle,
                        slug: cleanSlug,
                        description: catDesc.trim() || undefined,
                    }),
                });
                setCatName("");
                setCatSlug("");
                setCatDesc("");
                setCatModalOpen(false);
                setFeedback({ type: "success", text: "دسته‌بندی جدید ایجاد شد." });
                await load(serviceId);
            } catch (err) {
                setFeedback({ type: "error", text: friendlyCategoryError(err, "خطا در ایجاد دسته‌بندی") });
            }
        });
    };

    const handleCreateCapability = async (e: FormEvent) => {
        e.preventDefault();
        if (!serviceId) return;
        const cleanName = capName.trim();
        const cleanCode = slugifyLatin((capCode || capName).toLowerCase());
        if (!cleanName) {
            setFeedback({ type: "error", text: CATEGORY_ERROR_MAP.INVALID_CAPABILITY_NAME });
            return;
        }
        if (!cleanCode) {
            setFeedback({ type: "error", text: CATEGORY_ERROR_MAP.INVALID_CAPABILITY_CODE });
            return;
        }
        setFeedback(null);
        await run("create-capability", async () => {
            try {
                await portalApi(API.admin.serviceCapabilities(serviceId), {
                    method: "POST",
                    body: JSON.stringify({
                        name: cleanName,
                        code: cleanCode,
                        unitPrice: Math.max(0, Math.trunc(Number(capPrice || 0))),
                    }),
                });
                setCapName("");
                setCapCode("");
                setCapPrice("0");
                setCapModalOpen(false);
                setFeedback({ type: "success", text: "قابلیت قیمت‌دار ایجاد شد." });
                await load(serviceId);
            } catch (err) {
                setFeedback({ type: "error", text: friendlyCategoryError(err, "خطا در ایجاد قابلیت") });
            }
        });
    };

    const handleDeleteCategory = async (id: string) => {
        await run(`del-cat-${id}`, async () => {
            try {
                await portalApi(API.admin.serviceCategory(serviceId, id), { method: "DELETE" });
                setFeedback({ type: "success", text: "دسته‌بندی حذف شد." });
                await load(serviceId);
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در حذف دسته‌بندی" });
            }
        });
    };

    const handleDeleteCap = async (id: string) => {
        await run(`del-cap-${id}`, async () => {
            try {
                await portalApi(API.admin.serviceCapability(serviceId, id), { method: "DELETE" });
                setFeedback({ type: "success", text: "قابلیت حذف شد." });
                await load(serviceId);
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در حذف قابلیت" });
            }
        });
    };

    return (
        <div className="space-y-6">
            <SectionHeader
                title="دسته‌بندی‌ها و قابلیت‌های قیمت‌دار"
                subtitle="خدمت مورد نظر را انتخاب کنید تا دسته‌بندی پلن‌ها و قابلیت‌های پکیج‌ساز را مدیریت نمایید."
                actions={
                    <Button
                        variant="secondary"
                        size="sm"
                        disabled={!serviceId}
                        loading={isBusy("refresh")}
                        onClick={() => void run("refresh", () => load(serviceId))}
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
                <Field label="انتخاب خدمت">
                    <ServiceSelect value={serviceId} onChange={setServiceId} />
                </Field>
            </GlassCard>

            <GlassCard>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <h2 className="flex items-center gap-2 text-base font-black text-zinc-900 dark:text-white">
                        <Tags className="h-5 w-5 text-zinc-700 dark:text-zinc-200" />
                        دسته‌بندی‌های پلن ({categories.length})
                    </h2>
                    <Button size="sm" disabled={!serviceId} onClick={() => setCatModalOpen(true)}>
                        <PlusCircle className="h-4 w-4" />
                        افزودن دسته‌بندی
                    </Button>
                </div>
                {!serviceId ? (
                    <EmptyState title="ابتدا خدمت را انتخاب کنید" />
                ) : loading ? (
                    <LoadingInline />
                ) : categories.length === 0 ? (
                    <EmptyState
                        title="دسته‌بندی ثبت نشده است"
                        action={
                            <Button size="sm" onClick={() => setCatModalOpen(true)}>
                                <PlusCircle className="h-4 w-4" />
                                افزودن دسته‌بندی
                            </Button>
                        }
                    />
                ) : (
                    <DataTable headers={["نام دسته‌بندی", "نامک (Slug)", "توضیحات", "عملیات"]}>
                        {categories.map((c) => {
                            const id = String(c.id ?? "");
                            return (
                                <tr key={id} className="transition hover:bg-zinc-900/[0.02] dark:hover:bg-white/[0.02]">
                                    <td className="px-4 py-3 font-bold text-zinc-900 dark:text-white">
                                        {String(c.title ?? c.name ?? id)}
                                    </td>
                                    <td className="px-4 py-3 font-mono text-xs text-zinc-500 dark:text-zinc-400" dir="ltr">
                                        {String(c.slug ?? "—")}
                                    </td>
                                    <td className="max-w-md px-4 py-3 text-xs text-zinc-600 dark:text-zinc-300">
                                        {String(c.description ?? "—")}
                                    </td>
                                    <td className="px-4 py-3">
                                        <Button
                                            variant="danger"
                                            size="sm"
                                            loading={isBusy(`del-cat-${id}`)}
                                            onClick={() => void handleDeleteCategory(id)}
                                            aria-label="حذف دسته‌بندی"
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

            <GlassCard>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <h2 className="flex items-center gap-2 text-base font-black text-zinc-900 dark:text-white">
                        <Layers className="h-5 w-5 text-zinc-700 dark:text-zinc-200" />
                        قابلیت‌های قیمت‌دار ({capabilities.length})
                    </h2>
                    <Button size="sm" disabled={!serviceId} onClick={() => setCapModalOpen(true)}>
                        <PlusCircle className="h-4 w-4" />
                        افزودن قابلیت
                    </Button>
                </div>
                {!serviceId ? (
                    <EmptyState title="ابتدا خدمت را انتخاب کنید" />
                ) : loading ? (
                    <LoadingInline />
                ) : capabilities.length === 0 ? (
                    <EmptyState
                        title="قابلیتی ثبت نشده است"
                        action={
                            <Button size="sm" onClick={() => setCapModalOpen(true)}>
                                <PlusCircle className="h-4 w-4" />
                                افزودن قابلیت
                            </Button>
                        }
                    />
                ) : (
                    <DataTable headers={["نام قابلیت", "کد انگلیسی", "قیمت واحد (ریال)", "عملیات"]}>
                        {capabilities.map((c) => {
                            const id = String(c.id ?? "");
                            return (
                                <tr key={id} className="transition hover:bg-zinc-900/[0.02] dark:hover:bg-white/[0.02]">
                                    <td className="px-4 py-3 font-bold text-zinc-900 dark:text-white">
                                        {String(c.name ?? c.title ?? id)}
                                    </td>
                                    <td className="px-4 py-3 font-mono text-xs text-zinc-500 dark:text-zinc-400" dir="ltr">
                                        {String(c.code ?? "—")}
                                    </td>
                                    <td className="px-4 py-3 text-xs font-bold text-zinc-700 dark:text-zinc-300">
                                        {Number(c.unitPrice ?? 0).toLocaleString("fa-IR")} ریال
                                    </td>
                                    <td className="px-4 py-3">
                                        <Button
                                            variant="danger"
                                            size="sm"
                                            loading={isBusy(`del-cap-${id}`)}
                                            onClick={() => void handleDeleteCap(id)}
                                            aria-label="حذف قابلیت"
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

            <Modal open={catModalOpen} onClose={() => setCatModalOpen(false)} title="افزودن دسته‌بندی پلن">
                <form onSubmit={handleCreateCategory} className="space-y-4">
                    <Field label="نام دسته‌بندی">
                        <Input value={catName} onChange={(e) => setCatName(e.target.value)} required />
                    </Field>
                    <Field label="نامک انگلیسی">
                        <Input
                            value={catSlug}
                            onChange={(e) => setCatSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))}
                            placeholder="enterprise"
                            dir="ltr"
                            required
                        />
                    </Field>
                    <Field label="توضیحات (اختیاری)">
                        <Textarea value={catDesc} onChange={(e) => setCatDesc(e.target.value)} />
                    </Field>
                    <div className="flex justify-end gap-2 pt-2">
                        <Button type="button" variant="secondary" onClick={() => setCatModalOpen(false)}>
                            انصراف
                        </Button>
                        <Button type="submit" disabled={!serviceId} loading={isBusy("create-category")}>
                            <PlusCircle className="h-4 w-4" />
                            افزودن دسته‌بندی
                        </Button>
                    </div>
                </form>
            </Modal>

            <Modal open={capModalOpen} onClose={() => setCapModalOpen(false)} title="افزودن قابلیت قیمت‌دار">
                <form onSubmit={handleCreateCapability} className="space-y-4">
                    <Field label="نام قابلیت">
                        <Input value={capName} onChange={(e) => setCapName(e.target.value)} required />
                    </Field>
                    <Field label="کد انگلیسی">
                        <Input
                            value={capCode}
                            onChange={(e) => setCapCode(e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, "-"))}
                            placeholder="multi-lang"
                            dir="ltr"
                            required
                        />
                    </Field>
                    <Field label="قیمت واحد (ریال)">
                        <Input
                            type="number"
                            min={0}
                            value={capPrice}
                            onChange={(e) => setCapPrice(e.target.value)}
                            dir="ltr"
                            required
                        />
                    </Field>
                    <div className="flex justify-end gap-2 pt-2">
                        <Button type="button" variant="secondary" onClick={() => setCapModalOpen(false)}>
                            انصراف
                        </Button>
                        <Button type="submit" disabled={!serviceId} loading={isBusy("create-capability")}>
                            <PlusCircle className="h-4 w-4" />
                            افزودن قابلیت
                        </Button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
