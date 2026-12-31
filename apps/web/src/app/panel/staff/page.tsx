"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ClipboardList, Lock, Play, Send } from "lucide-react";
import { PanelShell } from "@/components/panel/PanelShell";
import { panelFetch } from "@/lib/panel/api";
import { PANEL_API } from "@/lib/panel/endpoints";

interface StaffTask {
    id: string;
    title: string;
    description?: string | null;
    sequenceOrder?: number;
    status: string;
    isLocked?: boolean;
    projectId?: string;
}

const STAFF_NAV = [
    { label: "صف تسک‌های من", href: "/panel/staff", icon: ClipboardList },
];

export default function StaffQueuePage() {
    const [tasks, setTasks] = useState<StaffTask[]>([]);
    const [reports, setReports] = useState<Record<string, string>>({});
    const [busyId, setBusyId] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    async function loadTasks() {
        setError(null);
        try {
            const res = await panelFetch<StaffTask[] | { items: StaffTask[] }>(PANEL_API.staff.myTasks);
            setTasks(Array.isArray(res) ? res : res.items ?? []);
        } catch (err) {
            setError(err instanceof Error ? err.message : "خطا در دریافت تسک‌ها");
        }
    }

    useEffect(() => {
        loadTasks();
    }, []);

    async function startTask(taskId: string) {
        setBusyId(taskId);
        setError(null);
        try {
            await panelFetch(PANEL_API.staff.startTask(taskId), { method: "POST" });
            await loadTasks();
        } catch (err) {
            setError(err instanceof Error ? err.message : "شروع تسک امکان‌پذیر نیست");
        } finally {
            setBusyId(null);
        }
    }

    async function submitTask(taskId: string) {
        const note = (reports[taskId] ?? "").trim();
        if (!note) {
            setError("گزارش تحویل تسک را وارد کنید.");
            return;
        }
        setBusyId(taskId);
        setError(null);
        try {
            await panelFetch(PANEL_API.staff.submitTask(taskId), {
                method: "POST",
                body: JSON.stringify({ note }),
            });
            await loadTasks();
        } catch (err) {
            setError(err instanceof Error ? err.message : "ارسال گزارش ناموفق بود");
        } finally {
            setBusyId(null);
        }
    }

    return (
        <PanelShell
            role="staff"
            title="میز کار پرسنل"
            subtitle="اجرای ترتیبی تسک‌ها با احترام به قفل مرحله قبلی و اصلاحیه‌ها"
            navItems={STAFF_NAV}
        >
            {error && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
                    {error}
                </div>
            )}

            <div className="space-y-3">
                {tasks.map((task) => (
                    <div key={task.id} className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                                {task.isLocked && <Lock className="w-4 h-4 text-amber-600" />}
                                <h2 className="font-bold text-slate-900">
                                    {task.sequenceOrder ? `#${task.sequenceOrder} — ` : ""}
                                    {task.title}
                                </h2>
                            </div>
                            <div className="flex items-center gap-2">
                                {task.projectId && (
                                    <Link
                                        href={`/panel/staff/projects/${task.projectId}`}
                                        className="rounded-xl border border-slate-200 px-3 py-1 text-xs text-slate-700 hover:bg-slate-50"
                                    >
                                        فضای پروژه
                                    </Link>
                                )}
                                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium">
                                    {task.status}
                                </span>
                            </div>
                        </div>

                        {task.description && <p className="text-sm text-slate-600">{task.description}</p>}

                        {task.status === "QUEUED" && !task.isLocked && (
                            <button
                                type="button"
                                disabled={busyId === task.id}
                                onClick={() => startTask(task.id)}
                                className="inline-flex items-center gap-2 rounded-xl bg-teal-600 text-white px-4 py-2 text-sm font-medium hover:bg-teal-700 disabled:opacity-50"
                            >
                                <Play className="w-4 h-4" />
                                شروع تسک
                            </button>
                        )}

                        {task.status === "IN_PROGRESS" && (
                            <div className="flex flex-col sm:flex-row gap-2">
                                <input
                                    type="text"
                                    value={reports[task.id] ?? ""}
                                    onChange={(e) => setReports((p) => ({ ...p, [task.id]: e.target.value }))}
                                    placeholder="گزارش انجام تسک..."
                                    className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                                />
                                <button
                                    type="button"
                                    disabled={busyId === task.id}
                                    onClick={() => submitTask(task.id)}
                                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 text-white px-4 py-2 text-sm font-medium hover:bg-slate-800 disabled:opacity-50"
                                >
                                    <Send className="w-4 h-4" />
                                    ارسال گزارش
                                </button>
                            </div>
                        )}
                    </div>
                ))}
            </div>
        </PanelShell>
    );
}
