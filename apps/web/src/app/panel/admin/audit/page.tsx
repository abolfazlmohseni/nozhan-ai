"use client";

import React, { useEffect, useState } from "react";
import { PanelShell } from "@/components/panel/PanelShell";
import { ADMIN_NAV } from "@/components/panel/adminNav";
import { panelFetch } from "@/lib/panel/api";
import { PANEL_API } from "@/lib/panel/endpoints";

interface AuditLogRow {
    id: string;
    action?: string;
    actorId?: string;
    createdAt?: string;
}

export default function AdminAuditPage() {
    const [logs, setLogs] = useState<AuditLogRow[]>([]);

    useEffect(() => {
        panelFetch<AuditLogRow[] | { items: AuditLogRow[] }>(PANEL_API.admin.auditLogs)
            .then((r) => setLogs(Array.isArray(r) ? r : r.items ?? []))
            .catch(() => { });
    }, []);

    return (
        <PanelShell
            role="admin"
            title="ممیزی و امنیت"
            subtitle="گزارش رویدادهای سیستمی و بررسی درخواست‌های حساس"
            navItems={ADMIN_NAV}
        >
            <div className="rounded-2xl bg-white border border-slate-200 divide-y divide-slate-100">
                {logs.length === 0 ? (
                    <div className="p-8 text-center text-sm text-slate-400">لاگی ثبت نشده است.</div>
                ) : (
                    logs.map((row) => (
                        <div key={row.id} className="p-4 flex items-center justify-between text-sm">
                            <span className="font-mono text-xs text-slate-900">{row.action ?? row.id}</span>
                            <span className="text-xs text-slate-500">{row.createdAt ?? "—"}</span>
                        </div>
                    ))
                )}
            </div>
        </PanelShell>
    );
}
