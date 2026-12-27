"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Activity, AlertTriangle, ArrowLeft, Play } from "lucide-react";
import { PanelShell } from "@/components/panel/PanelShell";
import { ADMIN_NAV } from "@/components/panel/adminNav";
import { panelFetch } from "@/lib/panel/api";
import { PANEL_API } from "@/lib/panel/endpoints";

interface JobRow {
    key: string;
    lastRunAt?: string | null;
    lastStatus?: string | null;
}

interface MissingVideoItem {
    id?: string;
    capabilityCode?: string;
    capabilityName?: string;
    scope?: string;
}

const JOB_KEYS: Array<"client-reminders" | "subscription-overdue" | "audit-archive"> = [
    "client-reminders",
    "subscription-overdue",
    "audit-archive",
];

export default function AdminOverviewPage() {
    const [jobs, setJobs] = useState<JobRow[]>([]);
    const [missingVideos, setMissingVideos] = useState<MissingVideoItem[]>([]);
    const [runningJob, setRunningJob] = useState<string | null>(null);
    const [message, setMessage] = useState<string | null>(null);

    async function loadOverview() {
        panelFetch<JobRow[] | { jobs: JobRow[] }>(PANEL_API.admin.jobsStatus)
            .then((r) => setJobs(Array.isArray(r) ? r : r.jobs ?? []))
            .catch(() => { });

        panelFetch<MissingVideoItem[] | { items: MissingVideoItem[] }>(
            PANEL_API.admin.academyMissingVideos
        )
            .then((r) => setMissingVideos(Array.isArray(r) ? r : r.items ?? []))
            .catch(() => { });
    }

    useEffect(() => {
        loadOverview();
    }, []);

    async function runJob(key: "client-reminders" | "subscription-overdue" | "audit-archive") {
        setRunningJob(key);
        setMessage(null);
        try {
            await panelFetch(PANEL_API.admin.jobRun(key), { method: "POST" });
            setMessage(`Job «${key}» با موفقیت اجرا شد.`);
            await loadOverview();
        } finally {
            setRunningJob(null);
        }
    }

    return (
        <PanelShell
            role="admin"
            title="مرکز مدیریت نوژان تک OS"
            subtitle="کنترل Jobهای زمان‌بندی‌شده، هشدارهای آکادمی و دسترسی سریع به ماژول‌ها"
            navItems={ADMIN_NAV}
        >
            {message && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800">
                    {message}
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
                    <h2 className="font-bold text-slate-900 flex items-center gap-2">
                        <Activity className="w-5 h-5 text-teal-600" />
                        زمان‌بندهای پس‌زمینه
                    </h2>

                    <div className="space-y-2.5">
                        {JOB_KEYS.map((jobKey) => {
                            const row = jobs.find((j) => j.key === jobKey);
                            return (
                                <div
                                    key={jobKey}
                                    className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 text-sm"
                                >
                                    <div>
                                        <div className="font-semibold text-slate-900">{jobKey}</div>
                                        <div className="text-xs text-slate-500">
                                            وضعیت: {row?.lastStatus ?? "نامشخص"}
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        disabled={runningJob === jobKey}
                                        onClick={() => runJob(jobKey)}
                                        className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 text-white px-3 py-1.5 text-xs font-medium hover:bg-teal-700 disabled:opacity-50"
                                    >
                                        <Play className="w-3.5 h-3.5" />
                                        اجرا
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                </section>

                <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
                    <div className="flex items-center justify-between">
                        <h2 className="font-bold text-slate-900 flex items-center gap-2">
                            <AlertTriangle className="w-5 h-5 text-amber-600" />
                            قابلیت‌های فاقد ویدیو ({missingVideos.length})
                        </h2>
                        <Link
                            href="/panel/admin/catalog"
                            className="inline-flex items-center gap-1 text-xs text-teal-600 hover:underline"
                        >
                            <span>مدیریت آکادمی</span>
                            <ArrowLeft className="w-3.5 h-3.5" />
                        </Link>
                    </div>

                    <div className="space-y-2 max-h-80 overflow-y-auto">
                        {missingVideos.length === 0 ? (
                            <p className="text-sm text-slate-500 py-6 text-center">
                                مورد ناقصی گزارش نشده است.
                            </p>
                        ) : (
                            missingVideos.map((item, idx) => (
                                <div
                                    key={item.id ?? idx}
                                    className="rounded-xl bg-amber-50/70 border border-amber-200/70 px-4 py-2.5 text-sm"
                                >
                                    <div className="font-semibold text-amber-950">
                                        {item.capabilityName ?? item.capabilityCode ?? "قابلیت"}
                                    </div>
                                    {item.scope && (
                                        <div className="text-xs text-amber-800 mt-0.5">{item.scope}</div>
                                    )}
                                </div>
                            ))
                        )}
                    </div>
                </section>
            </div>
        </PanelShell>
    );
}
