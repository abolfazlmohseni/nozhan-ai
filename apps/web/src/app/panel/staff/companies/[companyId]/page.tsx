"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { ClipboardList } from "lucide-react";
import { PanelShell } from "@/components/panel/PanelShell";
import { panelFetch } from "@/lib/panel/api";
import { PANEL_API } from "@/lib/panel/endpoints";

const STAFF_NAV = [
    { label: "صف تسک‌های من", href: "/panel/staff", icon: ClipboardList },
];

export default function StaffCompanyWorkspacePage() {
    const { companyId } = useParams<{ companyId: string }>();
    const [workspace, setWorkspace] = useState<Record<string, unknown> | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!companyId) return;
        panelFetch<Record<string, unknown>>(PANEL_API.staff.companyWorkspace(companyId))
            .then(setWorkspace)
            .catch((err) =>
                setError(err instanceof Error ? err.message : "خطا در دریافت فضای کاری شرکت")
            );
    }, [companyId]);

    return (
        <PanelShell
            role="staff"
            title={`فضای کاری شرکت ${companyId}`}
            subtitle="نمای عملیاتی فیلترشده بر اساس نقش پرسنل"
            navItems={STAFF_NAV}
        >
            {error && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
                    {error}
                </div>
            )}
            <div className="rounded-2xl bg-white border border-slate-200 p-5">
                <pre
                    dir="ltr"
                    className="text-xs font-mono text-slate-700 overflow-x-auto leading-6"
                >
                    {JSON.stringify(workspace ?? { status: "loading" }, null, 2)}
                </pre>
            </div>
        </PanelShell>
    );
}
