"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CreditCard, FileSignature, LifeBuoy, Wallet } from "lucide-react";
import { PanelShell } from "@/components/panel/PanelShell";
import { panelFetch } from "@/lib/panel/api";
import { PANEL_API } from "@/lib/panel/endpoints";
import type { AuthMePayload } from "@/lib/panel/auth";

interface WalletPayload {
    balance: number | string;
    currency?: string;
}

interface InvoiceRow {
    id: string;
    invoiceNumber?: string;
    status: string;
    totalAmount?: number | string;
}

interface TicketRow {
    id: string;
    subject: string;
    status: string;
}

function irr(v: number | string | undefined) {
    if (v === undefined || v === null) return "—";
    const n = Number(v);
    return `${Number.isNaN(n) ? v : new Intl.NumberFormat("fa-IR").format(n)} ریال`;
}

export default function ClientOverviewPage() {
    const [me, setMe] = useState<AuthMePayload | null>(null);
    const [wallet, setWallet] = useState<WalletPayload | null>(null);
    const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
    const [tickets, setTickets] = useState<TicketRow[]>([]);

    useEffect(() => {
        panelFetch<AuthMePayload>(PANEL_API.auth.me)
            .then((profile) => {
                setMe(profile);
                const companyId = profile.activeContext?.companyId ?? profile.companies?.[0]?.id;
                if (!companyId) return;

                panelFetch<WalletPayload>(PANEL_API.client.companyWallet(companyId))
                    .then(setWallet)
                    .catch(() => { });

                panelFetch<InvoiceRow[] | { items: InvoiceRow[] }>(
                    PANEL_API.client.companyInvoices(companyId)
                )
                    .then((r) => setInvoices(Array.isArray(r) ? r : r.items ?? []))
                    .catch(() => { });

                panelFetch<TicketRow[] | { items: TicketRow[] }>(
                    PANEL_API.client.companyTickets(companyId)
                )
                    .then((r) => setTickets(Array.isArray(r) ? r : r.items ?? []))
                    .catch(() => { });
            })
            .catch(() => { });
    }, []);

    const unpaidCount = invoices.filter((i) =>
        ["PENDING", "PARTIALLY_PAID", "OVERDUE"].includes(i.status)
    ).length;

    return (
        <PanelShell
            role="client"
            title="نمای کلی مشتری"
            subtitle="وضعیت کیف‌پول، صورتحساب‌های باز، قراردادها و تیکت‌های پشتیبانی"
        >
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="rounded-2xl bg-white border border-slate-200 p-5">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                        <span>موجودی کیف‌پول</span>
                        <Wallet className="w-4 h-4 text-teal-600" />
                    </div>
                    <div className="mt-3 text-xl font-bold text-slate-900">
                        {irr(wallet?.balance ?? 0)}
                    </div>
                </div>

                <div className="rounded-2xl bg-white border border-slate-200 p-5">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                        <span>صورتحساب‌های در انتظار</span>
                        <CreditCard className="w-4 h-4 text-amber-600" />
                    </div>
                    <div className="mt-3 text-xl font-bold text-slate-900">{unpaidCount}</div>
                </div>

                <div className="rounded-2xl bg-white border border-slate-200 p-5">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                        <span>تیکت‌های ثبت‌شده</span>
                        <LifeBuoy className="w-4 h-4 text-teal-600" />
                    </div>
                    <div className="mt-3 text-xl font-bold text-slate-900">{tickets.length}</div>
                </div>

                <div className="rounded-2xl bg-white border border-slate-200 p-5">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                        <span>قراردادها و امضا</span>
                        <FileSignature className="w-4 h-4 text-teal-600" />
                    </div>
                    <Link
                        href="/panel/client/contracts"
                        className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-teal-600 hover:underline"
                    >
                        <span>مدیریت قراردادها</span>
                        <ArrowLeft className="w-4 h-4" />
                    </Link>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
                    <div className="flex items-center justify-between">
                        <h2 className="font-bold text-slate-900">آخرین صورتحساب‌ها</h2>
                        <Link href="/panel/client/billing" className="text-xs text-teal-600 hover:underline">
                            همه صورتحساب‌ها
                        </Link>
                    </div>
                    {invoices.length === 0 ? (
                        <p className="text-sm text-slate-400 py-6 text-center">صورتحسابی ثبت نشده است.</p>
                    ) : (
                        invoices.slice(0, 5).map((inv) => (
                            <div
                                key={inv.id}
                                className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 text-sm"
                            >
                                <span className="font-medium">{inv.invoiceNumber ?? inv.id.slice(0, 8)}</span>
                                <span className="text-slate-600">{irr(inv.totalAmount)}</span>
                                <span className="rounded-full bg-white border border-slate-200 px-2.5 py-0.5 text-xs">
                                    {inv.status}
                                </span>
                            </div>
                        ))
                    )}
                </section>

                <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
                    <div className="flex items-center justify-between">
                        <h2 className="font-bold text-slate-900">تیکت‌های پشتیبانی</h2>
                        <Link href="/panel/client/tickets" className="text-xs text-teal-600 hover:underline">
                            مدیریت تیکت‌ها
                        </Link>
                    </div>
                    {tickets.length === 0 ? (
                        <p className="text-sm text-slate-400 py-6 text-center">تیکتی ثبت نشده است.</p>
                    ) : (
                        tickets.slice(0, 5).map((t) => (
                            <div
                                key={t.id}
                                className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 text-sm"
                            >
                                <span className="font-medium truncate">{t.subject}</span>
                                <span className="rounded-full bg-white border border-slate-200 px-2.5 py-0.5 text-xs">
                                    {t.status}
                                </span>
                            </div>
                        ))
                    )}
                </section>
            </div>

            {me?.activeContext?.projectId && (
                <div className="rounded-2xl bg-teal-50 border border-teal-200 p-4 flex items-center justify-between">
                    <div className="text-sm text-teal-950">
                        پروژه فعال: <span className="font-mono font-semibold">{me.activeContext.projectId}</span>
                    </div>
                    <Link
                        href={`/panel/client/projects/${me.activeContext.projectId}`}
                        className="rounded-xl bg-teal-600 text-white px-4 py-2 text-xs font-medium hover:bg-teal-700"
                    >
                        ورود به تحویل و آکادمی پروژه
                    </Link>
                </div>
            )}
        </PanelShell>
    );
}
