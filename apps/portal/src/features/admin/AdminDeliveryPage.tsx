import { useCallback, useEffect, useState } from "react";
import { RefreshCw, Save } from "lucide-react";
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

export default function AdminDeliveryPage() {
    const [tab, setTab] = useState("revisions");
    const [revisions, setRevisions] = useState<Array<Record<string, unknown>>>([]);
    const [settingsJson, setSettingsJson] = useState("{}");
    const [projectId, setProjectId] = useState("");
    const [allowance, setAllowance] = useState("3");
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [feedback, setFeedback] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const [rRes, sRes] = await Promise.allSettled([
                portalApi<unknown>(API.admin.revisions),
                portalApi<unknown>(API.admin.deliverySettings),
            ]);
            if (rRes.status === "fulfilled") setRevisions(extractItems(rRes.value));
            if (sRes.status === "fulfilled") setSettingsJson(JSON.stringify(sRes.value, null, 2));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    const revisionAction = async (id: string, act: "quote" | "start" | "deliver" | "reject") => {
        setBusy(true);
        try {
            const path =
                act === "quote"
                    ? API.admin.quoteRevision(id)
                    : act === "start"
                      ? API.admin.startRevision(id)
                      : act === "deliver"
                        ? API.admin.deliverRevision(id)
                        : API.admin.rejectRevision(id);
            await portalApi(path, { method: "POST", body: JSON.stringify({}) });
            setFeedback({ type: "success", text: `عملیات ${act} روی ریویژن انجام شد.` });
            await load();
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در عملیات ریویژن" });
        } finally {
            setBusy(false);
        }
    };

    const handleSaveSettings = async () => {
        setBusy(true);
        try {
            await portalApi(API.admin.deliverySettings, {
                method: "PUT",
                body: settingsJson,
            });
            setFeedback({ type: "success", text: "تنظیمات تحویل ذخیره شد." });
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ذخیره تنظیمات" });
        } finally {
            setBusy(false);
        }
    };

    const handleProjectAction = async (kind: "start" | "submit" | "allowance") => {
        if (!projectId.trim()) return;
        setBusy(true);
        try {
            if (kind === "allowance") {
                await portalApi(API.admin.revisionAllowance(projectId.trim()), {
                    method: "PUT",
                    body: JSON.stringify({ freeRevisions: Number(allowance) || 0 }),
                });
            } else {
                await portalApi(
                    kind === "start"
                        ? API.admin.startDelivery(projectId.trim())
                        : API.admin.submitDeliveryReview(projectId.trim()),
                    { method: "POST" }
                );
            }
            setFeedback({ type: "success", text: "عملیات روی پروژه انجام شد." });
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در عملیات پروژه" });
        } finally {
            setBusy(false);
        }
    };

    return (
        <div>
            <SectionHeader
                title="تحویل پروژه، ریویژن‌ها و تایمرها"
                subtitle="مدیریت فرآیند ریویژن (quote/start/deliver/reject)، سهمیه اصلاح و تنظیمات تحویل"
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
                    { id: "revisions", label: "صف ریویژن‌ها", badge: revisions.length },
                    { id: "project", label: "عملیات پروژه" },
                    { id: "settings", label: "تنظیمات تحویل" },
                ]}
            />

            {loading ? (
                <LoadingInline />
            ) : tab === "revisions" ? (
                <GlassCard>
                    {revisions.length === 0 ? (
                        <EmptyState title="ریویژنی ثبت نشده" />
                    ) : (
                        <div className="space-y-2.5">
                            {revisions.map((r, idx) => {
                                const id = String(r.id ?? idx);
                                return (
                                    <div key={id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/70 p-3.5 dark:border-white/10">
                                        <div>
                                            <p className="text-sm font-bold text-slate-900 dark:text-white">
                                                {String(r.title ?? id)}
                                            </p>
                                            <StatusBadge status={String(r.status ?? "")} />
                                        </div>
                                        <div className="flex flex-wrap gap-1.5">
                                            <Button size="sm" variant="secondary" onClick={() => void revisionAction(id, "quote")}>قیمت‌گذاری</Button>
                                            <Button size="sm" variant="secondary" onClick={() => void revisionAction(id, "start")}>شروع</Button>
                                            <Button size="sm" onClick={() => void revisionAction(id, "deliver")}>تحویل</Button>
                                            <Button size="sm" variant="danger" onClick={() => void revisionAction(id, "reject")}>رد</Button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </GlassCard>
            ) : tab === "project" ? (
                <GlassCard className="max-w-xl space-y-3">
                    <Field label="شناسه پروژه (Project ID)">
                        <Input value={projectId} onChange={(e) => setProjectId(e.target.value)} dir="ltr" />
                    </Field>
                    <Field label="سقف ریویژن رایگان">
                        <Input type="number" value={allowance} onChange={(e) => setAllowance(e.target.value)} />
                    </Field>
                    <div className="flex flex-wrap gap-2">
                        <Button loading={busy} onClick={() => void handleProjectAction("start")}>شروع تحویل</Button>
                        <Button variant="secondary" loading={busy} onClick={() => void handleProjectAction("submit")}>ارسال برای بازبینی</Button>
                        <Button variant="secondary" loading={busy} onClick={() => void handleProjectAction("allowance")}>ثبت سقف ریویژن</Button>
                    </div>
                </GlassCard>
            ) : (
                <GlassCard>
                    <Textarea
                        value={settingsJson}
                        onChange={(e) => setSettingsJson(e.target.value)}
                        dir="ltr"
                        className="min-h-[220px] font-mono text-xs"
                    />
                    <Button className="mt-3" loading={busy} onClick={() => void handleSaveSettings()}>
                        <Save className="h-4 w-4" />
                        ذخیره تنظیمات
                    </Button>
                </GlassCard>
            )}
        </div>
    );
}
