import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Download, FileSignature, ShieldCheck } from "lucide-react";
import { downloadBlob, portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { useAuth } from "../../shared/auth/authContext";
import { extractItems, formatDateFa } from "../../shared/security/url";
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
    StatusBadge,
    Textarea,
} from "../../shared/components/UiPrimitives";

interface ContractRow {
    id: string;
    code?: string;
    title?: string;
    status?: string;
    createdAt?: string;
    milestones?: Array<{ code?: string; title?: string; percentage?: number; status?: string }>;
}

export default function ClientContractsPage() {
    const { activeProjectId } = useAuth();
    const [contracts, setContracts] = useState<ContractRow[]>([]);
    const [lookupId, setLookupId] = useState("");
    const [selected, setSelected] = useState<ContractRow | null>(null);
    const [paramsJson, setParamsJson] = useState("{}");
    const [otpCode, setOtpCode] = useState("");
    const [challengeId, setChallengeId] = useState("");
    const [milestoneCode, setMilestoneCode] = useState("DEPOSIT");
    const [loading, setLoading] = useState(false);
    const { isBusy, run } = useBusy();
    const [feedback, setFeedback] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);

    const load = useCallback(async () => {
        if (!activeProjectId) return;
        setLoading(true);
        try {
            const res = await portalApi<unknown>(API.projects.contracts(activeProjectId));
            const list = extractItems<ContractRow>(res);
            setContracts(list);
            if (!selected && list[0]) setSelected(list[0]);
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در دریافت قراردادها" });
        } finally {
            setLoading(false);
        }
    }, [activeProjectId, selected]);

    useEffect(() => {
        void load();
    }, [load]);

    const handleLookup = async (e: FormEvent) => {
        e.preventDefault();
        if (!lookupId.trim()) return;
        await run("lookup", async () => {
            try {
                const detail = await portalApi<ContractRow>(API.contracts.detail(lookupId.trim()));
                setSelected(detail);
                setFeedback({ type: "success", text: "اطلاعات قرارداد بارگذاری شد." });
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "قرارداد یافت نشد" });
            }
        });
    };

    const handleUpdateParams = async () => {
        if (!selected?.id) return;
        await run("params", async () => {
            try {
                const parsed = JSON.parse(paramsJson) as Record<string, unknown>;
                await portalApi(API.contracts.parameters(selected.id), {
                    method: "PATCH",
                    body: JSON.stringify({ parameters: parsed }),
                });
                setFeedback({ type: "success", text: "پارامترهای قرارداد ذخیره شد." });
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در JSON یا ذخیره پارامتر" });
            }
        });
    };

    const handleDownloadPdf = async () => {
        if (!selected?.id) return;
        await run("pdf", async () => {
            try {
                await downloadBlob(API.contracts.pdf(selected.id), `contract-${selected.id}.pdf`);
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در دانلود PDF" });
            }
        });
    };

    const handleDirectSign = async () => {
        if (!selected?.id) return;
        await run("directSign", async () => {
            try {
                await portalApi(API.contracts.sign(selected.id), { method: "POST" });
                setFeedback({ type: "success", text: "قرارداد با موفقیت امضا شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "امضای مستقیم نیازمند تایید OTP یا آی‌پی ایران است" });
            }
        });
    };

    const handleRequestChallenge = async () => {
        if (!selected?.id) return;
        await run("challenge", async () => {
            try {
                const res = await portalApi<{ challengeId?: string }>(
                    API.contracts.signChallenge(selected.id),
                    { method: "POST" }
                );
                setChallengeId(res?.challengeId || "");
                setFeedback({ type: "info", text: "کد تایید امضای دیجیتال پیامک شد." });
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ارسال کد امضا" });
            }
        });
    };

    const handleConfirmSign = async (e: FormEvent) => {
        e.preventDefault();
        if (!selected?.id || !otpCode.trim()) return;
        await run("confirmSign", async () => {
            try {
                await portalApi(API.contracts.signConfirm(selected.id), {
                    method: "POST",
                    body: JSON.stringify({ challengeId: challengeId || undefined, code: otpCode.trim() }),
                });
                setOtpCode("");
                setFeedback({ type: "success", text: "امضای دومرحله‌ای قرارداد با موفقیت انجام شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "کد تایید نامعتبر است" });
            }
        });
    };

    const handleRequestMilestonePayment = async () => {
        if (!selected?.id || !milestoneCode.trim()) return;
        await run("milestone", async () => {
            try {
                const res = await portalApi<Record<string, unknown>>(
                    API.contracts.requestPayment(selected.id, milestoneCode.trim()),
                    { method: "POST" }
                );
                setFeedback({
                    type: "success",
                    text: `درخواست پرداخت مرحله ${milestoneCode} ثبت شد.${res?.invoiceId ? ` (فاکتور: ${String(res.invoiceId)})` : ""}`,
                });
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ثبت درخواست پرداخت" });
            }
        });
    };

    return (
        <div>
            <SectionHeader
                title="قراردادها و امضای دیجیتال"
                subtitle="بررسی متن و PDF قرارداد، تکمیل پارامترها و امضای دومرحله‌ای (Step-Up OTP)"
            />

            {feedback && (
                <FeedbackBanner
                    type={feedback.type}
                    message={feedback.text}
                    onDismiss={() => setFeedback(null)}
                />
            )}

            <GlassCard className="mb-5 p-4">
                <form onSubmit={handleLookup} className="flex flex-wrap items-end gap-2">
                    <div className="min-w-[240px] flex-1">
                        <Field label="جستجو با شناسه قرارداد">
                            <Input
                                value={lookupId}
                                onChange={(e) => setLookupId(e.target.value)}
                                placeholder="Contract UUID..."
                                dir="ltr"
                            />
                        </Field>
                    </div>
                    <Button type="submit" variant="secondary" loading={isBusy("lookup")}>
                        بارگذاری قرارداد
                    </Button>
                </form>
            </GlassCard>

            {loading ? (
                <LoadingInline />
            ) : (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                    <GlassCard>
                        <h2 className="mb-3 text-base font-black text-slate-900 dark:text-white">
                            لیست قراردادهای پروژه فعال
                        </h2>
                        {contracts.length === 0 ? (
                            <EmptyState title="قراردادی یافت نشد" />
                        ) : (
                            <div className="space-y-2">
                                {contracts.map((c) => (
                                    <button
                                        key={c.id}
                                        type="button"
                                        onClick={() => setSelected(c)}
                                        className={`w-full rounded-2xl border p-3.5 text-right transition ${
                                            selected?.id === c.id
                                                ? "border-cyan-400/60 bg-cyan-500/10"
                                                : "border-slate-200/70 hover:bg-slate-900/5 dark:border-white/10 dark:hover:bg-white/5"
                                        }`}
                                    >
                                        <p className="text-sm font-bold text-slate-900 dark:text-white">
                                            {c.title || c.code || c.id}
                                        </p>
                                        <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500">
                                            <span>{formatDateFa(c.createdAt)}</span>
                                            <StatusBadge status={c.status} />
                                        </div>
                                    </button>
                                ))}
                            </div>
                        )}
                    </GlassCard>

                    <GlassCard className="lg:col-span-2">
                        {!selected ? (
                            <EmptyState title="یک قرارداد را انتخاب یا با شناسه جستجو کنید" />
                        ) : (
                            <div className="space-y-5">
                                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/70 pb-4 dark:border-white/10">
                                    <div>
                                        <h2 className="text-lg font-black text-slate-900 dark:text-white">
                                            {selected.title || selected.code || selected.id}
                                        </h2>
                                        <p className="text-xs text-slate-500" dir="ltr">{selected.id}</p>
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                        <StatusBadge status={selected.status} />
                                        <Button size="sm" variant="secondary" loading={isBusy("pdf")} onClick={() => void handleDownloadPdf()}>
                                            <Download className="h-4 w-4" />
                                            دریافت PDF
                                        </Button>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                    <div className="rounded-2xl border border-slate-200/70 p-4 dark:border-white/10">
                                        <h3 className="mb-2 flex items-center gap-2 text-sm font-black text-slate-900 dark:text-white">
                                            <ShieldCheck className="h-4 w-4 text-[#08738C] dark:text-cyan-400" />
                                            امضای دومرحله‌ای (Step-Up OTP)
                                        </h3>
                                        <p className="mb-3 text-xs leading-6 text-slate-500 dark:text-slate-400">
                                            برای امنیت حقوقی، امضای قرارداد نیاز به کد یک‌بارمصرف و آی‌پی ایران دارد.
                                        </p>
                                        <div className="flex flex-wrap gap-2">
                                            <Button size="sm" variant="secondary" loading={isBusy("challenge")} onClick={() => void handleRequestChallenge()}>
                                                ارسال کد پیامکی
                                            </Button>
                                            <Button size="sm" variant="ghost" loading={isBusy("directSign")} onClick={() => void handleDirectSign()}>
                                                امضای مستقیم
                                            </Button>
                                        </div>
                                        <form onSubmit={handleConfirmSign} className="mt-3 flex gap-2">
                                            <Input
                                                value={otpCode}
                                                onChange={(e) => setOtpCode(e.target.value)}
                                                placeholder="کد تایید پیامک"
                                                dir="ltr"
                                            />
                                            <Button type="submit" size="sm" loading={isBusy("confirmSign")}>
                                                <FileSignature className="h-4 w-4" />
                                                تایید امضا
                                            </Button>
                                        </form>
                                    </div>

                                    <div className="rounded-2xl border border-slate-200/70 p-4 dark:border-white/10">
                                        <h3 className="mb-2 text-sm font-black text-slate-900 dark:text-white">
                                            درخواست پرداخت مرحله‌ای
                                        </h3>
                                        <Field label="کد مرحله (Milestone Code)">
                                            <Input
                                                value={milestoneCode}
                                                onChange={(e) => setMilestoneCode(e.target.value)}
                                                dir="ltr"
                                            />
                                        </Field>
                                        <Button className="mt-3" size="sm" loading={isBusy("milestone")} onClick={() => void handleRequestMilestonePayment()}>
                                            صدور درخواست پرداخت
                                        </Button>
                                    </div>
                                </div>

                                <div className="rounded-2xl border border-slate-200/70 p-4 dark:border-white/10">
                                    <h3 className="mb-2 text-sm font-black text-slate-900 dark:text-white">
                                        تکمیل پارامترهای قراردادی (JSON)
                                    </h3>
                                    <Textarea
                                        value={paramsJson}
                                        onChange={(e) => setParamsJson(e.target.value)}
                                        dir="ltr"
                                        className="font-mono text-xs"
                                    />
                                    <Button className="mt-3" size="sm" variant="secondary" loading={isBusy("params")} onClick={() => void handleUpdateParams()}>
                                        ذخیره پارامترها
                                    </Button>
                                </div>
                            </div>
                        )}
                    </GlassCard>
                </div>
            )}
        </div>
    );
}
