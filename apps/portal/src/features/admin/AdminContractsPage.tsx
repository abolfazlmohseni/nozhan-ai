import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Ban, RefreshCw, Save } from "lucide-react";
import { portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { extractItems, formatDateFa } from "../../shared/security/url";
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

export default function AdminContractsPage() {
    const [tab, setTab] = useState("contracts");
    const [contracts, setContracts] = useState<Array<Record<string, unknown>>>([]);
    const [settingsJson, setSettingsJson] = useState("{}");
    const [paramsJson, setParamsJson] = useState("[]");
    const [localesJson, setLocalesJson] = useState("[]");
    const [termReason, setTermReason] = useState("");
    const [planId, setPlanId] = useState("");
    const [templateJson, setTemplateJson] = useState('{"version":"1.0","body":"متن قالب قرارداد"}');
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [feedback, setFeedback] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const [cRes, sRes, pRes, lRes] = await Promise.allSettled([
                portalApi<unknown>(API.admin.contracts),
                portalApi<unknown>(API.admin.contractSettings),
                portalApi<unknown>(API.admin.contractParameters),
                portalApi<unknown>(API.admin.contractLocales),
            ]);
            if (cRes.status === "fulfilled") setContracts(extractItems(cRes.value));
            if (sRes.status === "fulfilled") setSettingsJson(JSON.stringify(sRes.value, null, 2));
            if (pRes.status === "fulfilled") setParamsJson(JSON.stringify(pRes.value, null, 2));
            if (lRes.status === "fulfilled") setLocalesJson(JSON.stringify(lRes.value, null, 2));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    const handleTerminate = async (id: string) => {
        setBusy(true);
        try {
            await portalApi(API.admin.terminateContract(id), {
                method: "POST",
                body: JSON.stringify({ reason: termReason.trim() || "فسخ توسط مدیر" }),
            });
            setFeedback({ type: "info", text: "قرارداد فسخ (terminate) شد." });
            await load();
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در فسخ قرارداد" });
        } finally {
            setBusy(false);
        }
    };

    const handleSaveSettingsByType = async (type: "INDIVIDUAL" | "ORGANIZATION") => {
        setBusy(true);
        try {
            await portalApi(API.admin.contractSettingsByType(type), {
                method: "PUT",
                body: settingsJson,
            });
            setFeedback({ type: "success", text: `تنظیمات فروشنده/مالیات (${type}) ذخیره شد.` });
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ذخیره تنظیمات" });
        } finally {
            setBusy(false);
        }
    };

    const handleCreateParam = async (e: FormEvent) => {
        e.preventDefault();
        setBusy(true);
        try {
            await portalApi(API.admin.contractParameters, {
                method: "POST",
                body: paramsJson,
            });
            setFeedback({ type: "success", text: "پارامتر جدید ایجاد شد." });
            await load();
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ایجاد پارامتر" });
        } finally {
            setBusy(false);
        }
    };

    const handleCreateTemplate = async (e: FormEvent) => {
        e.preventDefault();
        if (!planId.trim()) return;
        setBusy(true);
        try {
            await portalApi(API.admin.planTemplates(planId.trim()), {
                method: "POST",
                body: templateJson,
            });
            setFeedback({ type: "success", text: "نسخه جدید قالب قرارداد ایجاد شد." });
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ثبت قالب" });
        } finally {
            setBusy(false);
        }
    };

    return (
        <div>
            <SectionHeader
                title="مدیریت قراردادها، مالیات و قالب‌ها"
                subtitle="پایش و فسخ قراردادها، تنظیمات فروشنده و مالیات، پارامترهای سفارشی و لوکال PDF"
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
                    { id: "contracts", label: "قراردادها", badge: contracts.length },
                    { id: "settings", label: "فروشنده و مالیات" },
                    { id: "params", label: "پارامترها و لوکال‌ها" },
                    { id: "templates", label: "قالب قرارداد پلن" },
                ]}
            />

            {loading ? (
                <LoadingInline />
            ) : tab === "contracts" ? (
                <GlassCard>
                    <div className="mb-4 max-w-md">
                        <Field label="دلیل فسخ پیش‌فرض">
                            <Input value={termReason} onChange={(e) => setTermReason(e.target.value)} placeholder="اختیاری" />
                        </Field>
                    </div>
                    {contracts.length === 0 ? (
                        <EmptyState title="قراردادی یافت نشد" />
                    ) : (
                        <div className="space-y-2.5">
                            {contracts.map((c, idx) => {
                                const id = String(c.id ?? idx);
                                return (
                                    <div key={id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/70 p-3.5 dark:border-white/10">
                                        <div>
                                            <p className="text-sm font-bold text-slate-900 dark:text-white">
                                                {String(c.title ?? c.code ?? id)}
                                            </p>
                                            <p className="text-xs text-slate-500">
                                                {formatDateFa(c.createdAt as string)}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <StatusBadge status={String(c.status ?? "")} />
                                            <Button size="sm" variant="danger" loading={busy} onClick={() => void handleTerminate(id)}>
                                                <Ban className="h-3.5 w-3.5" />
                                                فسخ
                                            </Button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </GlassCard>
            ) : tab === "settings" ? (
                <GlassCard>
                    <h2 className="mb-3 text-base font-black text-slate-900 dark:text-white">
                        تنظیمات فروشنده و مالیات (JSON)
                    </h2>
                    <Textarea
                        value={settingsJson}
                        onChange={(e) => setSettingsJson(e.target.value)}
                        dir="ltr"
                        className="min-h-[240px] font-mono text-xs"
                    />
                    <div className="mt-3 flex gap-2">
                        <Button loading={busy} onClick={() => void handleSaveSettingsByType("INDIVIDUAL")}>
                            <Save className="h-4 w-4" />
                            ذخیره برای حقیقی
                        </Button>
                        <Button variant="secondary" loading={busy} onClick={() => void handleSaveSettingsByType("ORGANIZATION")}>
                            <Save className="h-4 w-4" />
                            ذخیره برای حقوقی
                        </Button>
                    </div>
                </GlassCard>
            ) : tab === "params" ? (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                    <GlassCard>
                        <h2 className="mb-3 text-base font-black text-slate-900 dark:text-white">
                            پارامترهای سفارشی
                        </h2>
                        <form onSubmit={handleCreateParam} className="space-y-3">
                            <Textarea
                                value={paramsJson}
                                onChange={(e) => setParamsJson(e.target.value)}
                                dir="ltr"
                                className="min-h-[220px] font-mono text-xs"
                            />
                            <Button type="submit" loading={busy}>ثبت پارامتر جدید</Button>
                        </form>
                    </GlassCard>
                    <GlassCard>
                        <h2 className="mb-3 text-base font-black text-slate-900 dark:text-white">
                            لوکال‌های PDF قرارداد
                        </h2>
                        <pre className="max-h-72 overflow-auto rounded-2xl bg-slate-950/5 p-3 text-xs dark:bg-black/30" dir="ltr">
                            {localesJson}
                        </pre>
                    </GlassCard>
                </div>
            ) : (
                <GlassCard>
                    <h2 className="mb-3 text-base font-black text-slate-900 dark:text-white">
                        ایجاد نسخه قالب قرارداد برای پلن
                    </h2>
                    <form onSubmit={handleCreateTemplate} className="space-y-3">
                        <Field label="شناسه پلن (Plan ID)">
                            <Input value={planId} onChange={(e) => setPlanId(e.target.value)} dir="ltr" required />
                        </Field>
                        <Textarea
                            value={templateJson}
                            onChange={(e) => setTemplateJson(e.target.value)}
                            dir="ltr"
                            className="min-h-[180px] font-mono text-xs"
                        />
                        <Button type="submit" loading={busy}>ثبت نسخه قالب</Button>
                    </form>
                </GlassCard>
            )}
        </div>
    );
}
