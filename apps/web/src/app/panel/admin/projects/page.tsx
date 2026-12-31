"use client";

import React, { useEffect, useState } from "react";
import { ClipboardCheck, Save } from "lucide-react";
import { PanelShell } from "@/components/panel/PanelShell";
import { ADMIN_NAV } from "@/components/panel/adminNav";
import { panelFetch } from "@/lib/panel/api";
import { PANEL_API } from "@/lib/panel/endpoints";

interface RevisionRow {
    id: string;
    projectId?: string;
    note?: string;
    status: string;
}

export default function AdminProjectsPage() {
    const [revisions, setRevisions] = useState<RevisionRow[]>([]);
    const [deliverySettingsJson, setDeliverySettingsJson] = useState("{}");
    const [feedback, setFeedback] = useState<string | null>(null);

    async function loadData() {
        panelFetch<RevisionRow[] | { items: RevisionRow[] }>(PANEL_API.admin.revisions)
            .then((r) => setRevisions(Array.isArray(r) ? r : r.items ?? []))
            .catch(() => { });

        panelFetch<Record<string, unknown>>(PANEL_API.admin.deliverySettings)
            .then((s) => setDeliverySettingsJson(JSON.stringify(s ?? {}, null, 2)))
            .catch(() => { });
    }

    useEffect(() => {
        loadData();
    }, []);

    async function reviewRevision(id: string, status: "APPROVED" | "REJECTED") {
        await panelFetch(`${PANEL_API.admin.revisions}/${id}/review`, {
            method: "POST",
            body: JSON.stringify({ status }),
        });
        setFeedback(`اصلاحیه ${id} به وضعیت ${status} تغییر کرد.`);
        await loadData();
    }

    async function saveDeliverySettings(e: React.FormEvent) {
        e.preventDefault();
        const parsed = JSON.parse(deliverySettingsJson);
        await panelFetch(PANEL_API.admin.deliverySettings, {
            method: "PUT",
            body: JSON.stringify(parsed),
        });
        setFeedback("تنظیمات تحویل پروژه ذخیره شد.");
    }

    return (
        <PanelShell
            role="admin"
            title="تحویل و اصلاحات پروژه‌ها"
            subtitle="بررسی درخواست‌های اصلاحیه مشتری و تنظیمات تحویل"
            navItems={ADMIN_NAV}
        >
            {feedback && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800">
                    {feedback}
                </div>
            )}

            <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
                <h2 className="font-bold text-slate-900 flex items-center gap-2">
                    <ClipboardCheck className="w-4 h-4 text-teal-600" />
                    اصلاحیه‌های ثبت‌شده
                </h2>
                <div className="divide-y divide-slate-100">
                    {revisions.length === 0 ? (
                        <p className="text-sm text-slate-400 py-6 text-center">اصلاحیه‌ای ثبت نشده است.</p>
                    ) : (
                        revisions.map((rev) => (
                            <div
                                key={rev.id}
                                className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm"
                            >
                                <div>
                                    <div className="font-semibold text-slate-900">{rev.note ?? rev.id}</div>
                                    <div className="text-xs text-slate-500">
                                        پروژه: {rev.projectId ?? "—"} | وضعیت: {rev.status}
                                    </div>
                                </div>
                                <div className="flex gap-2">
                                    <button
                                        type="button"
                                        onClick={() => reviewRevision(rev.id, "APPROVED")}
                                        className="rounded-xl bg-emerald-600 text-white px-3 py-1.5 text-xs font-medium"
                                    >
                                        تایید
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => reviewRevision(rev.id, "REJECTED")}
                                        className="rounded-xl bg-rose-600 text-white px-3 py-1.5 text-xs font-medium"
                                    >
                                        رد
                                    </button>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </section>

            <form
                onSubmit={saveDeliverySettings}
                className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3"
            >
                <h3 className="font-bold text-slate-900">تنظیمات تحویل (JSON)</h3>
                <textarea
                    rows={6}
                    dir="ltr"
                    value={deliverySettingsJson}
                    onChange={(e) => setDeliverySettingsJson(e.target.value)}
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
