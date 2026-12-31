import { useCallback, useEffect, useState, type FormEvent } from "react";
import { FolderKanban, PlusCircle, RefreshCw } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { extractItems, portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { useAuth } from "../../shared/auth/authContext";
import { useBusy } from "../../shared/hooks/useBusy";
import { slugifyLatin } from "../../shared/constants/billing";
import { cacheSessionProjects, CompanySelect, registerSessionProject, useKnownCompanies } from "../../shared/components/Pickers";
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

const PROJECT_ERROR_MAP: Record<string, string> = {
    INVALID_PROJECT: "نام یا کد انگلیسی پروژه نامعتبر است. کد پروژه باید فقط شامل حروف کوچک انگلیسی، عدد و خط تیره باشد.",
    INVALID_INDUSTRY: "حوزه فعالیت فقط با حروف کوچک انگلیسی، عدد و خط تیره پذیرفته می‌شود.",
    PROJECT_CODE_EXISTS: "پروژه‌ای با این کد انگلیسی قبلاً در این شرکت ثبت شده است.",
    PROJECT_PERMISSION_CATALOG_INCOMPLETE: "کاتالوگ مجوزهای پیش‌فرض پروژه در دیتابیس بک‌اند ناقص است.",
};

export default function AdminProjectsPage() {
    const [params] = useSearchParams();
    const { activeCompanyId } = useAuth();
    const knownCompanies = useKnownCompanies();
    const [companyId, setCompanyId] = useState(
        params.get("companyId") || activeCompanyId || knownCompanies[0]?.id || ""
    );
    const [projects, setProjects] = useState<Array<Record<string, unknown>>>([]);
    const [loading, setLoading] = useState(false);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const { isBusy, run } = useBusy();

    const [name, setName] = useState("");
    const [code, setCode] = useState("");
    const [industry, setIndustry] = useState("");

    const load = useCallback(async (cid: string) => {
        if (!cid) {
            setProjects([]);
            return;
        }
        setLoading(true);
        try {
            const res = await portalApi<unknown>(API.companies.projects(cid));
            const items = extractItems(res);
            setProjects(items);
            cacheSessionProjects(
                items
                    .map((p) => {
                        const id = String(p.id ?? "");
                        return {
                            id,
                            label: String(p.name ?? p.code ?? id),
                            sublabel: p.code ? String(p.code) : undefined,
                            companyId: cid,
                        };
                    })
                    .filter((x) => x.id)
            );
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در دریافت پروژه‌ها" });
            setProjects([]);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load(companyId);
    }, [companyId, load]);

    const handleCreate = async (e: FormEvent) => {
        e.preventDefault();
        if (!companyId) return;
        setFeedback(null);

        const cleanCode = slugifyLatin((code || name).toLowerCase());
        if (!cleanCode || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(cleanCode)) {
            setFeedback({
                type: "error",
                text: "کد انگلیسی پروژه باید فقط شامل حروف کوچک انگلیسی، عدد و خط تیره باشد (مثلاً online-store-v1).",
            });
            return;
        }
        const cleanIndustry = industry.trim().toLowerCase();
        if (cleanIndustry && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(cleanIndustry)) {
            setFeedback({ type: "error", text: PROJECT_ERROR_MAP.INVALID_INDUSTRY });
            return;
        }

        await run("create-project", async () => {
            try {
                const payload: Record<string, unknown> = {
                    name: name.trim(),
                    code: cleanCode,
                };
                if (cleanIndustry) payload.industry = cleanIndustry;
                const res = await portalApi<Record<string, unknown>>(API.companies.projects(companyId), {
                    method: "POST",
                    body: JSON.stringify(payload),
                });
                const proj = (res.project as Record<string, unknown> | undefined) ?? res;
                const pid = String(proj.id ?? "");
                const pName = String(proj.name ?? name.trim());
                if (pid) {
                    registerSessionProject({ id: pid, label: pName, sublabel: cleanCode, companyId });
                    setProjects((prev) => [proj, ...prev.filter((x) => x.id !== pid)]);
                }
                setName("");
                setCode("");
                setIndustry("");
                setFeedback({ type: "success", text: `پروژه «${pName}» با موفقیت ایجاد شد.` });
                await load(companyId);
            } catch (err) {
                const raw = err instanceof Error ? err.message : "";
                setFeedback({
                    type: "error",
                    text: PROJECT_ERROR_MAP[raw] ?? (raw || "خطا در ایجاد پروژه"),
                });
            }
        });
    };

    return (
        <div className="space-y-6">
            <SectionHeader
                title="مدیریت پروژه‌ها"
                subtitle="شرکت را انتخاب کنید تا پروژه‌های آن نمایش داده شود یا پروژه جدیدی تعریف کنید."
                actions={
                    <div className="flex flex-wrap gap-2">
                        <Link to="/admin/projects/staff">
                            <Button variant="secondary" size="sm">پرسنل و تسک‌ها</Button>
                        </Link>
                        <Link to="/admin/budget-proposals">
                            <Button variant="secondary" size="sm">پروپوزال بودجه اضافی</Button>
                        </Link>
                        <Button
                            variant="secondary"
                            size="sm"
                            disabled={!companyId}
                            loading={isBusy("refresh")}
                            onClick={() => void run("refresh", () => load(companyId))}
                        >
                            <RefreshCw className="h-4 w-4" />
                            بروزرسانی
                        </Button>
                    </div>
                }
            />
            {feedback && (
                <FeedbackBanner type={feedback.type} message={feedback.text} onDismiss={() => setFeedback(null)} />
            )}

            <GlassCard>
                <Field label="انتخاب شرکت">
                    <CompanySelect value={companyId} onChange={setCompanyId} />
                </Field>
            </GlassCard>

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
                <GlassCard className="xl:col-span-2">
                    <h2 className="mb-4 flex items-center gap-2 text-base font-black text-zinc-900 dark:text-white">
                        <PlusCircle className="h-5 w-5 text-zinc-700 dark:text-zinc-200" />
                        ایجاد پروژه جدید
                    </h2>
                    <form onSubmit={handleCreate} className="space-y-4">
                        <Field label="نام پروژه">
                            <Input
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder="مثلاً: طراحی وب‌سایت فروشگاهی"
                                required
                            />
                        </Field>
                        <Field label="کد انگلیسی پروژه (Slug)" hint="به‌صورت خودکار به حروف کوچک انگلیسی تبدیل می‌شود">
                            <Input
                                value={code}
                                onChange={(e) => setCode(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))}
                                placeholder="online-store-v1"
                                dir="ltr"
                                required
                            />
                        </Field>
                        <Field label="حوزه فعالیت (اختیاری)" hint="فقط حروف کوچک انگلیسی، عدد و خط تیره">
                            <Input
                                value={industry}
                                onChange={(e) => setIndustry(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
                                placeholder="retail"
                                dir="ltr"
                            />
                        </Field>
                        <Button
                            type="submit"
                            disabled={!companyId}
                            loading={isBusy("create-project")}
                            className="w-full"
                        >
                            ایجاد پروژه
                        </Button>
                    </form>
                </GlassCard>

                <GlassCard className="xl:col-span-3">
                    <h2 className="mb-4 flex items-center gap-2 text-base font-black text-zinc-900 dark:text-white">
                        <FolderKanban className="h-5 w-5 text-zinc-700 dark:text-zinc-200" />
                        پروژه‌های شرکت ({projects.length})
                    </h2>
                    {!companyId ? (
                        <EmptyState title="ابتدا شرکت را انتخاب کنید" />
                    ) : loading ? (
                        <LoadingInline />
                    ) : projects.length === 0 ? (
                        <EmptyState title="پروژه‌ای برای این شرکت ثبت نشده است" />
                    ) : (
                        <div className="space-y-3">
                            {projects.map((p, idx) => {
                                const pid = String(p.id ?? idx);
                                return (
                                    <div
                                        key={pid}
                                        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-card)] bg-zinc-50/80 p-4 dark:bg-white/[0.025]"
                                    >
                                        <div>
                                            <p className="text-sm font-black text-zinc-900 dark:text-white">
                                                {String(p.name ?? p.code ?? pid)}
                                            </p>
                                            <div className="mt-1 flex flex-wrap items-center gap-2">
                                                <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400" dir="ltr">
                                                    {String(p.code ?? "")}
                                                </span>
                                                <StatusBadge status={String(p.status ?? "ACTIVE")} />
                                            </div>
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            <Link to={`/admin/projects/staff?companyId=${encodeURIComponent(companyId)}&projectId=${encodeURIComponent(pid)}`}>
                                                <Button variant="secondary" size="sm">پرسنل و تسک‌ها</Button>
                                            </Link>
                                            <Link to={`/admin/budget-proposals?companyId=${encodeURIComponent(companyId)}&projectId=${encodeURIComponent(pid)}`}>
                                                <Button variant="secondary" size="sm">بودجه اضافی</Button>
                                            </Link>
                                            <Link to={`/admin/delivery/control?companyId=${encodeURIComponent(companyId)}&projectId=${encodeURIComponent(pid)}`}>
                                                <Button variant="secondary" size="sm">کنترل تحویل</Button>
                                            </Link>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </GlassCard>
            </div>
        </div>
    );
}
