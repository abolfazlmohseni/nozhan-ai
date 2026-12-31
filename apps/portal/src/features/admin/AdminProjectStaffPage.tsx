import { useCallback, useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, ClipboardList, PlusCircle, RefreshCw, RotateCcw, UserPlus } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { extractItems, portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { resolvePortalError } from "../../shared/api/errorMessages";
import { useAuth } from "../../shared/auth/authContext";
import { useBusy } from "../../shared/hooks/useBusy";
import {
    CompanySelect,
    ProjectSelect,
    StaffSelect,
    useKnownCompanies,
} from "../../shared/components/Pickers";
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
    Select,
    StatusBadge,
    Textarea,
} from "../../shared/components/UiPrimitives";

const PROJECT_STAFF_ROLES = [
    { value: "DEVELOPER", label: "توسعه‌دهنده" },
    { value: "PROJECT_MANAGER", label: "مدیر پروژه" },
    { value: "DESIGNER", label: "طراح" },
    { value: "SEO", label: "متخصص سئو" },
    { value: "CONTENT", label: "تولید محتوا" },
    { value: "SUPPORT", label: "پشتیبانی" },
    { value: "ACCOUNTANT", label: "حسابدار" },
    { value: "SALES", label: "فروش" },
];

const TASK_STATUS_HINTS: Record<string, string> = {
    QUEUED: "در انتظار شروع و ارسال توسط پرسنل",
    IN_PROGRESS: "در حال انجام توسط پرسنل",
    MANAGER_CHANGES_REQUESTED: "جهت اصلاح به پرسنل ارجاع شده است",
    AWAITING_CLIENT_REVIEW: "در انتظار تایید نهایی مشتری",
    APPROVED_COMPLETED: "تکمیل و تایید شده",
};

