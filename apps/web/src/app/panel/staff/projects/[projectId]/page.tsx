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

export default function StaffProjectWorkspacePage() {
    const { projectId } = useParams<{ projectId: string }>();
    const [workspace, setWorkspace] = useState<Record<string, unknown> | null>(null);

    useEffect(() => {
        if (!projectId) return;
        panelFetch<Record<string, unknown>>(PANEL_API.staff.projectWorkspace(projectId))
            .then(setWorkspace)
            .catch(() => { });
    }, [projectId]);

    return (
        <PanelShell
            role="staff"
            title={`فضای کاری پروژه ${projectId}`}
            subtitle="نمای فیلترشده بر اساس نقش (بدون افشای اطلاعات مالی حساس)"
            navItems={STAFF_NAV}
        >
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
