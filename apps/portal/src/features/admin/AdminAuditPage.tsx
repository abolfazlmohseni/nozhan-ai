import { useCallback, useEffect, useState } from "react";
import { Archive, CheckCircle2, Download, RefreshCw, XCircle } from "lucide-react";
import { downloadBlob, portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { extractItems, formatDateFa } from "../../shared/security/url";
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
    StatusBadge,
    Tabs,
    Textarea,
} from "../../shared/components/UiPrimitives";

export default function AdminAuditPage() {
    const [tab, setTab] = useState("logs");
    const [logs, setLogs] = useState<Array<Record<string, unknown>>>([]);
    const [archives, setArchives] = useState<Array<Record<string, unknown>>>([]);
    const [phoneReqs, setPhoneReqs] = useState<Array<Record<string, unknown>>>([]);
    const [retentionJson, setRetentionJson] = useState("{}");
    const [search, setSearch] = useState("");
    const [loading, setLoading] = useState(true);
    const { isBusy, run } = useBusy();
    const [feedback, setFeedback] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const [lRes, aRes, rRes, pRes] = await Promise.allSettled([
                portalApi<unknown>(API.admin.auditLogs, { query: search ? { q: search } : undefined }),
                portalApi<unknown>(API.admin.auditArchives),
                portalApi<unknown>(API.admin.auditRetention),
                portalApi<unknown>(API.admin.phoneChangeRequests),
            ]);
            if (lRes.status === "fulfilled") setLogs(extractItems(lRes.value));
            if (aRes.status === "fulfilled") setArchives(extractItems(aRes.value));
            if (rRes.status === "fulfilled") setRetentionJson(JSON.stringify(rRes.value, null, 2));
            if (pRes.status === "fulfilled") setPhoneReqs(extractItems(pRes.value));
        } finally {
            setLoading(false);
        }
    }, [search]);

    useEffect(() => {
        void load();
    }, [load]);

    const handleArchivePrune = async (dryRun: boolean) => {
        await run(dryRun ? "prune-dry" : "prune-real", async () => {
            try {
                const res = await portalApi(API.admin.auditArchivePrune, {
                    method: "POST",
                    body: JSON.stringify({ dryRun }),
                });
                setFeedback({
                    type: "info",
                    text: `${dryRun ? "شبیه‌سازی (Dry Run)" : "آرشیو و پاک‌سازی"} انجام شد: ${JSON.stringify(res)}`,
                });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در آرشیو" });
            }
        });
    };

    const reviewPhoneChange = async (id: string, decision: "APPROVED" | "REJECTED") => {
        await run(`phone-${id}-${decision}`, async () => {
            try {
                await portalApi(API.admin.reviewPhoneChange(id), {
                    method: "POST",
                    body: JSON.stringify({ decision }),
                });
                setFeedback({ type: "success", text: `درخواست تغییر شماره ${decision === "APPROVED" ? "تایید" : "رد"} شد.` });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در بررسی درخواست" });
            }
        });
    };

    return (
        <div>
            <SectionHeader
                title="لاگ حسابرسی، آرشیو سرد و تغییر شماره"
                subtitle="جستجو در رویدادهای امنیتی، سیاست نگهداری، آرشیو سرد و بررسی درخواست‌های تغییر موبایل"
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
                    { id: "logs", label: "لاگ‌ها", badge: logs.length },
                    { id: "archives", label: "آرشیو سرد و نگهداری", badge: archives.length },
                    { id: "phone", label: "تغییر شماره موبایل", badge: phoneReqs.length },
                ]}
            />

            {loading ? <LoadingInline /> : tab === "logs" ? (
                <GlassCard>
                    <div className="mb-4 flex items-end gap-2">
                        <div className="max-w-md flex-1">
                            <Field label="جستجو در لاگ‌ها">
                                <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="اکشن، کاربر یا IP..." />
                            </Field>
                        </div>
                        <Button variant="secondary" onClick={() => void load()}>جستجو</Button>
                    </div>
                    {logs.length === 0 ? <EmptyState title="لاگی یافت نشد" /> : (
                        <div className="space-y-2">
                            {logs.slice(0, 50).map((l, i) => (
                                <div key={String(l.id ?? i)} className="rounded-2xl border border-slate-200/70 p-3 text-xs dark:border-white/10">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <span className="font-bold text-slate-900 dark:text-white" dir="ltr">
                                            {String(l.action ?? l.event ?? "EVENT")}
                                        </span>
                                        <span className="text-slate-500" dir="ltr">
                                            {String(l.ip ?? "")} · {formatDateFa(l.createdAt as string)}
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </GlassCard>
            ) : tab === "archives" ? (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                    <GlassCard className="space-y-3">
                        <h2 className="text-base font-black text-slate-900 dark:text-white">سیاست نگهداری (Retention)</h2>
                        <Textarea value={retentionJson} onChange={(e) => setRetentionJson(e.target.value)} dir="ltr" className="min-h-[180px] font-mono text-xs" />
                        <div className="flex flex-wrap gap-2">
                            <Button loading={isBusy("save-ret")} onClick={() => void run("save-ret", () => portalApi(API.admin.auditRetention, { method: "PUT", body: retentionJson }).then(() => setFeedback({ type: "success", text: "سیاست نگهداری ذخیره شد." })))}>
                                ذخیره سیاست
                            </Button>
                            <Button variant="secondary" loading={isBusy("prune-dry")} onClick={() => void handleArchivePrune(true)}>
                                <Archive className="h-4 w-4" /> شبیه‌سازی آرشیو
                            </Button>
                            <Button variant="danger" loading={isBusy("prune-real")} onClick={() => void handleArchivePrune(false)}>
                                اجرای آرشیو واقعی
                            </Button>
                        </div>
                    </GlassCard>
                    <GlassCard>
                        <h2 className="mb-3 text-base font-black text-slate-900 dark:text-white">آرشیوهای سرد</h2>
                        {archives.length === 0 ? <EmptyState title="آرشیوی موجود نیست" /> : (
                            <div className="space-y-2">
                                {archives.map((a, i) => {
                                    const id = String(a.id ?? i);
                                    return (
                                        <div key={id} className="flex items-center justify-between rounded-2xl border border-slate-200/70 p-3 dark:border-white/10">
                                            <span className="text-xs font-bold" dir="ltr">{id}</span>
                                            <Button size="sm" variant="secondary" onClick={() => void downloadBlob(API.admin.auditArchiveDownload(id), `audit-${id}.gz`)}>
                                                <Download className="h-3.5 w-3.5" /> دانلود
                                            </Button>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </GlassCard>
                </div>
            ) : (
                <GlassCard>
                    {phoneReqs.length === 0 ? <EmptyState title="درخواستی در انتظار بررسی نیست" /> : (
                        <div className="space-y-2.5">
                            {phoneReqs.map((r, i) => {
                                const id = String(r.id ?? i);
                                return (
                                    <div key={id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/70 p-3.5 dark:border-white/10">
                                        <div>
                                            <p className="text-sm font-bold text-slate-900 dark:text-white" dir="ltr">
                                                {String(r.oldPhone ?? "")} → {String(r.newPhone ?? "")}
                                            </p>
                                            <p className="text-xs text-slate-500">{String(r.reason ?? "—")}</p>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <StatusBadge status={String(r.status ?? "PENDING")} />
                                            <Button size="sm" loading={isBusy(`phone-${id}-APPROVED`)} onClick={() => void reviewPhoneChange(id, "APPROVED")}>
                                                <CheckCircle2 className="h-3.5 w-3.5" /> تایید
                                            </Button>
                                            <Button size="sm" variant="danger" loading={isBusy(`phone-${id}-REJECTED`)} onClick={() => void reviewPhoneChange(id, "REJECTED")}>
                                                <XCircle className="h-3.5 w-3.5" /> رد
                                            </Button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </GlassCard>
            )}
        </div>
    );
}
