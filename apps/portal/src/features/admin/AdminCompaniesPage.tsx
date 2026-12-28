import { useState, type FormEvent } from "react";
import { Building2, ShieldCheck, Trash2, UserPlus } from "lucide-react";
import { portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import {
    Button,
    FeedbackBanner,
    Field,
    GlassCard,
    Input,
    SectionHeader,
    Select,
    Textarea,
} from "../../shared/components/UiPrimitives";

export default function AdminCompaniesPage() {
    const [busy, setBusy] = useState(false);
    const [feedback, setFeedback] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);

    const [companyName, setCompanyName] = useState("");
    const [ownerPhone, setOwnerPhone] = useState("");
    const [lastCompany, setLastCompany] = useState<unknown>(null);

    const [kycCompanyId, setKycCompanyId] = useState("");
    const [kycStatus, setKycStatus] = useState("APPROVED");
    const [kycNote, setKycNote] = useState("");

    const [staffCompanyId, setStaffCompanyId] = useState("");
    const [staffId, setStaffId] = useState("");
    const [projectId, setProjectId] = useState("");
    const [projStaffId, setProjStaffId] = useState("");

    const handleCreateCompany = async (e: FormEvent) => {
        e.preventDefault();
        setBusy(true);
        try {
            const res = await portalApi(API.admin.companies, {
                method: "POST",
                body: JSON.stringify({
                    name: companyName.trim(),
                    ownerPhone: ownerPhone.trim() || undefined,
                }),
            });
            setLastCompany(res);
            setCompanyName("");
            setOwnerPhone("");
            setFeedback({ type: "success", text: "شرکت جدید ایجاد شد." });
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ایجاد شرکت" });
        } finally {
            setBusy(false);
        }
    };

    const handleKyc = async (e: FormEvent) => {
        e.preventDefault();
        if (!kycCompanyId.trim()) return;
        setBusy(true);
        try {
            await portalApi(API.admin.companyKyc(kycCompanyId.trim()), {
                method: "PATCH",
                body: JSON.stringify({ status: kycStatus, note: kycNote.trim() || undefined }),
            });
            setFeedback({ type: "success", text: "وضعیت KYC شرکت بروزرسانی شد." });
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در تایید/رد KYC" });
        } finally {
            setBusy(false);
        }
    };

    const handleAssignCompanyStaff = async (e: FormEvent) => {
        e.preventDefault();
        if (!staffCompanyId.trim() || !staffId.trim()) return;
        setBusy(true);
        try {
            await portalApi(API.admin.companyStaff(staffCompanyId.trim()), {
                method: "POST",
                body: JSON.stringify({ staffId: staffId.trim() }),
            });
            setFeedback({ type: "success", text: "پرسنل به شرکت اختصاص داده شد." });
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در اختصاص پرسنل" });
        } finally {
            setBusy(false);
        }
    };

    const handleRemoveCompanyStaff = async () => {
        if (!staffCompanyId.trim() || !staffId.trim()) return;
        setBusy(true);
        try {
            await portalApi(
                API.admin.removeCompanyStaff(staffCompanyId.trim(), staffId.trim()),
                { method: "DELETE" }
            );
            setFeedback({ type: "info", text: "پرسنل از شرکت حذف شد." });
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در حذف پرسنل" });
        } finally {
            setBusy(false);
        }
    };

    const handleAssignProjectStaff = async (e: FormEvent) => {
        e.preventDefault();
        if (!projectId.trim() || !projStaffId.trim()) return;
        setBusy(true);
        try {
            await portalApi(API.admin.projectStaff(projectId.trim()), {
                method: "POST",
                body: JSON.stringify({ staffId: projStaffId.trim() }),
            });
            setFeedback({ type: "success", text: "پرسنل به پروژه اختصاص داده شد." });
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در اختصاص پرسنل به پروژه" });
        } finally {
            setBusy(false);
        }
    };

    return (
        <div>
            <SectionHeader
                title="شرکت‌ها، احراز هویت (KYC) و اختصاص پرسنل"
                subtitle="ایجاد شرکت، بررسی KYC و تخصیص پرسنل به شرکت‌ها و پروژه‌ها"
            />
            {feedback && (
                <FeedbackBanner type={feedback.type} message={feedback.text} onDismiss={() => setFeedback(null)} />
            )}

            <FeedbackBanner
                type="info"
                message="نکته مهم بک‌اند: در نسخه فعلی API، اندپوینت لیست شرکت‌ها (GET /admin/companies) و لیست سراسری پروژه‌ها (GET /admin/projects) موجود نیست و عملیات بر اساس شناسه (ID) انجام می‌شود."
            />

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <GlassCard>
                    <h2 className="mb-3 flex items-center gap-2 text-base font-black text-slate-900 dark:text-white">
                        <Building2 className="h-4 w-4 text-[#08738C] dark:text-cyan-400" />
                        ایجاد شرکت جدید
                    </h2>
                    <form onSubmit={handleCreateCompany} className="space-y-3">
                        <Field label="نام شرکت">
                            <Input value={companyName} onChange={(e) => setCompanyName(e.target.value)} required />
                        </Field>
                        <Field label="شماره موبایل مالک (اختیاری)">
                            <Input value={ownerPhone} onChange={(e) => setOwnerPhone(e.target.value)} dir="ltr" placeholder="0912..." />
                        </Field>
                        <Button type="submit" loading={busy}>ایجاد شرکت</Button>
                    </form>
                    {Boolean(lastCompany) && (
                        <pre className="mt-4 max-h-48 overflow-auto rounded-2xl bg-slate-950/5 p-3 text-xs dark:bg-black/30" dir="ltr">
                            {JSON.stringify(lastCompany, null, 2)}
                        </pre>
                    )}
                </GlassCard>

                <GlassCard>
                    <h2 className="mb-3 flex items-center gap-2 text-base font-black text-slate-900 dark:text-white">
                        <ShieldCheck className="h-4 w-4 text-[#08738C] dark:text-cyan-400" />
                        بررسی و تایید/رد KYC
                    </h2>
                    <form onSubmit={handleKyc} className="space-y-3">
                        <Field label="شناسه شرکت (Company ID)">
                            <Input value={kycCompanyId} onChange={(e) => setKycCompanyId(e.target.value)} dir="ltr" required />
                        </Field>
                        <Field label="وضعیت">
                            <Select value={kycStatus} onChange={(e) => setKycStatus(e.target.value)}>
                                <option value="APPROVED">تایید (APPROVED)</option>
                                <option value="REJECTED">رد (REJECTED)</option>
                            </Select>
                        </Field>
                        <Field label="توضیح">
                            <Textarea value={kycNote} onChange={(e) => setKycNote(e.target.value)} />
                        </Field>
                        <Button type="submit" loading={busy}>ثبت وضعیت KYC</Button>
                    </form>
                </GlassCard>

                <GlassCard>
                    <h2 className="mb-3 flex items-center gap-2 text-base font-black text-slate-900 dark:text-white">
                        <UserPlus className="h-4 w-4 text-[#08738C] dark:text-cyan-400" />
                        تخصیص پرسنل به شرکت
                    </h2>
                    <form onSubmit={handleAssignCompanyStaff} className="space-y-3">
                        <Field label="شناسه شرکت">
                            <Input value={staffCompanyId} onChange={(e) => setStaffCompanyId(e.target.value)} dir="ltr" required />
                        </Field>
                        <Field label="شناسه پرسنل (Staff ID)">
                            <Input value={staffId} onChange={(e) => setStaffId(e.target.value)} dir="ltr" required />
                        </Field>
                        <div className="flex gap-2">
                            <Button type="submit" loading={busy}>اختصاص پرسنل</Button>
                            <Button type="button" variant="danger" loading={busy} onClick={() => void handleRemoveCompanyStaff()}>
                                <Trash2 className="h-4 w-4" />
                                حذف از شرکت
                            </Button>
                        </div>
                    </form>
                </GlassCard>

                <GlassCard>
                    <h2 className="mb-3 text-base font-black text-slate-900 dark:text-white">
                        تخصیص پرسنل به پروژه
                    </h2>
                    <form onSubmit={handleAssignProjectStaff} className="space-y-3">
                        <Field label="شناسه پروژه (Project ID)">
                            <Input value={projectId} onChange={(e) => setProjectId(e.target.value)} dir="ltr" required />
                        </Field>
                        <Field label="شناسه پرسنل (Staff ID)">
                            <Input value={projStaffId} onChange={(e) => setProjStaffId(e.target.value)} dir="ltr" required />
                        </Field>
                        <Button type="submit" loading={busy}>اختصاص به پروژه</Button>
                    </form>
                </GlassCard>
            </div>
        </div>
    );
}
