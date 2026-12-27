"use client";

import React, { useEffect, useState } from "react";
import { Package } from "lucide-react";
import { PanelShell } from "@/components/panel/PanelShell";
import { panelFetch } from "@/lib/panel/api";
import { PANEL_API } from "@/lib/panel/endpoints";

interface CustomPackageRow {
    id: string;
    title?: string;
    status: string;
    totalPrice?: number | string;
}

export default function ClientPackagesPage() {
    const [packages, setPackages] = useState<CustomPackageRow[]>([]);

    useEffect(() => {
        panelFetch<CustomPackageRow[] | { items: CustomPackageRow[] }>(PANEL_API.client.myCustomPackages)
            .then((res) => setPackages(Array.isArray(res) ? res : res.items ?? []))
            .catch(() => { });
    }, []);

    return (
        <PanelShell
            role="client"
            title="پکیج‌های اختصاصی من"
            subtitle="پکیج‌های سفارشی تعریف‌شده برای حساب شما"
        >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {packages.length === 0 ? (
                    <div className="col-span-full rounded-2xl bg-white border border-slate-200 p-8 text-center text-sm text-slate-400">
                        پکیج اختصاصی فعالی ثبت نشده است.
                    </div>
                ) : (
                    packages.map((pkg) => (
                        <div
                            key={pkg.id}
                            className="rounded-2xl bg-white border border-slate-200 p-5 flex items-start justify-between gap-3"
                        >
                            <div className="flex items-start gap-3">
                                <Package className="w-5 h-5 text-teal-600 mt-0.5" />
                                <div>
                                    <div className="font-bold text-slate-900">{pkg.title ?? pkg.id}</div>
                                    <div className="text-xs text-slate-500 mt-1">وضعیت: {pkg.status}</div>
                                </div>
                            </div>
                            {pkg.totalPrice !== undefined && (
                                <div className="text-sm font-semibold text-slate-800">
                                    {new Intl.NumberFormat("fa-IR").format(Number(pkg.totalPrice) || 0)} ریال
                                </div>
                            )}
                        </div>
                    ))
                )}
            </div>
        </PanelShell>
    );
}
