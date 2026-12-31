import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Download, RefreshCw, Trash2, Upload } from "lucide-react";
import { downloadBlob, portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { extractItems, formatBytes } from "../../shared/security/url";
import { useBusy } from "../../shared/hooks/useBusy";
import {
    Button,
    EmptyState,
    FeedbackBanner,
    Field,
    GlassCard,
    Input,
    LoadingInline,
    SectionHeader,
    Tabs,
    Textarea,
} from "../../shared/components/UiPrimitives";

export default function AdminStoragePage() {
    const [tab, setTab] = useState("assets");
    const [backends, setBackends] = useState<Array<Record<string, unknown>>>([]);
    const [rules, setRules] = useState<Array<Record<string, unknown>>>([]);
    const [assets, setAssets] = useState<Array<Record<string, unknown>>>([]);
    const [ruleCategory, setRuleCategory] = useState("TICKET_ATTACHMENT");
    const [ruleJson, setRuleJson] = useState('{"maxFileSizeBytes":10485760}');
    const [file, setFile] = useState<File | null>(null);
    const [loading, setLoading] = useState(true);
    const { isBusy, run } = useBusy();
    const [feedback, setFeedback] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const [bRes, rRes, aRes] = await Promise.allSettled([
                portalApi<unknown>(API.admin.storageBackends),
                portalApi<unknown>(API.admin.storageRoutingRules),
                portalApi<unknown>(API.admin.storageAssets),
            ]);
            if (bRes.status === "fulfilled") setBackends(extractItems(bRes.value));
            if (rRes.status === "fulfilled") setRules(extractItems(rRes.value));
            if (aRes.status === "fulfilled") setAssets(extractItems(aRes.value));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    const handleUpload = async (e: FormEvent) => {
        e.preventDefault();
        if (!file) return;
        await run("upload", async () => {
            try {
                const fd = new FormData();
                fd.append("file", file);
                await portalApi(API.admin.storageUpload, { method: "POST", body: fd });
                setFile(null);
                setFeedback({ type: "success", text: "فایل با موفقیت آپلود شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در آپلود" });
            }
        });
    };

    const handleSaveRule = async () => {
        await run("save-rule", async () => {
            try {
                await portalApi(API.admin.storageRoutingRule(ruleCategory.trim()), {
                    method: "PUT",
                    body: ruleJson,
                });
                setFeedback({ type: "success", text: "قانون مسیریابی ذخیره شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ذخیره قانون" });
            }
        });
    };

    return (
        <div>
            <SectionHeader
                title="مدیریت فضای ذخیره‌سازی و فایل‌ها"
                subtitle="بک‌اندهای ذخیره‌سازی، قوانین مسیریابی و سقف حجم فایل (maxFileSizeBytes)"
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
                    { id: "assets", label: "فایل‌ها", badge: assets.length },
                    { id: "backends", label: "بک‌اندها", badge: backends.length },
                    { id: "rules", label: "قوانین مسیریابی", badge: rules.length },
                ]}
            />

            {loading ? <LoadingInline /> : tab === "assets" ? (
                <div className="space-y-5">
                    <GlassCard>
                        <form onSubmit={handleUpload} className="flex flex-wrap items-end gap-3">
                            <div className="flex-1 min-w-[220px]">
                                <Field label="آپلود فایل جدید">
                                    <Input type="file" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
                                </Field>
                            </div>
                            <Button type="submit" loading={isBusy("upload")} disabled={!file}>
                                <Upload className="h-4 w-4" /> آپلود
                            </Button>
                        </form>
                    </GlassCard>
                    <GlassCard>
                        {assets.length === 0 ? <EmptyState title="فایلی ثبت نشده" /> : (
                            <div className="space-y-2">
                                {assets.map((a, i) => {
                                    const id = String(a.id ?? i);
                                    return (
                                        <div key={id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/70 p-3 dark:border-white/10">
                                            <div className="min-w-0">
                                                <p className="truncate text-sm font-bold text-slate-900 dark:text-white" dir="ltr">
                                                    {String(a.originalName ?? a.filename ?? id)}
                                                </p>
                                                <p className="text-xs text-slate-500">
                                                    {formatBytes(Number(a.sizeBytes ?? a.size ?? 0))}
                                                </p>
                                            </div>
                                            <div className="flex gap-1.5">
                                                <Button size="sm" variant="secondary" loading={isBusy(`dl-${id}`)} onClick={() => void run(`dl-${id}`, () => downloadBlob(API.storage.download(id), String(a.originalName ?? id)))}>
                                                    <Download className="h-3.5 w-3.5" />
                                                </Button>
                                                <Button size="sm" variant="secondary" loading={isBusy(`sync-${id}`)} onClick={() => void run(`sync-${id}`, () => portalApi(API.admin.syncStorageAsset(id), { method: "POST" }).then(load))}>
                                                    Sync
                                                </Button>
                                                <Button size="sm" variant="danger" loading={isBusy(`del-${id}`)} onClick={() => void run(`del-${id}`, () => portalApi(API.admin.deleteStorageAsset(id), { method: "DELETE" }).then(load))}>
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
            ) : tab === "backends" ? (
                <GlassCard>
                    {backends.length === 0 ? <EmptyState title="بک‌اندی تعریف نشده" /> : (
                        <div className="space-y-2">
                            {backends.map((b, i) => {
                                const id = String(b.id ?? i);
                                return (
                                    <div key={id} className="flex items-center justify-between rounded-2xl border border-slate-200/70 p-3 dark:border-white/10">
                                        <span className="text-sm font-bold">{String(b.name ?? b.driver ?? id)}</span>
                                        <Button size="sm" variant="secondary" loading={isBusy(`test-${id}`)} onClick={() => void run(`test-${id}`, () => portalApi(API.admin.testStorageBackend(id), { method: "POST" }).then(() => setFeedback({ type: "success", text: "تست اتصال موفق بود." })).catch((e: Error) => setFeedback({ type: "error", text: e.message })))}>
                                            تست اتصال
                                        </Button>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </GlassCard>
            ) : (
                <GlassCard className="space-y-3">
                    <Field label="دسته (Category)">
                        <Input value={ruleCategory} onChange={(e) => setRuleCategory(e.target.value)} dir="ltr" />
                    </Field>
                    <Textarea value={ruleJson} onChange={(e) => setRuleJson(e.target.value)} dir="ltr" className="min-h-[160px] font-mono text-xs" />
                    <Button loading={isBusy("save-rule")} onClick={() => void handleSaveRule()}>ذخیره قانون</Button>
                    <pre className="max-h-60 overflow-auto rounded-2xl bg-slate-950/5 p-3 text-xs dark:bg-black/30" dir="ltr">
                        {JSON.stringify(rules, null, 2)}
                    </pre>
                </GlassCard>
            )}
        </div>
    );
}
