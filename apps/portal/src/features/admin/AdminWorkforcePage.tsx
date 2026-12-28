import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Bell, RefreshCw, ShieldPlus, UserPlus } from "lucide-react";
import { portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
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
    Textarea,
} from "../../shared/components/UiPrimitives";

export default function AdminWorkforcePage() {
    const [tab, setTab] = useState("staff");
    const [staff, setStaff] = useState<Array<Record<string, unknown>>>([]);
    const [roles, setRoles] = useState<Array<Record<string, unknown>>>([]);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [feedback, setFeedback] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);

    const [staffPhone, setStaffPhone] = useState("");
    const [staffName, setStaffName] = useState("");
    const [roleName, setRoleName] = useState("");
    const [rolePerms, setRolePerms] = useState("");
    const [notifTitle, setNotifTitle] = useState("");
    const [notifBody, setNotifBody] = useState("");
    const [notifTarget, setNotifTarget] = useState("");

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const [sRes, rRes] = await Promise.allSettled([
                portalApi<unknown>(API.admin.staff),
                portalApi<unknown>(API.admin.roles),
            ]);
            if (sRes.status === "fulfilled") setStaff(extractItems(sRes.value));
            if (rRes.status === "fulfilled") setRoles(extractItems(rRes.value));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    const handleCreateStaff = async (e: FormEvent) => {
        e.preventDefault();
        setBusy(true);
        try {
            await portalApi(API.admin.staff, {
                method: "POST",
                body: JSON.stringify({ phone: staffPhone.trim(), fullName: staffName.trim() }),
            });
            setStaffPhone("");
            setStaffName("");
            setFeedback({ type: "success", text: "پرسنل جدید ثبت شد." });
            await load();
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ثبت پرسنل" });
        } finally {
            setBusy(false);
        }
    };

    const handleCreateRole = async (e: FormEvent) => {
        e.preventDefault();
        setBusy(true);
        try {
            await portalApi(API.admin.roles, {
                method: "POST",
                body: JSON.stringify({
                    name: roleName.trim(),
                    permissions: rolePerms.split(",").map((x) => x.trim()).filter(Boolean),
                }),
            });
            setRoleName("");
            setRolePerms("");
            setFeedback({ type: "success", text: "نقش ادمین ایجاد شد." });
            await load();
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ایجاد نقش" });
        } finally {
            setBusy(false);
        }
    };

    const handleSendNotif = async (e: FormEvent) => {
        e.preventDefault();
        setBusy(true);
        try {
            await portalApi(API.notifications.adminSend, {
                method: "POST",
                body: JSON.stringify({
                    title: notifTitle.trim(),
                    body: notifBody.trim(),
                    userId: notifTarget.trim() || undefined,
                }),
            });
            setNotifTitle("");
            setNotifBody("");
            setFeedback({ type: "success", text: "اعلان ارسال شد." });
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ارسال اعلان" });
        } finally {
            setBusy(false);
        }
    };

    return (
        <div>
            <SectionHeader
                title="پرسنل، نقش‌های دسترسی و اعلان‌های گروهی"
                subtitle="مدیریت اعضای تیم داخلی، نقش‌های قابل استفاده مجدد و ارسال اعلان"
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

            <Tabs
                active={tab}
                onChange={setTab}
                tabs={[
                    { id: "staff", label: "پرسنل", badge: staff.length },
                    { id: "roles", label: "نقش‌های دسترسی", badge: roles.length },
                    { id: "broadcast", label: "ارسال اعلان" },
                ]}
            />

            {loading ? (
                <LoadingInline />
            ) : tab === "staff" ? (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                    <GlassCard>
                        <h2 className="mb-3 text-base font-black text-slate-900 dark:text-white">ثبت پرسنل جدید</h2>
                        <form onSubmit={handleCreateStaff} className="space-y-3">
                            <Field label="نام کامل"><Input value={staffName} onChange={(e) => setStaffName(e.target.value)} required /></Field>
                            <Field label="شماره موبایل"><Input value={staffPhone} onChange={(e) => setStaffPhone(e.target.value)} dir="ltr" required /></Field>
                            <Button type="submit" loading={busy}><UserPlus className="h-4 w-4" /> ثبت پرسنل</Button>
                        </form>
                    </GlassCard>
                    <GlassCard>
                        <h2 className="mb-3 text-base font-black text-slate-900 dark:text-white">فهرست پرسنل</h2>
                        {staff.length === 0 ? <EmptyState title="پرسنلی یافت نشد" /> : (
                            <div className="space-y-2">
                                {staff.map((s, i) => (
                                    <div key={String(s.id ?? i)} className="rounded-2xl border border-slate-200/70 p-3 dark:border-white/10">
                                        <p className="text-sm font-bold text-slate-900 dark:text-white">{String(s.fullName ?? s.phone ?? s.id)}</p>
                                        <p className="text-xs text-slate-500" dir="ltr">{String(s.id ?? "")}</p>
                                    </div>
                                ))}
                            </div>
                        )}
                    </GlassCard>
                </div>
            ) : tab === "roles" ? (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                    <GlassCard>
                        <h2 className="mb-3 text-base font-black text-slate-900 dark:text-white">ایجاد نقش سیستمی</h2>
                        <form onSubmit={handleCreateRole} className="space-y-3">
                            <Field label="نام نقش"><Input value={roleName} onChange={(e) => setRoleName(e.target.value)} required /></Field>
                            <Field label="مجوزها (با کاما جدا کنید)"><Input value={rolePerms} onChange={(e) => setRolePerms(e.target.value)} dir="ltr" /></Field>
                            <Button type="submit" loading={busy}><ShieldPlus className="h-4 w-4" /> ایجاد نقش</Button>
                        </form>
                    </GlassCard>
                    <GlassCard>
                        <h2 className="mb-3 text-base font-black text-slate-900 dark:text-white">نقش‌های موجود</h2>
                        {roles.length === 0 ? <EmptyState title="نقشی تعریف نشده" /> : (
                            <div className="space-y-2">
                                {roles.map((r, i) => (
                                    <div key={String(r.id ?? i)} className="rounded-2xl border border-slate-200/70 p-3 dark:border-white/10">
                                        <p className="text-sm font-bold text-slate-900 dark:text-white">{String(r.name ?? r.id)}</p>
                                    </div>
                                ))}
                            </div>
                        )}
                    </GlassCard>
                </div>
            ) : (
                <GlassCard className="max-w-xl">
                    <h2 className="mb-3 flex items-center gap-2 text-base font-black text-slate-900 dark:text-white">
                        <Bell className="h-4 w-4 text-[#08738C] dark:text-cyan-400" />
                        ارسال اعلان سیستمی / پوش
                    </h2>
                    <form onSubmit={handleSendNotif} className="space-y-3">
                        <Field label="عنوان"><Input value={notifTitle} onChange={(e) => setNotifTitle(e.target.value)} required /></Field>
                        <Field label="متن پیام"><Textarea value={notifBody} onChange={(e) => setNotifBody(e.target.value)} required /></Field>
                        <Field label="شناسه کاربر گیرنده (اختیاری - خالی = عمومی)"><Input value={notifTarget} onChange={(e) => setNotifTarget(e.target.value)} dir="ltr" /></Field>
                        <Button type="submit" loading={busy}>ارسال اعلان</Button>
                    </form>
                </GlassCard>
            )}
        </div>
    );
}
