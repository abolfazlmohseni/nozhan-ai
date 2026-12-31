import { useCallback, useEffect, useState, type FormEvent } from "react";
import { LogOut, PhoneCall, Save, ShieldCheck } from "lucide-react";
import { portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { useAuth } from "../../shared/auth/authContext";
import { extractItems, formatDateFa } from "../../shared/security/url";
import { useBusy } from "../../shared/hooks/useBusy";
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

interface SessionRow {
    id: string;
    ip?: string;
    userAgent?: string;
    createdAt?: string;
    current?: boolean;
}

export default function ClientProfilePage() {
    const { me, activeCompanyId, refreshMe } = useAuth();
    const [firstName, setFirstName] = useState(me?.user?.firstName ?? "");
    const [lastName, setLastName] = useState(me?.user?.lastName ?? "");
    const [email, setEmail] = useState(me?.user?.email ?? "");
    const [sessions, setSessions] = useState<SessionRow[]>([]);

    const [phoneStatus, setPhoneStatus] = useState<Record<string, unknown> | null>(null);
    const [newPhone, setNewPhone] = useState("");
    const [reason, setReason] = useState("");
    const [otpCode, setOtpCode] = useState("");

    const [kycType, setKycType] = useState("INDIVIDUAL");
    const [kycName, setKycName] = useState("");
    const [kycNationalId, setKycNationalId] = useState("");
    const [kycAddress, setKycAddress] = useState("");

    const [loading, setLoading] = useState(true);
    const { isBusy, run } = useBusy();
    const [feedback, setFeedback] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const [sRes, pRes, kRes] = await Promise.allSettled([
                portalApi<unknown>(API.auth.sessions),
                portalApi<Record<string, unknown>>(API.auth.phoneChangeStatus),
                activeCompanyId
                    ? portalApi<Record<string, unknown>>(API.companies.billingProfile(activeCompanyId))
                    : Promise.resolve(null),
            ]);
            if (sRes.status === "fulfilled") setSessions(extractItems(sRes.value));
            if (pRes.status === "fulfilled") setPhoneStatus(pRes.value);
            if (kRes.status === "fulfilled" && kRes.value) {
                setKycType(String(kRes.value.type ?? "INDIVIDUAL"));
                setKycName(String(kRes.value.legalName ?? kRes.value.fullName ?? ""));
                setKycNationalId(String(kRes.value.nationalId ?? ""));
                setKycAddress(String(kRes.value.address ?? ""));
            }
        } finally {
            setLoading(false);
        }
    }, [activeCompanyId]);

    useEffect(() => {
        void load();
    }, [load]);

    const handleSaveProfile = async (e: FormEvent) => {
        e.preventDefault();
        await run("saveProfile", async () => {
            try {
                await portalApi(API.auth.me, {
                    method: "PATCH",
                    body: JSON.stringify({
                        firstName: firstName.trim(),
                        lastName: lastName.trim(),
                        email: email.trim(),
                    }),
                });
                await refreshMe();
                setFeedback({ type: "success", text: "مشخصات حساب ذخیره شد." });
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ذخیره پروفایل" });
            }
        });
    };

    const handleRevokeSession = async (id: string) => {
        await run(`revoke:${id}`, async () => {
            try {
                await portalApi(API.auth.revokeSession(id), { method: "POST" });
                setFeedback({ type: "info", text: "نشست لغو شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در لغو نشست" });
            }
        });
    };

    const handlePhoneRequest = async (e: FormEvent) => {
        e.preventDefault();
        await run("phoneRequest", async () => {
            try {
                await portalApi(API.auth.phoneChangeRequests, {
                    method: "POST",
                    body: JSON.stringify({ newPhone: newPhone.trim(), reason: reason.trim() || undefined }),
                });
                setFeedback({ type: "success", text: "درخواست تغییر شماره موبایل ثبت شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ثبت درخواست تغییر شماره" });
            }
        });
    };

    const handlePhoneChallenge = async () => {
        await run("phoneChallenge", async () => {
            try {
                await portalApi(API.auth.phoneChangeChallenge, { method: "POST" });
                setFeedback({ type: "info", text: "کد تایید تغییر شماره ارسال شد." });
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ارسال کد" });
            }
        });
    };

    const handlePhoneConfirm = async (e: FormEvent) => {
        e.preventDefault();
        await run("phoneConfirm", async () => {
            try {
                await portalApi(API.auth.phoneChangeConfirm, {
                    method: "POST",
                    body: JSON.stringify({ code: otpCode.trim() }),
                });
                setOtpCode("");
                setFeedback({ type: "success", text: "شماره موبایل تایید و تغییر داده شد." });
                await refreshMe();
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "کد تایید نامعتبر است" });
            }
        });
    };

    const handleSaveKyc = async (e: FormEvent) => {
        e.preventDefault();
        if (!activeCompanyId) return;
        await run("saveKyc", async () => {
            try {
                await portalApi(API.companies.billingProfile(activeCompanyId), {
                    method: "PUT",
                    body: JSON.stringify({
                        type: kycType,
                        legalName: kycName.trim(),
                        nationalId: kycNationalId.trim(),
                        address: kycAddress.trim(),
                    }),
                });
                setFeedback({ type: "success", text: "پروفایل صورتحساب و احراز هویت (KYC) ذخیره شد." });
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ذخیره اطلاعات KYC" });
            }
        });
    };

    return (
        <div>
            <SectionHeader
                title="پروفایل، امنیت و احراز هویت"
                subtitle="ویرایش مشخصات، مدیریت نشست‌های فعال، فرآیند امن تغییر شماره و اطلاعات حقوقی/حقیقی"
            />
            {feedback && (
                <FeedbackBanner type={feedback.type} message={feedback.text} onDismiss={() => setFeedback(null)} />
            )}

            {loading ? (
                <LoadingInline />
            ) : (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                    <GlassCard>
                        <h2 className="mb-3 text-base font-black text-slate-900 dark:text-white">
                            اطلاعات کاربری
                        </h2>
                        <form onSubmit={handleSaveProfile} className="space-y-3">
                            <Field label="نام">
                                <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} />
                            </Field>
                            <Field label="نام خانوادگی">
                                <Input value={lastName} onChange={(e) => setLastName(e.target.value)} />
                            </Field>
                            <Field label="ایمیل">
                                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} dir="ltr" />
                            </Field>
                            <Button type="submit" loading={isBusy("saveProfile")}>
                                <Save className="h-4 w-4" />
                                ذخیره مشخصات
                            </Button>
                        </form>
                    </GlassCard>

                    <GlassCard>
                        <h2 className="mb-3 flex items-center gap-2 text-base font-black text-slate-900 dark:text-white">
                            <PhoneCall className="h-4 w-4 text-[#08738C] dark:text-cyan-400" />
                            تغییر شماره موبایل
                        </h2>
                        {phoneStatus && (
                            <div className="mb-4 grid grid-cols-2 gap-2.5 rounded-2xl border border-[var(--border-card)] bg-zinc-50/80 p-3.5 text-xs dark:bg-white/[0.025]">
                                <div>
                                    <span className="block text-zinc-400 dark:text-zinc-500">درخواست فعال</span>
                                    <span className="font-bold text-zinc-900 dark:text-white">
                                        {phoneStatus.hasRequest ? "ثبت شده" : "ندارید"}
                                    </span>
                                </div>
                                <div>
                                    <span className="block text-zinc-400 dark:text-zinc-500">امکان تغییر شماره</span>
                                    <span className="font-bold text-zinc-900 dark:text-white">
                                        {phoneStatus.canChangePhoneNow ? "فعال (آماده تایید)" : "نیازمند ثبت و بررسی درخواست"}
                                    </span>
                                </div>
                            </div>
                        )}
                        <form onSubmit={handlePhoneRequest} className="space-y-2.5">
                            <Field label="شماره موبایل جدید">
                                <Input value={newPhone} onChange={(e) => setNewPhone(e.target.value)} dir="ltr" placeholder="0912..." required />
                            </Field>
                            <Field label="دلیل درخواست">
                                <Input value={reason} onChange={(e) => setReason(e.target.value)} />
                            </Field>
                            <div className="flex flex-wrap gap-2">
                                <Button type="submit" size="sm" loading={isBusy("phoneRequest")}>ثبت درخواست</Button>
                                <Button type="button" size="sm" variant="secondary" loading={isBusy("phoneChallenge")} onClick={() => void handlePhoneChallenge()}>
                                    ارسال کد چالش
                                </Button>
                            </div>
                        </form>
                        <form onSubmit={handlePhoneConfirm} className="mt-3 flex gap-2">
                            <Input value={otpCode} onChange={(e) => setOtpCode(e.target.value)} placeholder="کد تایید" dir="ltr" />
                            <Button type="submit" size="sm" loading={isBusy("phoneConfirm")}>تایید نهایی</Button>
                        </form>
                    </GlassCard>

                    <GlassCard>
                        <h2 className="mb-3 flex items-center gap-2 text-base font-black text-slate-900 dark:text-white">
                            <ShieldCheck className="h-4 w-4 text-[#08738C] dark:text-cyan-400" />
                            پروفایل صورتحساب (KYC)
                        </h2>
                        {!activeCompanyId ? (
                            <EmptyState title="شرکتی فعال نیست" />
                        ) : (
                            <form onSubmit={handleSaveKyc} className="space-y-3">
                                <Field label="نوع حساب">
                                    <Select value={kycType} onChange={(e) => setKycType(e.target.value)}>
                                        <option value="INDIVIDUAL">حقیقی</option>
                                        <option value="ORGANIZATION">حقوقی</option>
                                    </Select>
                                </Field>
                                <Field label="نام کامل / نام شرکت">
                                    <Input value={kycName} onChange={(e) => setKycName(e.target.value)} required />
                                </Field>
                                <Field label="کد ملی / شناسه ملی">
                                    <Input value={kycNationalId} onChange={(e) => setKycNationalId(e.target.value)} dir="ltr" />
                                </Field>
                                <Field label="نشانی">
                                    <Input value={kycAddress} onChange={(e) => setKycAddress(e.target.value)} />
                                </Field>
                                <Button type="submit" loading={isBusy("saveKyc")}>ذخیره اطلاعات KYC</Button>
                            </form>
                        )}
                    </GlassCard>

                    <GlassCard>
                        <h2 className="mb-3 text-base font-black text-slate-900 dark:text-white">
                            نشست‌های فعال
                        </h2>
                        {sessions.length === 0 ? (
                            <EmptyState title="نشست فعالی دریافت نشد" />
                        ) : (
                            <div className="space-y-2.5">
                                {sessions.map((s) => (
                                    <div key={s.id} className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200/70 p-3.5 dark:border-white/10">
                                        <div className="min-w-0">
                                            <p className="truncate text-xs font-bold text-slate-900 dark:text-white" dir="ltr">
                                                {s.userAgent || "Browser Session"}
                                            </p>
                                            <p className="text-[11px] text-slate-500" dir="ltr">
                                                {s.ip || "—"} · {formatDateFa(s.createdAt)}
                                            </p>
                                        </div>
                                        {s.current ? (
                                            <StatusBadge status="ACTIVE" />
                                        ) : (
                                            <Button size="sm" variant="danger" loading={isBusy(`revoke:${s.id}`)} onClick={() => void handleRevokeSession(s.id)}>
                                                <LogOut className="h-3.5 w-3.5" />
                                                لغو
                                            </Button>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </GlassCard>
                </div>
            )}
        </div>
    );
}