export default function AdminProjectStaffPage() {
    const [params] = useSearchParams();
    const { activeCompanyId } = useAuth();
    const knownCompanies = useKnownCompanies();
    const [companyId, setCompanyId] = useState(
        params.get("companyId") || activeCompanyId || knownCompanies[0]?.id || ""
    );
    const [projectId, setProjectId] = useState(params.get("projectId") ?? "");
    const [staffList, setStaffList] = useState<Array<Record<string, unknown>>>([]);
    const [tasks, setTasks] = useState<Array<Record<string, unknown>>>([]);
    const [loading, setLoading] = useState(false);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const { isBusy, run } = useBusy();

    const [assignStaffId, setAssignStaffId] = useState("");
    const [assignRole, setAssignRole] = useState("DEVELOPER");

    const [taskTitle, setTaskTitle] = useState("");
    const [taskDesc, setTaskDesc] = useState("");
    const [taskAssigneeId, setTaskAssigneeId] = useState("");
    const [taskClientVisible, setTaskClientVisible] = useState(true);

    const [reviewTarget, setReviewTarget] = useState<{
        id: string;
        title: string;
        decision: "APPROVE" | "REJECT";
        notifyClientAfterApproval: boolean;
    } | null>(null);
    const [reviewNote, setReviewNote] = useState("");
    const [reviewError, setReviewError] = useState<string | null>(null);

    const load = useCallback(async (pid: string) => {
        if (!pid) {
            setStaffList([]);
            setTasks([]);
            return;
        }
        setLoading(true);
        try {
            const [sRes, tRes] = await Promise.allSettled([
                portalApi<unknown>(API.admin.projectStaff(pid)),
                portalApi<unknown>(API.admin.projectTasks(pid)),
            ]);
            if (sRes.status === "fulfilled") setStaffList(extractItems(sRes.value));
            if (tRes.status === "fulfilled") setTasks(extractItems(tRes.value));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load(projectId);
    }, [projectId, load]);

    const handleAssign = async (e: FormEvent) => {
        e.preventDefault();
        if (!projectId || !assignStaffId) return;
        setFeedback(null);
        await run("assign-staff", async () => {
            try {
                const res = await portalApi<Record<string, unknown>>(API.admin.projectStaff(projectId), {
                    method: "PUT",
                    body: JSON.stringify({ staffMemberId: assignStaffId, role: assignRole }),
                });
                if (res && res.id) {
                    setStaffList((prev) => [...prev.filter((x) => x.id !== res.id), res]);
                }
                setAssignStaffId("");
                setFeedback({ type: "success", text: "پرسنل به پروژه تخصیص داده شد." });
                await load(projectId);
            } catch (err) {
                setFeedback({ type: "error", text: resolvePortalError(err, "خطا در تخصیص پرسنل") });
            }
        });
    };

    const handleCreateTask = async (e: FormEvent) => {
        e.preventDefault();
        if (!projectId) return;
        if (!taskAssigneeId) {
            setFeedback({ type: "error", text: "لطفاً مسئول انجام تسک را از لیست پرسنل انتخاب کنید." });
            return;
        }
        setFeedback(null);
        await run("create-task", async () => {
            try {
                // Exact backend contract: assigneeStaffId + notifyClientAfterApproval
                const created = await portalApi<Record<string, unknown>>(API.admin.projectTasks(projectId), {
                    method: "POST",
                    body: JSON.stringify({
                        title: taskTitle.trim(),
                        description: taskDesc.trim() || undefined,
                        assigneeStaffId: taskAssigneeId,
                        notifyClientAfterApproval: taskClientVisible,
                    }),
                });
                if (created && created.id) {
                    setTasks((prev) => [...prev, created]);
                }
                setTaskTitle("");
                setTaskDesc("");
                setTaskAssigneeId("");
                setFeedback({ type: "success", text: "تسک جدید در صف پرسنل پروژه ثبت شد." });
                await load(projectId);
            } catch (err) {
                setFeedback({ type: "error", text: resolvePortalError(err, "خطا در ثبت تسک") });
            }
        });
    };

    const openReviewModal = (
        task: Record<string, unknown>,
        decision: "APPROVE" | "REJECT"
    ) => {
        setReviewTarget({
            id: String(task.id ?? ""),
            title: String(task.title ?? ""),
            decision,
            notifyClientAfterApproval: Boolean(task.notifyClientAfterApproval ?? task.isClientVisible),
        });
        setReviewNote("");
        setReviewError(null);
    };

    const handleSubmitReview = async (e: FormEvent) => {
        e.preventDefault();
        if (!reviewTarget) return;
        const trimmedNote = reviewNote.trim();
        if (reviewTarget.decision === "REJECT" && !trimmedNote) {
            setReviewError("برای برگشت دادن تسک جهت اصلاح، ثبت دلیل الزامی است.");
            return;
        }
        setReviewError(null);
        const { id, decision, notifyClientAfterApproval } = reviewTarget;
        await run(`review-${id}-${decision}`, async () => {
            try {
                const payload: Record<string, unknown> = { decision };
                if (trimmedNote) payload.note = trimmedNote;
                if (decision === "APPROVE") {
                    payload.notifyClientAfterApproval = notifyClientAfterApproval;
                }
                await portalApi(API.admin.reviewTask(id), {
                    method: "POST",
                    body: JSON.stringify(payload),
                });
                setReviewTarget(null);
                setReviewNote("");
                setFeedback({
                    type: "success",
                    text:
                        decision === "APPROVE"
                            ? notifyClientAfterApproval
                                ? "تسک تایید شد و برای بررسی نهایی مشتری ارسال گردید."
                                : "تسک تایید و تکمیل داخلی شد."
                            : "تسک با یادداشت اصلاحی به پرسنل برگشت داده شد.",
                });
                await load(projectId);
            } catch (err) {
                setReviewError(resolvePortalError(err, "خطا در بررسی تسک"));
            }
        });
    };

    return (
        <div className="space-y-6">
            <SectionHeader
                title="پرسنل و تسک‌های پروژه"
                subtitle="اعضای اجرایی پروژه را مدیریت کنید و تسک‌های داخلی یا قابل نمایش برای مشتری را ثبت و بررسی نمایید."
                actions={
                    <Button
                        variant="secondary"
                        size="sm"
                        disabled={!projectId}
                        loading={isBusy("refresh")}
                        onClick={() => void run("refresh", () => load(projectId))}
                    >
                        <RefreshCw className="h-4 w-4" />
                        بروزرسانی
                    </Button>
                }
            />
            {feedback && (
                <FeedbackBanner type={feedback.type} message={feedback.text} onDismiss={() => setFeedback(null)} />
            )}

            <GlassCard>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <Field label="۱. انتخاب شرکت (برای بارگذاری پروژه‌ها)">
                        <CompanySelect value={companyId} onChange={(v) => { setCompanyId(v); setProjectId(""); }} />
                    </Field>
                    <Field label="۲. انتخاب پروژه">
                        <ProjectSelect value={projectId} onChange={setProjectId} companyId={companyId} />
                    </Field>
                </div>
            </GlassCard>

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                <GlassCard className="space-y-5">
                    <h2 className="flex items-center gap-2 text-base font-black text-zinc-900 dark:text-white">
                        <UserPlus className="h-5 w-5 text-zinc-700 dark:text-zinc-200" />
                        تخصیص پرسنل به پروژه
                    </h2>
                    <form onSubmit={handleAssign} className="space-y-3">
                        <Field label="انتخاب پرسنل">
                            <StaffSelect value={assignStaffId} onChange={setAssignStaffId} required />
                        </Field>
                        <Field label="نقش اجرایی">
                            <Select value={assignRole} onChange={(e) => setAssignRole(e.target.value)}>
                                {PROJECT_STAFF_ROLES.map((r) => (
                                    <option key={r.value} value={r.value}>{r.label}</option>
                                ))}
                            </Select>
                        </Field>
                        <Button type="submit" disabled={!projectId || !assignStaffId} loading={isBusy("assign-staff")}>
                            افزودن به پروژه
                        </Button>
                    </form>

                    <div className="border-t border-[var(--border-card)] pt-4">
                        <p className="mb-3 text-xs font-bold text-zinc-500">تیم فعلی ({staffList.length})</p>
                        {!projectId ? (
                            <EmptyState title="پروژه‌ای انتخاب نشده است" />
                        ) : loading ? (
                            <LoadingInline />
                        ) : staffList.length === 0 ? (
                            <EmptyState title="هنوز پرسنلی به این پروژه تخصیص نیافته است" />
                        ) : (
                            <div className="space-y-2">
                                {staffList.map((s, i) => {
                                    const sm = (s.staffMember ?? {}) as Record<string, unknown>;
                                    const u = (sm.user ?? {}) as Record<string, unknown>;
                                    const label =
                                        [u.firstName, u.lastName].filter(Boolean).join(" ") ||
                                        String(sm.employeeCode ?? s.staffMemberId ?? i);
                                    return (
                                        <div key={String(s.id ?? i)} className="flex items-center justify-between rounded-xl border border-[var(--border-card)] bg-zinc-50/70 p-3 dark:bg-white/[0.02]">
                                            <span className="text-sm font-bold text-zinc-900 dark:text-white">{label}</span>
                                            <StatusBadge status={String(s.role ?? "STAFF")} />
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </GlassCard>

                <GlassCard className="space-y-5">
                    <h2 className="flex items-center gap-2 text-base font-black text-zinc-900 dark:text-white">
                        <PlusCircle className="h-5 w-5 text-zinc-700 dark:text-zinc-200" />
                        ثبت تسک جدید
                    </h2>
                    <form onSubmit={handleCreateTask} className="space-y-3">
                        <Field label="عنوان تسک *">
                            <Input value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} required />
                        </Field>
                        <Field label="مسئول انجام *" hint="در بک‌اند انتخاب مسئول تسک الزامی است">
                            <StaffSelect value={taskAssigneeId} onChange={setTaskAssigneeId} required />
                        </Field>
                        <Field label="توضیحات">
                            <Textarea value={taskDesc} onChange={(e) => setTaskDesc(e.target.value)} />
                        </Field>
                        <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-zinc-700 dark:text-zinc-200">
                            <input
                                type="checkbox"
                                checked={taskClientVisible}
                                onChange={(e) => setTaskClientVisible(e.target.checked)}
                                className="h-4 w-4 accent-zinc-900 dark:accent-white"
                            />
                            نمایش در پنل مشتری پس از تایید مدیر
                        </label>
                        <Button type="submit" disabled={!projectId || !taskAssigneeId} loading={isBusy("create-task")}>
                            ثبت تسک
                        </Button>
                    </form>
                </GlassCard>
            </div>

            <GlassCard>
                <h2 className="mb-4 flex items-center gap-2 text-base font-black text-zinc-900 dark:text-white">
                    <ClipboardList className="h-5 w-5 text-zinc-700 dark:text-zinc-200" />
                    فهرست تسک‌های پروژه ({tasks.length})
                </h2>
                {!projectId ? (
                    <EmptyState title="پروژه‌ای انتخاب نشده است" />
                ) : loading ? (
                    <LoadingInline />
                ) : tasks.length === 0 ? (
                    <EmptyState title="تسکی برای این پروژه ثبت نشده است" />
                ) : (
                    <div className="space-y-3">
                        {tasks.map((t, i) => {
                            const tid = String(t.id ?? i);
                            const status = String(t.status ?? "QUEUED");
                            const canReview = status === "PENDING_MANAGER_REVIEW";
                            const latestNote =
                                typeof t.latestFeedbackNote === "string" && t.latestFeedbackNote.trim()
                                    ? t.latestFeedbackNote.trim()
                                    : null;
                            const statusHint = TASK_STATUS_HINTS[status];

                            return (
                                <div key={tid} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-card)] bg-zinc-50/80 p-4 dark:bg-white/[0.025]">
                                    <div className="min-w-0 space-y-1">
                                        <p className="text-sm font-black text-zinc-900 dark:text-white">{String(t.title ?? tid)}</p>
                                        <div className="flex flex-wrap items-center gap-2.5">
                                            <StatusBadge status={status} />
                                            {Boolean(t.notifyClientAfterApproval ?? t.isClientVisible) && (
                                                <span className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">نمایش برای مشتری</span>
                                            )}
                                        </div>
                                        {latestNote && (
                                            <p className="text-xs leading-5 text-zinc-500 dark:text-zinc-400">
                                                آخرین یادداشت: {latestNote}
                                            </p>
                                        )}
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        {canReview ? (
                                            <>
                                                <Button
                                                    size="sm"
                                                    onClick={() => openReviewModal(t, "APPROVE")}
                                                >
                                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                                    تایید
                                                </Button>
                                                <Button
                                                    size="sm"
                                                    variant="danger"
                                                    onClick={() => openReviewModal(t, "REJECT")}
                                                >
                                                    <RotateCcw className="h-3.5 w-3.5" />
                                                    برگشت
                                                </Button>
                                            </>
                                        ) : (
                                            <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                                                {statusHint ?? "قابل بررسی پس از ارسال پرسنل"}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </GlassCard>

            <Modal
                open={Boolean(reviewTarget)}
                onClose={() => setReviewTarget(null)}
                title={
                    reviewTarget?.decision === "APPROVE"
                        ? "تایید تسک انجام‌شده"
                        : "برگشت تسک جهت اصلاح"
                }
            >
                <form onSubmit={handleSubmitReview} className="space-y-4">
                    {reviewError && (
                        <FeedbackBanner
                            type="error"
                            message={reviewError}
                            onDismiss={() => setReviewError(null)}
                        />
                    )}
                    {reviewTarget && (
                        <p className="text-xs font-bold text-zinc-600 dark:text-zinc-300">
                            تسک: <span className="text-zinc-950 dark:text-white">{reviewTarget.title}</span>
                        </p>
                    )}
                    {reviewTarget?.decision === "APPROVE" && (
                        <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-card)] bg-zinc-50/70 p-3 text-xs font-bold text-zinc-700 dark:bg-white/[0.03] dark:text-zinc-200">
                            <input
                                type="checkbox"
                                checked={reviewTarget.notifyClientAfterApproval}
                                onChange={(e) =>
                                    setReviewTarget({
                                        ...reviewTarget,
                                        notifyClientAfterApproval: e.target.checked,
                                    })
                                }
                                className="h-4 w-4 accent-zinc-900 dark:accent-white"
                            />
                            پس از تایید، برای مشاهده و تایید مشتری ارسال شود (در غیر این صورت تکمیل داخلی می‌شود)
                        </label>
                    )}
                    <Field
                        label={
                            reviewTarget?.decision === "REJECT"
                                ? "دلیل برگشت و موارد نیازمند اصلاح *"
                                : "یادداشت مدیر (اختیاری)"
                        }
                    >
                        <Textarea
                            value={reviewNote}
                            onChange={(e) => setReviewNote(e.target.value)}
                            required={reviewTarget?.decision === "REJECT"}
                            placeholder={
                                reviewTarget?.decision === "REJECT"
                                    ? "موارد ناقص یا اصلاحات مورد نیاز را برای پرسنل بنویسید..."
                                    : "توضیح اختیاری..."
                            }
                        />
                    </Field>
                    <div className="flex justify-end gap-2">
                        <Button variant="secondary" type="button" onClick={() => setReviewTarget(null)}>
                            انصراف
                        </Button>
                        <Button
                            type="submit"
                            variant={reviewTarget?.decision === "REJECT" ? "danger" : "primary"}
                            disabled={reviewTarget?.decision === "REJECT" && !reviewNote.trim()}
                            loading={Boolean(
                                reviewTarget &&
                                    isBusy(`review-${reviewTarget.id}-${reviewTarget.decision}`)
                            )}
                        >
                            {reviewTarget?.decision === "APPROVE" ? "ثبت تایید" : "ارسال جهت اصلاح"}
                        </Button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
