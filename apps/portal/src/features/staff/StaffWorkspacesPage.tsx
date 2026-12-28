import { useState, type FormEvent } from "react";
import { Briefcase, Building2 } from "lucide-react";
import { portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { useAuth } from "../../shared/auth/authContext";
import {
    Button,
    FeedbackBanner,
    Field,
    GlassCard,
    Input,
    SectionHeader,
} from "../../shared/components/UiPrimitives";

export default function StaffWorkspacesPage() {
    const { activeCompanyId, activeProjectId } = useAuth();
    const [companyId, setCompanyId] = useState(activeCompanyId ?? "");
    const [projectId, setProjectId] = useState(activeProjectId ?? "");
    const [companyData, setCompanyData] = useState<unknown>(null);
    const [projectData, setProjectData] = useState<unknown>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const loadCompany = async (e: FormEvent) => {
        e.preventDefault();
        if (!companyId.trim()) return;
        setBusy(true);
        setError(null);
        try {
            const data = await portalApi(API.staff.companyWorkspace(companyId.trim()));
            setCompanyData(data);
        } catch (err) {
            setError(err instanceof Error ? err.message : "خطا در دریافت فضای کار شرکت");
        } finally {
            setBusy(false);
        }
    };

    const loadProject = async (e: FormEvent) => {
        e.preventDefault();
        if (!projectId.trim()) return;
        setBusy(true);
        setError(null);
        try {
            const data = await portalApi(API.staff.projectWorkspace(projectId.trim()));
            setProjectData(data);
        } catch (err) {
            setError(err instanceof Error ? err.message : "خطا در دریافت فضای کار پروژه");
        } finally {
            setBusy(false);
        }
    };

    return (
        <div>
            <SectionHeader
                title="فضای کار شرکت و پروژه (پرسنل)"
                subtitle="نمایش اطلاعات فیلترشده بر اساس سطح دسترسی شما (RBAC)"
            />
            {error && <FeedbackBanner type="error" message={error} onDismiss={() => setError(null)} />}

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <GlassCard>
                    <h2 className="mb-3 flex items-center gap-2 text-base font-black text-slate-900 dark:text-white">
                        <Building2 className="h-4 w-4 text-[#08738C] dark:text-cyan-400" />
                        فضای شرکت
                    </h2>
                    <form onSubmit={loadCompany} className="flex items-end gap-2">
                        <div className="flex-1">
                            <Field label="شناسه شرکت (Company ID)">
                                <Input value={companyId} onChange={(e) => setCompanyId(e.target.value)} dir="ltr" required />
                            </Field>
                        </div>
                        <Button type="submit" loading={busy}>بارگذاری</Button>
                    </form>
                    {Boolean(companyData) && (
                        <pre className="mt-4 max-h-96 overflow-auto rounded-2xl bg-slate-950/5 p-3 text-xs dark:bg-black/30" dir="ltr">
                            {JSON.stringify(companyData, null, 2)}
                        </pre>
                    )}
                </GlassCard>

                <GlassCard>
                    <h2 className="mb-3 flex items-center gap-2 text-base font-black text-slate-900 dark:text-white">
                        <Briefcase className="h-4 w-4 text-[#08738C] dark:text-cyan-400" />
                        فضای پروژه
                    </h2>
                    <form onSubmit={loadProject} className="flex items-end gap-2">
                        <div className="flex-1">
                            <Field label="شناسه پروژه (Project ID)">
                                <Input value={projectId} onChange={(e) => setProjectId(e.target.value)} dir="ltr" required />
                            </Field>
                        </div>
                        <Button type="submit" loading={busy}>بارگذاری</Button>
                    </form>
                    {Boolean(projectData) && (
                        <pre className="mt-4 max-h-96 overflow-auto rounded-2xl bg-slate-950/5 p-3 text-xs dark:bg-black/30" dir="ltr">
                            {JSON.stringify(projectData, null, 2)}
                        </pre>
                    )}
                </GlassCard>
            </div>
        </div>
    );
}
