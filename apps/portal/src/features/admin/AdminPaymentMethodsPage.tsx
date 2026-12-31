import { useCallback, useEffect, useState, type FormEvent } from "react";
import { PlusCircle, RefreshCw, Trash2, WalletCards } from "lucide-react";
import { extractItems, portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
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

export default function AdminPaymentMethodsPage() {
    const [methods, setMethods] = useState<Array<Record<string, unknown>>>([]);
    const [gateways, setGateways] = useState<Array<Record<string, unknown>>>([]);
    const [loading, setLoading] = useState(true);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const { isBusy, run } = useBusy();

    const [title, setTitle] = useState("");
    const [type, setType] = useState("CARD_TO_CARD");
    const [bankName, setBankName] = useState("");
    const [cardNumber, setCardNumber] = useState("");
    const [iban, setIban] = useState("");
    const [accountHolder, setAccountHolder] = useState("");

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const [mRes, gRes] = await Promise.allSettled([
                portalApi<unknown>(API.admin.paymentMethods),
                portalApi<unknown>(API.admin.gateways),
            ]);
            if (mRes.status === "fulfilled") setMethods(extractItems(mRes.value));
            if (gRes.status === "fulfilled") setGateways(extractItems(gRes.value));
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
        await run("create-method", async () => {
            try {
                await portalApi(API.admin.paymentMethods, {
                    method: "POST",
                    body: JSON.stringify({
                        title: title.trim(),
                        type,
                        bankName: bankName.trim() || undefined,
                        cardNumber: cardNumber.trim() || undefined,
                        iban: iban.trim() || undefined,
                        accountHolder: accountHolder.trim() || undefined,
                    }),
                });
                setTitle("");
                setBankName("");
                setCardNumber("");
                setIban("");
                setAccountHolder("");
                setFeedback({ type: "success", text: "روش پرداخت جدید ثبت شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ثبت روش پرداخت" });
            }
        });
    };

    const handleDelete = async (id: string) => {
        await run(`del-${id}`, async () => {
            try {
                await portalApi(API.admin.paymentMethod(id), { method: "DELETE" });
                setFeedback({ type: "success", text: "روش پرداخت حذف شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در حذف روش پرداخت" });
            }
        });
    };

    return (
        <div className="space-y-6">
            <SectionHeader
                title="روش‌های پرداخت و درگاه‌ها"
                subtitle="مدیریت حساب‌های بانکی، کارت‌به‌کارت و مشاهده وضعیت درگاه‌های آنلاین."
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

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
                <GlassCard className="xl:col-span-2">
                    <h2 className="mb-4 flex items-center gap-2 text-base font-black text-slate-900 dark:text-white">
                        <PlusCircle className="h-5 w-5 text-[#08738C] dark:text-cyan-400" />
                        افزودن روش پرداخت
                    </h2>
                    <form onSubmit={handleCreate} className="space-y-3">
                        <Field label="عنوان نمایشی"><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="مثلاً: کارت بانک سامان" required /></Field>
                        <Field label="نوع روش">
                            <Select value={type} onChange={(e) => setType(e.target.value)}>
                                <option value="CARD_TO_CARD">کارت‌به‌کارت</option>
                                <option value="BANK_TRANSFER">واریز پایا / ساتنا / شبا</option>
                                <option value="CASH">نقدی / حضوری</option>
                            </Select>
                        </Field>
                        <Field label="نام بانک"><Input value={bankName} onChange={(e) => setBankName(e.target.value)} /></Field>
                        <Field label="صاحب حساب"><Input value={accountHolder} onChange={(e) => setAccountHolder(e.target.value)} /></Field>
                        <Field label="شماره کارت"><Input value={cardNumber} onChange={(e) => setCardNumber(e.target.value)} dir="ltr" /></Field>
                        <Field label="شماره شبا (IR...)"><Input value={iban} onChange={(e) => setIban(e.target.value)} dir="ltr" /></Field>
                        <Button type="submit" loading={isBusy("create-method")} className="w-full">ذخیره روش پرداخت</Button>
                    </form>
                </GlassCard>

                <div className="space-y-6 xl:col-span-3">
                    <GlassCard>
                        <h2 className="mb-4 flex items-center gap-2 text-base font-black text-slate-900 dark:text-white">
                            <WalletCards className="h-5 w-5 text-[#08738C] dark:text-cyan-400" />
                            روش‌های ثبت‌شده ({methods.length})
                        </h2>
                        {loading ? <LoadingInline /> : methods.length === 0 ? <EmptyState title="روش پرداختی تعریف نشده است" /> : (
                            <div className="space-y-3">
                                {methods.map((m) => {
                                    const id = String(m.id ?? "");
                                    return (
                                        <div key={id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/70 p-4 dark:border-white/10">
                                            <div>
                                                <p className="text-sm font-black text-slate-900 dark:text-white">{String(m.title ?? m.name ?? id)}</p>
                                                <p className="mt-0.5 text-xs text-slate-500" dir="ltr">{String(m.cardNumber ?? m.iban ?? m.type ?? "")}</p>
                                            </div>
                                            <Button variant="danger" size="sm" loading={isBusy(`del-${id}`)} onClick={() => void handleDelete(id)}>
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </Button>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </GlassCard>

                    <GlassCard>
                        <h2 className="mb-4 text-base font-black text-slate-900 dark:text-white">درگاه‌های آنلاین ({gateways.length})</h2>
                        {gateways.length === 0 ? <EmptyState title="درگاهی یافت نشد" /> : (
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                {gateways.map((g, i) => (
                                    <div key={String(g.id ?? g.code ?? i)} className="flex items-center justify-between rounded-2xl border border-slate-200/70 p-3 dark:border-white/10">
                                        <span className="text-sm font-bold text-slate-800 dark:text-slate-100">{String(g.title ?? g.name ?? g.code ?? "درگاه")}</span>
                                        <StatusBadge status={g.isActive === false ? "SUSPENDED" : "ACTIVE"} />
                                    </div>
                                ))}
                            </div>
                        )}
                    </GlassCard>
                </div>
            </div>
        </div>
    );
}
