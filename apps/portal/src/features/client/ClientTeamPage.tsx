import { useCallback, useEffect, useState, type FormEvent } from "react";
import { RefreshCw, ShieldPlus, Trash2, UserPlus, Users } from "lucide-react";
import { portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { useAuth } from "../../shared/auth/authContext";
import { extractItems } from "../../shared/security/url";
import { useBusy } from "../../shared/hooks/useBusy";
import { slugifyLatin } from "../../shared/constants/billing";
import { PermissionPicker, RoleSelect } from "../../shared/components/Pickers";
import {
    Button,
    EmptyState,
    FeedbackBanner,
    Field,
    GlassCard,
    Input,
    LoadingInline,
    SectionHeader,
    Tabs,
} from "../../shared/components/UiPrimitives";

interface MemberRow {
    userId?: string;
    id?: string;
    fullName?: string;
    phone?: string;
}

interface RoleRow {
    id: string;
    name?: string;
    code?: string;
    permissions?: Array<{ code?: string } | string>;
}

export default function ClientTeamPage() {
    const { activeCompanyId, activeProjectId } = useAuth();
    const [tab, setTab] = useState("members");
    const [members, setMembers] = useState<MemberRow[]>([]);
    const [roles, setRoles] = useState<RoleRow[]>([]);
    const [projectMembers, setProjectMembers] = useState<MemberRow[]>([]);
    const [loading, setLoading] = useState(true);
    const { isBusy, run } = useBusy();
    const [feedback, setFeedback] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);

    const [memberPhone, setMemberPhone] = useState("");
    const [memberRoleId, setMemberRoleId] = useState("");
    const [roleName, setRoleName] = useState("");
    const [roleCode, setRoleCode] = useState("");
    const [rolePerms, setRolePerms] = useState<string[]>([]);

    const load = useCallback(async () => {
        if (!activeCompanyId) {
            setLoading(false);
            return;
        }
        setLoading(true);
        try {
            const [mRes, rRes, pmRes] = await Promise.allSettled([
                portalApi<unknown>(API.companies.members(activeCompanyId)),
                portalApi<unknown>(API.companies.roles(activeCompanyId)),
                activeProjectId
                    ? portalApi<unknown>(API.projects.members(activeProjectId))
                    : Promise.resolve([]),
            ]);
            if (mRes.status === "fulfilled") setMembers(extractItems(mRes.value));
            if (rRes.status === "fulfilled") setRoles(extractItems(rRes.value));
            if (pmRes.status === "fulfilled") setProjectMembers(extractItems(pmRes.value));
        } finally {
            setLoading(false);
        }
    }, [activeCompanyId, activeProjectId]);

    useEffect(() => {
        void load();
    }, [load]);

    const handleGrantMember = async (e: FormEvent) => {
        e.preventDefault();
        if (!activeCompanyId || !memberPhone.trim()) return;
        await run("grant-member", async () => {
            try {
                await portalApi(API.companies.memberAccess(activeCompanyId), {
                    method: "POST",
                    body: JSON.stringify({
                        phone: memberPhone.trim(),
                        roleId: memberRoleId || undefined,
                    }),
                });
                setMemberPhone("");
                setMemberRoleId("");
                setFeedback({ type: "success", text: "دسترسی عضو جدید ثبت شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در افزودن عضو" });
            }
        });
    };

    const handleRemoveMember = async (uid: string) => {
        if (!activeCompanyId) return;
        await run(`remove-${uid}`, async () => {
            try {
                await portalApi(API.companies.removeMember(activeCompanyId, uid), { method: "DELETE" });
                setFeedback({ type: "info", text: "عضو از شرکت حذف شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در حذف عضو" });
            }
        });
    };

    const handleCreateRole = async (e: FormEvent) => {
        e.preventDefault();
        if (!activeCompanyId || !roleName.trim()) return;
        await run("create-role", async () => {
            try {
                await portalApi(API.companies.roles(activeCompanyId), {
                    method: "POST",
                    body: JSON.stringify({
                        code: slugifyLatin(roleCode || roleName) || `role-${Date.now().toString().slice(-4)}`,
                        name: roleName.trim(),
                        permissionCodes: rolePerms,
                    }),
                });
                setRoleName("");
                setRoleCode("");
                setRolePerms([]);
                setFeedback({ type: "success", text: "نقش شرکتی با مجوزهای انتخاب‌شده ایجاد شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ایجاد نقش" });
            }
        });
    };

    return (
        <div className="space-y-6">
            <SectionHeader
                title="تیم و دسترسی‌ها"
                subtitle="مدیریت اعضای شرکت و تعریف نقش‌های سفارشی با انتخاب بصری مجوزها از سرور."
                actions={
                    <Button variant="secondary" size="sm" loading={isBusy("refresh")} onClick={() => void run("refresh", load)}>
                        <RefreshCw className="h-4 w-4" /> بروزرسانی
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
                    { id: "members", label: "اعضای شرکت", badge: members.length },
                    { id: "roles", label: "نقش‌ها و مجوزها", badge: roles.length },
                    { id: "project", label: "اعضای پروژه فعال", badge: projectMembers.length },
                ]}
            />

            {loading ? (
                <LoadingInline />
            ) : tab === "members" ? (
                <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
                    <GlassCard className="xl:col-span-2">
                        <h2 className="mb-4 flex items-center gap-2 text-base font-black text-slate-900 dark:text-white">
                            <UserPlus className="h-5 w-5 text-[#08738C] dark:text-cyan-400" />
                            افزودن عضو جدید
                        </h2>
                        <form onSubmit={handleGrantMember} className="space-y-4">
                            <Field label="شماره موبایل">
                                <Input value={memberPhone} onChange={(e) => setMemberPhone(e.target.value)} dir="ltr" placeholder="0912..." required />
                            </Field>
                            <Field label="انتخاب نقش (اختیاری)">
                                <RoleSelect value={memberRoleId} onChange={setMemberRoleId} companyId={activeCompanyId ?? undefined} />
                            </Field>
                            <Button type="submit" loading={isBusy("grant-member")} className="w-full">
                                اعطای دسترسی
                            </Button>
                        </form>
                    </GlassCard>

                    <GlassCard className="xl:col-span-3">
                        <h2 className="mb-4 flex items-center gap-2 text-base font-black text-slate-900 dark:text-white">
                            <Users className="h-5 w-5 text-[#08738C] dark:text-cyan-400" />
                            فهرست اعضا ({members.length})
                        </h2>
                        {members.length === 0 ? (
                            <EmptyState title="عضوی ثبت نشده است" />
                        ) : (
                            <div className="space-y-2.5">
                                {members.map((m, idx) => {
                                    const uid = m.userId || m.id || "";
                                    return (
                                        <div key={uid || idx} className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200/70 p-4 dark:border-white/10">
                                            <div>
                                                <p className="text-sm font-bold text-slate-900 dark:text-white">{m.fullName || m.phone || uid}</p>
                                                <p className="text-xs text-slate-500" dir="ltr">{m.phone || ""}</p>
                                            </div>
                                            {uid && (
                                                <Button size="sm" variant="danger" loading={isBusy(`remove-${uid}`)} onClick={() => void handleRemoveMember(uid)}>
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </Button>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </GlassCard>
                </div>
            ) : tab === "roles" ? (
                <div className="space-y-6">
                    <GlassCard>
                        <h2 className="mb-4 flex items-center gap-2 text-base font-black text-slate-900 dark:text-white">
                            <ShieldPlus className="h-5 w-5 text-[#08738C] dark:text-cyan-400" />
                            ایجاد نقش شرکتی جدید
                        </h2>
                        <form onSubmit={handleCreateRole} className="space-y-4">
                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                <Field label="نام نقش"><Input value={roleName} onChange={(e) => setRoleName(e.target.value)} required /></Field>
                                <Field label="کد انگلیسی نقش"><Input value={roleCode} onChange={(e) => setRoleCode(e.target.value)} dir="ltr" placeholder="finance-viewer" /></Field>
                            </div>
                            <Field label="انتخاب مجوزها">
                                <PermissionPicker
                                    selected={rolePerms}
                                    onChange={setRolePerms}
                                    scopeFilter="COMPANY"
                                    audienceFilter="CUSTOMER"
                                />
                            </Field>
                            <Button type="submit" loading={isBusy("create-role")}>ایجاد نقش</Button>
                        </form>
                    </GlassCard>
                    <GlassCard>
                        <h2 className="mb-4 text-base font-black text-slate-900 dark:text-white">نقش‌های فعلی ({roles.length})</h2>
                        {roles.length === 0 ? <EmptyState title="نقش سفارشی تعریف نشده است" /> : (
                            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                                {roles.map((r) => (
                                    <div key={r.id} className="rounded-2xl border border-slate-200/70 p-4 dark:border-white/10">
                                        <p className="text-sm font-black text-slate-900 dark:text-white">{r.name || r.id}</p>
                                        <p className="mt-1 text-xs text-slate-500">{(r.permissions ?? []).length} مجوز فعال</p>
                                    </div>
                                ))}
                            </div>
                        )}
                    </GlassCard>
                </div>
            ) : (
                <GlassCard>
                    <h2 className="mb-4 text-base font-black text-slate-900 dark:text-white">اعضای پروژه فعال ({projectMembers.length})</h2>
                    {projectMembers.length === 0 ? (
                        <EmptyState title="عضوی برای پروژه فعال ثبت نشده است" />
                    ) : (
                        <div className="space-y-2.5">
                            {projectMembers.map((pm, idx) => (
                                <div key={pm.userId || pm.id || idx} className="flex items-center justify-between rounded-2xl border border-slate-200/70 p-3.5 dark:border-white/10">
                                    <span className="text-sm font-bold text-slate-900 dark:text-white">{pm.fullName || pm.phone || pm.userId || pm.id}</span>
                                    <span className="text-xs text-slate-500" dir="ltr">{pm.phone || ""}</span>
                                </div>
                            ))}
                        </div>
                    )}
                </GlassCard>
            )}
        </div>
    );
}
