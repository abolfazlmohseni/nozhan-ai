import { useCallback, useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, Globe, Plus, RefreshCw, Send, Video } from "lucide-react";
import { portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { useAuth } from "../../shared/auth/authContext";
import { extractItems, formatDateFa, formatIrr, sanitizeHref } from "../../shared/security/url";
import {
    Button,
    EmptyState,
    FeedbackBanner,
    Field,
    GlassCard,
    Input,
    LoadingInline,
    Modal,
    SectionHeader,
    StatusBadge,
    Tabs,
    Textarea,
} from "../../shared/components/UiPrimitives";

interface ProjectItem {
    id: string;
    name?: string;
    title?: string;
    code?: string;
    status?: string;
    description?: string;
}

interface SiteItem {
    id: string;
    domain?: string;
    url?: string;
    name?: string;
}

interface GenericRecord {
    id?: string;
    title?: string;
    name?: string;
    status?: string;
    description?: string;
    note?: string;
    code?: string;
    amount?: number | string;
    dueAt?: string;
    createdAt?: string;
    videoUrl?: string;
    completed?: boolean;
    percentage?: number;
    fields?: Array<{ name: string; label?: string; type?: string; required?: boolean }>;
    [key: string]: unknown;
}

export default function ClientProjectsPage() {
    const { activeCompanyId, activeProjectId } = useAuth();
    const [projects, setProjects] = useState<ProjectItem[]>([]);
    const [sites, setSites] = useState<SiteItem[]>([]);
    const [selectedId, setSelectedId] = useState<string>(activeProjectId ?? "");
    const [tab, setTab] = useState("delivery");
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [feedback, setFeedback] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);

    const [createModal, setCreateModal] = useState(false);
    const [newName, setNewName] = useState("");
    const [newDesc, setNewDesc] = useState("");
    const [siteDomain, setSiteDomain] = useState("");

    const [delivery, setDelivery] = useState<GenericRecord | null>(null);
    const [revisions, setRevisions] = useState<GenericRecord[]>([]);
    const [clientRequests, setClientRequests] = useState<GenericRecord[]>([]);
    const [clientTasks, setClientTasks] = useState<GenericRecord[]>([]);
    const [academyStatus, setAcademyStatus] = useState<GenericRecord | null>(null);
    const [tutorials, setTutorials] = useState<GenericRecord[]>([]);
    const [forms, setForms] = useState<GenericRecord[]>([]);
    const [submissions, setSubmissions] = useState<GenericRecord[]>([]);
    const [contracts, setContracts] = useState<GenericRecord[]>([]);
    const [installments, setInstallments] = useState<GenericRecord[]>([]);
    const [quota, setQuota] = useState<GenericRecord | null>(null);

    const [revTitle, setRevTitle] = useState("");
    const [revDesc, setRevDesc] = useState("");
    const [rechargeAmount, setRechargeAmount] = useState("1");
    const [videoUrl, setVideoUrl] = useState<string | null>(null);

    const loadList = useCallback(async () => {
        if (!activeCompanyId) {
            setLoading(false);
            return;
        }
        setLoading(true);
        try {
            const [pRes, sRes] = await Promise.allSettled([
                portalApi<unknown>(API.companies.projects(activeCompanyId)),
                portalApi<unknown>(API.companies.sites(activeCompanyId)),
            ]);
            if (pRes.status === "fulfilled") {
                const list = extractItems<ProjectItem>(pRes.value);
                setProjects(list);
                setSelectedId((prev) => prev || activeProjectId || list[0]?.id || "");
            }
            if (sRes.status === "fulfilled") {
                setSites(extractItems<SiteItem>(sRes.value));
            }
        } catch (err) {
            setFeedback({
                type: "error",
                text: err instanceof Error ? err.message : "خطا در بارگذاری پروژه‌ها",
            });
        } finally {
            setLoading(false);
        }
    }, [activeCompanyId, activeProjectId]);

    const loadWorkspace = useCallback(async (pid: string) => {
        if (!pid) return;
        const [
            dRes,
            revRes,
            crRes,
            ctRes,
            acRes,
            tutRes,
            fRes,
            subRes,
            conRes,
            insRes,
            qRes,
        ] = await Promise.allSettled([
            portalApi<GenericRecord>(API.projects.delivery(pid)),
            portalApi<unknown>(API.projects.revisions(pid)),
            portalApi<unknown>(API.projects.clientRequests(pid)),
            portalApi<unknown>(API.projects.clientTasks(pid)),
            portalApi<GenericRecord>(API.projects.academyStatus(pid)),
            portalApi<unknown>(API.projects.academyTutorials(pid)),
            portalApi<unknown>(API.projects.formsApplicable(pid)),
            portalApi<unknown>(API.projects.formsSubmissions(pid)),
            portalApi<unknown>(API.projects.contracts(pid)),
            portalApi<unknown>(API.projects.installments(pid)),
            portalApi<GenericRecord>(API.projects.supportQuota(pid)),
        ]);

        if (dRes.status === "fulfilled") setDelivery(dRes.value);
        if (revRes.status === "fulfilled") setRevisions(extractItems(revRes.value));
        if (crRes.status === "fulfilled") setClientRequests(extractItems(crRes.value));
        if (ctRes.status === "fulfilled") setClientTasks(extractItems(ctRes.value));
        if (acRes.status === "fulfilled") setAcademyStatus(acRes.value);
        if (tutRes.status === "fulfilled") setTutorials(extractItems(tutRes.value));
        if (fRes.status === "fulfilled") setForms(extractItems(fRes.value));
        if (subRes.status === "fulfilled") setSubmissions(extractItems(subRes.value));
        if (conRes.status === "fulfilled") setContracts(extractItems(conRes.value));
        if (insRes.status === "fulfilled") setInstallments(extractItems(insRes.value));
        if (qRes.status === "fulfilled") setQuota(qRes.value);
    }, []);

    useEffect(() => {
        void loadList();
    }, [loadList]);

    useEffect(() => {
        if (selectedId) void loadWorkspace(selectedId);
    }, [selectedId, loadWorkspace]);

    const handleCreateProject = async (e: FormEvent) => {
        e.preventDefault();
        if (!activeCompanyId || !newName.trim()) return;
        setBusy(true);
        try {
            await portalApi(API.companies.projects(activeCompanyId), {
                method: "POST",
                body: JSON.stringify({ name: newName.trim(), description: newDesc.trim() }),
            });
            setCreateModal(false);
            setNewName("");
            setNewDesc("");
            setFeedback({ type: "success", text: "پروژه با موفقیت ایجاد شد." });
            await loadList();
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ایجاد پروژه" });
        } finally {
            setBusy(false);
        }
    };

    const handleCreateSiteAndLink = async (e: FormEvent) => {
        e.preventDefault();
        if (!activeCompanyId || !selectedId || !siteDomain.trim()) return;
        setBusy(true);
        try {
            const site = await portalApi<{ id?: string }>(API.companies.sites(activeCompanyId), {
                method: "POST",
                body: JSON.stringify({ domain: siteDomain.trim() }),
            });
            if (site?.id) {
                await portalApi(API.projects.siteLinks(selectedId), {
                    method: "POST",
                    body: JSON.stringify({ siteId: site.id }),
                });
            }
            setSiteDomain("");
            setFeedback({ type: "success", text: "سایت ثبت و به پروژه متصل شد." });
            await loadList();
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در اتصال سایت" });
        } finally {
            setBusy(false);
        }
    };

    const handleAcceptProject = async () => {
        if (!selectedId) return;
        setBusy(true);
        try {
            await portalApi(API.projects.accept(selectedId), { method: "POST" });
            setFeedback({ type: "success", text: "تحویل نهایی پروژه توسط شما تایید شد." });
            await loadWorkspace(selectedId);
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در تایید تحویل" });
        } finally {
            setBusy(false);
        }
    };

    const handleCreateRevision = async (e: FormEvent) => {
        e.preventDefault();
        if (!selectedId || !revTitle.trim()) return;
        setBusy(true);
        try {
            await portalApi(API.projects.revisions(selectedId), {
                method: "POST",
                body: JSON.stringify({ title: revTitle.trim(), description: revDesc.trim() }),
            });
            setRevTitle("");
            setRevDesc("");
            setFeedback({ type: "success", text: "درخواست اصلاح (ریویژن) ثبت شد." });
            await loadWorkspace(selectedId);
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ثبت ریویژن" });
        } finally {
            setBusy(false);
        }
    };

    const handleCancelRevision = async (rid: string) => {
        if (!selectedId) return;
        setBusy(true);
        try {
            await portalApi(API.projects.cancelRevision(selectedId, rid), { method: "POST" });
            setFeedback({ type: "info", text: "درخواست ریویژن لغو شد." });
            await loadWorkspace(selectedId);
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در لغو ریویژن" });
        } finally {
            setBusy(false);
        }
    };

    const handleRespondClientRequest = async (crid: string) => {
        if (!selectedId) return;
        setBusy(true);
        try {
            await portalApi(API.projects.respondClientRequest(selectedId, crid), {
                method: "POST",
                body: JSON.stringify({ note: "موارد درخواستی ارسال/انجام شد." }),
            });
            setFeedback({ type: "success", text: "پاسخ درخواست ثبت شد." });
            await loadWorkspace(selectedId);
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در پاسخ به درخواست" });
        } finally {
            setBusy(false);
        }
    };

    const handleTaskAction = async (tid: string, mode: "approve" | "revise") => {
        if (!selectedId) return;
        setBusy(true);
        try {
            const url =
                mode === "approve"
                    ? API.projects.approveClientTask(selectedId, tid)
                    : API.projects.reviseClientTask(selectedId, tid);
            await portalApi(url, {
                method: "POST",
                body: JSON.stringify(
                    mode === "revise" ? { note: "لطفاً بازبینی و اصلاح شود." } : {}
                ),
            });
            setFeedback({
                type: "success",
                text: mode === "approve" ? "مرحله تایید شد." : "درخواست اصلاح ثبت شد.",
            });
            await loadWorkspace(selectedId);
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ثبت عملیات" });
        } finally {
            setBusy(false);
        }
    };

    const handleOpenTutorialVideo = async (tid: string) => {
        if (!selectedId) return;
        try {
            const res = await portalApi<{ url?: string; streamUrl?: string }>(
                API.projects.tutorialVideo(selectedId, tid)
            );
            const raw = res?.streamUrl || res?.url || "";
            const safe = sanitizeHref(raw, "");
            if (!safe) throw new Error("آدرس ویدیوی معتبر از سرور دریافت نشد.");
            setVideoUrl(safe);
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در دریافت ویدیو" });
        }
    };

    const handleCompleteTutorial = async (tid: string) => {
        if (!selectedId) return;
        try {
            await portalApi(API.projects.tutorialProgress(selectedId, tid), {
                method: "PUT",
                body: JSON.stringify({ completed: true, progressPercent: 100 }),
            });
            setFeedback({ type: "success", text: "پیشرفت آموزش ذخیره شد." });
            await loadWorkspace(selectedId);
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ثبت پیشرفت" });
        }
    };

    const handleRechargeSupport = async (e: FormEvent) => {
        e.preventDefault();
        if (!selectedId) return;
        setBusy(true);
        try {
            await portalApi(API.projects.supportRecharge(selectedId), {
                method: "POST",
                body: JSON.stringify({ ticketCount: Number(rechargeAmount) || 1 }),
            });
            setFeedback({ type: "success", text: "درخواست شارژ سهمیه پشتیبانی ثبت شد." });
            await loadWorkspace(selectedId);
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در درخواست شارژ سهمیه" });
        } finally {
            setBusy(false);
        }
    };

    const selectedProject = projects.find((p) => p.id === selectedId);

    return (
        <div>
            <SectionHeader
                title="پروژه‌ها و فضاهای کار"
                subtitle="مدیریت تحویل، ریویژن‌ها، تایید مراحل، آموزش‌های آکادمی، فرم‌ها، اقساط و سهمیه پشتیبانی"
                actions={
                    <>
                        <Button variant="secondary" onClick={() => void loadList()}>
                            <RefreshCw className="h-4 w-4" />
                            بروزرسانی
                        </Button>
                        <Button onClick={() => setCreateModal(true)} disabled={!activeCompanyId}>
                            <Plus className="h-4 w-4" />
                            پروژه جدید
                        </Button>
                    </>
                }
            />

            {feedback && (
                <FeedbackBanner
                    type={feedback.type}
                    message={feedback.text}
                    onDismiss={() => setFeedback(null)}
                />
            )}

            {loading ? (
                <LoadingInline />
            ) : projects.length === 0 ? (
                <GlassCard>
                    <EmptyState
                        title="پروژه‌ای یافت نشد"
                        description="برای شروع، یک پروژه جدید ایجاد کنید یا منتظر اختصاص پروژه از تیم نوژان باشید."
                    />
                </GlassCard>
            ) : (
                <div className="space-y-5">
                    <GlassCard className="p-4">
                        <div className="flex flex-wrap items-center gap-2">
                            {projects.map((p) => (
                                <button
                                    key={p.id}
                                    type="button"
                                    onClick={() => setSelectedId(p.id)}
                                    className={`rounded-2xl border px-4 py-2 text-xs font-bold transition ${
                                        p.id === selectedId
                                            ? "border-cyan-400/60 bg-cyan-500/15 text-[#08738C] dark:text-cyan-300"
                                            : "border-slate-200/70 bg-white/40 text-slate-600 hover:bg-white/80 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
                                    }`}
                                >
                                    {p.name || p.title || p.id}
                                </button>
                            ))}
                        </div>
                        {selectedProject && (
                            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/60 pt-3 text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
                                <span>شناسه پروژه: {selectedProject.id}</span>
                                <StatusBadge status={selectedProject.status} />
                            </div>
                        )}
                    </GlassCard>

                    <Tabs
                        active={tab}
                        onChange={setTab}
                        tabs={[
                            { id: "delivery", label: "تحویل و ریویژن" },
                            { id: "tasks", label: "مراحل قابل تایید", badge: clientTasks.length },
                            { id: "academy", label: "آکادمی", badge: tutorials.length },
                            { id: "forms", label: "فرم‌های پروژه", badge: forms.length },
                            { id: "contracts", label: "قرارداد و اقساط" },
                            { id: "support", label: "سهمیه پشتیبانی و سایت" },
                        ]}
                    />

                    {tab === "delivery" && (
                        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                            <GlassCard>
                                <div className="mb-3 flex items-center justify-between">
                                    <h2 className="text-base font-black text-slate-900 dark:text-white">
                                        وضعیت تحویل پروژه
                                    </h2>
                                    <Button size="sm" loading={busy} onClick={() => void handleAcceptProject()}>
                                        <CheckCircle2 className="h-4 w-4" />
                                        تایید نهایی تحویل
                                    </Button>
                                </div>
                                <pre className="max-h-56 overflow-auto rounded-2xl bg-slate-950/5 p-3 text-xs text-slate-700 dark:bg-black/30 dark:text-slate-200" dir="ltr">
                                    {JSON.stringify(delivery ?? { status: "اطلاعاتی ثبت نشده" }, null, 2)}
                                </pre>

                                <h3 className="mt-5 mb-2 text-sm font-black text-slate-900 dark:text-white">
                                    درخواست‌های تیم از شما
                                </h3>
                                {clientRequests.length === 0 ? (
                                    <p className="text-xs text-slate-500">درخواستی در انتظار پاسخ نیست.</p>
                                ) : (
                                    <div className="space-y-2">
                                        {clientRequests.map((cr, idx) => (
                                            <div key={cr.id || idx} className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200/70 p-3 dark:border-white/10">
                                                <div className="min-w-0">
                                                    <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                                                        {cr.title || "درخواست اطلاعات"}
                                                    </p>
                                                    <StatusBadge status={cr.status} />
                                                </div>
                                                {cr.id && (
                                                    <Button size="sm" variant="secondary" onClick={() => void handleRespondClientRequest(cr.id!)}>
                                                        پاسخ دادم
                                                    </Button>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </GlassCard>

                            <GlassCard>
                                <h2 className="mb-3 text-base font-black text-slate-900 dark:text-white">
                                    ثبت درخواست اصلاح (ریویژن)
                                </h2>
                                <form onSubmit={handleCreateRevision} className="space-y-3">
                                    <Field label="عنوان اصلاح">
                                        <Input
                                            value={revTitle}
                                            onChange={(e) => setRevTitle(e.target.value)}
                                            placeholder="مثلاً: اصلاح رنگ دکمه‌های هدر"
                                            required
                                        />
                                    </Field>
                                    <Field label="توضیحات دقیق">
                                        <Textarea
                                            value={revDesc}
                                            onChange={(e) => setRevDesc(e.target.value)}
                                            placeholder="شرح تغییرات مورد نظر..."
                                        />
                                    </Field>
                                    <Button type="submit" loading={busy}>
                                        <Send className="h-4 w-4" />
                                        ارسال درخواست ریویژن
                                    </Button>
                                </form>

                                <div className="mt-5 space-y-2">
                                    {revisions.map((r, idx) => (
                                        <div key={r.id || idx} className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200/70 p-3 dark:border-white/10">
                                            <div>
                                                <p className="text-sm font-bold text-slate-900 dark:text-white">
                                                    {r.title || `ریویژن ${idx + 1}`}
                                                </p>
                                                <StatusBadge status={r.status} />
                                            </div>
                                            {r.id && (
                                                <Button size="sm" variant="ghost" onClick={() => void handleCancelRevision(r.id!)}>
                                                    لغو
                                                </Button>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </GlassCard>
                        </div>
                    )}

                    {tab === "tasks" && (
                        <GlassCard>
                            <h2 className="mb-4 text-base font-black text-slate-900 dark:text-white">
                                مراحل پروژه در انتظار بررسی شما
                            </h2>
                            {clientTasks.length === 0 ? (
                                <EmptyState title="مرحله‌ای برای تایید وجود ندارد" />
                            ) : (
                                <div className="space-y-3">
                                    {clientTasks.map((t, idx) => (
                                        <div key={t.id || idx} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/70 p-4 dark:border-white/10">
                                            <div>
                                                <p className="text-sm font-bold text-slate-900 dark:text-white">
                                                    {t.title || t.name || `مرحله ${idx + 1}`}
                                                </p>
                                                <p className="mt-1 text-xs text-slate-500">{t.description || ""}</p>
                                                <div className="mt-2">
                                                    <StatusBadge status={t.status} />
                                                </div>
                                            </div>
                                            {t.id && (
                                                <div className="flex gap-2">
                                                    <Button size="sm" onClick={() => void handleTaskAction(t.id!, "approve")}>
                                                        تایید
                                                    </Button>
                                                    <Button size="sm" variant="secondary" onClick={() => void handleTaskAction(t.id!, "revise")}>
                                                        درخواست اصلاح
                                                    </Button>
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </GlassCard>
                    )}

                    {tab === "academy" && (
                        <GlassCard>
                            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                                <h2 className="text-base font-black text-slate-900 dark:text-white">
                                    آموزش‌های اختصاصی پروژه
                                </h2>
                                {academyStatus && <StatusBadge status={String(academyStatus.status ?? "ACTIVE")} />}
                            </div>
                            {tutorials.length === 0 ? (
                                <EmptyState title="ویدیوی آموزشی هنوز منتشر نشده" />
                            ) : (
                                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                                    {tutorials.map((tut, idx) => (
                                        <div key={tut.id || idx} className="rounded-2xl border border-slate-200/70 p-4 dark:border-white/10">
                                            <p className="text-sm font-bold text-slate-900 dark:text-white">
                                                {tut.title || `درس ${idx + 1}`}
                                            </p>
                                            <p className="mt-1 text-xs text-slate-500">{tut.description || ""}</p>
                                            <div className="mt-3 flex flex-wrap gap-2">
                                                {tut.id && (
                                                    <>
                                                        <Button size="sm" onClick={() => void handleOpenTutorialVideo(tut.id!)}>
                                                            <Video className="h-4 w-4" />
                                                            پخش ویدیو
                                                        </Button>
                                                        <Button size="sm" variant="secondary" onClick={() => void handleCompleteTutorial(tut.id!)}>
                                                            ثبت اتمام
                                                        </Button>
                                                    </>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </GlassCard>
                    )}

                    {tab === "forms" && (
                        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                            <GlassCard>
                                <h2 className="mb-3 text-base font-black text-slate-900 dark:text-white">
                                    فرم‌های مرتبط با پروژه
                                </h2>
                                {forms.length === 0 ? (
                                    <EmptyState title="فرمی تعریف نشده" />
                                ) : (
                                    <div className="space-y-2.5">
                                        {forms.map((f, idx) => (
                                            <div key={f.id || idx} className="rounded-2xl border border-slate-200/70 p-3.5 dark:border-white/10">
                                                <p className="text-sm font-bold text-slate-900 dark:text-white">
                                                    {f.title || f.name || `فرم ${idx + 1}`}
                                                </p>
                                                <p className="mt-1 text-xs text-slate-500">{f.code || f.id}</p>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </GlassCard>
                            <GlassCard>
                                <h2 className="mb-3 text-base font-black text-slate-900 dark:text-white">
                                    ارسال‌های ثبت‌شده
                                </h2>
                                {submissions.length === 0 ? (
                                    <EmptyState title="هنوز فرمی ارسال نشده" />
                                ) : (
                                    <div className="space-y-2.5">
                                        {submissions.map((s, idx) => (
                                            <div key={s.id || idx} className="flex items-center justify-between rounded-2xl border border-slate-200/70 p-3.5 dark:border-white/10">
                                                <div>
                                                    <p className="text-sm font-bold text-slate-900 dark:text-white">{s.id}</p>
                                                    <p className="text-xs text-slate-500">{formatDateFa(s.createdAt)}</p>
                                                </div>
                                                <StatusBadge status={s.status} />
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </GlassCard>
                        </div>
                    )}

                    {tab === "contracts" && (
                        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                            <GlassCard>
                                <h2 className="mb-3 text-base font-black text-slate-900 dark:text-white">
                                    قراردادهای پروژه
                                </h2>
                                {contracts.length === 0 ? (
                                    <EmptyState title="قراردادی برای این پروژه ثبت نشده" />
                                ) : (
                                    <div className="space-y-2.5">
                                        {contracts.map((c, idx) => (
                                            <div key={c.id || idx} className="flex items-center justify-between rounded-2xl border border-slate-200/70 p-3.5 dark:border-white/10">
                                                <div>
                                                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                                                        {c.title || c.code || c.id}
                                                    </p>
                                                    <p className="text-xs text-slate-500">{formatDateFa(c.createdAt)}</p>
                                                </div>
                                                <StatusBadge status={c.status} />
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </GlassCard>
                            <GlassCard>
                                <h2 className="mb-3 text-base font-black text-slate-900 dark:text-white">
                                    اقساط و مراحل پرداخت
                                </h2>
                                {installments.length === 0 ? (
                                    <EmptyState title="قسطی تعریف نشده" />
                                ) : (
                                    <div className="space-y-2.5">
                                        {installments.map((ins, idx) => (
                                            <div key={ins.id || idx} className="flex items-center justify-between rounded-2xl border border-slate-200/70 p-3.5 dark:border-white/10">
                                                <div>
                                                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                                                        {ins.title || ins.code || `قسط ${idx + 1}`}
                                                    </p>
                                                    <p className="text-xs text-slate-500">{formatIrr(ins.amount)}</p>
                                                </div>
                                                <StatusBadge status={ins.status} />
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </GlassCard>
                        </div>
                    )}

                    {tab === "support" && (
                        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                            <GlassCard>
                                <h2 className="mb-3 text-base font-black text-slate-900 dark:text-white">
                                    سهمیه تیکت پشتیبانی
                                </h2>
                                <pre className="mb-4 rounded-2xl bg-slate-950/5 p-3 text-xs text-slate-700 dark:bg-black/30 dark:text-slate-200" dir="ltr">
                                    {JSON.stringify(quota ?? { remaining: "—" }, null, 2)}
                                </pre>
                                <form onSubmit={handleRechargeSupport} className="flex items-end gap-2">
                                    <div className="flex-1">
                                        <Field label="تعداد تیکت برای شارژ">
                                            <Input
                                                type="number"
                                                min={1}
                                                value={rechargeAmount}
                                                onChange={(e) => setRechargeAmount(e.target.value)}
                                            />
                                        </Field>
                                    </div>
                                    <Button type="submit" loading={busy}>درخواست شارژ</Button>
                                </form>
                            </GlassCard>

                            <GlassCard>
                                <h2 className="mb-3 text-base font-black text-slate-900 dark:text-white">
                                    اتصال دامنه / سایت
                                </h2>
                                <form onSubmit={handleCreateSiteAndLink} className="flex items-end gap-2">
                                    <div className="flex-1">
                                        <Field label="دامنه سایت">
                                            <Input
                                                value={siteDomain}
                                                onChange={(e) => setSiteDomain(e.target.value)}
                                                placeholder="example.ir"
                                                dir="ltr"
                                            />
                                        </Field>
                                    </div>
                                    <Button type="submit" loading={busy}>
                                        <Globe className="h-4 w-4" />
                                        اتصال
                                    </Button>
                                </form>
                                <div className="mt-4 space-y-2">
                                    {sites.map((s) => (
                                        <div key={s.id} className="rounded-xl border border-slate-200/70 px-3 py-2 text-xs font-bold text-slate-700 dark:border-white/10 dark:text-slate-200" dir="ltr">
                                            {s.domain || s.url || s.name || s.id}
                                        </div>
                                    ))}
                                </div>
                            </GlassCard>
                        </div>
                    )}
                </div>
            )}

            <Modal open={createModal} onClose={() => setCreateModal(false)} title="ایجاد پروژه جدید">
                <form onSubmit={handleCreateProject} className="space-y-4">
                    <Field label="نام پروژه">
                        <Input
                            value={newName}
                            onChange={(e) => setNewName(e.target.value)}
                            placeholder="مثلاً: فروشگاه اینترنتی نوژان"
                            required
                        />
                    </Field>
                    <Field label="توضیحات">
                        <Textarea value={newDesc} onChange={(e) => setNewDesc(e.target.value)} />
                    </Field>
                    <div className="flex justify-end gap-2">
                        <Button variant="secondary" onClick={() => setCreateModal(false)}>انصراف</Button>
                        <Button type="submit" loading={busy}>ایجاد پروژه</Button>
                    </div>
                </form>
            </Modal>

            <Modal open={Boolean(videoUrl)} onClose={() => setVideoUrl(null)} title="پخش ویدیوی آموزشی" maxWidth="max-w-3xl">
                {videoUrl && (
                    <video
                        controls
                        className="aspect-video w-full rounded-2xl bg-black"
                        src={videoUrl}
                    />
                )}
            </Modal>
        </div>
    );
}
