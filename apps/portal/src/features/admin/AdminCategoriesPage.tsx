import { useCallback, useEffect, useState, type FormEvent } from "react";
import { PlusCircle, RefreshCw, Tags, Trash2 } from "lucide-react";
import { extractItems, portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { useBusy } from "../../shared/hooks/useBusy";
import { slugifyLatin } from "../../shared/constants/billing";
import { ServiceSelect } from "../../shared/components/Pickers";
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

export default function AdminCategoriesPage() {
    const [serviceId, setServiceId] = useState("");
    const [categories, setCategories] = useState<Array<Record<string, unknown>>>([]);
    const [capabilities, setCapabilities] = useState<Array<Record<string, unknown>>>([]);
    const [loading, setLoading] = useState(false);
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
        await run("create-category", async () => {
            try {
                await portalApi(API.admin.serviceCategories(serviceId), {
                    method: "POST",
                    body: JSON.stringify({
                        name: catName.trim(),
                        slug: slugifyLatin(catSlug || catName),
                        description: catDesc.trim() || undefined,
                    }),
                });
                setCatName("");
                setCatSlug("");
                setCatDesc("");
                setFeedback({ type: "success", text: "دسته‌بندی جدید ایجاد شد." });
                await load(serviceId);
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ایجاد دسته‌بندی" });
            }
        });
    };

    const handleCreateCapability = async (e: FormEvent) => {
        e.preventDefault();
        if (!serviceId) return;
        await run("create-capability", async () => {
            try {
                await portalApi(API.admin.serviceCapabilities(serviceId), {
                    method: "POST",
                    body: JSON.stringify({
                        name: capName.trim(),
                        code: slugifyLatin(capCode || capName),
                        unitPrice: Number(capPrice || 0),
                    }),
                });
                setCapName("");
                setCapCode("");
                setCapPrice("0");
                setFeedback({ type: "success", text: "قابلیت قیمت‌دار ایجاد شد." });
                await load(serviceId);
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ایجاد قابلیت" });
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
                    <Button variant="secondary" size="sm" disabled={!serviceId} loading={isBusy("refresh")} onClick={() => void run("refresh", () => load(serviceId))}>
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

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                <GlassCard className="space-y-5">
                    <h2 className="flex items-center gap-2 text-base font-black text-slate-900 dark:text-white">
                        <Tags className="h-5 w-5 text-[#08738C] dark:text-cyan-400" />
                        دسته‌بندی‌های پلن ({categories.length})
                    </h2>
                    <form onSubmit={handleCreateCategory} className="space-y-3">
                        <Field label="نام دسته‌بندی"><Input value={catName} onChange={(e) => setCatName(e.target.value)} required /></Field>
                        <Field label="نامک انگلیسی"><Input value={catSlug} onChange={(e) => setCatSlug(e.target.value)} placeholder="enterprise" dir="ltr" required /></Field>
                        <Field label="توضیحات (اختیاری)"><Textarea value={catDesc} onChange={(e) => setCatDesc(e.target.value)} /></Field>
                        <Button type="submit" disabled={!serviceId} loading={isBusy("create-category")}>
                            <PlusCircle className="h-4 w-4" /> افزودن دسته‌بندی
                        </Button>
                    </form>
                    <div className="border-t border-slate-200/70 pt-4 dark:border-white/10">
                        {!serviceId ? <EmptyState title="ابتدا خدمت را انتخاب کنید" /> : loading ? <LoadingInline /> : categories.length === 0 ? <EmptyState title="دسته‌بندی ثبت نشده است" /> : (
                            <div className="space-y-2">
                                {categories.map((c) => {
                                    const id = String(c.id ?? "");
                                    return (
                                        <div key={id} className="flex items-center justify-between rounded-xl border border-slate-200/70 p-3 dark:border-white/10">
                                            <div>
                                                <p className="text-sm font-bold text-slate-900 dark:text-white">{String(c.name ?? id)}</p>
                                                <p className="text-xs text-slate-500" dir="ltr">{String(c.slug ?? "")}</p>
                                            </div>
                                            <Button variant="danger" size="sm" loading={isBusy(`del-cat-${id}`)} onClick={() => void handleDeleteCategory(id)}>
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </Button>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </GlassCard>

                <GlassCard className="space-y-5">
                    <h2 className="flex items-center gap-2 text-base font-black text-slate-900 dark:text-white">
                        <PlusCircle className="h-5 w-5 text-[#08738C] dark:text-cyan-400" />
                        قابلیت‌های قیمت‌دار ({capabilities.length})
                    </h2>
                    <form onSubmit={handleCreateCapability} className="space-y-3">
                        <Field label="نام قابلیت"><Input value={capName} onChange={(e) => setCapName(e.target.value)} required /></Field>
                        <Field label="کد انگلیسی"><Input value={capCode} onChange={(e) => setCapCode(e.target.value)} placeholder="multi-lang" dir="ltr" required /></Field>
                        <Field label="قیمت واحد (ریال)"><Input type="number" min={0} value={capPrice} onChange={(e) => setCapPrice(e.target.value)} dir="ltr" required /></Field>
                        <Button type="submit" disabled={!serviceId} loading={isBusy("create-capability")}>
                            <PlusCircle className="h-4 w-4" /> افزودن قابلیت
                        </Button>
                    </form>
                    <div className="border-t border-slate-200/70 pt-4 dark:border-white/10">
                        {!serviceId ? <EmptyState title="ابتدا خدمت را انتخاب کنید" /> : loading ? <LoadingInline /> : capabilities.length === 0 ? <EmptyState title="قابلیتی ثبت نشده است" /> : (
                            <div className="space-y-2">
                                {capabilities.map((c) => {
                                    const id = String(c.id ?? "");
                                    return (
                                        <div key={id} className="flex items-center justify-between rounded-xl border border-slate-200/70 p-3 dark:border-white/10">
                                            <div>
                                                <p className="text-sm font-bold text-slate-900 dark:text-white">{String(c.name ?? c.title ?? id)}</p>
                                                <p className="text-xs text-slate-500">{Number(c.unitPrice ?? 0).toLocaleString("fa-IR")} ریال</p>
                                            </div>
                                            <Button variant="danger" size="sm" loading={isBusy(`del-cap-${id}`)} onClick={() => void handleDeleteCap(id)}>
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </Button>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </GlassCard>
            </div>
        </div>
    );
}
