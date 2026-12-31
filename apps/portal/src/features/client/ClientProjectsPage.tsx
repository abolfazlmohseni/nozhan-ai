import { useCallback, useEffect, useState, type FormEvent } from "react";
import { FolderKanban, Globe, PlusCircle, RefreshCw } from "lucide-react";
import { Link } from "react-router-dom";
import { extractItems, portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { useAuth } from "../../shared/auth/authContext";
import { useBusy } from "../../shared/hooks/useBusy";
import { slugifyLatin } from "../../shared/constants/billing";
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
} from "../../shared/components/UiPrimitives";

export default function ClientProjectsPage() {
    const { activeCompanyId, activeProjectId, switchContext } = useAuth();
    const [projects, setProjects] = useState<Array<Record<string, unknown>>>([]);
    const [sites, setSites] = useState<Array<Record<string, unknown>>>([]);
    const [loading, setLoading] = useState(true);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const { isBusy, run } = useBusy();

    const [newProjName, setNewProjName] = useState("");
    const [newProjCode, setNewProjCode] = useState("");
    const [newSiteDomain, setNewSiteDomain] = useState("");
    const [newSiteTitle, setNewSiteTitle] = useState("");

    const load = useCallback(async () => {
        if (!activeCompanyId) {
            setProjects([]);
            setSites([]);
            setLoading(false);
            return;
        }
        setLoading(true);
        try {
            const [pRes, sRes] = await Promise.allSettled([
                portalApi<unknown>(API.companies.projects(activeCompanyId)),
                portalApi<unknown>(API.companies.sites(activeCompanyId)),
            ]);
            if (pRes.status === "fulfilled") setProjects(extractItems(pRes.value));
            if (sRes.status === "fulfilled") setSites(extractItems(sRes.value));
        } finally {
            setLoading(false);
        }
    }, [activeCompanyId]);

    useEffect(() => {
        void load();
    }, [load]);

    const handleCreateProject = async (e: FormEvent) => {
        e.preventDefault();
        if (!activeCompanyId) return;
        await run("create-project", async () => {
            try {
                await portalApi(API.companies.projects(activeCompanyId), {
                    method: "POST",
                    body: JSON.stringify({
                        name: newProjName.trim(),
                        code: slugifyLatin(newProjCode || newProjName) || `proj-${Date.now().toString().slice(-5)}`,
                    }),
                });
                setNewProjName("");
                setNewProjCode("");
                setFeedback({ type: "success", text: "پروژه جدید ایجاد شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ایجاد پروژه" });
            }
        });
    };

    const handleCreateSite = async (e: FormEvent) => {
        e.preventDefault();
        if (!activeCompanyId) return;
        await run("create-site", async () => {
            try {
                const site = await portalApi<{ id?: string }>(API.companies.sites(activeCompanyId), {
                    method: "POST",
                    body: JSON.stringify({
                        domain: newSiteDomain.trim(),
                        title: newSiteTitle.trim() || newSiteDomain.trim(),
                    }),
                });
                if (activeProjectId && site?.id) {
                    await portalApi(API.projects.siteLinks(activeProjectId), {
                        method: "POST",
                        body: JSON.stringify({ siteId: site.id }),
                    }).catch(() => undefined);
                }
                setNewSiteDomain("");
                setNewSiteTitle("");
                setFeedback({ type: "success", text: "وب‌سایت جدید ثبت شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ثبت سایت" });
            }
        });
    };

    return (
        <div className="space-y-6">
            <SectionHeader
                title="پروژه‌ها و وب‌سایت‌ها"
                subtitle="مدیریت پروژه‌ها و دامنه‌های متصل به شرکت فعال با دسترسی سریع به بخش‌های تحویل، هزینه جانبی، آکادمی و فرم‌ها."
                actions={
                    <Button variant="secondary" size="sm" loading={isBusy("refresh")} onClick={() => void run("refresh", load)}>
                        <RefreshCw className="h-4 w-4" /> بروزرسانی
                    </Button>
                }
            />
            {feedback && (
                <FeedbackBanner type={feedback.type} message={feedback.text} onDismiss={() => setFeedback(null)} />
            )}

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                <GlassCard className="space-y-5">
                    <h2 className="flex items-center gap-2 text-base font-black text-slate-900 dark:text-white">
                        <FolderKanban className="h-5 w-5 text-[#08738C] dark:text-cyan-400" />
                        پروژه‌های من ({projects.length})
                    </h2>
                    {loading ? <LoadingInline /> : projects.length === 0 ? <EmptyState title="پروژه‌ای یافت نشد" /> : (
                        <div className="space-y-3">
                            {projects.map((p) => {
                                const pid = String(p.id ?? "");
                                const isActive = pid === activeProjectId;
                                return (
                                    <div key={pid} className="rounded-2xl border border-slate-200/70 bg-white/60 p-4 dark:border-white/10 dark:bg-white/[0.03]">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div>
                                                <p className="text-sm font-black text-slate-900 dark:text-white">{String(p.name ?? p.code ?? pid)}</p>
                                                <div className="mt-1 flex items-center gap-2">
                                                    <StatusBadge status={String(p.status ?? "ACTIVE")} />
                                                    {isActive && <span className="text-[11px] font-bold text-[#08738C] dark:text-cyan-300">پروژه فعال</span>}
                                                </div>
                                            </div>
                                            {!isActive && (
                                                <Button size="sm" variant="secondary" loading={isBusy(`switch-${pid}`)} onClick={() => void run(`switch-${pid}`, () => switchContext(activeCompanyId, pid))}>
                                                    انتخاب به‌عنوان فعال
                                                </Button>
                                            )}
                                        </div>
                                        <div className="mt-3 flex flex-wrap gap-2">
                                            <Link to="/client/delivery"><Button size="sm" variant="ghost">تحویل و ریویژن</Button></Link>
                                            <Link to="/client/budget-proposals"><Button size="sm" variant="ghost">هزینه‌های جانبی</Button></Link>
                                            <Link to="/client/academy"><Button size="sm" variant="ghost">آکادمی</Button></Link>
                                            <Link to="/client/forms"><Button size="sm" variant="ghost">فرم‌ها</Button></Link>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}

                    <form onSubmit={handleCreateProject} className="space-y-3 border-t border-slate-200/70 pt-4 dark:border-white/10">
                        <p className="text-xs font-black text-slate-700 dark:text-slate-200">ایجاد پروژه جدید</p>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <Field label="نام پروژه"><Input value={newProjName} onChange={(e) => setNewProjName(e.target.value)} required /></Field>
                            <Field label="کد انگلیسی"><Input value={newProjCode} onChange={(e) => setNewProjCode(e.target.value)} dir="ltr" placeholder="my-site" required /></Field>
                        </div>
                        <Button type="submit" disabled={!activeCompanyId} loading={isBusy("create-project")}>
                            <PlusCircle className="h-4 w-4" /> ثبت پروژه
                        </Button>
                    </form>
                </GlassCard>

                <GlassCard className="space-y-5">
                    <h2 className="flex items-center gap-2 text-base font-black text-slate-900 dark:text-white">
                        <Globe className="h-5 w-5 text-[#08738C] dark:text-cyan-400" />
                        وب‌سایت‌ها و دامنه‌ها ({sites.length})
                    </h2>
                    {loading ? <LoadingInline /> : sites.length === 0 ? <EmptyState title="سایتی ثبت نشده است" /> : (
                        <div className="space-y-2.5">
                            {sites.map((s) => (
                                <div key={String(s.id ?? s.domain)} className="flex items-center justify-between rounded-2xl border border-slate-200/70 p-3.5 dark:border-white/10">
                                    <div>
                                        <p className="text-sm font-bold text-slate-900 dark:text-white">{String(s.title ?? s.domain)}</p>
                                        <p className="text-xs text-slate-500" dir="ltr">{String(s.domain ?? "")}</p>
                                    </div>
                                    <StatusBadge status={String(s.status ?? "ACTIVE")} />
                                </div>
                            ))}
                        </div>
                    )}

                    <form onSubmit={handleCreateSite} className="space-y-3 border-t border-slate-200/70 pt-4 dark:border-white/10">
                        <p className="text-xs font-black text-slate-700 dark:text-slate-200">ثبت وب‌سایت جدید</p>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <Field label="دامنه"><Input value={newSiteDomain} onChange={(e) => setNewSiteDomain(e.target.value)} dir="ltr" placeholder="example.com" required /></Field>
                            <Field label="عنوان"><Input value={newSiteTitle} onChange={(e) => setNewSiteTitle(e.target.value)} placeholder="سایت اصلی" /></Field>
                        </div>
                        <Button type="submit" disabled={!activeCompanyId} loading={isBusy("create-site")}>
                            <PlusCircle className="h-4 w-4" /> افزودن سایت
                        </Button>
                    </form>
                </GlassCard>
            </div>
        </div>
    );
}
