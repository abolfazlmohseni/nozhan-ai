import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Download, Printer, Upload, Wallet } from "lucide-react";
import { downloadBlob, portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { useAuth } from "../../shared/auth/authContext";
import { extractItems, formatDateFa, formatIrr } from "../../shared/security/url";
import { useBusy } from "../../shared/hooks/useBusy";
import { formatBillingPeriod } from "../../shared/constants/billing";
import {
    Button,
    DataTable,
    EmptyState,
    FeedbackBanner,
    Field,
    GlassCard,
    Input,
    LoadingInline,
    SectionHeader,
    Select,
    StatCard,
    StatusBadge,
    Tabs,
} from "../../shared/components/UiPrimitives";

interface InvoiceItem {
    id: string;
    invoiceNumber?: string;
    number?: string;
    totalAmount?: number | string;
    paidAmount?: number | string;
    status?: string;
    createdAt?: string;
}

interface PaymentMethod {
    id: string;
    title?: string;
    name?: string;
    type?: string;
    description?: string;
}

interface SubscriptionItem {
    id: string;
    title?: string;
    planName?: string;
    status?: string;
    nextBillingAt?: string;
    amount?: number | string;
    billingPeriod?: string | null;
    customIntervalValue?: number | null;
}

export default function ClientBillingPage() {
    const { activeCompanyId } = useAuth();
    const [tab, setTab] = useState("invoices");
    const [loading, setLoading] = useState(true);
    const { isBusy, run } = useBusy();
    const [feedback, setFeedback] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);

    const [wallet, setWallet] = useState<{ balance?: number | string; availableBalance?: number | string } | null>(null);
    const [invoices, setInvoices] = useState<InvoiceItem[]>([]);
    const [methods, setMethods] = useState<PaymentMethod[]>([]);
    const [subs, setSubs] = useState<SubscriptionItem[]>([]);
    const [offlineList, setOfflineList] = useState<Array<Record<string, unknown>>>([]);

    const [payInvoiceId, setPayInvoiceId] = useState("");
    const [payAmount, setPayAmount] = useState("");
    const [offlineInvoiceId, setOfflineInvoiceId] = useState("");
    const [offlineMethodId, setOfflineMethodId] = useState("");
    const [offlineAmount, setOfflineAmount] = useState("");
    const [offlineRef, setOfflineRef] = useState("");
    const [receiptFile, setReceiptFile] = useState<File | null>(null);

    const load = useCallback(async () => {
        if (!activeCompanyId) {
            setLoading(false);
            return;
        }
        setLoading(true);
        try {
            const [wRes, iRes, mRes, sRes, oRes] = await Promise.allSettled([
                portalApi<{ balance?: number | string; availableBalance?: number | string }>(
                    API.companies.wallet(activeCompanyId)
                ),
                portalApi<unknown>(API.companies.invoices(activeCompanyId)),
                portalApi<unknown>(API.companies.paymentMethods(activeCompanyId)),
                portalApi<unknown>(API.companies.subscriptions(activeCompanyId)),
                portalApi<unknown>(API.companies.offlinePayments(activeCompanyId)),
            ]);
            if (wRes.status === "fulfilled") setWallet(wRes.value);
            if (iRes.status === "fulfilled") setInvoices(extractItems<InvoiceItem>(iRes.value));
            if (mRes.status === "fulfilled") {
                const list = extractItems<PaymentMethod>(mRes.value);
                setMethods(list);
                if (list[0]?.id) setOfflineMethodId((prev) => prev || list[0].id);
            }
            if (sRes.status === "fulfilled") setSubs(extractItems<SubscriptionItem>(sRes.value));
            if (oRes.status === "fulfilled") setOfflineList(extractItems(oRes.value));
        } finally {
            setLoading(false);
        }
    }, [activeCompanyId]);

    useEffect(() => {
        void load();
    }, [load]);

    const handleWalletPay = async (e: FormEvent) => {
        e.preventDefault();
        if (!activeCompanyId || !payInvoiceId) return;
        await run("walletPay", async () => {
            try {
                await portalApi(API.companies.walletPayments(activeCompanyId), {
                    method: "POST",
                    body: JSON.stringify({
                        invoiceId: payInvoiceId,
                        amount: payAmount ? Number(payAmount) : undefined,
                    }),
                });
                setPayAmount("");
                setFeedback({ type: "success", text: "پرداخت از کیف پول با موفقیت انجام شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در پرداخت از کیف پول" });
            }
        });
    };

    const handleOfflineSubmit = async (e: FormEvent) => {
        e.preventDefault();
        if (!activeCompanyId) return;
        await run("offlineSubmit", async () => {
            try {
                const fd = new FormData();
                if (offlineInvoiceId) fd.append("invoiceId", offlineInvoiceId);
                if (offlineMethodId) fd.append("paymentMethodId", offlineMethodId);
                if (offlineAmount) fd.append("amount", offlineAmount);
                if (offlineRef) fd.append("trackingCode", offlineRef);
                if (receiptFile) fd.append("file", receiptFile);

                await portalApi(API.companies.offlinePayments(activeCompanyId), {
                    method: "POST",
                    body: fd,
                });
                setOfflineRef("");
                setOfflineAmount("");
                setReceiptFile(null);
                setFeedback({ type: "success", text: "فیش پرداخت آفلاین برای بررسی ارسال شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ثبت فیش پرداخت" });
            }
        });
    };

    const handleDownloadPdf = async (id: string) => {
        await run(`pdf:${id}`, async () => {
            try {
                await downloadBlob(API.invoices.pdf(id), `invoice-${id}.pdf`);
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در دانلود PDF فاکتور" });
            }
        });
    };

    return (
        <div>
            <SectionHeader
                title="مالی، فاکتورها و کیف پول"
                subtitle="مشاهده موجودی، دانلود فاکتور رسمی، پرداخت با کیف پول و ثبت فیش کارت‌به‌کارت"
                actions={
                    <Button variant="secondary" onClick={() => window.print()} className="print:hidden">
                        <Printer className="h-4 w-4" />
                        چاپ صفحه
                    </Button>
                }
            />

            {feedback && (
                <FeedbackBanner
                    type={feedback.type}
                    message={feedback.text}
                    onDismiss={() => setFeedback(null)}
                />
            )}

            <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <StatCard
                    label="موجودی قابل برداشت / مصرف"
                    value={formatIrr(wallet?.availableBalance ?? wallet?.balance ?? 0)}
                    icon={<Wallet className="h-5 w-5" />}
                    accent="emerald"
                />
                <StatCard
                    label="تعداد فاکتورها"
                    value={invoices.length}
                    icon={<Download className="h-5 w-5" />}
                    accent="cyan"
                />
                <StatCard
                    label="اشتراک‌های ثبت‌شده"
                    value={subs.length}
                    icon={<Upload className="h-5 w-5" />}
                    accent="neutral"
                />
            </div>

            <Tabs
                active={tab}
                onChange={setTab}
                tabs={[
                    { id: "invoices", label: "فاکتورها و کیف پول", badge: invoices.length },
                    { id: "offline", label: "پرداخت آفلاین / فیش واریز", badge: offlineList.length },
                    { id: "subs", label: "اشتراک‌ها", badge: subs.length },
                ]}
            />

            {loading ? (
                <LoadingInline />
            ) : tab === "invoices" ? (
                <div className="space-y-5">
                    <GlassCard>
                        {invoices.length === 0 ? (
                            <EmptyState title="فاکتوری صادر نشده است" />
                        ) : (
                            <DataTable headers={["شماره", "مبلغ کل", "وضعیت", "تاریخ", "عملیات"]}>
                                {invoices.map((inv) => (
                                    <tr key={inv.id}>
                                        <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">
                                            {inv.invoiceNumber || inv.number || inv.id.slice(0, 8)}
                                        </td>
                                        <td className="px-4 py-3">{formatIrr(inv.totalAmount)}</td>
                                        <td className="px-4 py-3">
                                            <StatusBadge status={inv.status} />
                                        </td>
                                        <td className="px-4 py-3 text-xs text-slate-500">
                                            {formatDateFa(inv.createdAt)}
                                        </td>
                                        <td className="px-4 py-3">
                                            <Button
                                                size="sm"
                                                variant="secondary"
                                                loading={isBusy(`pdf:${inv.id}`)}
                                                onClick={() => void handleDownloadPdf(inv.id)}
                                            >
                                                <Download className="h-3.5 w-3.5" />
                                                PDF رسمی
                                            </Button>
                                        </td>
                                    </tr>
                                ))}
                            </DataTable>
                        )}
                    </GlassCard>

                    <GlassCard className="print:hidden">
                        <h2 className="mb-3 text-base font-black text-slate-900 dark:text-white">
                            پرداخت فاکتور از کیف پول
                        </h2>
                        <form onSubmit={handleWalletPay} className="grid grid-cols-1 gap-3 md:grid-cols-3 md:items-end">
                            <Field label="انتخاب فاکتور">
                                <Select value={payInvoiceId} onChange={(e) => setPayInvoiceId(e.target.value)} required>
                                    <option value="">انتخاب کنید...</option>
                                    {invoices.map((i) => (
                                        <option key={i.id} value={i.id}>
                                            {i.invoiceNumber || i.number || i.id.slice(0, 8)} — {formatIrr(i.totalAmount)}
                                        </option>
                                    ))}
                                </Select>
                            </Field>
                            <Field label="مبلغ (اختیاری - ریال)">
                                <Input
                                    type="number"
                                    value={payAmount}
                                    onChange={(e) => setPayAmount(e.target.value)}
                                    placeholder="کل مبلغ فاکتور"
                                />
                            </Field>
                            <Button type="submit" loading={isBusy("walletPay")}>پرداخت با کیف پول</Button>
                        </form>
                    </GlassCard>
                </div>
            ) : tab === "offline" ? (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                    <GlassCard>
                        <h2 className="mb-3 text-base font-black text-slate-900 dark:text-white">
                            ارسال رسید پرداخت آفلاین
                        </h2>
                        <form onSubmit={handleOfflineSubmit} className="space-y-3">
                            <Field label="روش پرداخت">
                                <Select value={offlineMethodId} onChange={(e) => setOfflineMethodId(e.target.value)}>
                                    {methods.length === 0 && <option value="">روشی تعریف نشده</option>}
                                    {methods.map((m) => (
                                        <option key={m.id} value={m.id}>
                                            {m.title || m.name || m.type || m.id}
                                        </option>
                                    ))}
                                </Select>
                            </Field>
                            <Field label="فاکتور مرتبط (اختیاری)">
                                <Select value={offlineInvoiceId} onChange={(e) => setOfflineInvoiceId(e.target.value)}>
                                    <option value="">شارژ کیف پول</option>
                                    {invoices.map((i) => (
                                        <option key={i.id} value={i.id}>
                                            {i.invoiceNumber || i.id.slice(0, 8)}
                                        </option>
                                    ))}
                                </Select>
                            </Field>
                            <Field label="مبلغ واریزی (ریال)">
                                <Input
                                    type="number"
                                    required
                                    value={offlineAmount}
                                    onChange={(e) => setOfflineAmount(e.target.value)}
                                />
                            </Field>
                            <Field label="کد پیگیری بانکی">
                                <Input value={offlineRef} onChange={(e) => setOfflineRef(e.target.value)} dir="ltr" />
                            </Field>
                            <Field label="تصویر رسید">
                                <Input
                                    type="file"
                                    accept="image/*,application/pdf"
                                    onChange={(e) => setReceiptFile(e.target.files?.[0] ?? null)}
                                />
                            </Field>
                            <Button type="submit" loading={isBusy("offlineSubmit")}>
                                <Upload className="h-4 w-4" />
                                ثبت و ارسال رسید
                            </Button>
                        </form>
                    </GlassCard>

                    <GlassCard>
                        <h2 className="mb-3 text-base font-black text-slate-900 dark:text-white">
                            سوابق پرداخت آفلاین
                        </h2>
                        {offlineList.length === 0 ? (
                            <EmptyState title="رسیدی ثبت نشده است" />
                        ) : (
                            <div className="space-y-2.5">
                                {offlineList.map((o, idx) => (
                                    <div key={String(o.id ?? idx)} className="flex items-center justify-between rounded-2xl border border-slate-200/70 p-3.5 dark:border-white/10">
                                        <div>
                                            <p className="text-sm font-bold text-slate-900 dark:text-white">
                                                {formatIrr(o.amount as number | string)}
                                            </p>
                                            <p className="text-xs text-slate-500">
                                                کد پیگیری: {String(o.trackingCode ?? "—")}
                                            </p>
                                        </div>
                                        <StatusBadge status={String(o.status ?? "PENDING")} />
                                    </div>
                                ))}
                            </div>
                        )}
                    </GlassCard>
                </div>
            ) : (
                <GlassCard>
                    {subs.length === 0 ? (
                        <EmptyState title="اشتراکی ثبت نشده است" />
                    ) : (
                        <DataTable headers={["عنوان", "دوره صورتحساب", "مبلغ", "سررسید بعدی", "وضعیت"]}>
                            {subs.map((s) => (
                                <tr key={s.id}>
                                    <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">
                                        {s.title || s.planName || s.id}
                                    </td>
                                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                                        {formatBillingPeriod(s.billingPeriod, s.customIntervalValue)}
                                    </td>
                                    <td className="px-4 py-3">{formatIrr(s.amount)}</td>
                                    <td className="px-4 py-3 text-xs text-slate-500">
                                        {formatDateFa(s.nextBillingAt)}
                                    </td>
                                    <td className="px-4 py-3">
                                        <StatusBadge status={s.status} />
                                    </td>
                                </tr>
                            ))}
                        </DataTable>
                    )}
                </GlassCard>
            )}
        </div>
    );
}
