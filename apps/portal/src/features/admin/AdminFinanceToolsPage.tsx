import { useState, type FormEvent } from "react";
import { RefreshCcw, TrendingUp, Wallet } from "lucide-react";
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
    Textarea,
} from "../../shared/components/UiPrimitives";

export default function AdminFinanceToolsPage() {
    const [companyId, setCompanyId] = useState("");
    const [projectId, setProjectId] = useState("");
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const { isBusy, run } = useBusy();

    const [topupAmount, setTopupAmount] = useState("");
    const [topupNote, setTopupNote] = useState("");

    const [expTitle, setExpTitle] = useState("");
    const [expAmount, setExpAmount] = useState("");
    const [profitability, setProfitability] = useState<Record<string, unknown> | null>(null);

    const handleTopup = async (e: FormEvent) => {
        e.preventDefault();
        if (!companyId) return;
        await run("topup", async () => {
            try {
                await portalApi(API.admin.walletTopup(companyId), {
                    method: "POST",
                    body: JSON.stringify({
                        amount: Number(topupAmount),
                        description: topupNote.trim() || undefined,
                    }),
                });
                setTopupAmount("");
                setTopupNote("");
                setFeedback({ type: "success", text: "کیف پول شرکت با موفقیت شارژ شد." });
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در شارژ کیف پول" });
            }
        });
    };

    const handleAddExpense = async (e: FormEvent) => {
        e.preventDefault();
        if (!projectId) return;
        await run("add-expense", async () => {
            try {
                await portalApi(API.admin.projectExpenses(projectId), {
                    method: "POST",
                    body: JSON.stringify({
                        title: expTitle.trim(),
                        amount: Number(expAmount),
                    }),
                });
                setExpTitle("");
                setExpAmount("");
                setFeedback({ type: "success", text: "هزینه پروژه ثبت شد." });
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ثبت هزینه" });
            }
        });
    };

    const handleLoadProfit = async () => {
        if (!projectId) return;
        await run("load-profit", async () => {
            try {
                const res = await portalApi<Record<string, unknown>>(API.admin.projectProfitability(projectId));
                setProfitability(res);
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در محاسبه سودآوری" });
            }
        });
    };

    return (
        <div className="space-y-6">
            <SectionHeader
                title="کیف پول، هزینه و سودآوری"
                subtitle="شارژ دستی کیف پول شرکت، ثبت هزینه‌های واقعی پروژه و مشاهده گزارش سودآوری."
            />
            {feedback && (
                <FeedbackBanner type={feedback.type} message={feedback.text} onDismiss={() => setFeedback(null)} />
            )}

            <GlassCard>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <Field label="انتخاب شرکت">
                        <CompanySelect value={companyId} onChange={(v) => { setCompanyId(v); setProjectId(""); setProfitability(null); }} />
                    </Field>
                    <Field label="انتخاب پروژه">
                        <ProjectSelect value={projectId} onChange={setProjectId} companyId={companyId} />
                    </Field>
                </div>
            </GlassCard>

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                <GlassCard>
                    <h2 className="mb-4 flex items-center gap-2 text-base font-black text-slate-900 dark:text-white">
                        <Wallet className="h-5 w-5 text-[#08738C] dark:text-cyan-400" />
                        شارژ کیف پول شرکت
                    </h2>
                    <form onSubmit={handleTopup} className="space-y-4">
                        <Field label="مبلغ شارژ (ریال)">
                            <Input type="number" min={1} value={topupAmount} onChange={(e) => setTopupAmount(e.target.value)} dir="ltr" required />
                        </Field>
                        <Field label="توضیح (اختیاری)">
                            <Textarea value={topupNote} onChange={(e) => setTopupNote(e.target.value)} />
                        </Field>
                        <Button type="submit" disabled={!companyId} loading={isBusy("topup")}>
                            افزایش موجودی
                        </Button>
                    </form>
                </GlassCard>

                <GlassCard className="space-y-5">
                    <h2 className="flex items-center gap-2 text-base font-black text-slate-900 dark:text-white">
                        <RefreshCcw className="h-5 w-5 text-[#08738C] dark:text-cyan-400" />
                        ثبت هزینه و گزارش سودآوری پروژه
                    </h2>
                    <form onSubmit={handleAddExpense} className="space-y-3">
                        <Field label="عنوان هزینه"><Input value={expTitle} onChange={(e) => setExpTitle(e.target.value)} required /></Field>
                        <Field label="مبلغ (ریال)"><Input type="number" min={1} value={expAmount} onChange={(e) => setExpAmount(e.target.value)} dir="ltr" required /></Field>
                        <div className="flex flex-wrap gap-2">
                            <Button type="submit" disabled={!projectId} loading={isBusy("add-expense")}>ثبت هزینه</Button>
                            <Button type="button" variant="secondary" disabled={!projectId} loading={isBusy("load-profit")} onClick={() => void handleLoadProfit()}>
                                <TrendingUp className="h-4 w-4" />
                                محاسبه سودآوری
                            </Button>
                        </div>
                    </form>
                    {profitability && (
                        <div className="grid grid-cols-1 gap-3 border-t border-slate-200/70 pt-4 sm:grid-cols-3 dark:border-white/10">
                            <div className="rounded-xl bg-slate-100/80 p-3 dark:bg-white/5">
                                <p className="text-[11px] text-slate-500">درآمد</p>
                                <p className="mt-1 text-sm font-black">{Number(profitability.revenue ?? profitability.totalRevenue ?? 0).toLocaleString("fa-IR")}</p>
                            </div>
                            <div className="rounded-xl bg-slate-100/80 p-3 dark:bg-white/5">
                                <p className="text-[11px] text-slate-500">هزینه</p>
                                <p className="mt-1 text-sm font-black">{Number(profitability.expenses ?? profitability.totalExpenses ?? 0).toLocaleString("fa-IR")}</p>
                            </div>
                            <div className="rounded-xl bg-cyan-500/10 p-3">
                                <p className="text-[11px] text-[#08738C] dark:text-cyan-300">سود خالص</p>
                                <p className="mt-1 text-sm font-black text-[#08738C] dark:text-cyan-300">{Number(profitability.profit ?? profitability.netProfit ?? 0).toLocaleString("fa-IR")}</p>
                            </div>
                        </div>
                    )}
                </GlassCard>
            </div>
        </div>
    );
}
