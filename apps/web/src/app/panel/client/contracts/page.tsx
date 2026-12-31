"use client";

import React, { useState } from "react";
import { Download, FileSignature, KeyRound, Save } from "lucide-react";
import { PanelShell } from "@/components/panel/PanelShell";
import { panelFetch } from "@/lib/panel/api";
import { PANEL_API } from "@/lib/panel/endpoints";

interface ContractDetail {
    id: string;
    contractNumber?: string;
    title?: string;
    status: string;
    body?: string;
    parameters?: Record<string, unknown>;
}

export default function ClientContractsPage() {
    const [contractId, setContractId] = useState("");
    const [contract, setContract] = useState<ContractDetail | null>(null);
    const [signerName, setSignerName] = useState("");
    const [otpChallengeId, setOtpChallengeId] = useState<string | null>(null);
    const [otpCode, setOtpCode] = useState("");
    const [paramsJson, setParamsJson] = useState("{}");
    const [message, setMessage] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    async function loadContract(e: React.FormEvent) {
        e.preventDefault();
        setError(null);
        setMessage(null);
        try {
            const data = await panelFetch<ContractDetail>(PANEL_API.client.contract(contractId.trim()));
            setContract(data);
            setParamsJson(JSON.stringify(data.parameters ?? {}, null, 2));
        } catch (err) {
            setError(err instanceof Error ? err.message : "خطا در دریافت قرارداد");
        }
    }

    async function signDirect() {
        if (!contract) return;
        setError(null);
        try {
            await panelFetch(PANEL_API.client.contractSign(contract.id), {
                method: "POST",
                body: JSON.stringify({ signerName }),
            });
            setMessage("قرارداد با موفقیت امضا شد.");
        } catch (err) {
            setError(err instanceof Error ? err.message : "امضای مستقیم ناموفق بود");
        }
    }

    async function requestOtpChallenge() {
        if (!contract) return;
        setError(null);
        try {
            const res = await panelFetch<{ challengeId: string }>(
                PANEL_API.client.contractSignChallenge(contract.id),
                { method: "POST" }
            );
            setOtpChallengeId(res.challengeId);
            setMessage("کد تایید (OTP) برای امضای قرارداد ارسال شد.");
        } catch (err) {
            setError(err instanceof Error ? err.message : "ارسال کد OTP ناموفق بود");
        }
    }

    async function confirmOtpSign() {
        if (!contract || !otpChallengeId) return;
        setError(null);
        try {
            await panelFetch(PANEL_API.client.contractSignConfirm(contract.id), {
                method: "POST",
                body: JSON.stringify({ challengeId: otpChallengeId, code: otpCode, signerName }),
            });
            setMessage("امضای Step-Up OTP با موفقیت تایید شد.");
            setOtpChallengeId(null);
            setOtpCode("");
        } catch (err) {
            setError(err instanceof Error ? err.message : "تایید کد OTP ناموفق بود");
        }
    }

    async function saveParameters() {
        if (!contract) return;
        setError(null);
        try {
            const parsed = JSON.parse(paramsJson);
            await panelFetch(PANEL_API.client.contractParams(contract.id), {
                method: "POST",
                body: JSON.stringify({ parameters: parsed }),
            });
            setMessage("پارامترهای قرارداد ذخیره شد.");
        } catch (err) {
            setError(err instanceof Error ? err.message : "فرمت JSON یا ذخیره پارامتر نامعتبر است");
        }
    }

    async function downloadPdf() {
        if (!contract) return;
        const blob = await panelFetch<Blob>(PANEL_API.client.contractPdf(contract.id));
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `contract-${contract.id}.pdf`;
        a.click();
        URL.revokeObjectURL(url);
    }

    return (
        <PanelShell
            role="client"
            title="قراردادها و امضای دیجیتال"
            subtitle="مشاهده قرارداد، امضای مستقیم یا Step-Up OTP، تکمیل پارامترها و دانلود PDF"
        >
            <form
                onSubmit={loadContract}
                className="rounded-2xl bg-white border border-slate-200 p-5 flex flex-col sm:flex-row gap-3"
            >
                <input
                    type="text"
                    required
                    value={contractId}
                    onChange={(e) => setContractId(e.target.value)}
                    placeholder="شناسه قرارداد (Contract ID) را وارد کنید..."
                    className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm"
                />
                <button
                    type="submit"
                    className="rounded-xl bg-teal-600 text-white px-5 py-2.5 text-sm font-medium hover:bg-teal-700"
                >
                    بارگذاری قرارداد
                </button>
            </form>

            {message && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800">
                    {message}
                </div>
            )}
            {error && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
                    {error}
                </div>
            )}

            {contract && (
                <div className="space-y-6">
                    <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h2 className="font-bold text-slate-900">
                                    {contract.title ?? contract.contractNumber ?? contract.id}
                                </h2>
                                <span className="text-xs text-slate-500">وضعیت: {contract.status}</span>
                            </div>
                            <button
                                type="button"
                                onClick={downloadPdf}
                                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-medium hover:bg-slate-50"
                            >
                                <Download className="w-4 h-4" />
                                دانلود PDF
                            </button>
                        </div>

                        {contract.body && (
                            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-sm leading-7 whitespace-pre-wrap max-h-80 overflow-y-auto">
                                {contract.body}
                            </div>
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
                            <input
                                type="text"
                                value={signerName}
                                onChange={(e) => setSignerName(e.target.value)}
                                placeholder="نام و نام خانوادگی امضاکننده"
                                className="rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                            />
                            <button
                                type="button"
                                onClick={signDirect}
                                className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 text-white px-4 py-2 text-sm font-medium hover:bg-slate-800"
                            >
                                <FileSignature className="w-4 h-4" />
                                امضای مستقیم
                            </button>
                            <button
                                type="button"
                                onClick={requestOtpChallenge}
                                className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 text-white px-4 py-2 text-sm font-medium hover:bg-teal-700"
                            >
                                <KeyRound className="w-4 h-4" />
                                درخواست OTP برای امضا
                            </button>
                        </div>

                        {otpChallengeId && (
                            <div className="rounded-xl bg-teal-50/70 border border-teal-200 p-4 flex flex-col sm:flex-row gap-3">
                                <input
                                    type="text"
                                    value={otpCode}
                                    onChange={(e) => setOtpCode(e.target.value)}
                                    placeholder="کد ۶ رقمی OTP را وارد کنید"
                                    className="flex-1 rounded-xl border border-teal-300 bg-white px-3.5 py-2 text-sm"
                                />
                                <button
                                    type="button"
                                    onClick={confirmOtpSign}
                                    className="rounded-xl bg-teal-700 text-white px-4 py-2 text-sm font-medium"
                                >
                                    تایید و ثبت امضا
                                </button>
                            </div>
                        )}
                    </section>

                    <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
                        <h3 className="font-bold text-slate-900">پارامترهای تکمیلی قرارداد</h3>
                        <textarea
                            rows={6}
                            dir="ltr"
                            value={paramsJson}
                            onChange={(e) => setParamsJson(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 p-3 font-mono text-xs"
                        />
                        <button
                            type="button"
                            onClick={saveParameters}
                            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 text-white px-4 py-2 text-sm font-medium hover:bg-slate-800"
                        >
                            <Save className="w-4 h-4" />
                            ذخیره پارامترها
                        </button>
                    </section>
                </div>
            )}
        </PanelShell>
    );
}
