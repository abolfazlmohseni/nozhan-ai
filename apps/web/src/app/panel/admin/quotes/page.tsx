"use client";

import React, { useEffect, useState } from "react";
import { PanelShell } from "@/components/panel/PanelShell";
import { ADMIN_NAV } from "@/components/panel/adminNav";
import { panelFetch } from "@/lib/panel/api";
import { PANEL_API } from "@/lib/panel/endpoints";

interface QuoteRow {
    id: string;
    fullName?: string;
    phone?: string;
    status: string;
    notes?: string;
}

const QUOTE_STATUSES = ["NEW", "CONTACTED", "QUALIFIED", "CONVERTED", "CLOSED"];

export default function AdminQuotesPage() {
    const [quotes, setQuotes] = useState<QuoteRow[]>([]);

    async function loadQuotes() {
        const res = await panelFetch<QuoteRow[] | { items: QuoteRow[] }>(PANEL_API.admin.quotes).catch(
            () => []
        );
        setQuotes(Array.isArray(res) ? res : res.items ?? []);
    }

    useEffect(() => {
        loadQuotes();
    }, []);

    async function updateStatus(id: string, status: string) {
        await panelFetch(`${PANEL_API.admin.quotes}/${id}/status`, {
            method: "PATCH",
            body: JSON.stringify({ status }),
        });
        await loadQuotes();
    }

    return (
        <PanelShell
            role="admin"
            title="درخواست‌های مشاوره"
            subtitle="پیگیری سرنخ‌ها و تغییر وضعیت فرآیند فروش"
            navItems={ADMIN_NAV}
        >
            <div className="rounded-2xl bg-white border border-slate-200 divide-y divide-slate-100">
                {quotes.length === 0 ? (
                    <div className="p-8 text-center text-sm text-slate-400">درخواستی ثبت نشده است.</div>
                ) : (
                    quotes.map((q) => (
                        <div
                            key={q.id}
                            className="p-4 flex flex-wrap items-center justify-between gap-3 text-sm"
                        >
                            <div>
                                <div className="font-semibold text-slate-900">{q.fullName ?? q.id}</div>
                                <div className="text-xs text-slate-500">{q.phone ?? "بدون شماره"}</div>
                            </div>
                            <select
                                value={q.status}
                                onChange={(e) => updateStatus(q.id, e.target.value)}
                                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs"
                            >
                                {QUOTE_STATUSES.map((s) => (
                                    <option key={s} value={s}>
                                        {s}
                                    </option>
                                ))}
                            </select>
                        </div>
                    ))
                )}
            </div>
        </PanelShell>
    );
}
