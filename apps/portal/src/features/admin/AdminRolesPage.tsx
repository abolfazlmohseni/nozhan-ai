import { useCallback, useEffect, useState, type FormEvent } from "react";
import { RefreshCw, ShieldAlert, ShieldPlus, Trash2, UserCheck } from "lucide-react";
import { extractItems, portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { useBusy } from "../../shared/hooks/useBusy";
import { slugifyLatin } from "../../shared/constants/billing";
import { PermissionPicker, RoleSelect, StaffSelect } from "../../shared/components/Pickers";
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
    Textarea,
} from "../../shared/components/UiPrimitives";

export default function AdminRolesPage() {
    const [roles, setRoles] = useState<Array<Record<string, unknown>>>([]);
    const [loading, setLoading] = useState(true);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const { isBusy, run } = useBusy();

    // Create Role form with visual grouped PermissionPicker
    const [code, setCode] = useState("");
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [permissionCodes, setPermissionCodes] = useState<string[]>([]);

    // Assign Role form with name dropdowns
    const [assignRoleId, setAssignRoleId] = useState("");
    const [assignStaffId, setAssignStaffId] = useState("");

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const res = await portalApi<unknown>(API.admin.roles);
            setRoles(extractItems(res));
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در دریافت نقش‌ها" });
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    const handleCreateRole = async (e: FormEvent) => {
        e.preventDefault();
        setFeedback(null);
        const cleanCode = slugifyLatin(code || name);
        if (!cleanCode) {
            setFeedback({ type: "error", text: "کد انگلیسی نقش الزامی است (مثال: sales-manager)." });
            return;
        }
        await run("create-role", async () => {
            try {
                await portalApi(API.admin.roles, {
                    method: "POST",
                    body: JSON.stringify({
                        code: cleanCode,
                        name: name.trim(),
                        description: description.trim() || undefined,
                        permissionCodes,
                    }),
                });
                setCode("");
                setName("");
                setDescription("");
                setPermissionCodes([]);
                setFeedback({ type: "success", text: "نقش جدید با مجوزهای انتخاب‌شده ایجاد شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ایجاد نقش" });
            }
        });
    };

    const handleAssign = async (e: FormEvent) => {
        e.preventDefault();
        if (!assignRoleId || !assignStaffId) return;
        await run("assign-role", async () => {
            try {
                await portalApi(API.admin.assignRole(assignRoleId), {
                    method: "POST",
                    body: JSON.stringify({ staffMemberId: assignStaffId }),
                });
                setFeedback({ type: "success", text: "نقش با موفقیت به پرسنل اختصاص داده شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در اختصاص نقش" });
            }
        });
    };

    const handleDelete = async (roleId: string) => {
        await run(`del-role-${roleId}`, async () => {
            try {
                await portalApi(API.admin.role(roleId), { method: "DELETE" });
                setFeedback({ type: "success", text: "نقش حذف شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در حذف نقش" });
            }
        });
    };

    return (
        <div className="space-y-6">
            <SectionHeader
                title="نقش‌ها و مجوزهای دسترسی"
                subtitle="ایجاد نقش سیستمی با انتخاب بصری مجوزها از کاتالوگ واقعی سرور و اختصاص آن به پرسنل با انتخابگر نام."
                actions={
                    <Button variant="secondary" size="sm" loading={isBusy("refresh")} onClick={() => void run("refresh", load)}>
                        <RefreshCw className="h-4 w-4" />
                        بروزرسانی
                    </Button>
                }
            />

            {feedback && (
                <FeedbackBanner type={feedback.type} message={feedback.text} onDismiss={() => setFeedback(null)} />
            )}

            <GlassCard>
                <h2 className="mb-4 flex items-center gap-2 text-base font-black text-slate-900 dark:text-white">
                    <ShieldPlus className="h-5 w-5 text-[#08738C] dark:text-cyan-400" />
                    ایجاد نقش سیستمی جدید
                </h2>
                <form onSubmit={handleCreateRole} className="space-y-4">
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <Field label="نام فارسی نقش">
                            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="مثلاً: مدیر فروش" required />
                        </Field>
                        <Field label="کد انگلیسی نقش" hint="فقط حروف کوچک انگلیسی، عدد و خط تیره">
                            <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="sales-manager" dir="ltr" required />
                        </Field>
                    </div>
                    <Field label="توضیحات (اختیاری)">
                        <Textarea value={description} onChange={(e) => setDescription(e.target.value)} className="min-h-[70px]" />
                    </Field>
                    <Field label="انتخاب مجوزهای نقش (از فهرست واقعی سرور)">
                        <PermissionPicker
                            selected={permissionCodes}
                            onChange={setPermissionCodes}
                            scopeFilter="SYSTEM"
                            audienceFilter="STAFF"
                        />
                    </Field>
                    <div className="flex justify-end">
                        <Button type="submit" loading={isBusy("create-role")}>
                            <ShieldPlus className="h-4 w-4" />
                            ایجاد نقش
                        </Button>
                    </div>
                </form>
            </GlassCard>

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
                <GlassCard className="xl:col-span-2">
                    <h2 className="mb-4 flex items-center gap-2 text-base font-black text-slate-900 dark:text-white">
                        <UserCheck className="h-5 w-5 text-[#08738C] dark:text-cyan-400" />
                        اختصاص نقش به پرسنل
                    </h2>
                    <form onSubmit={handleAssign} className="space-y-4">
                        <Field label="انتخاب نقش">
                            <RoleSelect value={assignRoleId} onChange={setAssignRoleId} required />
                        </Field>
                        <Field label="انتخاب پرسنل">
                            <StaffSelect value={assignStaffId} onChange={setAssignStaffId} required />
                        </Field>
                        <Button type="submit" disabled={!assignRoleId || !assignStaffId} loading={isBusy("assign-role")} className="w-full">
                            اختصاص نقش
                        </Button>
                    </form>
                </GlassCard>

                <GlassCard className="xl:col-span-3">
                    <h2 className="mb-4 flex items-center gap-2 text-base font-black text-slate-900 dark:text-white">
                        <ShieldAlert className="h-5 w-5 text-[#08738C] dark:text-cyan-400" />
                        نقش‌های موجود ({roles.length})
                    </h2>
                    {loading ? (
                        <LoadingInline />
                    ) : roles.length === 0 ? (
                        <EmptyState title="نقشی تعریف نشده است" />
                    ) : (
                        <div className="space-y-3">
                            {roles.map((r) => {
                                const rid = String(r.id ?? "");
                                const perms = Array.isArray(r.permissions) ? r.permissions : [];
                                return (
                                    <div key={rid} className="rounded-2xl border border-slate-200/70 bg-white/60 p-4 dark:border-white/10 dark:bg-white/[0.03]">
                                        <div className="flex flex-wrap items-start justify-between gap-2">
                                            <div>
                                                <p className="text-sm font-black text-slate-900 dark:text-white">{String(r.name ?? r.code ?? rid)}</p>
                                                <p className="text-xs text-slate-500" dir="ltr">{String(r.code ?? "")}</p>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                {Boolean(r.isProtected) && <StatusBadge status="ACTIVE" />}
                                                <span className="rounded-full bg-cyan-500/10 px-2.5 py-0.5 text-[11px] font-bold text-[#08738C] dark:text-cyan-300">
                                                    {perms.length} مجوز
                                                </span>
                                                {!r.isProtected && (
                                                    <Button
                                                        variant="danger"
                                                        size="sm"
                                                        loading={isBusy(`del-role-${rid}`)}
                                                        onClick={() => void handleDelete(rid)}
                                                    >
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                    </Button>
                                                )}
                                            </div>
                                        </div>
                                        {Boolean(r.description) && (
                                            <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">{String(r.description)}</p>
                                        )}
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
