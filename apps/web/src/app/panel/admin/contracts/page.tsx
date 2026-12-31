"use client";

import React, { useEffect, useState } from "react";
import { FileSignature, Save } from "lucide-react";
import { PanelShell } from "@/components/panel/PanelShell";
import { ADMIN_NAV } from "@/components/panel/adminNav";
import { panelFetch } from "@/lib/panel/api";
import { PANEL_API } from "@/lib/panel/endpoints";

interface ContractRow {
    id: string;
    contractNumber?: string;
    title?: string;
    status: string;
}

export default function AdminContractsPage() {
    const [contracts, setContracts] = useState<ContractRow[]>([]);
    const [settingsJson, setSettingsJson] = useState("{}");
    const [feedback, setFeedback] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    async function loadContracts() {
        setError(null);
        panelFetch<ContractRow[] | { items: ContractRow[] }>(PANEL_API.admin.contracts)
            .then((r) => setContracts(Array.isArray(r) ? r : r.items ?? []))
            .catch(() => { });

        panelFetch<Record<string, unknown>>(PANEL_API.admin.contractSettings)
            .then((s) => setSettingsJson(JSON.stringify(s ?? {}, null, 2)))
            .catch(() => { });
    }

    useEffect(() => {
        loadContracts();
    }, []);

    async function voidContract(id: string) {
        setError(null);
        setFeedback(null);
        try {
            await panelFetch(`${PANEL_API.admin.contracts}/${id}/void`, {
                method: "POST",
                body: JSON.stringify({}),
            });
            setFeedback(`قرارداد ${id} باطل شد.`);
            await loadContracts();
        } catch (err) {
            setError(err instanceof Error ? err.message : "ابطال قرارداد ناموفق بود");
        }
    }

    async function saveSettings(e: React.FormEvent) {
        e.preventDefault();
        setError(null);
        setFeedback(null);
        try {
            const parsed = JSON.parse(settingsJson);
            await panelFetch(PANEL_API.admin.contractSettings, {
                method: "PUT",
                body: JSON.stringify(parsed),
            });
            setFeedback("تنظیمات فروشنده و مالیات قرارداد ذخیره شد.");
        } catch (err) {
            setError(err instanceof Error ? err.message : "JSON نامعتبر یا خطا در ذخیره تنظیمات");
        }
    }

    return (
        <PanelShell
            role="admin"
            title="مدیریت قراردادها و قالب‌ها"
            subtitle="لیست قراردادها، ابطال، و تنظیمات مالیات/فروشنده"
            navItems={ADMIN_NAV}
        >
            {feedback && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800">
                    {feedback}
                </div>
            )}
            {error && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
                    {error}
                </div>
            )}

            <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
                <h2 className="font-bold text-slate-900 flex items-center gap-2">
                    <FileSignature className="w-4 h-4 text-teal-600" />
                    قراردادهای ثبت‌شده
                </h2>
                <div className="divide-y divide-slate-100">
                    {contracts.length === 0 ? (
                        <p className="text-sm text-slate-400 py-6 text-center">قراردادی ثبت نشده است.</p>
                    ) : (
                        contracts.map((c) => (
                            <div
                                key={c.id}
                                className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm"
                            >
                                <div>
                                    <div className="font-semibold text-slate-900">
                                        {c.title ?? c.contractNumber ?? c.id}
                                    </div>
                                    <div className="text-xs text-slate-500">وضعیت: {c.status}</div>
                                </div>
                                {c.status !== "VOID" && (
                                    <button
                                        type="button"
                                        onClick={() => voidContract(c.id)}
                                        className="rounded-xl border border-rose-200 text-rose-700 px-3 py-1.5 text-xs hover:bg-rose-50"
                                    >
                                        ابطال قرارداد
                                    </button>
                                )}
                            </div>
                        ))
                    )}
                </div>
            </section>

            <form
                onSubmit={saveSettings}
                className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3"
            >
                <h3 className="font-bold text-slate-900">تنظیمات فروشنده و مالیات (JSON)</h3>
                <textarea
                    rows={8}
                    dir="ltr"
                    value={settingsJson}
                    onChange={(e) => setSettingsJson(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 p-3 font-mono text-xs"
                />
                <button
                    type="submit"
                    className="inline-flex items-center gap-2 rounded-xl bg-slate-900 text-white px-4 py-2 text-sm font-medium hover:bg-slate-800"
                >
                    <Save className="w-4 h-4" />
                    ذخیره تنظیمات
                </button>
            </form>
        </PanelShell>
    );
}
