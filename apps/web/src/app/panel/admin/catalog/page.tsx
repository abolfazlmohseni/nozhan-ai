"use client";

import React, { useEffect, useState } from "react";
import { PanelShell } from "@/components/panel/PanelShell";
import { ADMIN_NAV } from "@/components/panel/adminNav";
import { panelFetch } from "@/lib/panel/api";
import { PANEL_API } from "@/lib/panel/endpoints";

interface ServiceRow {
    id: string;
    title?: string;
    name?: string;
    isActive?: boolean;
}

interface CapabilityRow {
    id: string;
    code?: string;
    name?: string;
}

export default function AdminCatalogPage() {
    const [services, setServices] = useState<ServiceRow[]>([]);
    const [capabilities, setCapabilities] = useState<CapabilityRow[]>([]);

    useEffect(() => {
        panelFetch<ServiceRow[] | { items: ServiceRow[] }>(PANEL_API.admin.services)
            .then((r) => setServices(Array.isArray(r) ? r : r.items ?? []))
            .catch(() => { });

        panelFetch<CapabilityRow[] | { items: CapabilityRow[] }>(
            PANEL_API.admin.academyCapabilities
        )
            .then((r) => setCapabilities(Array.isArray(r) ? r : r.items ?? []))
            .catch(() => { });
    }, []);

    return (
        <PanelShell
            role="admin"
            title="کاتالوگ و آکادمی"
            subtitle="خدمات، پلن‌ها و قابلیت‌های آموزشی متصل به پروژه‌ها"
            navItems={ADMIN_NAV}
        >
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
                    <h2 className="font-bold text-slate-900">خدمات ({services.length})</h2>
                    <div className="divide-y divide-slate-100">
                        {services.length === 0 ? (
                            <p className="text-sm text-slate-400 py-6 text-center">خدمتی ثبت نشده است.</p>
                        ) : (
                            services.map((s) => (
                                <div key={s.id} className="py-2.5 flex items-center justify-between text-sm">
                                    <span>{s.title ?? s.name ?? s.id}</span>
                                    <span className="text-xs text-slate-500">
                                        {s.isActive === false ? "غیرفعال" : "فعال"}
                                    </span>
                                </div>
                            ))
                        )}
                    </div>
                </section>

                <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
                    <h2 className="font-bold text-slate-900">قابلیت‌های آکادمی ({capabilities.length})</h2>
                    <div className="divide-y divide-slate-100">
                        {capabilities.length === 0 ? (
                            <p className="text-sm text-slate-400 py-6 text-center">قابلیتی ثبت نشده است.</p>
                        ) : (
                            capabilities.map((c) => (
                                <div key={c.id} className="py-2.5 flex items-center justify-between text-sm">
                                    <span>{c.name ?? c.id}</span>
                                    <span className="font-mono text-xs text-slate-500">{c.code ?? "—"}</span>
                                </div>
                            ))
                        )}
                    </div>
                </section>
            </div>
        </PanelShell>
    );
}
