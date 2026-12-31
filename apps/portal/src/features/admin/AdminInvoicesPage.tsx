import { useCallback, useEffect, useState } from "react";
import { FileDown, Receipt, RefreshCw, Send, XCircle } from "lucide-react";
import { extractItems, portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { useBusy } from "../../shared/hooks/useBusy";
import {
    Button,
    EmptyState,
    FeedbackBanner,
    GlassCard,
    LoadingInline,
    SectionHeader,
    StatusBadge,
} from "../../shared/components/UiPrimitives";

export default function AdminInvoicesPage() {
    const [invoices, setInvoices] = useState<Array<Record<string, unknown>>>([]);
    const [loading, setLoading] = useState(true);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const { isBusy, run } = useBusy();

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const res = await portalApi<unknown>(API.admin.invoices);
            setInvoices(extractItems(res));
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در دریافت فاکتورها" });
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    const doAction = async (id: string, kind: "issue" | "void") => {
        await run(`${kind}-${id}`, async () => {
            try {
                const url = kind === "issue" ? API.admin.issueInvoice(id) : API.admin.voidInvoice(id);
                await portalApi(url, { method: "POST", body: JSON.stringify({}) });
                setFeedback({ type: "success", text: kind === "issue" ? "فاکتور صادر شد." : "فاکتور باطل شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در عملیات فاکتور" });
            }
        });
    };

    return (
        <div className="space-y-6">
            <SectionHeader
                title="مدیریت فاکتورها"
                subtitle="مشاهده، صدور، ابطال و پیگیری وضعیت پرداخت فاکتورهای مشتریان."
                actions={
                    <Button variant="secondary" size="sm" loading={isBusy("refresh")} onClick={() => void run("refresh", load)}>
                        <RefreshCw className="h-4 w-4" />
                        بروزرسانی
                    </Button>
                }
            />
            {feedback && (
                <FeedbackBanner type={feedback.type} message={feedback.text} onDismiss={() => setFeedback(null)} />
            )}
            <GlassCard>
                <h2 className="mb-4 flex items-center gap-2 text-base font-black text-slate-900 dark:text-white">
                    <Receipt className="h-5 w-5 text-[#08738C] dark:text-cyan-400" />
                    فهرست فاکتورها ({invoices.length})
                </h2>
                {loading ? (
                    <LoadingInline />
                ) : invoices.length === 0 ? (
                    <EmptyState title="فاکتوری یافت نشد" />
                ) : (
                    <div className="space-y-3">
                        {invoices.map((inv) => {
                            const id = String(inv.id ?? "");
                            const status = String(inv.status ?? "DRAFT");
                            return (
                                <div key={id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/70 bg-white/60 p-4 dark:border-white/10 dark:bg-white/[0.03]">
                                    <div>
                                        <p className="text-sm font-black text-slate-900 dark:text-white">
                                            {String(inv.invoiceNo ?? inv.invoiceNumber ?? id)}
                                        </p>
                                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                                            <StatusBadge status={status} />
                                            <span className="font-bold text-slate-700 dark:text-slate-200">
                                                {Number(inv.totalAmount ?? 0).toLocaleString("fa-IR")} {String(inv.currency ?? "IRR")}
                                            </span>
                                        </div>
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                        {status === "DRAFT" && (
                                            <Button size="sm" loading={isBusy(`issue-${id}`)} onClick={() => void doAction(id, "issue")}>
                                                <Send className="h-3.5 w-3.5" /> صدور
                                            </Button>
                                        )}
                                        {status !== "VOID" && status !== "PAID" && (
                                            <Button size="sm" variant="danger" loading={isBusy(`void-${id}`)} onClick={() => void doAction(id, "void")}>
                                                <XCircle className="h-3.5 w-3.5" /> ابطال
                                            </Button>
                                        )}
                                        <Button
                                            size="sm"
                                            variant="secondary"
                                            onClick={() => void run(`pdf-${id}`, async () => {
                                                const blob = await portalApi<Blob>(API.invoices.pdf(id));
                                                if (blob instanceof Blob) {
                                                    const url = URL.createObjectURL(blob);
                                                    const a = document.createElement("a");
                                                    a.href = url;
                                                    a.download = `invoice-${inv.invoiceNo ?? id}.pdf`;
                                                    a.click();
                                                    URL.revokeObjectURL(url);
                                                }
                                            })}
                                            loading={isBusy(`pdf-${id}`)}
                                        >
                                            <FileDown className="h-3.5 w-3.5" /> PDF
                                        </Button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </GlassCard>
        </div>
    );
}
