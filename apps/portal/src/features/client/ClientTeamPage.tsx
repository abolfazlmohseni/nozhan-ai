import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ShieldPlus, Trash2, UserPlus } from "lucide-react";
import { portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { useAuth } from "../../shared/auth/authContext";
import { extractItems } from "../../shared/security/url";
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
    roles?: Array<{ id?: string; name?: string } | string>;
}

interface RoleRow {
    id: string;
    name?: string;
    description?: string;
    permissions?: string[];
}

export default function ClientTeamPage() {
    const { activeCompanyId, activeProjectId } = useAuth();
    const [tab, setTab] = useState("members");
    const [members, setMembers] = useState<MemberRow[]>([]);
    const [roles, setRoles] = useState<RoleRow[]>([]);
    const [projectMembers, setProjectMembers] = useState<MemberRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [feedback, setFeedback] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);

    const [memberPhone, setMemberPhone] = useState("");
    const [memberRoleId, setMemberRoleId] = useState("");
    const [roleName, setRoleName] = useState("");
    const [rolePerms, setRolePerms] = useState("");
    const [projUserId, setProjUserId] = useState("");
    const [deptMemberId, setDeptMemberId] = useState("");
    const [deptIds, setDeptIds] = useState("");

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
        setBusy(true);
        try {
            await portalApi(API.companies.memberAccess(activeCompanyId), {
                method: "POST",
                body: JSON.stringify({
                    phone: memberPhone.trim(),
                    roleId: memberRoleId || undefined,
                }),
            });
            setMemberPhone("");
            setFeedback({ type: "success", text: "دسترسی عضو ثبت شد." });
            await load();
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در افزودن عضو" });
        } finally {
            setBusy(false);
        }
    };

    const handleRemoveMember = async (uid: string) => {
        if (!activeCompanyId) return;
        setBusy(true);
        try {
            await portalApi(API.companies.removeMember(activeCompanyId, uid), {
                method: "DELETE",
            });
            setFeedback({ type: "info", text: "عضو از شرکت حذف شد." });
            await load();
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در حذف عضو" });
        } finally {
            setBusy(false);
        }
    };

    const handleUpdateDepts = async (e: FormEvent) => {
        e.preventDefault();
        if (!activeCompanyId || !deptMemberId.trim()) return;
        setBusy(true);
        try {
            const list = deptIds
                .split(",")
                .map((x) => x.trim())
                .filter(Boolean);
            await portalApi(
                API.companies.memberTicketDepts(activeCompanyId, deptMemberId.trim()),
                {
                    method: "PUT",
                    body: JSON.stringify({ departmentIds: list }),
                }
            );
            setFeedback({ type: "success", text: "محدودیت دپارتمان تیکت برای عضو ذخیره شد." });
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ذخیره دپارتمان‌ها" });
        } finally {
            setBusy(false);
        }
    };

    const handleCreateRole = async (e: FormEvent) => {
        e.preventDefault();
        if (!activeCompanyId || !roleName.trim()) return;
        setBusy(true);
        try {
            const permissions = rolePerms
                .split(",")
                .map((x) => x.trim())
                .filter(Boolean);
            await portalApi(API.companies.roles(activeCompanyId), {
                method: "POST",
                body: JSON.stringify({ name: roleName.trim(), permissions }),
            });
            setRoleName("");
            setRolePerms("");
            setFeedback({ type: "success", text: "نقش شرکتی ایجاد شد." });
            await load();
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ایجاد نقش" });
        } finally {
            setBusy(false);
        }
    };

    const handleAddProjectMember = async (e: FormEvent) => {
        e.preventDefault();
        if (!activeProjectId || !projUserId.trim()) return;
        setBusy(true);
        try {
            await portalApi(API.projects.memberAccess(activeProjectId), {
                method: "POST",
                body: JSON.stringify({ userId: projUserId.trim() }),
            });
            setProjUserId("");
            setFeedback({ type: "success", text: "عضو به پروژه اضافه شد." });
            await load();
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در افزودن عضو پروژه" });
        } finally {
            setBusy(false);
        }
    };

    return (
        <div>
            <SectionHeader
                title="تیم و دسترسی‌ها"
                subtitle="مدیریت اعضای شرکت، محدودیت دپارتمان‌های تیکت، نقش‌های سفارشی و اعضای پروژه"
            />
            {feedback && (
                <FeedbackBanner type={feedback.type} message={feedback.text} onDismiss={() => setFeedback(null)} />
            )}

            <Tabs
                active={tab}
                onChange={setTab}
                tabs={[
                    { id: "members", label: "اعضای شرکت", badge: members.length },
                    { id: "roles", label: "نقش‌های سفارشی", badge: roles.length },
                    { id: "project", label: "اعضای پروژه فعال", badge: projectMembers.length },
                ]}
            />

            {loading ? (
                <LoadingInline />
            ) : tab === "members" ? (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                    <GlassCard>
                        <h2 className="mb-3 text-base font-black text-slate-900 dark:text-white">
                            افزودن عضو جدید
                        </h2>
                        <form onSubmit={handleGrantMember} className="space-y-3">
                            <Field label="شماره موبایل">
                                <Input value={memberPhone} onChange={(e) => setMemberPhone(e.target.value)} dir="ltr" placeholder="0912..." required />
                            </Field>
                            <Field label="شناسه نقش (اختیاری)">
                                <Input value={memberRoleId} onChange={(e) => setMemberRoleId(e.target.value)} dir="ltr" />
                            </Field>
                            <Button type="submit" loading={busy}>
                                <UserPlus className="h-4 w-4" />
                                اعطای دسترسی
                            </Button>
                        </form>

                        <h3 className="mt-6 mb-2 text-sm font-black text-slate-900 dark:text-white">
                            تنظیم دپارتمان‌های مجاز تیکت
                        </h3>
                        <form onSubmit={handleUpdateDepts} className="space-y-3">
                            <Field label="شناسه کاربر (User ID)">
                                <Input value={deptMemberId} onChange={(e) => setDeptMemberId(e.target.value)} dir="ltr" required />
                            </Field>
                            <Field label="شناسه‌های دپارتمان (با کاما جدا کنید)">
                                <Input value={deptIds} onChange={(e) => setDeptIds(e.target.value)} dir="ltr" />
                            </Field>
                            <Button type="submit" variant="secondary" size="sm" loading={busy}>
                                ذخیره محدودیت دپارتمان
                            </Button>
                        </form>
                    </GlassCard>

                    <GlassCard>
                        <h2 className="mb-3 text-base font-black text-slate-900 dark:text-white">
                            فهرست اعضا
                        </h2>
                        {members.length === 0 ? (
                            <EmptyState title="عضوی ثبت نشده" />
                        ) : (
                            <div className="space-y-2.5">
                                {members.map((m, idx) => {
                                    const uid = m.userId || m.id || "";
                                    return (
                                        <div key={uid || idx} className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200/70 p-3.5 dark:border-white/10">
                                            <div>
                                                <p className="text-sm font-bold text-slate-900 dark:text-white">
                                                    {m.fullName || m.phone || uid}
                                                </p>
                                                <p className="text-xs text-slate-500" dir="ltr">{uid}</p>
                                            </div>
                                            {uid && (
                                                <Button size="sm" variant="danger" onClick={() => void handleRemoveMember(uid)}>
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
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                    <GlassCard>
                        <h2 className="mb-3 text-base font-black text-slate-900 dark:text-white">
                            ایجاد نقش جدید شرکت
                        </h2>
                        <form onSubmit={handleCreateRole} className="space-y-3">
                            <Field label="نام نقش">
                                <Input value={roleName} onChange={(e) => setRoleName(e.target.value)} required />
                            </Field>
                            <Field label="کد مجوزها (با کاما جدا کنید)">
                                <Input value={rolePerms} onChange={(e) => setRolePerms(e.target.value)} dir="ltr" />
                            </Field>
                            <Button type="submit" loading={busy}>
                                <ShieldPlus className="h-4 w-4" />
                                ایجاد نقش
                            </Button>
                        </form>
                    </GlassCard>
                    <GlassCard>
                        <h2 className="mb-3 text-base font-black text-slate-900 dark:text-white">
                            نقش‌های فعلی
                        </h2>
                        {roles.length === 0 ? (
                            <EmptyState title="نقش سفارشی تعریف نشده" />
                        ) : (
                            <div className="space-y-2.5">
                                {roles.map((r) => (
                                    <div key={r.id} className="rounded-2xl border border-slate-200/70 p-3.5 dark:border-white/10">
                                        <p className="text-sm font-bold text-slate-900 dark:text-white">
                                            {r.name || r.id}
                                        </p>
                                        <p className="mt-1 text-xs text-slate-500" dir="ltr">
                                            {(r.permissions ?? []).join(", ") || "—"}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        )}
                    </GlassCard>
                </div>
            ) : (
                <GlassCard>
                    <form onSubmit={handleAddProjectMember} className="mb-4 flex flex-wrap items-end gap-2">
                        <div className="min-w-[240px] flex-1">
                            <Field label="افزودن کاربر به پروژه فعال (User ID)">
                                <Input value={projUserId} onChange={(e) => setProjUserId(e.target.value)} dir="ltr" required />
                            </Field>
                        </div>
                        <Button type="submit" loading={busy} disabled={!activeProjectId}>
                            افزودن به پروژه
                        </Button>
                    </form>
                    {projectMembers.length === 0 ? (
                        <EmptyState title="عضوی برای پروژه فعال ثبت نشده" />
                    ) : (
                        <div className="space-y-2">
                            {projectMembers.map((pm, idx) => (
                                <div key={pm.userId || pm.id || idx} className="flex items-center justify-between rounded-2xl border border-slate-200/70 p-3 dark:border-white/10">
                                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                                        {pm.fullName || pm.phone || pm.userId || pm.id}
                                    </span>
                                    <span className="text-xs text-slate-500" dir="ltr">
                                        {pm.userId || pm.id}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </GlassCard>
            )}
        </div>
    );
}
