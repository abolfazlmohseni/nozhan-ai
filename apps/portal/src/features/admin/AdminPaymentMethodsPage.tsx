import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Globe, PlusCircle, RefreshCw, Trash2, WalletCards } from "lucide-react";
import { extractItems, portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { useBusy } from "../../shared/hooks/useBusy";
import {
    Button,
    DataTable,
    EmptyState,
    FeedbackBanner,
    Field,
    GlassCard,
    Input,
    LoadingInline,
    Modal,
    SectionHeader,
    Select,
    StatusBadge,
} from "../../shared/components/UiPrimitives";

const METHOD_TYPE_LABELS: Record<string, string> = {
    CARD_TO_CARD: "کارت‌به‌کارت",
    BANK_TRANSFER: "واریز پایا / ساتنا / شبا",
    CASH: "نقدی / حضوری",
};

export default function AdminPaymentMethodsPage() {
    const [methods, setMethods] = useState<Array<Record<string, unknown>>>([]);
    const [gateways, setGateways] = useState<Array<Record<string, unknown>>>([]);
    const [loading, setLoading] = useState(true);
    const [addOpen, setAddOpen] = useState(false);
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
                setAddOpen(false);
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
                    <div className="flex flex-wrap gap-2">
                        <Button variant="secondary" size="sm" loading={isBusy("refresh")} onClick={() => void run("refresh", load)}>
                            <RefreshCw className="h-4 w-4" />
                            بروزرسانی
                        </Button>
                        <Button size="sm" onClick={() => setAddOpen(true)}>
                            <PlusCircle className="h-4 w-4" />
                            افزودن روش پرداخت
                        </Button>
                    </div>
                }
            />

            {feedback && (
                <FeedbackBanner type={feedback.type} message={feedback.text} onDismiss={() => setFeedback(null)} />
            )}

            <GlassCard>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <h2 className="flex items-center gap-2 text-base font-black text-zinc-900 dark:text-white">
                        <WalletCards className="h-5 w-5 text-zinc-700 dark:text-zinc-200" />
                        روش‌های ثبت‌شده ({methods.length})
                    </h2>
                </div>
                {loading ? (
                    <LoadingInline />
                ) : methods.length === 0 ? (
                    <EmptyState
                        title="روش پرداختی تعریف نشده است"
                        description="برای نمایش حساب بانکی یا کارت‌به‌کارت به مشتریان، اولین روش پرداخت را اضافه کنید."
                        action={
                            <Button size="sm" onClick={() => setAddOpen(true)}>
                                <PlusCircle className="h-4 w-4" />
                                افزودن روش پرداخت
                            </Button>
                        }
                    />
                ) : (
                    <DataTable headers={["عنوان", "نوع روش", "نام بانک", "صاحب حساب", "شماره کارت / شبا", "عملیات"]}>
                        {methods.map((m) => {
                            const id = String(m.id ?? "");
                            const typeKey = String(m.type ?? "");
                            return (
                                <tr key={id} className="transition hover:bg-zinc-900/[0.02] dark:hover:bg-white/[0.02]">
                                    <td className="px-4 py-3 font-bold text-zinc-900 dark:text-white">
                                        {String(m.title ?? m.name ?? id)}
                                    </td>
                                    <td className="px-4 py-3 text-xs text-zinc-700 dark:text-zinc-300">
                                        {METHOD_TYPE_LABELS[typeKey] ?? (typeKey || "—")}
                                    </td>
                                    <td className="px-4 py-3 text-xs text-zinc-600 dark:text-zinc-300">
                                        {String(m.bankName ?? "—")}
                                    </td>
                                    <td className="px-4 py-3 text-xs text-zinc-600 dark:text-zinc-300">
                                        {String(m.accountHolder ?? "—")}
                                    </td>
                                    <td className="px-4 py-3 font-mono text-xs text-zinc-500 dark:text-zinc-400" dir="ltr">
                                        {String(m.cardNumber ?? m.iban ?? "—")}
                                    </td>
                                    <td className="px-4 py-3">
                                        <Button
                                            variant="danger"
                                            size="sm"
                                            loading={isBusy(`del-${id}`)}
                                            onClick={() => void handleDelete(id)}
                                            aria-label="حذف روش پرداخت"
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                            حذف
                                        </Button>
                                    </td>
                                </tr>
                            );
                        })}
                    </DataTable>
                )}
            </GlassCard>

            <GlassCard>
                <h2 className="mb-4 flex items-center gap-2 text-base font-black text-zinc-900 dark:text-white">
                    <Globe className="h-5 w-5 text-zinc-700 dark:text-zinc-200" />
                    درگاه‌های آنلاین ({gateways.length})
                </h2>
                {loading ? (
                    <LoadingInline />
                ) : gateways.length === 0 ? (
                    <EmptyState title="درگاهی یافت نشد" />
                ) : (
                    <DataTable headers={["نام درگاه", "کد", "وضعیت"]}>
                        {gateways.map((g, i) => (
                            <tr
                                key={String(g.id ?? g.code ?? i)}
                                className="transition hover:bg-zinc-900/[0.02] dark:hover:bg-white/[0.02]"
                            >
                                <td className="px-4 py-3 font-bold text-zinc-900 dark:text-white">
                                    {String(g.title ?? g.name ?? g.code ?? "درگاه")}
                                </td>
                                <td className="px-4 py-3 font-mono text-xs text-zinc-500 dark:text-zinc-400" dir="ltr">
                                    {String(g.code ?? "—")}
                                </td>
                                <td className="px-4 py-3">
                                    <StatusBadge status={g.isActive === false ? "SUSPENDED" : "ACTIVE"} />
                                </td>
                            </tr>
                        ))}
                    </DataTable>
                )}
            </GlassCard>

            <Modal open={addOpen} onClose={() => setAddOpen(false)} title="افزودن روش پرداخت">
                <form onSubmit={handleCreate} className="space-y-4">
                    <Field label="عنوان نمایشی">
                        <Input
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder="مثلاً: کارت بانک سامان"
                            required
                        />
                    </Field>
                    <Field label="نوع روش">
                        <Select value={type} onChange={(e) => setType(e.target.value)}>
                            <option value="CARD_TO_CARD">کارت‌به‌کارت</option>
                            <option value="BANK_TRANSFER">واریز پایا / ساتنا / شبا</option>
                            <option value="CASH">نقدی / حضوری</option>
                        </Select>
                    </Field>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <Field label="نام بانک">
                            <Input value={bankName} onChange={(e) => setBankName(e.target.value)} />
                        </Field>
                        <Field label="صاحب حساب">
                            <Input value={accountHolder} onChange={(e) => setAccountHolder(e.target.value)} />
                        </Field>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <Field label="شماره کارت">
                            <Input value={cardNumber} onChange={(e) => setCardNumber(e.target.value)} dir="ltr" />
                        </Field>
                        <Field label="شماره شبا (IR...)">
                            <Input value={iban} onChange={(e) => setIban(e.target.value)} dir="ltr" />
                        </Field>
                    </div>
                    <div className="flex justify-end gap-2 pt-2">
                        <Button type="button" variant="secondary" onClick={() => setAddOpen(false)}>
                            انصراف
                        </Button>
                        <Button type="submit" loading={isBusy("create-method")}>
                            <PlusCircle className="h-4 w-4" />
                            ذخیره روش پرداخت
                        </Button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
