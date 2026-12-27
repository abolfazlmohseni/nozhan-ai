"use client";

import React, { useEffect, useState } from "react";
import { PanelShell } from "@/components/panel/PanelShell";
import { ADMIN_NAV } from "@/components/panel/adminNav";
import { panelFetch } from "@/lib/panel/api";
import { PANEL_API } from "@/lib/panel/endpoints";

interface InvoiceRow {
    id: string;
    invoiceNumber?: string;
    status: string;
    totalAmount?: number | string;
}

interface OfflinePaymentRow {
    id: string;
    invoiceId?: string;
    status: string;
    reference?: string;
}

export default function AdminBillingPage() {
    const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
    const [offlinePayments, setOfflinePayments] = useState<OfflinePaymentRow[]>([]);
    const [feedback, setFeedback] = useState<string | null>(null);

    async function loadBilling() {
        const [invRes, offRes] = await Promise.all([
            panelFetch<InvoiceRow[] | { items: InvoiceRow[] }>(PANEL_API.admin.invoices).catch(() => []),
            panelFetch<OfflinePaymentRow[] | { items: OfflinePaymentRow[] }>(
                PANEL_API.admin.offlinePayments
            ).catch(() => []),
        ]);
        setInvoices(Array.isArray(invRes) ? invRes : invRes.items ?? []);
        setOfflinePayments(Array.isArray(offRes) ? offRes : offRes.items ?? []);
    }

    useEffect(() => {
        loadBilling();
    }, []);

    async function decideOffline(id: string, action: "approve" | "reject") {
        await panelFetch(`${PANEL_API.admin.offlinePayments}/${id}/${action}`, {
            method: "POST",
            body: JSON.stringify({}),
        });
        setFeedback(action === "approve" ? "رسید تایید شد." : "رسید رد شد.");
        await loadBilling();
    }

    async function voidInvoice(id: string) {
        await panelFetch(`${PANEL_API.admin.invoices}/${id}/void`, { method: "POST" });
        setFeedback("فاکتور ابطال شد.");
        await loadBilling();
    }

    return (
        <PanelShell
            role="admin"
            title="مدیریت مالی و رسیدها"
            subtitle="بررسی رسیدهای آفلاین، وضعیت فاکتورها، ابطال و اشتراک‌ها"
            navItems={ADMIN_NAV}
        >
            {feedback && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800">
                    {feedback}
                </div>
            )}

            <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
                <h2 className="font-bold text-slate-900">رسیدهای پرداخت آفلاین</h2>
                {offlinePayments.length === 0 ? (
                    <p className="text-sm text-slate-400 py-4 text-center">رسیدی برای بررسی وجود ندارد.</p>
                ) : (
                    offlinePayments.map((p) => (
                        <div
                            key={p.id}
                            className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3 text-sm"
                        >
                            <div>
                                <div className="font-semibold">{p.reference ?? p.id}</div>
                                <div className="text-xs text-slate-500">وضعیت: {p.status}</div>
                            </div>
                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    onClick={() => decideOffline(p.id, "approve")}
                                    className="rounded-xl bg-emerald-600 text-white px-3 py-1.5 text-xs font-medium"
                                >
                                    تایید
                                </button>
                                <button
                                    type="button"
                                    onClick={() => decideOffline(p.id, "reject")}
                                    className="rounded-xl bg-rose-600 text-white px-3 py-1.5 text-xs font-medium"
                                >
                                    رد
                                </button>
                            </div>
                        </div>
                    ))
                )}
            </section>

            <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
                <h2 className="font-bold text-slate-900">فاکتورهای سیستم</h2>
                <div className="divide-y divide-slate-100">
                    {invoices.map((inv) => (
                        <div
                            key={inv.id}
                            className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm"
                        >
                            <div>
                                <div className="font-semibold">{inv.invoiceNumber ?? inv.id}</div>
                                <div className="text-xs text-slate-500">وضعیت: {inv.status}</div>
                            </div>
                            <div className="flex items-center gap-3">
                                <span>
                                    {new Intl.NumberFormat("fa-IR").format(Number(inv.totalAmount) || 0)} ریال
                                </span>
                                {inv.status !== "VOID" && inv.status !== "PAID" && (
                                    <button
                                        type="button"
                                        onClick={() => voidInvoice(inv.id)}
                                        className="rounded-xl border border-rose-200 text-rose-700 px-3 py-1 text-xs hover:bg-rose-50"
                                    >
                                        ابطال
                                    </button>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            </section>
        </PanelShell>
    );
}
