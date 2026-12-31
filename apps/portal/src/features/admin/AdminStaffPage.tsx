import { useCallback, useEffect, useState, type FormEvent } from "react";
import { RefreshCw, UserPlus, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { extractItems, portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { useBusy } from "../../shared/hooks/useBusy";
import { notifyEntityChanged } from "../../shared/components/Pickers";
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

export default function AdminStaffPage() {
    const [staff, setStaff] = useState<Array<Record<string, unknown>>>([]);
    const [loading, setLoading] = useState(true);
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
                    </div>
                }
            />

            {feedback && (
                <FeedbackBanner type={feedback.type} message={feedback.text} onDismiss={() => setFeedback(null)} />
            )}

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
                <GlassCard className="xl:col-span-2">
                    <h2 className="mb-4 flex items-center gap-2 text-base font-black text-slate-900 dark:text-white">
                        <UserPlus className="h-5 w-5 text-[#08738C] dark:text-cyan-400" />
                        ثبت پرسنل جدید
                    </h2>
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
                        <Button type="submit" loading={isBusy("create-staff")} className="w-full">
                            ثبت پرسنل
                        </Button>
                    </form>
                </GlassCard>

                <GlassCard className="xl:col-span-3">
                    <h2 className="mb-4 flex items-center gap-2 text-base font-black text-slate-900 dark:text-white">
                        <Users className="h-5 w-5 text-[#08738C] dark:text-cyan-400" />
                        فهرست پرسنل ({staff.length})
                    </h2>
                    {loading ? (
                        <LoadingInline />
                    ) : staff.length === 0 ? (
                        <EmptyState title="پرسنلی یافت نشد" />
                    ) : (
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            {staff.map((s) => {
                                const id = String(s.id ?? "");
                                const user = (s.user ?? {}) as Record<string, unknown>;
                                const name =
                                    [user.firstName, user.lastName].filter(Boolean).join(" ") ||
                                    String(s.fullName ?? user.phone ?? s.employeeCode ?? id);
                                return (
                                    <div key={id} className="rounded-2xl border border-slate-200/70 bg-white/60 p-4 dark:border-white/10 dark:bg-white/[0.03]">
                                        <div className="flex items-start justify-between gap-2">
                                            <div>
                                                <p className="text-sm font-black text-slate-900 dark:text-white">{name}</p>
                                                <p className="mt-0.5 text-xs text-slate-500" dir="ltr">{String(user.phone ?? "")}</p>
                                            </div>
                                            <StatusBadge status={s.isActive === false ? "SUSPENDED" : "ACTIVE"} />
                                        </div>
                                        <div className="mt-2 flex flex-wrap gap-2 text-xs text-slate-600 dark:text-slate-300">
                                            {Boolean(s.specialty) && (
                                                <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-semibold dark:bg-white/10">
                                                    {String(s.specialty)}
                                                </span>
                                            )}
                                            {Boolean(s.employeeCode) && (
                                                <span className="text-slate-400" dir="ltr">{String(s.employeeCode)}</span>
                                            )}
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
