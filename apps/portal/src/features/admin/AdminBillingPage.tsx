import { useCallback, useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, Download, RefreshCw, XCircle } from "lucide-react";
import { downloadBlob, portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { extractItems, formatIrr } from "../../shared/security/url";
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
    Tabs,
    Textarea,
} from "../../shared/components/UiPrimitives";

export default function AdminBillingPage() {
    const [tab, setTab] = useState("invoices");
    const [invoices, setInvoices] = useState<Array<Record<string, unknown>>>([]);
    const [offline, setOffline] = useState<Array<Record<string, unknown>>>([]);
    const [methods, setMethods] = useState<Array<Record<string, unknown>>>([]);
    const [gateways, setGateways] = useState<unknown>(null);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [feedback, setFeedback] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);

    const [topupCompanyId, setTopupCompanyId] = useState("");
    const [topupAmount, setTopupAmount] = useState("");
    const [profitProjectId, setProfitProjectId] = useState("");
    const [profitData, setProfitData] = useState<unknown>(null);
    const [expenseJson, setExpenseJson] = useState('{"title":"هزینه سرور","amount":1000000}');
    const [methodJson, setMethodJson] = useState('{"title":"کارت به کارت","type":"CARD_TO_CARD"}');

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const [iRes, oRes, mRes, gRes] = await Promise.allSettled([
                portalApi<unknown>(API.admin.invoices),
                portalApi<unknown>(API.admin.offlinePayments),
                portalApi<unknown>(API.admin.paymentMethods),
                portalApi<unknown>(API.admin.gateways),
            ]);
            if (iRes.status === "fulfilled") setInvoices(extractItems(iRes.value));
            if (oRes.status === "fulfilled") setOffline(extractItems(oRes.value));
            if (mRes.status === "fulfilled") setMethods(extractItems(mRes.value));
            if (gRes.status === "fulfilled") setGateways(gRes.value);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    const invoiceAction = async (id: string, action: "issue" | "void") => {
        setBusy(true);
        try {
            await portalApi(
                action === "issue"
                    ? API.admin.issueInvoice(id)
                    : API.admin.voidInvoice(id),
                { method: "POST" }
            );
            setFeedback({ type: "success", text: `عملیات ${action} روی فاکتور انجام شد.` });
            await load();
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در عملیات فاکتور" });
        } finally {
            setBusy(false);
        }
    };

    const reviewOffline = async (id: string, decision: "APPROVED" | "REJECTED") => {
        setBusy(true);
        try {
            await portalApi(API.admin.reviewOfflinePayment(id), {
                method: "POST",
                body: JSON.stringify({ decision }),
            });
            setFeedback({
                type: decision === "APPROVED" ? "success" : "info",
                text: decision === "APPROVED" ? "فیش تایید شد." : "فیش رد شد.",
            });
            await load();
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در بررسی فیش" });
        } finally {
            setBusy(false);
        }
    };

    const handleTopup = async (e: FormEvent) => {
        e.preventDefault();
        if (!topupCompanyId.trim()) return;
        setBusy(true);
        try {
            await portalApi(API.admin.walletTopup(topupCompanyId.trim()), {
                method: "POST",
                body: JSON.stringify({ amount: Number(topupAmount) || 0 }),
            });
            setFeedback({ type: "success", text: "کیف پول شرکت شارژ شد." });
            setTopupAmount("");
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در شارژ کیف پول" });
        } finally {
            setBusy(false);
        }
    };

    const handleProfitability = async () => {
        if (!profitProjectId.trim()) return;
        setBusy(true);
        try {
            const data = await portalApi(API.admin.projectProfitability(profitProjectId.trim()));
            setProfitData(data);
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در دریافت گزارش سودآوری" });
        } finally {
            setBusy(false);
        }
    };

    const handleAddExpense = async () => {
        if (!profitProjectId.trim()) return;
        setBusy(true);
        try {
            await portalApi(API.admin.projectExpenses(profitProjectId.trim()), {
                method: "POST",
                body: expenseJson,
            });
            setFeedback({ type: "success", text: "هزینه پروژه ثبت شد." });
            await handleProfitability();
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ثبت هزینه" });
        } finally {
            setBusy(false);
        }
    };

    const handleCreateMethod = async (e: FormEvent) => {
        e.preventDefault();
        setBusy(true);
        try {
            await portalApi(API.admin.paymentMethods, {
                method: "POST",
                body: methodJson,
            });
            setFeedback({ type: "success", text: "روش پرداخت ثبت شد." });
            await load();
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ثبت روش پرداخت" });
        } finally {
            setBusy(false);
        }
    };

    return (
        <div>
            <SectionHeader
                title="مالی، فاکتورها، پرداخت آفلاین و سودآوری"
                subtitle="بررسی فیش‌ها، صدور/باطل‌سازی فاکتور، شارژ کیف پول، گزارش سودآوری و مدیریت روش‌های پرداخت"
                actions={
                    <Button variant="secondary" onClick={() => void load()}>
                        <RefreshCw className="h-4 w-4" />
                        بروزرسانی
                    </Button>
                }
            />
            {feedback && (
                <FeedbackBanner type={feedback.type} message={feedback.text} onDismiss={() => setFeedback(null)} />
            )}

            <Tabs
                active={tab}
                onChange={setTab}
                tabs={[
                    { id: "invoices", label: "فاکتورها", badge: invoices.length },
                    { id: "offline", label: "پرداخت‌های آفلاین", badge: offline.length },
                    { id: "wallet", label: "کیف پول و سودآوری" },
                    { id: "methods", label: "روش‌ها و درگاه‌ها", badge: methods.length },
                ]}
            />

            {loading ? (
                <LoadingInline />
            ) : tab === "invoices" ? (
                <GlassCard>
                    {invoices.length === 0 ? (
                        <EmptyState title="فاکتوری یافت نشد" />
                    ) : (
                        <div className="space-y-2.5">
                            {invoices.map((inv, idx) => {
                                const id = String(inv.id ?? idx);
                                return (
                                    <div key={id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/70 p-3.5 dark:border-white/10">
                                        <div>
                                            <p className="text-sm font-bold text-slate-900 dark:text-white">
                                                {String(inv.invoiceNumber ?? inv.number ?? id)}
                                            </p>
                                            <p className="text-xs text-slate-500">
                                                {formatIrr(inv.totalAmount as number | string)}
                                            </p>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <StatusBadge status={String(inv.status ?? "")} />
                                            <Button size="sm" variant="secondary" onClick={() => void downloadBlob(API.invoices.pdf(id), `invoice-${id}.pdf`)}>
                                                <Download className="h-3.5 w-3.5" />
                                                PDF
                                            </Button>
                                            <Button size="sm" variant="secondary" onClick={() => void invoiceAction(id, "issue")}>صدور</Button>
                                            <Button size="sm" variant="danger" onClick={() => void invoiceAction(id, "void")}>ابطال</Button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </GlassCard>
            ) : tab === "offline" ? (
                <GlassCard>
                    {offline.length === 0 ? (
                        <EmptyState title="پرداخت آفلاینی برای بررسی نیست" />
                    ) : (
                        <div className="space-y-2.5">
                            {offline.map((o, idx) => {
                                const id = String(o.id ?? idx);
                                return (
                                    <div key={id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/70 p-3.5 dark:border-white/10">
                                        <div>
                                            <p className="text-sm font-bold text-slate-900 dark:text-white">
                                                {formatIrr(o.amount as number | string)}
                                            </p>
                                            <p className="text-xs text-slate-500">
                                                کد پیگیری: {String(o.trackingCode ?? "—")}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <StatusBadge status={String(o.status ?? "")} />
                                            <Button size="sm" onClick={() => void reviewOffline(id, "APPROVED")}>
                                                <CheckCircle2 className="h-3.5 w-3.5" />
                                                تایید
                                            </Button>
                                            <Button size="sm" variant="danger" onClick={() => void reviewOffline(id, "REJECTED")}>
                                                <XCircle className="h-3.5 w-3.5" />
                                                رد
                                            </Button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </GlassCard>
            ) : tab === "wallet" ? (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                    <GlassCard>
                        <h2 className="mb-3 text-base font-black text-slate-900 dark:text-white">
                            شارژ دستی کیف پول شرکت
                        </h2>
                        <form onSubmit={handleTopup} className="space-y-3">
                            <Field label="شناسه شرکت">
                                <Input value={topupCompanyId} onChange={(e) => setTopupCompanyId(e.target.value)} dir="ltr" required />
                            </Field>
                            <Field label="مبلغ (ریال)">
                                <Input type="number" value={topupAmount} onChange={(e) => setTopupAmount(e.target.value)} required />
                            </Field>
                            <Button type="submit" loading={busy}>شارژ کیف پول</Button>
                        </form>
                    </GlassCard>

                    <GlassCard>
                        <h2 className="mb-3 text-base font-black text-slate-900 dark:text-white">
                            هزینه و سودآوری پروژه
                        </h2>
                        <div className="space-y-3">
                            <Field label="شناسه پروژه (Project ID)">
                                <Input value={profitProjectId} onChange={(e) => setProfitProjectId(e.target.value)} dir="ltr" />
                            </Field>
                            <Textarea value={expenseJson} onChange={(e) => setExpenseJson(e.target.value)} dir="ltr" className="font-mono text-xs" />
                            <div className="flex gap-2">
                                <Button variant="secondary" loading={busy} onClick={() => void handleProfitability()}>گزارش سودآوری</Button>
                                <Button loading={busy} onClick={() => void handleAddExpense()}>ثبت هزینه</Button>
                            </div>
                            {Boolean(profitData) && (
                                <pre className="max-h-48 overflow-auto rounded-2xl bg-slate-950/5 p-3 text-xs dark:bg-black/30" dir="ltr">
                                    {JSON.stringify(profitData, null, 2)}
                                </pre>
                            )}
                        </div>
                    </GlassCard>
                </div>
            ) : (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                    <GlassCard>
                        <h2 className="mb-3 text-base font-black text-slate-900 dark:text-white">
                            افزودن روش پرداخت
                        </h2>
                        <form onSubmit={handleCreateMethod} className="space-y-3">
                            <Textarea value={methodJson} onChange={(e) => setMethodJson(e.target.value)} dir="ltr" className="font-mono text-xs" />
                            <Button type="submit" loading={busy}>ثبت روش پرداخت</Button>
                        </form>
                        <div className="mt-4 space-y-2">
                            {methods.map((m, idx) => (
                                <div key={String(m.id ?? idx)} className="rounded-xl border border-slate-200/70 p-3 text-sm font-bold dark:border-white/10">
                                    {String(m.title ?? m.name ?? m.type ?? m.id)}
                                </div>
                            ))}
                        </div>
                    </GlassCard>
                    <GlassCard>
                        <h2 className="mb-3 text-base font-black text-slate-900 dark:text-white">
                            وضعیت درگاه‌های پرداخت
                        </h2>
                        <pre className="max-h-80 overflow-auto rounded-2xl bg-slate-950/5 p-3 text-xs dark:bg-black/30" dir="ltr">
                            {JSON.stringify(gateways ?? {}, null, 2)}
                        </pre>
                    </GlassCard>
                </div>
            )}
        </div>
    );
}
