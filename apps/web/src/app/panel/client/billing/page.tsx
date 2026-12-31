"use client";

import React, { useEffect, useState } from "react";
import { Upload, Wallet } from "lucide-react";
import { PanelShell } from "@/components/panel/PanelShell";
import { panelFetch } from "@/lib/panel/api";
import { PANEL_API } from "@/lib/panel/endpoints";
import type { AuthMePayload } from "@/lib/panel/auth";

interface InvoiceItem {
    id: string;
    invoiceNumber?: string;
    totalAmount?: number | string;
    status: string;
}

export default function ClientBillingPage() {
    const [companyId, setCompanyId] = useState("");
    const [balance, setBalance] = useState<string>("0");
    const [invoices, setInvoices] = useState<InvoiceItem[]>([]);
    const [selectedInvoiceId, setSelectedInvoiceId] = useState("");
    const [receiptFile, setReceiptFile] = useState<File | null>(null);
    const [trackingRef, setTrackingRef] = useState("");
    const [feedback, setFeedback] = useState<string | null>(null);

    async function refreshAll(cid: string) {
        const [wallet, invRes] = await Promise.all([
            panelFetch<{ balance: number | string }>(PANEL_API.client.companyWallet(cid)).catch(() => ({
                balance: 0,
            })),
            panelFetch<InvoiceItem[] | { items: InvoiceItem[] }>(
                PANEL_API.client.companyInvoices(cid)
            ).catch(() => []),
        ]);
        setBalance(String(wallet.balance ?? 0));
        const list = Array.isArray(invRes) ? invRes : invRes.items ?? [];
        setInvoices(list);
        if (list[0] && !selectedInvoiceId) setSelectedInvoiceId(list[0].id);
    }

    useEffect(() => {
        panelFetch<AuthMePayload>(PANEL_API.auth.me)
            .then((me) => {
                const cid = me.activeContext?.companyId ?? me.companies?.[0]?.id;
                if (!cid) return;
                setCompanyId(cid);
                refreshAll(cid);
            })
            .catch(() => { });
    }, []);

    async function payWithWallet(invoiceId: string) {
        if (!companyId) return;
        setFeedback(null);
        await panelFetch(PANEL_API.client.companyWalletPay(companyId), {
            method: "POST",
            body: JSON.stringify({ invoiceId }),
        });
        setFeedback("پرداخت از کیف‌پول با موفقیت انجام شد.");
        await refreshAll(companyId);
    }

    async function submitOfflineReceipt(e: React.FormEvent) {
        e.preventDefault();
        if (!companyId || !selectedInvoiceId || !receiptFile) return;
        setFeedback(null);

        const formData = new FormData();
        formData.append("invoiceId", selectedInvoiceId);
        if (trackingRef.trim()) formData.append("reference", trackingRef.trim());
        formData.append("receipt", receiptFile);

        await panelFetch(PANEL_API.client.companyOfflinePayments(companyId), {
            method: "POST",
            body: formData,
        });
        setFeedback("رسید پرداخت آفلاین ارسال شد و در انتظار بررسی مالی است.");
        setReceiptFile(null);
        setTrackingRef("");
        await refreshAll(companyId);
    }

    return (
        <PanelShell
            role="client"
            title="مالی، کیف‌پول و رسیدهای آفلاین"
            subtitle="تسویه فاکتورها از کیف‌پول و ثبت رسید کارت‌به‌کارت / شبا"
        >
            {feedback && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800">
                    {feedback}
                </div>
            )}

            <div className="rounded-2xl bg-white border border-slate-200 p-5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <Wallet className="w-6 h-6 text-teal-600" />
                    <div>
                        <div className="text-xs text-slate-500">موجودی فعلی کیف‌پول</div>
                        <div className="text-xl font-bold">
                            {new Intl.NumberFormat("fa-IR").format(Number(balance) || 0)} ریال
                        </div>
                    </div>
                </div>
            </div>

            <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
                <h2 className="font-bold text-slate-900">فاکتورهای شرکت</h2>
                <div className="divide-y divide-slate-100">
                    {invoices.map((inv) => (
                        <div
                            key={inv.id}
                            className="py-3.5 flex flex-wrap items-center justify-between gap-3 text-sm"
                        >
                            <div>
                                <div className="font-semibold">{inv.invoiceNumber ?? inv.id}</div>
                                <div className="text-xs text-slate-500">وضعیت: {inv.status}</div>
                            </div>
                            <div className="flex items-center gap-3">
                                <span className="font-medium">
                                    {new Intl.NumberFormat("fa-IR").format(Number(inv.totalAmount) || 0)} ریال
                                </span>
                                {inv.status !== "PAID" && (
                                    <button
                                        type="button"
                                        onClick={() => payWithWallet(inv.id)}
                                        className="rounded-xl bg-teal-600 text-white px-3.5 py-1.5 text-xs font-medium hover:bg-teal-700"
                                    >
                                        پرداخت از کیف‌پول
                                    </button>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            </section>

            <form
                onSubmit={submitOfflineReceipt}
                className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4"
            >
                <h2 className="font-bold text-slate-900 flex items-center gap-2">
                    <Upload className="w-4 h-4 text-teal-600" />
                    ثبت رسید پرداخت آفلاین
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <select
                        value={selectedInvoiceId}
                        onChange={(e) => setSelectedInvoiceId(e.target.value)}
                        className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                    >
                        {invoices.map((inv) => (
                            <option key={inv.id} value={inv.id}>
                                {inv.invoiceNumber ?? inv.id} ({inv.status})
                            </option>
                        ))}
                    </select>
                    <input
                        type="text"
                        value={trackingRef}
                        onChange={(e) => setTrackingRef(e.target.value)}
                        placeholder="شماره پیگیری / مرجع (اختیاری)"
                        className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                    />
                    <input
                        type="file"
                        required
                        accept="image/*,application/pdf"
                        onChange={(e) => setReceiptFile(e.target.files?.[0] ?? null)}
                        className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                    />
                </div>
                <button
                    type="submit"
                    className="rounded-xl bg-slate-900 text-white px-5 py-2.5 text-sm font-medium hover:bg-slate-800"
                >
                    ارسال رسید
                </button>
            </form>
        </PanelShell>
    );
}
