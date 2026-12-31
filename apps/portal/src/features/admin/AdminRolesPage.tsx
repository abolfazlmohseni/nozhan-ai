import { useCallback, useEffect, useState, type FormEvent } from "react";
import { RefreshCw, ShieldAlert, ShieldPlus, Trash2, UserCheck } from "lucide-react";
import { extractItems, portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { useBusy } from "../../shared/hooks/useBusy";
import { slugifyLatin } from "../../shared/constants/billing";
import { PermissionPicker, RoleSelect, StaffSelect } from "../../shared/components/Pickers";
import {
    Button,
    DataTable,
    EmptyState,
    FeedbackBanner,
    Field,
    GlassCard,
    Input,
    LoadingInline,
    Modal,
    SectionHeader,
    StatusBadge,
    Textarea,
} from "../../shared/components/UiPrimitives";

export default function AdminRolesPage() {
    const [roles, setRoles] = useState<Array<Record<string, unknown>>>([]);
    const [loading, setLoading] = useState(true);
    const [createOpen, setCreateOpen] = useState(false);
    const [assignOpen, setAssignOpen] = useState(false);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const { isBusy, run } = useBusy();

    const [code, setCode] = useState("");
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [permissionCodes, setPermissionCodes] = useState<string[]>([]);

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
                setCreateOpen(false);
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
                setAssignRoleId("");
                setAssignStaffId("");
                setAssignOpen(false);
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
                subtitle="ایجاد نقش سیستمی با انتخاب بصری مجوزها از کاتالوگ واقعی سرور و اختصاص آن به پرسنل."
                actions={
                    <div className="flex flex-wrap gap-2">
                        <Button variant="secondary" size="sm" loading={isBusy("refresh")} onClick={() => void run("refresh", load)}>
                            <RefreshCw className="h-4 w-4" />
                            بروزرسانی
                        </Button>
                        <Button variant="secondary" size="sm" onClick={() => setAssignOpen(true)}>
                            <UserCheck className="h-4 w-4" />
                            اختصاص نقش
                        </Button>
                        <Button size="sm" onClick={() => setCreateOpen(true)}>
                            <ShieldPlus className="h-4 w-4" />
                            ایجاد نقش جدید
                        </Button>
                    </div>
                }
            />

            {feedback && (
                <FeedbackBanner type={feedback.type} message={feedback.text} onDismiss={() => setFeedback(null)} />
            )}

            <GlassCard>
                <h2 className="mb-4 flex items-center gap-2 text-base font-black text-zinc-900 dark:text-white">
                    <ShieldAlert className="h-5 w-5 text-zinc-700 dark:text-zinc-200" />
                    نقش‌های موجود ({roles.length})
                </h2>
                {loading ? (
                    <LoadingInline />
                ) : roles.length === 0 ? (
                    <EmptyState
                        title="نقشی تعریف نشده است"
                        action={
                            <Button size="sm" onClick={() => setCreateOpen(true)}>
                                <ShieldPlus className="h-4 w-4" />
                                ایجاد نقش جدید
                            </Button>
                        }
                    />
                ) : (
                    <DataTable headers={["نام نقش", "کد انگلیسی", "توضیحات", "تعداد مجوز", "وضعیت", "عملیات"]}>
                        {roles.map((r) => {
                            const rid = String(r.id ?? "");
                            const perms = Array.isArray(r.permissions) ? r.permissions : [];
                            return (
                                <tr key={rid} className="transition hover:bg-zinc-900/[0.02] dark:hover:bg-white/[0.02]">
                                    <td className="px-4 py-3 font-bold text-zinc-900 dark:text-white">
                                        {String(r.name ?? r.code ?? rid)}
                                    </td>
                                    <td className="px-4 py-3 font-mono text-xs text-zinc-500 dark:text-zinc-400" dir="ltr">
                                        {String(r.code ?? "—")}
                                    </td>
                                    <td className="max-w-xs truncate px-4 py-3 text-xs text-zinc-600 dark:text-zinc-300">
                                        {String(r.description ?? "—")}
                                    </td>
                                    <td className="px-4 py-3 text-xs font-bold tabular-nums text-zinc-700 dark:text-zinc-200">
                                        {perms.length} مجوز
                                    </td>
                                    <td className="px-4 py-3">
                                        {r.isProtected ? <StatusBadge status="ACTIVE" /> : <span className="text-xs text-zinc-400">سفارشی</span>}
                                    </td>
                                    <td className="px-4 py-3">
                                        {!r.isProtected ? (
                                            <Button
                                                variant="danger"
                                                size="sm"
                                                loading={isBusy(`del-role-${rid}`)}
                                                onClick={() => void handleDelete(rid)}
                                            >
                                                <Trash2 className="h-3.5 w-3.5" />
                                                حذف
                                            </Button>
                                        ) : (
                                            <span className="text-xs text-zinc-400">سیستمی</span>
                                        )}
                                    </td>
                                </tr>
                            );
                        })}
                    </DataTable>
                )}
            </GlassCard>

            <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="ایجاد نقش سیستمی جدید" maxWidth="max-w-3xl">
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
                    <div className="flex justify-end gap-2 pt-2">
                        <Button variant="secondary" type="button" onClick={() => setCreateOpen(false)}>
                            انصراف
                        </Button>
                        <Button type="submit" loading={isBusy("create-role")}>
                            <ShieldPlus className="h-4 w-4" />
                            ایجاد نقش
                        </Button>
                    </div>
                </form>
            </Modal>

            <Modal open={assignOpen} onClose={() => setAssignOpen(false)} title="اختصاص نقش به پرسنل">
                <form onSubmit={handleAssign} className="space-y-4">
                    <Field label="انتخاب نقش">
                        <RoleSelect value={assignRoleId} onChange={setAssignRoleId} required />
                    </Field>
                    <Field label="انتخاب پرسنل">
                        <StaffSelect value={assignStaffId} onChange={setAssignStaffId} required />
                    </Field>
                    <div className="flex justify-end gap-2 pt-2">
                        <Button variant="secondary" type="button" onClick={() => setAssignOpen(false)}>
                            انصراف
                        </Button>
                        <Button type="submit" disabled={!assignRoleId || !assignStaffId} loading={isBusy("assign-role")}>
                            <UserCheck className="h-4 w-4" />
                            اختصاص نقش
                        </Button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
