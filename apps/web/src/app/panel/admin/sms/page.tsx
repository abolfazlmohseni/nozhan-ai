"use client";

import React, { useEffect, useState } from "react";
import { PanelShell } from "@/components/panel/PanelShell";
import { ADMIN_NAV } from "@/components/panel/adminNav";
import { panelFetch } from "@/lib/panel/api";
import { PANEL_API } from "@/lib/panel/endpoints";

interface SmsLogRow {
    id: string;
    recipient?: string;
    eventKey?: string;
    status?: string;
    createdAt?: string;
}

export default function AdminSmsPage() {
    const [logs, setLogs] = useState<SmsLogRow[]>([]);
    const [sendersCount, setSendersCount] = useState<number>(0);
    const [patternsCount, setPatternsCount] = useState<number>(0);

    useEffect(() => {
        panelFetch<unknown[] | { items: unknown[] }>(PANEL_API.admin.smsSenders)
            .then((r) => setSendersCount((Array.isArray(r) ? r : r.items ?? []).length))
            .catch(() => { });

        panelFetch<unknown[] | { items: unknown[] }>(PANEL_API.admin.smsPatterns)
            .then((r) => setPatternsCount((Array.isArray(r) ? r : r.items ?? []).length))
            .catch(() => { });

        panelFetch<SmsLogRow[] | { items: SmsLogRow[] }>(PANEL_API.admin.smsLogs)
            .then((r) => setLogs(Array.isArray(r) ? r : r.items ?? []))
            .catch(() => { });
    }, []);

    return (
        <PanelShell
            role="admin"
            title="پیامک و رویدادها"
            subtitle="خطوط ارسال، الگوها و گزارش ارسال پیامک‌های سیستمی"
            navItems={ADMIN_NAV}
        >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-2xl bg-white border border-slate-200 p-5">
                    <div className="text-xs text-slate-500">خطوط ارسال فعال</div>
                    <div className="mt-2 text-xl font-bold text-slate-900">{sendersCount}</div>
                </div>
                <div className="rounded-2xl bg-white border border-slate-200 p-5">
                    <div className="text-xs text-slate-500">الگوهای پیامک</div>
                    <div className="mt-2 text-xl font-bold text-slate-900">{patternsCount}</div>
                </div>
                <div className="rounded-2xl bg-white border border-slate-200 p-5">
                    <div className="text-xs text-slate-500">لاگ‌های ثبت‌شده</div>
                    <div className="mt-2 text-xl font-bold text-slate-900">{logs.length}</div>
                </div>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200 divide-y divide-slate-100">
                {logs.length === 0 ? (
                    <div className="p-8 text-center text-sm text-slate-400">لاگ پیامکی ثبت نشده است.</div>
                ) : (
                    logs.map((row) => (
                        <div
                            key={row.id}
                            className="p-4 flex flex-wrap items-center justify-between gap-3 text-sm"
                        >
                            <div>
                                <div className="font-semibold text-slate-900">{row.recipient ?? row.id}</div>
                                <div className="text-xs text-slate-500">{row.eventKey ?? "—"}</div>
                            </div>
                            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs">
                                {row.status ?? "—"}
                            </span>
                        </div>
                    ))
                )}
            </div>
        </PanelShell>
    );
}
