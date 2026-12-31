"use client";

import React, { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { PanelShell } from "@/components/panel/PanelShell";
import { panelFetch } from "@/lib/panel/api";
import { PANEL_API } from "@/lib/panel/endpoints";
import type { AuthMePayload } from "@/lib/panel/auth";

interface TicketItem {
    id: string;
    subject: string;
    status: string;
    priority?: string;
}

export default function ClientTicketsPage() {
    const [companyId, setCompanyId] = useState("");
    const [tickets, setTickets] = useState<TicketItem[]>([]);
    const [subject, setSubject] = useState("");
    const [message, setMessage] = useState("");

    async function loadTickets(cid: string) {
        const res = await panelFetch<TicketItem[] | { items: TicketItem[] }>(
            PANEL_API.client.companyTickets(cid)
        ).catch(() => []);
        setTickets(Array.isArray(res) ? res : res.items ?? []);
    }

    useEffect(() => {
        panelFetch<AuthMePayload>(PANEL_API.auth.me)
            .then((me) => {
                const cid = me.activeContext?.companyId ?? me.companies?.[0]?.id;
                if (!cid) return;
                setCompanyId(cid);
                loadTickets(cid);
            })
            .catch(() => { });
    }, []);

    async function createTicket(e: React.FormEvent) {
        e.preventDefault();
        if (!companyId || !subject.trim() || !message.trim()) return;
        await panelFetch(PANEL_API.client.companyTickets(companyId), {
            method: "POST",
            body: JSON.stringify({ subject: subject.trim(), message: message.trim() }),
        });
        setSubject("");
        setMessage("");
        await loadTickets(companyId);
    }

    return (
        <PanelShell
            role="client"
            title="تیکت‌های پشتیبانی"
            subtitle="ثبت درخواست جدید و پیگیری وضعیت تیکت‌های شرکت"
        >
            <form onSubmit={createTicket} className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
                <h2 className="font-bold text-slate-900 flex items-center gap-2">
                    <Plus className="w-4 h-4 text-teal-600" />
                    تیکت جدید
                </h2>
                <input
                    type="text"
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="موضوع تیکت"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
                <textarea
                    rows={3}
                    required
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="شرح دقیق درخواست..."
                    className="w-full rounded-xl border border-slate-200 p-3.5 text-sm"
                />
                <button
                    type="submit"
                    className="rounded-xl bg-teal-600 text-white px-5 py-2.5 text-sm font-medium hover:bg-teal-700"
                >
                    ارسال تیکت
                </button>
            </form>

            <div className="space-y-2.5">
                {tickets.map((t) => (
                    <div
                        key={t.id}
                        className="rounded-2xl bg-white border border-slate-200 p-4 flex items-center justify-between text-sm"
                    >
                        <span className="font-semibold text-slate-900">{t.subject}</span>
                        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs">{t.status}</span>
                    </div>
                ))}
            </div>
        </PanelShell>
    );
}
