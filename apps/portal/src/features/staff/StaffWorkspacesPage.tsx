import { useState, type FormEvent } from "react";
import { Briefcase, Building2, Check, Shield, X } from "lucide-react";
import { portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { useAuth } from "../../shared/auth/authContext";
import { useBusy } from "../../shared/hooks/useBusy";
import { CompanySelect, ProjectSelect } from "../../shared/components/Pickers";
import { formatDateFa } from "../../shared/security/url";
import {
    Button,
    FeedbackBanner,
    Field,
    GlassCard,
    SectionHeader,
    StatusBadge,
} from "../../shared/components/UiPrimitives";

const PERM_LABELS: Record<string, string> = {
    canViewCompanyInfo: "مشاهده اطلاعات شرکت",
    canViewAllCompanyProjects: "مشاهده تمام پروژه‌های شرکت",
    canViewProjectInfo: "مشاهده اطلاعات پروژه",
    canViewCustomerContact: "مشاهده اطلاعات تماس مشتری",
    canViewFinancialSummary: "مشاهده خلاصه مالی",
    canViewFinancialAmounts: "مشاهده مبالغ مالی",
    canManageInvoicesAndPayments: "مدیریت فاکتور و پرداخت‌ها",
    canManageContracts: "مدیریت قراردادها",
    canManageTasks: "مدیریت تسک‌ها",
};

function PermissionList({ assignment }: { assignment: Record<string, unknown> }) {
    const entries = Object.entries(PERM_LABELS).filter(([k]) => typeof assignment[k] === "boolean");
    if (entries.length === 0) return null;
    return (
        <div className="space-y-2 pt-2">
            <p className="flex items-center gap-1.5 text-xs font-bold text-zinc-500 dark:text-zinc-400">
                <Shield className="h-3.5 w-3.5" />
                سطح دسترسی‌های فعال شما
            </p>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {entries.map(([k, label]) => {
                    const allowed = Boolean(assignment[k]);
                    return (
                        <div
                            key={k}
                            className={
                                allowed
                                    ? "flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/[0.06] px-3 py-1.5 text-xs font-medium text-emerald-800 dark:text-emerald-300"
                                    : "flex items-center gap-2 rounded-xl border border-[var(--border-card)] bg-zinc-100/60 px-3 py-1.5 text-xs text-zinc-400 dark:bg-white/[0.02] dark:text-zinc-500"
                            }
                        >
                            {allowed ? <Check className="h-3.5 w-3.5 shrink-0" /> : <X className="h-3.5 w-3.5 shrink-0" />}
                            <span>{label}</span>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

function asRec(v: unknown): Record<string, unknown> {
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

export default function StaffWorkspacesPage() {
    const { activeCompanyId, activeProjectId } = useAuth();
    const [companyId, setCompanyId] = useState(activeCompanyId ?? "");
    const [projectId, setProjectId] = useState(activeProjectId ?? "");
    const [companyData, setCompanyData] = useState<Record<string, unknown> | null>(null);
    const [projectData, setProjectData] = useState<Record<string, unknown> | null>(null);
    const { isBusy, run } = useBusy();
    const [error, setError] = useState<string | null>(null);

    const loadCompany = async (e: FormEvent) => {
        e.preventDefault();
        if (!companyId) return;
        setError(null);
        await run("load-company", async () => {
            try {
                const data = await portalApi<Record<string, unknown>>(API.staff.companyWorkspace(companyId));
                setCompanyData(data);
            } catch (err) {
                setError(err instanceof Error ? err.message : "خطا در دریافت فضای کار شرکت");
            }
        });
    };

    const loadProject = async (e: FormEvent) => {
        e.preventDefault();
        if (!projectId) return;
        setError(null);
        await run("load-project", async () => {
            try {
                const data = await portalApi<Record<string, unknown>>(API.staff.projectWorkspace(projectId));
                setProjectData(data);
            } catch (err) {
                setError(err instanceof Error ? err.message : "خطا در دریافت فضای کار پروژه");
            }
        });
    };

    const compAssignment = asRec(companyData?.assignment);
    const compInfo = asRec(companyData?.company);
    const projAssignment = asRec(projectData?.assignment);
    const projInfo = asRec(projectData?.project);

    return (
        <div className="space-y-6">
            <SectionHeader
                title="فضای کار شرکت و پروژه (پرسنل)"
                subtitle="انتخاب شرکت یا پروژه با نام از فهرست و مشاهده اطلاعات فیلترشده بر اساس سطح دسترسی شما."
            />
            {error && <FeedbackBanner type="error" message={error} onDismiss={() => setError(null)} />}

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <GlassCard className="space-y-4">
                    <h2 className="flex items-center gap-2 text-base font-black text-zinc-900 dark:text-white">
                        <Building2 className="h-5 w-5 text-zinc-700 dark:text-zinc-200" />
                        فضای شرکت
                    </h2>
                    <form onSubmit={loadCompany} className="space-y-3">
                        <Field label="انتخاب شرکت">
                            <CompanySelect value={companyId} onChange={setCompanyId} required />
                        </Field>
                        <Button type="submit" disabled={!companyId} loading={isBusy("load-company")}>بارگذاری</Button>
                    </form>
                    {companyData && (
                        <div className="space-y-4 rounded-2xl border border-[var(--border-card)] bg-zinc-50/80 p-4 dark:bg-white/[0.025]">
                            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border-card)] pb-3">
                                <div>
                                    <p className="text-base font-black text-zinc-900 dark:text-white">
                                        {String(compInfo.name ?? "—")}
                                    </p>
                                    {Boolean(compAssignment.customRoleTitle) && (
                                        <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                                            عنوان نقش: {String(compAssignment.customRoleTitle)}
                                        </p>
                                    )}
                                </div>
                                <StatusBadge status={String(compAssignment.role ?? "STAFF")} />
                            </div>
                            <div className="grid grid-cols-2 gap-3 text-xs">
                                <div>
                                    <span className="block text-zinc-400 dark:text-zinc-500">نوع مشتری</span>
                                    <span className="font-bold text-zinc-800 dark:text-zinc-100">
                                        {compInfo.customerType === "ORGANIZATION" ? "حقوقی" : "حقیقی"}
                                    </span>
                                </div>
                                <div>
                                    <span className="block text-zinc-400 dark:text-zinc-500">حوزه فعالیت</span>
                                    <span className="font-bold text-zinc-800 dark:text-zinc-100">
                                        {String(compInfo.industry ?? "—")}
                                    </span>
                                </div>
                            </div>
                            <PermissionList assignment={compAssignment} />
                        </div>
                    )}
                </GlassCard>

                <GlassCard className="space-y-4">
                    <h2 className="flex items-center gap-2 text-base font-black text-zinc-900 dark:text-white">
                        <Briefcase className="h-5 w-5 text-zinc-700 dark:text-zinc-200" />
                        فضای پروژه
                    </h2>
                    <form onSubmit={loadProject} className="space-y-3">
                        <Field label="انتخاب پروژه">
                            <ProjectSelect value={projectId} onChange={setProjectId} companyId={companyId} required />
                        </Field>
                        <Button type="submit" disabled={!projectId} loading={isBusy("load-project")}>بارگذاری</Button>
                    </form>
                    {projectData && (
                        <div className="space-y-4 rounded-2xl border border-[var(--border-card)] bg-zinc-50/80 p-4 dark:bg-white/[0.025]">
                            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border-card)] pb-3">
                                <div>
                                    <p className="text-base font-black text-zinc-900 dark:text-white">
                                        {String(projInfo.name ?? "—")}
                                    </p>
                                    <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                                        شرکت: {String(projInfo.companyName ?? "—")}
                                    </p>
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5">
                                    <StatusBadge status={String(projAssignment.role ?? "STAFF")} />
                                    {Boolean(projInfo.deliveryStage) && (
                                        <StatusBadge status={String(projInfo.deliveryStage)} />
                                    )}
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3 text-xs">
                                <div>
                                    <span className="block text-zinc-400 dark:text-zinc-500">کد پروژه</span>
                                    <span className="font-mono font-bold text-zinc-800 dark:text-zinc-100" dir="ltr">
                                        {String(projInfo.code ?? "—")}
                                    </span>
                                </div>
                                <div>
                                    <span className="block text-zinc-400 dark:text-zinc-500">حوزه فعالیت</span>
                                    <span className="font-bold text-zinc-800 dark:text-zinc-100">
                                        {String(projInfo.industry ?? "—")}
                                    </span>
                                </div>
                                <div>
                                    <span className="block text-zinc-400 dark:text-zinc-500">مدت تحویل داخلی</span>
                                    <span className="font-bold text-zinc-800 tabular-nums dark:text-zinc-100">
                                        {projInfo.internalDeliveryDays ? `${String(projInfo.internalDeliveryDays)} روز` : "تعیین نشده"}
                                    </span>
                                </div>
                                <div>
                                    <span className="block text-zinc-400 dark:text-zinc-500">سررسید تحویل</span>
                                    <span className="font-bold text-zinc-800 dark:text-zinc-100">
                                        {projInfo.internalDueAt ? formatDateFa(String(projInfo.internalDueAt)) : "تعیین نشده"}
                                    </span>
                                </div>
                            </div>
                            <PermissionList assignment={projAssignment} />
                        </div>
                    )}
                </GlassCard>
            </div>
        </div>
    );
}
