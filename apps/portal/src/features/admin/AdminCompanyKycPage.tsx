import { useState, type FormEvent } from "react";
import { ShieldCheck } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { useAuth } from "../../shared/auth/authContext";
import { useBusy } from "../../shared/hooks/useBusy";
import { CompanySelect, useKnownCompanies } from "../../shared/components/Pickers";
import {
    Button,
    FeedbackBanner,
    Field,
    GlassCard,
    SectionHeader,
    Select,
    Textarea,
} from "../../shared/components/UiPrimitives";

export default function AdminCompanyKycPage() {
    const [params] = useSearchParams();
    const { activeCompanyId } = useAuth();
    const knownCompanies = useKnownCompanies();
    const [companyId, setCompanyId] = useState(
        params.get("companyId") || activeCompanyId || knownCompanies[0]?.id || ""
    );
    const [status, setStatus] = useState<"VERIFIED" | "REJECTED">("VERIFIED");
    const [note, setNote] = useState("");
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const { isBusy, run } = useBusy();

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        if (!companyId) return;
        setFeedback(null);
        await run("review-kyc", async () => {
            try {
                await portalApi(API.admin.companyKyc(companyId), {
                    method: "PATCH",
                    body: JSON.stringify({
                        status,
                        note: note.trim() || undefined,
                        rejectionReason: status === "REJECTED" ? note.trim() || undefined : undefined,
                    }),
                });
                setNote("");
                setFeedback({
                    type: "success",
                    text: status === "VERIFIED" ? "احراز هویت شرکت تایید شد." : "احراز هویت شرکت رد شد.",
                });
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در بررسی KYC" });
            }
        });
    };

    return (
        <div className="space-y-6">
            <SectionHeader
                title="بررسی احراز هویت شرکت (KYC)"
                subtitle="پروفایل صورتحساب و مدارک هویتی شرکت را انتخاب کرده و تایید یا رد کنید."
            />
            {feedback && (
                <FeedbackBanner type={feedback.type} message={feedback.text} onDismiss={() => setFeedback(null)} />
            )}
            <GlassCard className="w-full">
                <h2 className="mb-4 flex items-center gap-2 text-base font-black text-zinc-900 dark:text-white">
                    <ShieldCheck className="h-5 w-5 text-zinc-700 dark:text-zinc-200" />
                    ثبت نتیجه بررسی KYC
                </h2>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <Field label="انتخاب شرکت">
                            <CompanySelect value={companyId} onChange={setCompanyId} required />
                        </Field>
                        <Field label="نتیجه بررسی">
                            <Select value={status} onChange={(e) => setStatus(e.target.value as "VERIFIED" | "REJECTED")}>
                                <option value="VERIFIED">تایید نهایی (VERIFIED)</option>
                                <option value="REJECTED">رد مدارک (REJECTED)</option>
                            </Select>
                        </Field>
                    </div>
                    <Field label="توضیحات یا دلیل رد (اختیاری)">
                        <Textarea
                            value={note}
                            onChange={(e) => setNote(e.target.value)}
                            placeholder="در صورت رد مدارک، دلیل دقیق را برای مشتری بنویسید..."
                        />
                    </Field>
                    <div className="flex justify-end">
                        <Button
                            type="submit"
                            variant={status === "REJECTED" ? "danger" : "primary"}
                            disabled={!companyId}
                            loading={isBusy("review-kyc")}
                        >
                            ثبت نتیجه بررسی
                        </Button>
                    </div>
                </form>
            </GlassCard>
        </div>
    );
}
