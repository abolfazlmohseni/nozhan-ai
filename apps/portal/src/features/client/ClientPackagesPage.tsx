import { useCallback, useEffect, useState } from "react";
import { Calculator, PackagePlus, Send } from "lucide-react";
import { portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { extractItems, formatDateFa, formatIrr } from "../../shared/security/url";
import { useBusy } from "../../shared/hooks/useBusy";
import {
    Button,
    EmptyState,
    FeedbackBanner,
    Field,
    GlassCard,
    LoadingInline,
    SectionHeader,
    Select,
    StatusBadge,
    Textarea,
} from "../../shared/components/UiPrimitives";

interface ServiceItem {
    id: string;
    name?: string;
    title?: string;
    slug?: string;
}

interface CapabilityItem {
    id: string;
    name?: string;
    title?: string;
    unitPrice?: number | string;
    price?: number | string;
    description?: string;
}

interface CustomPackageRow {
    id: string;
    title?: string;
    status?: string;
    totalAmount?: number | string;
    createdAt?: string;
}

export default function ClientPackagesPage() {
    const [services, setServices] = useState<ServiceItem[]>([]);
    const [serviceId, setServiceId] = useState("");
    const [capabilities, setCapabilities] = useState<CapabilityItem[]>([]);
    const [selectedCaps, setSelectedCaps] = useState<string[]>([]);
    const [estimate, setEstimate] = useState<Record<string, unknown> | null>(null);
    const [note, setNote] = useState("");
    const [myPackages, setMyPackages] = useState<CustomPackageRow[]>([]);
    const [loading, setLoading] = useState(true);
    const { isBusy, run } = useBusy();
    const [feedback, setFeedback] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const [sRes, pRes] = await Promise.allSettled([
                portalApi<unknown>(API.public.services),
                portalApi<unknown>(API.customPackages.mine),
            ]);
            if (sRes.status === "fulfilled") {
                const list = extractItems<ServiceItem>(sRes.value);
                setServices(list);
                if (list[0]?.id) setServiceId((prev) => prev || list[0].id);
            }
            if (pRes.status === "fulfilled") {
                setMyPackages(extractItems<CustomPackageRow>(pRes.value));
            }
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    useEffect(() => {
        if (!serviceId) return;
        let cancelled = false;
        void (async () => {
            try {
                const builder = await portalApi<{ capabilities?: CapabilityItem[]; items?: CapabilityItem[] }>(
                    API.public.serviceBuilder(serviceId)
                );
                if (!cancelled) {
                    const list = builder?.capabilities ?? builder?.items ?? extractItems<CapabilityItem>(builder);
                    setCapabilities(list);
                    setSelectedCaps([]);
                    setEstimate(null);
                }
            } catch {
                if (!cancelled) setCapabilities([]);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [serviceId]);

    const toggleCap = (id: string) => {
        setSelectedCaps((prev) =>
            prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
        );
    };

    const handleEstimate = async () => {
        if (!serviceId) return;
        await run("estimate", async () => {
            try {
                const res = await portalApi<Record<string, unknown>>(
                    API.public.estimateCustomPackage(serviceId),
                    {
                        method: "POST",
                        body: JSON.stringify({ capabilityIds: selectedCaps }),
                    }
                );
                setEstimate(res);
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در برآورد قیمت" });
            }
        });
    };

    const handleSubmitPackage = async () => {
        if (!serviceId || selectedCaps.length === 0) {
            setFeedback({ type: "info", text: "حداقل یک قابلیت انتخاب کنید." });
            return;
        }
        await run("submitPackage", async () => {
            try {
                await portalApi(API.customPackages.create, {
                    method: "POST",
                    body: JSON.stringify({
                        serviceId,
                        capabilityIds: selectedCaps,
                        note: note.trim() || undefined,
                    }),
                });
                setNote("");
                setSelectedCaps([]);
                setEstimate(null);
                setFeedback({ type: "success", text: "پکیج سفارشی شما ثبت شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ثبت پکیج" });
            }
        });
    };

    return (
        <div>
            <SectionHeader
                title="پکیج‌ساز سفارشی"
                subtitle="قابلیت‌های مورد نیازتان را انتخاب کنید، برآورد لحظه‌ای بگیرید و سفارش پکیج ثبت نمایید."
            />

            {feedback && (
                <FeedbackBanner type={feedback.type} message={feedback.text} onDismiss={() => setFeedback(null)} />
            )}

            {loading ? (
                <LoadingInline />
            ) : (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                    <GlassCard className="lg:col-span-2">
                        <h2 className="mb-4 flex items-center gap-2 text-base font-black text-slate-900 dark:text-white">
                            <PackagePlus className="h-5 w-5 text-[#08738C] dark:text-cyan-400" />
                            ساخت پکیج جدید
                        </h2>
                        <Field label="انتخاب خدمت">
                            <Select value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
                                {services.map((s) => (
                                    <option key={s.id} value={s.id}>
                                        {s.title || s.name || s.slug || s.id}
                                    </option>
                                ))}
                            </Select>
                        </Field>

                        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                            {capabilities.length === 0 ? (
                                <p className="col-span-full text-xs text-slate-500">
                                    قابلیت قابل انتخابی برای این خدمت تعریف نشده است.
                                </p>
                            ) : (
                                capabilities.map((cap) => {
                                    const checked = selectedCaps.includes(cap.id);
                                    return (
                                        <button
                                            key={cap.id}
                                            type="button"
                                            onClick={() => toggleCap(cap.id)}
                                            className={`rounded-2xl border p-3.5 text-right transition ${
                                                checked
                                                    ? "border-cyan-400/70 bg-cyan-500/12"
                                                    : "border-slate-200/70 bg-white/40 hover:bg-white/75 dark:border-white/10 dark:bg-white/5"
                                            }`}
                                        >
                                            <div className="flex items-start justify-between gap-2">
                                                <span className="text-sm font-bold text-slate-900 dark:text-white">
                                                    {cap.title || cap.name || cap.id}
                                                </span>
                                                <span className="shrink-0 text-xs font-bold text-[#08738C] dark:text-cyan-300">
                                                    {formatIrr(cap.unitPrice ?? cap.price)}
                                                </span>
                                            </div>
                                            {cap.description && (
                                                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                                                    {cap.description}
                                                </p>
                                            )}
                                        </button>
                                    );
                                })
                            )}
                        </div>

                        <div className="mt-4">
                            <Field label="توضیحات تکمیلی">
                                <Textarea
                                    value={note}
                                    onChange={(e) => setNote(e.target.value)}
                                    placeholder="نیازهای خاص یا زمان‌بندی مدنظر..."
                                />
                            </Field>
                        </div>

                        <div className="mt-4 flex flex-wrap gap-2">
                            <Button variant="secondary" loading={isBusy("estimate")} onClick={() => void handleEstimate()}>
                                <Calculator className="h-4 w-4" />
                                برآورد قیمت ({selectedCaps.length})
                            </Button>
                            <Button loading={isBusy("submitPackage")} onClick={() => void handleSubmitPackage()}>
                                <Send className="h-4 w-4" />
                                ثبت سفارش پکیج
                            </Button>
                        </div>

                        {estimate && (
                            <pre className="mt-4 rounded-2xl bg-slate-950/5 p-3 text-xs text-slate-700 dark:bg-black/30 dark:text-slate-200" dir="ltr">
                                {JSON.stringify(estimate, null, 2)}
                            </pre>
                        )}
                    </GlassCard>

                    <GlassCard>
                        <h2 className="mb-3 text-base font-black text-slate-900 dark:text-white">
                            پکیج‌های ثبت‌شده من
                        </h2>
                        {myPackages.length === 0 ? (
                            <EmptyState title="پکیجی ثبت نکرده‌اید" />
                        ) : (
                            <div className="space-y-2.5">
                                {myPackages.map((p) => (
                                    <div key={p.id} className="rounded-2xl border border-slate-200/70 p-3.5 dark:border-white/10">
                                        <div className="flex items-center justify-between gap-2">
                                            <p className="text-sm font-bold text-slate-900 dark:text-white">
                                                {p.title || p.id.slice(0, 8)}
                                            </p>
                                            <StatusBadge status={p.status} />
                                        </div>
                                        <p className="mt-1 text-xs text-slate-500">
                                            {formatIrr(p.totalAmount)} · {formatDateFa(p.createdAt)}
                                        </p>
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
