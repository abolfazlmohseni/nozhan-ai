import { useCallback, useEffect, useState } from "react";
import { RefreshCw, Save } from "lucide-react";
import { portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { extractItems } from "../../shared/security/url";
import { useBusy } from "../../shared/hooks/useBusy";
import {
    Button,
    EmptyState,
    FeedbackBanner,
    GlassCard,
    LoadingInline,
    SectionHeader,
    Tabs,
    Textarea,
} from "../../shared/components/UiPrimitives";

export default function AdminSmsPage() {
    const [tab, setTab] = useState("senders");
    const [senders, setSenders] = useState<Array<Record<string, unknown>>>([]);
    const [patterns, setPatterns] = useState<Array<Record<string, unknown>>>([]);
    const [logs, setLogs] = useState<Array<Record<string, unknown>>>([]);
    const [registry, setRegistry] = useState<unknown>(null);
    const [bindingsJson, setBindingsJson] = useState("{}");
    const [loading, setLoading] = useState(true);
    const { isBusy, run } = useBusy();
    const [feedback, setFeedback] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const [sRes, pRes, rRes, bRes, lRes] = await Promise.allSettled([
                portalApi<unknown>(API.admin.smsSenders),
                portalApi<unknown>(API.admin.smsPatterns),
                portalApi<unknown>(API.admin.smsEventRegistry),
                portalApi<unknown>(API.admin.smsEventBindings),
                portalApi<unknown>(API.admin.smsLogs),
            ]);
            if (sRes.status === "fulfilled") setSenders(extractItems(sRes.value));
            if (pRes.status === "fulfilled") setPatterns(extractItems(pRes.value));
            if (rRes.status === "fulfilled") setRegistry(rRes.value);
            if (bRes.status === "fulfilled") setBindingsJson(JSON.stringify(bRes.value, null, 2));
            if (lRes.status === "fulfilled") setLogs(extractItems(lRes.value));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    const syncSenders = async () => {
        await run("sync-senders", async () => {
            try {
                await portalApi(API.admin.smsSendersSync, { method: "POST" });
                setFeedback({ type: "success", text: "خطوط ارسال پیامک همگام‌سازی شدند." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در همگام‌سازی خطوط" });
            }
        });
    };

    const syncPatterns = async () => {
        await run("sync-patterns", async () => {
            try {
                await portalApi(API.admin.smsPatternsSync, { method: "POST" });
                setFeedback({ type: "success", text: "الگوهای پیامک همگام‌سازی شدند." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در همگام‌سازی الگوها" });
            }
        });
    };

    const saveBindings = async () => {
        await run("save-bindings", async () => {
            try {
                await portalApi(API.admin.smsEventBindings, { method: "PUT", body: bindingsJson });
                setFeedback({ type: "success", text: "اتصال رویدادهای پیامکی ذخیره شد." });
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ذخیره اتصالات" });
            }
        });
    };

    return (
        <div>
            <SectionHeader
                title="مدیریت پیامک، خطوط و الگوها"
                subtitle="همگام‌سازی خطوط و الگوها، اتصال رویدادهای سیستم و بررسی لاگ ارسال‌ها"
                actions={
                    <div className="flex flex-wrap gap-2">
                        <Button variant="secondary" loading={isBusy("sync-senders")} onClick={() => void syncSenders()}>همگام‌سازی خطوط</Button>
                        <Button variant="secondary" loading={isBusy("sync-patterns")} onClick={() => void syncPatterns()}>همگام‌سازی الگوها</Button>
                        <Button variant="secondary" loading={isBusy("refresh")} onClick={() => void run("refresh", load)}><RefreshCw className="h-4 w-4" /></Button>
                    </div>
                }
            />
            {feedback && (
                <FeedbackBanner type={feedback.type} message={feedback.text} onDismiss={() => setFeedback(null)} />
            )}

            <Tabs
                active={tab}
                onChange={setTab}
                tabs={[
                    { id: "senders", label: "خطوط", badge: senders.length },
                    { id: "patterns", label: "الگوها", badge: patterns.length },
                    { id: "bindings", label: "اتصال رویدادها" },
                    { id: "logs", label: "لاگ ارسال‌ها", badge: logs.length },
                ]}
            />

            {loading ? <LoadingInline /> : tab === "senders" ? (
                <GlassCard>
                    {senders.length === 0 ? <EmptyState title="خط ارسالی ثبت نشده" /> : (
                        <pre className="max-h-96 overflow-auto rounded-2xl bg-slate-950/5 p-3 text-xs dark:bg-black/30" dir="ltr">
                            {JSON.stringify(senders, null, 2)}
                        </pre>
                    )}
                </GlassCard>
            ) : tab === "patterns" ? (
                <GlassCard>
                    {patterns.length === 0 ? <EmptyState title="الگویی ثبت نشده" /> : (
                        <pre className="max-h-96 overflow-auto rounded-2xl bg-slate-950/5 p-3 text-xs dark:bg-black/30" dir="ltr">
                            {JSON.stringify(patterns, null, 2)}
                        </pre>
                    )}
                </GlassCard>
            ) : tab === "bindings" ? (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                    <GlassCard>
                        <h2 className="mb-2 text-base font-black text-slate-900 dark:text-white">رجیستری رویدادها</h2>
                        <pre className="max-h-80 overflow-auto rounded-2xl bg-slate-950/5 p-3 text-xs dark:bg-black/30" dir="ltr">
                            {JSON.stringify(registry ?? {}, null, 2)}
                        </pre>
                    </GlassCard>
                    <GlassCard>
                        <h2 className="mb-2 text-base font-black text-slate-900 dark:text-white">ویرایش Bindings (JSON)</h2>
                        <Textarea value={bindingsJson} onChange={(e) => setBindingsJson(e.target.value)} dir="ltr" className="min-h-[240px] font-mono text-xs" />
                        <Button className="mt-3" loading={isBusy("save-bindings")} onClick={() => void saveBindings()}><Save className="h-4 w-4" /> ذخیره</Button>
                    </GlassCard>
                </div>
            ) : (
                <GlassCard>
                    {logs.length === 0 ? <EmptyState title="لاگی یافت نشد" /> : (
                        <pre className="max-h-96 overflow-auto rounded-2xl bg-slate-950/5 p-3 text-xs dark:bg-black/30" dir="ltr">
                            {JSON.stringify(logs, null, 2)}
                        </pre>
                    )}
                </GlassCard>
            )}
        </div>
    );
}
