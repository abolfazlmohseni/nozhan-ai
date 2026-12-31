import { useCallback, useEffect, useState, type FormEvent } from "react";
import { RefreshCw, Trash2, UserCog, UserPlus } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { extractItems, portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { useAuth } from "../../shared/auth/authContext";
import { useBusy } from "../../shared/hooks/useBusy";
import {
    CompanySelect,
    StaffSelect,
    notifyEntityChanged,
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
    SectionHeader,
    Select,
    StatusBadge,
} from "../../shared/components/UiPrimitives";

const STAFF_ROLES = [
    { value: "ACCOUNTANT", label: "حسابدار (ACCOUNTANT)" },
    { value: "PROJECT_MANAGER", label: "مدیر پروژه (PROJECT_MANAGER)" },
    { value: "SALES", label: "فروش (SALES)" },
    { value: "SUPPORT", label: "پشتیبانی (SUPPORT)" },
    { value: "DEVELOPER", label: "توسعه‌دهنده (DEVELOPER)" },
];

export default function AdminCompanyStaffPage() {
    const [params] = useSearchParams();
    const { activeCompanyId, refreshMe } = useAuth();
    const knownCompanies = useKnownCompanies();
    const [companyId, setCompanyId] = useState(
        params.get("companyId") || activeCompanyId || knownCompanies[0]?.id || ""
    );
    const [staffMemberId, setStaffMemberId] = useState("");
    const [role, setRole] = useState("ACCOUNTANT");
    const [customRoleTitle, setCustomRoleTitle] = useState("");
    const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
    const [loading, setLoading] = useState(false);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const { isBusy, run } = useBusy();

    const load = useCallback(async (cid: string) => {
        if (!cid) {
            setItems([]);
            return;
        }
        setLoading(true);
        try {
            const res = await portalApi<unknown>(API.admin.companyStaff(cid));
            setItems(extractItems(res));
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در دریافت پرسنل شرکت" });
            setItems([]);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load(companyId);
    }, [companyId, load]);

    const handleAssign = async (e: FormEvent) => {
        e.preventDefault();
        if (!companyId || !staffMemberId) return;
        setFeedback(null);
        await run("assign-company-staff", async () => {
            try {
                const res = await portalApi<Record<string, unknown>>(API.admin.companyStaff(companyId), {
                    method: "PUT",
                    body: JSON.stringify({
                        staffMemberId,
                        role,
                        customRoleTitle: customRoleTitle.trim() || undefined,
                    }),
                });
                if (res && (res.id || res.staffMemberId)) {
                    setItems((prev) => [
                        ...prev.filter((x) => String(x.staffMemberId ?? x.id) !== String(res.staffMemberId ?? res.id)),
                        res,
                    ]);
                }
                setStaffMemberId("");
                setCustomRoleTitle("");
                setFeedback({ type: "success", text: "پرسنل با موفقیت به شرکت تخصیص داده شد." });
                notifyEntityChanged("staff");
                await Promise.allSettled([load(companyId), refreshMe()]);
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در تخصیص پرسنل" });
            }
        });
    };

    const handleRemove = async (sid: string) => {
        if (!companyId || !sid) return;
        await run(`remove-${sid}`, async () => {
            try {
                await portalApi(API.admin.removeCompanyStaff(companyId, sid), { method: "DELETE" });
                setItems((prev) =>
                    prev.filter((x) => {
                        const sm = (x.staffMember ?? x.staff ?? {}) as Record<string, unknown>;
                        return String(x.staffMemberId ?? sm.id ?? x.id) !== sid;
                    })
                );
                setFeedback({ type: "success", text: "تخصیص پرسنل لغو شد." });
                notifyEntityChanged("staff");
                await load(companyId);
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در حذف تخصیص" });
            }
        });
    };

    return (
        <div className="space-y-6">
            <SectionHeader
                title="تخصیص پرسنل به شرکت"
                subtitle="مدیر حساب، حسابدار یا پشتیبان اختصاصی را با نام از فهرست پرسنل انتخاب و به شرکت متصل کنید."
                actions={
                    <Button
                        variant="secondary"
                        size="sm"
                        loading={isBusy("refresh")}
                        disabled={!companyId}
                        onClick={() => void run("refresh", () => load(companyId))}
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
                <Field label="انتخاب شرکت هدف">
                    <CompanySelect value={companyId} onChange={setCompanyId} />
                </Field>
            </GlassCard>

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
                <GlassCard className="xl:col-span-2">
                    <h2 className="mb-4 flex items-center gap-2 text-base font-black text-zinc-900 dark:text-white">
                        <UserPlus className="h-5 w-5 text-zinc-700 dark:text-zinc-200" />
                        تخصیص جدید
                    </h2>
                    <form onSubmit={handleAssign} className="space-y-4">
                        <Field label="پرسنل">
                            <StaffSelect value={staffMemberId} onChange={setStaffMemberId} required />
                        </Field>
                        <Field label="نقش در شرکت">
                            <Select value={role} onChange={(e) => setRole(e.target.value)}>
                                {STAFF_ROLES.map((r) => (
                                    <option key={r.value} value={r.value}>{r.label}</option>
                                ))}
                            </Select>
                        </Field>
                        <Field label="عنوان نمایشی دلخواه (اختیاری)">
                            <Input
                                value={customRoleTitle}
                                onChange={(e) => setCustomRoleTitle(e.target.value)}
                                placeholder="مثلاً: مدیر ارشد حساب"
                            />
                        </Field>
                        <Button
                            type="submit"
                            disabled={!companyId || !staffMemberId}
                            loading={isBusy("assign-company-staff")}
                            className="w-full"
                        >
                            ثبت تخصیص
                        </Button>
                    </form>
                </GlassCard>

                <GlassCard className="xl:col-span-3">
                    <h2 className="mb-4 flex items-center gap-2 text-base font-black text-zinc-900 dark:text-white">
                        <UserCog className="h-5 w-5 text-zinc-700 dark:text-zinc-200" />
                        پرسنل تخصیص‌یافته ({items.length})
                    </h2>
                    {!companyId ? (
                        <EmptyState title="ابتدا یک شرکت انتخاب کنید" />
                    ) : loading ? (
                        <LoadingInline />
                    ) : items.length === 0 ? (
                        <EmptyState title="پرسنلی به این شرکت تخصیص داده نشده است" />
                    ) : (
                        <div className="space-y-3">
                            {items.map((item, idx) => {
                                const staffObj = (item.staffMember ?? item.staff ?? {}) as Record<string, unknown>;
                                const userObj = (staffObj.user ?? {}) as Record<string, unknown>;
                                const sid = String(item.staffMemberId ?? staffObj.id ?? item.id ?? idx);
                                const name =
                                    [userObj.firstName, userObj.lastName].filter(Boolean).join(" ") ||
                                    String(staffObj.employeeCode ?? sid);
                                return (
                                    <div
                                        key={sid}
                                        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-card)] bg-zinc-50/80 p-4 dark:bg-white/[0.025]"
                                    >
                                        <div>
                                            <p className="text-sm font-bold text-zinc-900 dark:text-white">{name}</p>
                                            <div className="mt-1 flex flex-wrap items-center gap-2">
                                                <StatusBadge status={String(item.role ?? "STAFF")} />
                                                {Boolean(item.customRoleTitle) && (
                                                    <span className="text-xs text-zinc-500 dark:text-zinc-400">
                                                        {String(item.customRoleTitle)}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                        <Button
                                            variant="danger"
                                            size="sm"
                                            loading={isBusy(`remove-${sid}`)}
                                            onClick={() => void handleRemove(sid)}
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                            لغو تخصیص
                                        </Button>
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
