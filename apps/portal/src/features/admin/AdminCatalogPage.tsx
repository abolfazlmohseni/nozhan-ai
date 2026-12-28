import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Check, Plus, RefreshCw } from "lucide-react";
import { portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { extractItems, formatIrr } from "../../shared/security/url";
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

interface ServiceRow {
    id: string;
    name?: string;
    title?: string;
    slug?: string;
    status?: string;
}

interface PackageRow {
    id: string;
    title?: string;
    status?: string;
    totalAmount?: number | string;
}

export default function AdminCatalogPage() {
    const [tab, setTab] = useState("services");
    const [services, setServices] = useState<ServiceRow[]>([]);
    const [packages, setPackages] = useState<PackageRow[]>([]);
    const [selectedServiceId, setSelectedServiceId] = useState("");
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [feedback, setFeedback] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);

    const [svcTitle, setSvcTitle] = useState("");
    const [svcSlug, setSvcSlug] = useState("");
    const [catName, setCatName] = useState("");
    const [capName, setCapName] = useState("");
    const [capPrice, setCapPrice] = useState("0");
    const [capTraining, setCapTraining] = useState(false);
    const [planJson, setPlanJson] = useState(
        JSON.stringify(
            {
                name: "پلن استاندارد",
                price: 50000000,
                milestones: [
                    { code: "DEPOSIT", title: "پیش‌پرداخت", percentage: 50 },
                    { code: "FINAL", title: "تحویل نهایی", percentage: 50 },
                ],
            },
            null,
            2
        )
    );
    const [pkgJson, setPkgJson] = useState("{}");

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const [sRes, pRes] = await Promise.allSettled([
                portalApi<unknown>(API.admin.services),
                portalApi<unknown>(API.admin.customPackages),
            ]);
            if (sRes.status === "fulfilled") {
                const list = extractItems<ServiceRow>(sRes.value);
                setServices(list);
                if (list[0]?.id) setSelectedServiceId((prev) => prev || list[0].id);
            }
            if (pRes.status === "fulfilled") setPackages(extractItems<PackageRow>(pRes.value));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    const handleCreateService = async (e: FormEvent) => {
        e.preventDefault();
        setBusy(true);
        try {
            await portalApi(API.admin.services, {
                method: "POST",
                body: JSON.stringify({ title: svcTitle.trim(), slug: svcSlug.trim() }),
            });
            setSvcTitle("");
            setSvcSlug("");
            setFeedback({ type: "success", text: "خدمت جدید ایجاد شد." });
            await load();
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ایجاد خدمت" });
        } finally {
            setBusy(false);
        }
    };

    const handleCreateCategory = async (e: FormEvent) => {
        e.preventDefault();
        if (!selectedServiceId || !catName.trim()) return;
        setBusy(true);
        try {
            await portalApi(API.admin.serviceCategories(selectedServiceId), {
                method: "POST",
                body: JSON.stringify({ name: catName.trim() }),
            });
            setCatName("");
            setFeedback({ type: "success", text: "دسته‌بندی اضافه شد." });
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در افزودن دسته‌بندی" });
        } finally {
            setBusy(false);
        }
    };

    const handleCreateCapability = async (e: FormEvent) => {
        e.preventDefault();
        if (!selectedServiceId || !capName.trim()) return;
        setBusy(true);
        try {
            await portalApi(API.admin.serviceCapabilities(selectedServiceId), {
                method: "POST",
                body: JSON.stringify({
                    name: capName.trim(),
                    unitPrice: Number(capPrice) || 0,
                    requiresTraining: capTraining,
                }),
            });
            setCapName("");
            setFeedback({ type: "success", text: "قابلیت قیمت‌گذاری‌شده اضافه شد." });
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در افزودن قابلیت" });
        } finally {
            setBusy(false);
        }
    };

    const handleCreatePlan = async (e: FormEvent) => {
        e.preventDefault();
        if (!selectedServiceId) return;
        setBusy(true);
        try {
            const parsed = JSON.parse(planJson) as {
                milestones?: Array<{ percentage?: number }>;
            };
            const totalPct = (parsed.milestones ?? []).reduce(
                (acc, m) => acc + Number(m.percentage || 0),
                0
            );
            if (parsed.milestones && totalPct !== 100) {
                throw new Error(`جمع درصد مراحل پرداخت باید دقیقاً 100٪ باشد (مقدار فعلی: ${totalPct}٪).`);
            }
            await portalApi(API.admin.servicePlans(selectedServiceId), {
                method: "POST",
                body: JSON.stringify(parsed),
            });
            setFeedback({ type: "success", text: "پلن با موفقیت ایجاد شد." });
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ایجاد پلن" });
        } finally {
            setBusy(false);
        }
    };

    const handleFinalizePackage = async (id: string) => {
        setBusy(true);
        try {
            await portalApi(API.admin.finalizeCustomPackage(id), { method: "POST" });
            setFeedback({ type: "success", text: "پکیج سفارشی نهایی شد." });
            await load();
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در نهایی‌سازی پکیج" });
        } finally {
            setBusy(false);
        }
    };

    const handleCreateCustomPkgAdmin = async () => {
        setBusy(true);
        try {
            await portalApi(API.admin.customPackages, {
                method: "POST",
                body: JSON.stringify(JSON.parse(pkgJson)),
            });
            setFeedback({ type: "success", text: "پکیج سفارشی ثبت شد." });
            await load();
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ثبت پکیج" });
        } finally {
            setBusy(false);
        }
    };

    return (
        <div>
            <SectionHeader
                title="کاتالوگ خدمات، پلن‌ها و پکیج‌های سفارشی"
                subtitle="مدیریت خدمات، دسته‌بندی‌ها، قابلیت‌های قیمت‌گذاری‌شده و اعتبارسنجی 100٪ مراحل پرداخت"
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
                    { id: "services", label: "خدمات و پلن‌ها", badge: services.length },
                    { id: "packages", label: "پکیج‌های سفارشی", badge: packages.length },
                ]}
            />

            {loading ? (
                <LoadingInline />
            ) : tab === "services" ? (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                    <GlassCard>
                        <h2 className="mb-3 text-base font-black text-slate-900 dark:text-white">
                            لیست خدمات
                        </h2>
                        <form onSubmit={handleCreateService} className="mb-4 space-y-2.5 border-b border-slate-200/70 pb-4 dark:border-white/10">
                            <Input value={svcTitle} onChange={(e) => setSvcTitle(e.target.value)} placeholder="عنوان خدمت" required />
                            <Input value={svcSlug} onChange={(e) => setSvcSlug(e.target.value)} placeholder="slug-url" dir="ltr" required />
                            <Button type="submit" size="sm" loading={busy}>
                                <Plus className="h-3.5 w-3.5" />
                                افزودن خدمت
                            </Button>
                        </form>
                        <div className="space-y-2">
                            {services.map((s) => (
                                <button
                                    key={s.id}
                                    type="button"
                                    onClick={() => setSelectedServiceId(s.id)}
                                    className={`w-full rounded-2xl border p-3 text-right transition ${
                                        selectedServiceId === s.id
                                            ? "border-cyan-400/60 bg-cyan-500/10"
                                            : "border-slate-200/70 hover:bg-slate-900/5 dark:border-white/10"
                                    }`}
                                >
                                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                                        {s.title || s.name || s.slug}
                                    </p>
                                    <p className="text-xs text-slate-500" dir="ltr">{s.slug || s.id}</p>
                                </button>
                            ))}
                        </div>
                    </GlassCard>

                    <div className="space-y-5 lg:col-span-2">
                        <GlassCard>
                            <h2 className="mb-3 text-base font-black text-slate-900 dark:text-white">
                                دسته‌بندی و قابلیت جدید (برای خدمت انتخاب‌شده)
                            </h2>
                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                <form onSubmit={handleCreateCategory} className="space-y-2.5">
                                    <Field label="نام دسته‌بندی">
                                        <Input value={catName} onChange={(e) => setCatName(e.target.value)} required />
                                    </Field>
                                    <Button type="submit" size="sm" variant="secondary" loading={busy} disabled={!selectedServiceId}>
                                        ثبت دسته‌بندی
                                    </Button>
                                </form>

                                <form onSubmit={handleCreateCapability} className="space-y-2.5">
                                    <Field label="نام قابلیت">
                                        <Input value={capName} onChange={(e) => setCapName(e.target.value)} required />
                                    </Field>
                                    <Field label="قیمت واحد (ریال)">
                                        <Input type="number" value={capPrice} onChange={(e) => setCapPrice(e.target.value)} />
                                    </Field>
                                    <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                                        <input
                                            type="checkbox"
                                            checked={capTraining}
                                            onChange={(e) => setCapTraining(e.target.checked)}
                                        />
                                        نیازمند ویدیوی آموزشی (آکادمی)
                                    </label>
                                    <Button type="submit" size="sm" loading={busy} disabled={!selectedServiceId}>
                                        ثبت قابلیت
                                    </Button>
                                </form>
                            </div>
                        </GlassCard>

                        <GlassCard>
                            <h2 className="mb-3 text-base font-black text-slate-900 dark:text-white">
                                ایجاد پلن با اعتبارسنجی 100٪ مراحل پرداخت
                            </h2>
                            <form onSubmit={handleCreatePlan} className="space-y-3">
                                <Textarea
                                    value={planJson}
                                    onChange={(e) => setPlanJson(e.target.value)}
                                    dir="ltr"
                                    className="min-h-[180px] font-mono text-xs"
                                />
                                <Button type="submit" loading={busy} disabled={!selectedServiceId}>
                                    ثبت پلن
                                </Button>
                            </form>
                        </GlassCard>
                    </div>
                </div>
            ) : (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                    <GlassCard>
                        <h2 className="mb-3 text-base font-black text-slate-900 dark:text-white">
                            لیست پکیج‌های سفارشی
                        </h2>
                        {packages.length === 0 ? (
                            <EmptyState title="پکیجی ثبت نشده" />
                        ) : (
                            <div className="space-y-2.5">
                                {packages.map((p) => (
                                    <div key={p.id} className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200/70 p-3.5 dark:border-white/10">
                                        <div>
                                            <p className="text-sm font-bold text-slate-900 dark:text-white">
                                                {p.title || p.id}
                                            </p>
                                            <p className="text-xs text-slate-500">{formatIrr(p.totalAmount)}</p>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <StatusBadge status={p.status} />
                                            <Button size="sm" variant="secondary" loading={busy} onClick={() => void handleFinalizePackage(p.id)}>
                                                <Check className="h-3.5 w-3.5" />
                                                نهایی‌سازی
                                            </Button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </GlassCard>
                    <GlassCard>
                        <h2 className="mb-3 text-base font-black text-slate-900 dark:text-white">
                            ایجاد پکیج سفارشی (ساخت خودکار حساب مشتری)
                        </h2>
                        <Textarea
                            value={pkgJson}
                            onChange={(e) => setPkgJson(e.target.value)}
                            dir="ltr"
                            className="min-h-[160px] font-mono text-xs"
                        />
                        <Button className="mt-3" loading={busy} onClick={() => void handleCreateCustomPkgAdmin()}>
                            ثبت پکیج توسط ادمین
                        </Button>
                    </GlassCard>
                </div>
            )}
        </div>
    );
}
