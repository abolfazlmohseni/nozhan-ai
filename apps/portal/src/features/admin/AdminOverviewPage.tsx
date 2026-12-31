import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
    Activity,
    Building2,
    CreditCard,
    GraduationCap,
    Play,
    RefreshCw,
    ShieldCheck,
    VideoOff,
} from "lucide-react";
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
    StatCard,
    StatusBadge,
} from "../../shared/components/UiPrimitives";

interface JobItem {
    key?: string;
    name?: string;
    status?: string;
    lastRunAt?: string;
}

export default function AdminOverviewPage() {
    const [jobs, setJobs] = useState<JobItem[]>([]);
    const [missingVideos, setMissingVideos] = useState<Array<Record<string, unknown>>>([]);
    const [auditStats, setAuditStats] = useState<Record<string, unknown> | null>(null);
    const [loading, setLoading] = useState(true);
    const { isBusy, run } = useBusy();
    const [feedback, setFeedback] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const [jRes, mRes, aRes] = await Promise.allSettled([
                portalApi<unknown>(API.admin.jobsStatus),
                portalApi<unknown>(API.admin.academyMissingVideos),
                portalApi<Record<string, unknown>>(API.admin.auditStats),
            ]);
            if (jRes.status === "fulfilled") {
                const raw = jRes.value;
                if (Array.isArray(raw)) {
                    setJobs(raw as JobItem[]);
                } else if (raw && typeof raw === "object") {
                    const list = extractItems<JobItem>(raw, ["jobs", "items", "data"]);
                    setJobs(
                        list.length > 0
                            ? list
                            : Object.entries(raw as Record<string, unknown>).map(([k, v]) => ({
                                  key: k,
                                  name: k,
                                  status:
                                      v && typeof v === "object"
                                          ? String((v as Record<string, unknown>).status ?? "READY")
                                          : String(v ?? "READY"),
                              }))
                    );
                }
            }
            if (mRes.status === "fulfilled") setMissingVideos(extractItems(mRes.value));
            if (aRes.status === "fulfilled") setAuditStats(aRes.value);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    const runJob = async (key: string) => {
        await run(`job-${key}`, async () => {
            try {
                await portalApi(API.admin.jobRun(key), { method: "POST" });
                setFeedback({ type: "success", text: `جاب «${key}» با موفقیت اجرا شد.` });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در اجرای جاب" });
            }
        });
    };

    return (
        <div>
            <SectionHeader
                title="پیشخوان مدیریت نوژان"
                subtitle="پایش جاب‌های سیستمی، هشدار ویدیوهای مفقود آکادمی و خلاصه حسابرسی"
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

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard
                    label="جاب‌های سیستمی"
                    value={jobs.length}
                    icon={<Activity className="h-5 w-5" />}
                    accent="cyan"
                />
                <StatCard
                    label="ویدیوهای مفقود آکادمی"
                    value={missingVideos.length}
                    icon={<VideoOff className="h-5 w-5" />}
                    accent={missingVideos.length > 0 ? "rose" : "emerald"}
                />
                <StatCard
                    label="کل رویدادهای حسابرسی"
                    value={String(auditStats?.totalLogs ?? auditStats?.total ?? "—")}
                    icon={<ShieldCheck className="h-5 w-5" />}
                    accent="neutral"
                />
                <StatCard
                    label="دسترسی سریع مالی"
                    value="فعال"
                    icon={<CreditCard className="h-5 w-5" />}
                    accent="amber"
                />
            </div>

            {loading ? (
                <LoadingInline />
            ) : (
                <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-2">
                    <GlassCard>
                        <h2 className="mb-3 text-base font-black text-slate-900 dark:text-white">
                            وضعیت جاب‌های زمان‌بندی‌شده
                        </h2>
                        {jobs.length === 0 ? (
                            <EmptyState title="جابی گزارش نشد" />
                        ) : (
                            <div className="space-y-2.5">
                                {jobs.map((j, idx) => {
                                    const key = j.key || j.name || `job-${idx}`;
                                    return (
                                        <div key={key} className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200/70 p-3.5 dark:border-white/10">
                                            <div>
                                                <p className="text-sm font-bold text-slate-900 dark:text-white" dir="ltr">
                                                    {key}
                                                </p>
                                                <div className="mt-1">
                                                    <StatusBadge status={j.status} />
                                                </div>
                                            </div>
                                            <Button size="sm" variant="secondary" loading={isBusy(`job-${key}`)} onClick={() => void runJob(key)}>
                                                <Play className="h-3.5 w-3.5" />
                                                اجرای دستی
                                            </Button>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </GlassCard>

                    <GlassCard>
                        <div className="mb-3 flex items-center justify-between">
                            <h2 className="text-base font-black text-slate-900 dark:text-white">
                                هشدار ویدیوهای مفقود آکادمی
                            </h2>
                            <Link to="/admin/academy" className="text-xs font-bold text-[#08738C] hover:underline dark:text-cyan-400">
                                مدیریت آکادمی
                            </Link>
                        </div>
                        {missingVideos.length === 0 ? (
                            <EmptyState title="همه ویدیوها کامل هستند" />
                        ) : (
                            <div className="space-y-2">
                                {missingVideos.slice(0, 6).map((v, i) => (
                                    <div key={String(v.id ?? i)} className="rounded-2xl border border-rose-300/50 bg-rose-500/8 p-3 text-xs font-bold text-rose-800 dark:border-rose-400/25 dark:text-rose-200">
                                        {String(v.title ?? v.name ?? v.id ?? `مورد ${i + 1}`)}
                                    </div>
                                ))}
                            </div>
                        )}

                        <div className="mt-5 grid grid-cols-2 gap-2">
                            <Link to="/admin/companies" className="flex items-center gap-2 rounded-2xl border border-slate-200/70 p-3 text-xs font-bold hover:bg-slate-900/5 dark:border-white/10">
                                <Building2 className="h-4 w-4 text-[#08738C] dark:text-cyan-400" />
                                شرکت‌ها و KYC
                            </Link>
                            <Link to="/admin/academy" className="flex items-center gap-2 rounded-2xl border border-slate-200/70 p-3 text-xs font-bold hover:bg-slate-900/5 dark:border-white/10">
                                <GraduationCap className="h-4 w-4 text-[#08738C] dark:text-cyan-400" />
                                آکادمی و آموزش
                            </Link>
                        </div>
                    </GlassCard>
                </div>
            )}
        </div>
    );
}
