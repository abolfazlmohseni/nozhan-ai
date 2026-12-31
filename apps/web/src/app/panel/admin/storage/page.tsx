"use client";

import React, { useEffect, useState } from "react";
import { PanelShell } from "@/components/panel/PanelShell";
import { ADMIN_NAV } from "@/components/panel/adminNav";
import { panelFetch } from "@/lib/panel/api";
import { PANEL_API } from "@/lib/panel/endpoints";

interface StorageBackend {
    id: string;
    name?: string;
    driver?: string;
    isDefault?: boolean;
}

export default function AdminStoragePage() {
    const [backends, setBackends] = useState<StorageBackend[]>([]);
    const [testResult, setTestResult] = useState<string | null>(null);

    useEffect(() => {
        panelFetch<StorageBackend[] | { items: StorageBackend[] }>(
            PANEL_API.admin.storageBackends
        )
            .then((r) => setBackends(Array.isArray(r) ? r : r.items ?? []))
            .catch(() => { });
    }, []);

    async function testBackend(id: string) {
        const res = await panelFetch<{ ok?: boolean; message?: string }>(
            `${PANEL_API.admin.storageBackends}/${id}/test`,
            { method: "POST" }
        );
        setTestResult(res?.message ?? (res?.ok ? "اتصال موفق بود." : "تست انجام شد."));
    }

    return (
        <PanelShell
            role="admin"
            title="ذخیره‌سازی و فایل‌ها"
            subtitle="بک‌اندهای ذخیره‌سازی، تست اتصال و دارایی‌ها"
            navItems={ADMIN_NAV}
        >
            {testResult && (
                <div className="rounded-xl bg-teal-50 border border-teal-200 px-4 py-3 text-sm text-teal-900">
                    {testResult}
                </div>
            )}
            <div className="space-y-3">
                {backends.map((b) => (
                    <div
                        key={b.id}
                        className="rounded-2xl bg-white border border-slate-200 p-4 flex items-center justify-between text-sm"
                    >
                        <div>
                            <div className="font-bold text-slate-900">{b.name ?? b.id}</div>
                            <div className="text-xs text-slate-500">{b.driver ?? "storage"}</div>
                        </div>
                        <button
                            type="button"
                            onClick={() => testBackend(b.id)}
                            className="rounded-xl bg-slate-900 text-white px-3.5 py-1.5 text-xs font-medium"
                        >
                            تست اتصال
                        </button>
                    </div>
                ))}
            </div>
        </PanelShell>
    );
}
