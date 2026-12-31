import { useCallback, useEffect, useState, type FormEvent } from "react";
import { RefreshCw, UserPlus, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { extractItems, portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { useBusy } from "../../shared/hooks/useBusy";
import { notifyEntityChanged } from "../../shared/components/Pickers";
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
} from "../../shared/components/UiPrimitives";

export default function AdminStaffPage() {
    const [staff, setStaff] = useState<Array<Record<string, unknown>>>([]);
    const [loading, setLoading] = useState(true);
    const [addOpen, setAddOpen] = useState(false);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const { isBusy, run } = useBusy();

    const [phone, setPhone] = useState("");
    const [firstName, setFirstName] = useState("");
    const [lastName, setLastName] = useState("");
    const [email, setEmail] = useState("");
    const [specialty, setSpecialty] = useState("");
    const [employeeCode, setEmployeeCode] = useState("");

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const res = await portalApi<unknown>(API.admin.staff);
            setStaff(extractItems(res));
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در دریافت فهرست پرسنل" });
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    const handleCreate = async (e: FormEvent) => {
        e.preventDefault();
        setFeedback(null);
        await run("create-staff", async () => {
            try {
                const payload: Record<string, unknown> = {
                    phone: phone.trim(),
                };
                if (firstName.trim()) payload.firstName = firstName.trim();
                if (lastName.trim()) payload.lastName = lastName.trim();
                if (email.trim()) payload.email = email.trim();
                if (specialty.trim()) payload.specialty = specialty.trim();
                if (employeeCode.trim()) payload.employeeCode = employeeCode.trim();

                await portalApi(API.admin.staff, {
                    method: "POST",
                    body: JSON.stringify(payload),
                });
                setPhone("");
                setFirstName("");
                setLastName("");
                setEmail("");
                setSpecialty("");
                setEmployeeCode("");
                setAddOpen(false);
                setFeedback({ type: "success", text: "پرسنل جدید با موفقیت ثبت شد." });
                notifyEntityChanged("staff");
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ثبت پرسنل" });
            }
        });
    };

    return (
        <div className="space-y-6">
            <SectionHeader
                title="مدیریت پرسنل"
                subtitle="ثبت اعضای جدید تیم و مشاهده وضعیت تخصص و اطلاعات پرسنل."
                actions={
                    <div className="flex flex-wrap gap-2">
                        <Link to="/admin/roles">
                            <Button variant="secondary" size="sm">نقش‌ها و مجوزها</Button>
                        </Link>
                        <Button variant="secondary" size="sm" loading={isBusy("refresh")} onClick={() => void run("refresh", load)}>
                            <RefreshCw className="h-4 w-4" />
                            بروزرسانی
                        </Button>
                        <Button size="sm" onClick={() => setAddOpen(true)}>
                            <UserPlus className="h-4 w-4" />
                            ثبت پرسنل جدید
                        </Button>
                    </div>
                }
            />

            {feedback && (
                <FeedbackBanner type={feedback.type} message={feedback.text} onDismiss={() => setFeedback(null)} />
            )}

            <GlassCard>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <h2 className="flex items-center gap-2 text-base font-black text-zinc-900 dark:text-white">
                        <Users className="h-5 w-5 text-zinc-700 dark:text-zinc-200" />
                        فهرست پرسنل ({staff.length})
                    </h2>
                </div>
                {loading ? (
                    <LoadingInline />
                ) : staff.length === 0 ? (
                    <EmptyState
                        title="پرسنلی یافت نشد"
                        description="با کلیک روی دکمه «ثبت پرسنل جدید» اولین عضو تیم را اضافه کنید."
                        action={
                            <Button size="sm" onClick={() => setAddOpen(true)}>
                                <UserPlus className="h-4 w-4" />
                                ثبت پرسنل جدید
                            </Button>
                        }
                    />
                ) : (
                    <DataTable headers={["نام و نام خانوادگی", "شماره موبایل", "کد پرسنلی", "تخصص", "ایمیل", "وضعیت"]}>
                        {staff.map((s) => {
                            const id = String(s.id ?? "");
                            const user = (s.user ?? {}) as Record<string, unknown>;
                            const name =
                                [user.firstName, user.lastName].filter(Boolean).join(" ") ||
                                String(s.fullName ?? user.phone ?? s.employeeCode ?? id);
                            return (
                                <tr key={id} className="transition hover:bg-zinc-900/[0.02] dark:hover:bg-white/[0.02]">
                                    <td className="px-4 py-3 font-bold text-zinc-900 dark:text-white">{name}</td>
                                    <td className="px-4 py-3 font-mono text-xs text-zinc-600 dark:text-zinc-300" dir="ltr">
                                        {String(user.phone ?? "—")}
                                    </td>
                                    <td className="px-4 py-3 font-mono text-xs text-zinc-500 dark:text-zinc-400" dir="ltr">
                                        {String(s.employeeCode ?? "—")}
                                    </td>
                                    <td className="px-4 py-3 text-xs text-zinc-700 dark:text-zinc-300">
                                        {String(s.specialty ?? "—")}
                                    </td>
                                    <td className="px-4 py-3 font-mono text-xs text-zinc-500 dark:text-zinc-400" dir="ltr">
                                        {String(user.email ?? s.email ?? "—")}
                                    </td>
                                    <td className="px-4 py-3">
                                        <StatusBadge status={s.isActive === false ? "SUSPENDED" : "ACTIVE"} />
                                    </td>
                                </tr>
                            );
                        })}
                    </DataTable>
                )}
            </GlassCard>

            <Modal open={addOpen} onClose={() => setAddOpen(false)} title="ثبت پرسنل جدید">
                <form onSubmit={handleCreate} className="space-y-4">
                    <Field label="شماره موبایل" hint="با فرمت 09xxxxxxxxx">
                        <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="09123456789" dir="ltr" required />
                    </Field>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <Field label="نام">
                            <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} />
                        </Field>
                        <Field label="نام خانوادگی">
                            <Input value={lastName} onChange={(e) => setLastName(e.target.value)} />
                        </Field>
                    </div>
                    <Field label="تخصص (اختیاری)">
                        <Input value={specialty} onChange={(e) => setSpecialty(e.target.value)} placeholder="مثلاً: توسعه‌دهنده فرانت‌اند" />
                    </Field>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <Field label="ایمیل (اختیاری)">
                            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} dir="ltr" />
                        </Field>
                        <Field label="کد پرسنلی (اختیاری)">
                            <Input value={employeeCode} onChange={(e) => setEmployeeCode(e.target.value)} placeholder="EMP-101" dir="ltr" />
                        </Field>
                    </div>
                    <div className="flex justify-end gap-2 pt-2">
                        <Button variant="secondary" type="button" onClick={() => setAddOpen(false)}>
                            انصراف
                        </Button>
                        <Button type="submit" loading={isBusy("create-staff")}>
                            <UserPlus className="h-4 w-4" />
                            ثبت پرسنل
                        </Button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
