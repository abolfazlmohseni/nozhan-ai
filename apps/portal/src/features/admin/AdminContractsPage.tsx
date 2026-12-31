import { useCallback, useEffect, useState, type FormEvent } from "react";
import { FileSignature, PlusCircle, RefreshCw, XCircle } from "lucide-react";
import { Link } from "react-router-dom";
import { extractItems, portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { useAuth } from "../../shared/auth/authContext";
import { useBusy } from "../../shared/hooks/useBusy";
import {
    CompanySelect,
    PlanSelect,
    ProjectSelect,
    ServiceSelect,
    useKnownCompanies,
} from "../../shared/components/Pickers";
import {
    Button,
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

const CONTRACT_ERROR_MAP: Record<string, string> = {
    INVALID_CUSTOMER_CONTRACT_REQUEST: "اطلاعات قرارداد ناقص است. انتخاب پلن و وارد کردن نام (حداقل ۲ کاراکتر) الزامی است.",
    VERIFIED_PHONE_REQUIRED: "برای صدور قرارداد، شماره موبایل کاربر باید تاییدشده باشد.",
    SERVICE_PLAN_NOT_FOUND: "پلن انتخاب‌شده یافت نشد یا هنوز منتشر نشده است.",
    PLAN_REQUIRES_CUSTOM_QUOTE: "برای صدور قرارداد، پلن باید دارای قیمت ثابت (FIXED) و حداقل ۱۰۰۰ ریال باشد.",
    CONTRACT_TEMPLATE_NOT_FOUND: "برای این پلن هنوز قالب قرارداد منتشر نشده است. از بخش «قالب‌های قرارداد پلن» یک نسخه منتشر کنید.",
    PLAN_PAYMENT_SCHEDULE_INVALID: "مجموع درصد مایل‌استون‌های پرداخت این پلن باید دقیقاً ۱۰۰ درصد باشد.",
};

export default function AdminContractsPage() {
    const { activeCompanyId } = useAuth();
    const knownCompanies = useKnownCompanies();
    const [contracts, setContracts] = useState<Array<Record<string, unknown>>>([]);
    const [loading, setLoading] = useState(true);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const { isBusy, run } = useBusy();

    const [terminateId, setTerminateId] = useState<string | null>(null);
    const [reason, setReason] = useState("");

    // Create Contract Modal State
    const [createOpen, setCreateOpen] = useState(false);
    const [companyId, setCompanyId] = useState(activeCompanyId || knownCompanies[0]?.id || "");
    const [projectId, setProjectId] = useState("");
    const [serviceId, setServiceId] = useState("");
    const [servicePlanId, setServicePlanId] = useState("");
    const [customerName, setCustomerName] = useState("");
    const [customerEmail, setCustomerEmail] = useState("");
    const [requiresTax, setRequiresTax] = useState(false);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const res = await portalApi<unknown>(API.admin.contracts);
            setContracts(extractItems(res));
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در دریافت قراردادها" });
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    const handleCreate = async (e: FormEvent) => {
        e.preventDefault();
        if (!servicePlanId || customerName.trim().length < 2) {
            setFeedback({ type: "error", text: CONTRACT_ERROR_MAP.INVALID_CUSTOMER_CONTRACT_REQUEST });
            return;
        }
        setFeedback(null);
        await run("create-contract", async () => {
            try {
                const payload: Record<string, unknown> = {
                    servicePlanId,
                    name: customerName.trim(),
                    requiresOfficialTaxInvoice: requiresTax,
                };
                if (projectId) payload.projectId = projectId;
                if (customerEmail.trim()) payload.email = customerEmail.trim();

                await portalApi(API.contracts.create, {
                    method: "POST",
                    body: JSON.stringify(payload),
                });
                setCreateOpen(false);
                setCustomerName("");
                setCustomerEmail("");
                setServicePlanId("");
                setProjectId("");
                setFeedback({ type: "success", text: "قرارداد جدید با موفقیت ثبت شد." });
                await load();
            } catch (err) {
                const raw = err instanceof Error ? err.message : "";
                setFeedback({
                    type: "error",
                    text: CONTRACT_ERROR_MAP[raw] ?? (raw || "خطا در ثبت قرارداد"),
                });
            }
        });
    };

    const handleTerminate = async (e: FormEvent) => {
        e.preventDefault();
        if (!terminateId) return;
        await run(`terminate-${terminateId}`, async () => {
            try {
                await portalApi(API.admin.terminateContract(terminateId), {
                    method: "POST",
                    body: JSON.stringify({ reason: reason.trim() }),
                });
                setTerminateId(null);
                setReason("");
                setFeedback({ type: "success", text: "قرارداد فسخ شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در فسخ قرارداد" });
            }
        });
    };

    return (
        <div className="space-y-6">
            <SectionHeader
                title="مدیریت قراردادها"
                subtitle="ایجاد قرارداد جدید بر اساس پلن و قالب منتشرشده، پیگیری وضعیت و فسخ رسمی."
                actions={
                    <div className="flex flex-wrap gap-2">
                        <Button size="sm" onClick={() => setCreateOpen(true)}>
                            <PlusCircle className="h-4 w-4" />
                            ثبت قرارداد جدید
                        </Button>
                        <Link to="/admin/contracts/settings"><Button variant="secondary" size="sm">تنظیمات فروشنده و مالیات</Button></Link>
                        <Link to="/admin/contracts/templates"><Button variant="secondary" size="sm">قالب‌های قرارداد</Button></Link>
                        <Button variant="secondary" size="sm" loading={isBusy("refresh")} onClick={() => void run("refresh", load)}>
                            <RefreshCw className="h-4 w-4" /> بروزرسانی
                        </Button>
                    </div>
                }
            />
            {feedback && (
                <FeedbackBanner type={feedback.type} message={feedback.text} onDismiss={() => setFeedback(null)} />
            )}
            <GlassCard>
                <h2 className="mb-4 flex items-center gap-2 text-base font-black text-zinc-900 dark:text-white">
                    <FileSignature className="h-5 w-5 text-zinc-700 dark:text-zinc-200" />
                    قراردادهای ثبت‌شده ({contracts.length})
                </h2>
                {loading ? (
                    <LoadingInline />
                ) : contracts.length === 0 ? (
                    <EmptyState
                        title="قراردادی یافت نشد"
                        description="با زدن دکمه «ثبت قرارداد جدید» در بالای صفحه می‌توانید اولین قرارداد را صادر کنید."
                        action={
                            <Button size="sm" onClick={() => setCreateOpen(true)}>
                                <PlusCircle className="h-4 w-4" />
                                ثبت قرارداد جدید
                            </Button>
                        }
                    />
                ) : (
                    <div className="space-y-3">
                        {contracts.map((c) => {
                            const id = String(c.id ?? "");
                            const status = String(c.status ?? "DRAFT");
                            return (
                                <div key={id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-card)] bg-zinc-50/80 p-4 dark:bg-white/[0.025]">
                                    <div>
                                        <p className="text-sm font-black text-zinc-900 dark:text-white">
                                            {String(c.title ?? c.contractNumber ?? c.contractNo ?? id)}
                                        </p>
                                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                                            <StatusBadge status={status} />
                                            {c.totalAmount !== undefined && (
                                                <span className="font-bold text-zinc-600 tabular-nums dark:text-zinc-300">
                                                    {Number(c.totalAmount).toLocaleString("fa-IR")} ریال
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                    {status !== "TERMINATED" && (
                                        <Button variant="danger" size="sm" onClick={() => setTerminateId(id)}>
                                            <XCircle className="h-3.5 w-3.5" />
                                            فسخ قرارداد
                                        </Button>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </GlassCard>

            <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="ثبت قرارداد جدید">
                <form onSubmit={handleCreate} className="space-y-4">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <Field label="انتخاب خدمت">
                            <ServiceSelect value={serviceId} onChange={(v) => { setServiceId(v); setServicePlanId(""); }} />
                        </Field>
                        <Field label="انتخاب پلن *" hint="پلن باید قیمت ثابت، قالب منتشرشده و مایل‌استون ۱۰۰٪ داشته باشد">
                            <PlanSelect value={servicePlanId} onChange={setServicePlanId} serviceId={serviceId || undefined} required />
                        </Field>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <Field label="شرکت (اختیاری)">
                            <CompanySelect value={companyId} onChange={(v) => { setCompanyId(v); setProjectId(""); }} />
                        </Field>
                        <Field label="پروژه مرتبط (اختیاری)">
                            <ProjectSelect value={projectId} onChange={setProjectId} companyId={companyId} />
                        </Field>
                    </div>
                    <Field label="نام طرف قرارداد / عنوان *" hint="حداقل ۲ کاراکتر">
                        <Input value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="مثلاً: شرکت نوژان تک" required />
                    </Field>
                    <Field label="ایمیل طرف قرارداد (اختیاری)">
                        <Input type="email" value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} dir="ltr" placeholder="client@example.com" />
                    </Field>
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-zinc-700 dark:text-zinc-200">
                        <input
                            type="checkbox"
                            checked={requiresTax}
                            onChange={(e) => setRequiresTax(e.target.checked)}
                            className="h-4 w-4 accent-zinc-900 dark:accent-white"
                        />
                        نیاز به صدور فاکتور رسمی و محاسبه مالیات
                    </label>
                    <div className="flex justify-end gap-2 pt-2">
                        <Button variant="secondary" type="button" onClick={() => setCreateOpen(false)}>انصراف</Button>
                        <Button type="submit" disabled={!servicePlanId} loading={isBusy("create-contract")}>
                            <PlusCircle className="h-4 w-4" />
                            ثبت قرارداد
                        </Button>
                    </div>
                </form>
            </Modal>

            <Modal open={Boolean(terminateId)} onClose={() => setTerminateId(null)} title="فسخ قرارداد">
                <form onSubmit={handleTerminate} className="space-y-4">
                    <Field label="دلیل فسخ قرارداد">
                        <Textarea value={reason} onChange={(e) => setReason(e.target.value)} required placeholder="علت فسخ قرارداد را وارد کنید..." />
                    </Field>
                    <div className="flex justify-end gap-2">
                        <Button variant="secondary" type="button" onClick={() => setTerminateId(null)}>انصراف</Button>
                        <Button type="submit" variant="danger" loading={Boolean(terminateId && isBusy(`terminate-${terminateId}`))}>
                            تایید فسخ
                        </Button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
