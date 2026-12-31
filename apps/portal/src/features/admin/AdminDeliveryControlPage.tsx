import { useState, type FormEvent } from "react";
import { Play, Send, Settings2, Truck } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { useBusy } from "../../shared/hooks/useBusy";
import { CompanySelect, ProjectSelect } from "../../shared/components/Pickers";
import {
    Button,
    FeedbackBanner,
    Field,
    GlassCard,
    Input,
    SectionHeader,
} from "../../shared/components/UiPrimitives";

export default function AdminDeliveryControlPage() {
    const [params] = useSearchParams();
    const [companyId, setCompanyId] = useState(params.get("companyId") ?? "");
    const [projectId, setProjectId] = useState(params.get("projectId") ?? "");
    const [allowance, setAllowance] = useState("3");
    const [autoAcceptDays, setAutoAcceptDays] = useState("7");
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const { isBusy, run } = useBusy();

    const triggerProject = async (kind: "start" | "submit") => {
        if (!projectId) return;
        await run(`proj-${kind}`, async () => {
            try {
                const url = kind === "start" ? API.admin.startDelivery(projectId) : API.admin.submitDeliveryReview(projectId);
                await portalApi(url, { method: "POST", body: JSON.stringify({}) });
                setFeedback({ type: "success", text: kind === "start" ? "فرآیند تحویل پروژه آغاز شد." : "پروژه برای بررسی مشتری ارسال شد." });
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در تغییر وضعیت تحویل" });
            }
        });
    };

    const handleAllowance = async (e: FormEvent) => {
        e.preventDefault();
        if (!projectId) return;
        await run("allowance", async () => {
            try {
                await portalApi(API.admin.revisionAllowance(projectId), {
                    method: "PATCH",
                    body: JSON.stringify({ freeRevisions: Number(allowance) }),
                });
                setFeedback({ type: "success", text: "سهمیه اصلاحیه رایگان پروژه بروزرسانی شد." });
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ثبت سهمیه" });
            }
        });
    };

    const handleGlobalSettings = async (e: FormEvent) => {
        e.preventDefault();
        await run("global-settings", async () => {
            try {
                await portalApi(API.admin.deliverySettings, {
                    method: "PUT",
                    body: JSON.stringify({ autoAcceptDays: Number(autoAcceptDays) }),
                });
                setFeedback({ type: "success", text: "تنظیمات عمومی تحویل ذخیره شد." });
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ذخیره تنظیمات" });
            }
        });
    };

    return (
        <div className="space-y-6">
            <SectionHeader
                title="کنترل تحویل پروژه و تایمرها"
                subtitle="شروع تحویل، ارسال برای تایید مشتری، تنظیم سهمیه اصلاحیه و پیکربندی تایمر پذیرش خودکار."
            />
            {feedback && (
                <FeedbackBanner type={feedback.type} message={feedback.text} onDismiss={() => setFeedback(null)} />
            )}

            <GlassCard>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <Field label="۱. انتخاب شرکت">
                        <CompanySelect value={companyId} onChange={(v) => { setCompanyId(v); setProjectId(""); }} />
                    </Field>
                    <Field label="۲. انتخاب پروژه">
                        <ProjectSelect value={projectId} onChange={setProjectId} companyId={companyId} />
                    </Field>
                </div>
            </GlassCard>

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                <GlassCard className="space-y-5">
                    <h2 className="flex items-center gap-2 text-base font-black text-slate-900 dark:text-white">
                        <Truck className="h-5 w-5 text-[#08738C] dark:text-cyan-400" />
                        عملیات تحویل پروژه
                    </h2>
                    <div className="flex flex-wrap gap-3">
                        <Button disabled={!projectId} loading={isBusy("proj-start")} onClick={() => void triggerProject("start")}>
                            <Play className="h-4 w-4" /> شروع فاز تحویل
                        </Button>
                        <Button variant="secondary" disabled={!projectId} loading={isBusy("proj-submit")} onClick={() => void triggerProject("submit")}>
                            <Send className="h-4 w-4" /> ارسال برای تایید مشتری
                        </Button>
                    </div>
                    <form onSubmit={handleAllowance} className="space-y-3 border-t border-slate-200/70 pt-4 dark:border-white/10">
                        <Field label="سهمیه اصلاحیه رایگان پروژه">
                            <Input type="number" min={0} value={allowance} onChange={(e) => setAllowance(e.target.value)} dir="ltr" />
                        </Field>
                        <Button type="submit" disabled={!projectId} loading={isBusy("allowance")}>
                            ذخیره سهمیه اصلاحیه
                        </Button>
                    </form>
                </GlassCard>

                <GlassCard>
                    <h2 className="mb-4 flex items-center gap-2 text-base font-black text-slate-900 dark:text-white">
                        <Settings2 className="h-5 w-5 text-[#08738C] dark:text-cyan-400" />
                        تنظیمات عمومی تحویل
                    </h2>
                    <form onSubmit={handleGlobalSettings} className="space-y-4">
                        <Field label="مهلت تایید خودکار مشتری (روز)" hint="پس از پایان این مدت بدون پاسخ، پروژه به‌صورت خودکار تایید می‌شود.">
                            <Input type="number" min={1} max={90} value={autoAcceptDays} onChange={(e) => setAutoAcceptDays(e.target.value)} dir="ltr" />
                        </Field>
                        <Button type="submit" loading={isBusy("global-settings")}>ذخیره تنظیمات عمومی</Button>
                    </form>
                </GlassCard>
            </div>
        </div>
    );
}
