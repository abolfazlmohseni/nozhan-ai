"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { CheckCircle2, GraduationCap, PackageCheck, RotateCcw } from "lucide-react";
import { PanelShell } from "@/components/panel/PanelShell";
import { panelFetch } from "@/lib/panel/api";
import { PANEL_API } from "@/lib/panel/endpoints";

interface DeliveryPayload {
    status?: string;
    notes?: string;
    items?: Array<{ id: string; title: string; url?: string }>;
}

interface AcademyAccess {
    hasAccess: boolean;
    reason?: string;
}

interface TutorialItem {
    id: string;
    title: string;
    durationSec?: number;
    videoUrl?: string;
}

export default function ClientProjectDetailPage() {
    const params = useParams<{ projectId: string }>();
    const projectId = params.projectId;

    const [delivery, setDelivery] = useState<DeliveryPayload | null>(null);
    const [academy, setAcademy] = useState<AcademyAccess | null>(null);
    const [tutorials, setTutorials] = useState<TutorialItem[]>([]);
    const [revisionNote, setRevisionNote] = useState("");
    const [feedback, setFeedback] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    async function loadProjectData() {
        setError(null);
        panelFetch<DeliveryPayload>(PANEL_API.client.projectDelivery(projectId))
            .then(setDelivery)
            .catch(() => { });

        panelFetch<AcademyAccess>(PANEL_API.client.projectAcademyStatus(projectId))
            .then((status) => {
                setAcademy(status);
                if (status.hasAccess) {
                    panelFetch<TutorialItem[] | { items: TutorialItem[] }>(
                        PANEL_API.client.projectAcademyTutorials(projectId)
                    )
                        .then((r) => setTutorials(Array.isArray(r) ? r : r.items ?? []))
                        .catch(() => { });
                }
            })
            .catch(() => { });
    }

    useEffect(() => {
        if (projectId) loadProjectData();
    }, [projectId]);

    async function acceptProject() {
        setError(null);
        try {
            await panelFetch(PANEL_API.client.projectAccept(projectId), { method: "POST" });
            setFeedback("تحویل نهایی پروژه تایید شد و دسترسی آکادمی فعال گردید.");
            await loadProjectData();
        } catch (err) {
            setError(err instanceof Error ? err.message : "تایید تحویل ناموفق بود");
        }
    }

    async function requestRevision(e: React.FormEvent) {
        e.preventDefault();
        if (!revisionNote.trim()) return;
        setError(null);
        try {
            await panelFetch(PANEL_API.client.projectRevisions(projectId), {
                method: "POST",
                body: JSON.stringify({ note: revisionNote.trim() }),
            });
            setRevisionNote("");
            setFeedback("درخواست اصلاحیه ثبت شد.");
            await loadProjectData();
        } catch (err) {
            setError(err instanceof Error ? err.message : "ثبت اصلاحیه ناموفق بود");
        }
    }

    return (
        <PanelShell
            role="client"
            title={`پروژه ${projectId}`}
            subtitle="بررسی تحویل، درخواست اصلاحیه، تایید نهایی و آموزش‌های آکادمی"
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

            <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                        <PackageCheck className="w-5 h-5 text-teal-600" />
                        <h2 className="font-bold text-slate-900">بسته تحویل پروژه</h2>
                    </div>
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium">
                        {delivery?.status ?? "در حال بررسی"}
                    </span>
                </div>

                {delivery?.notes && (
                    <p className="text-sm text-slate-600 bg-slate-50 rounded-xl p-3.5">{delivery.notes}</p>
                )}

                <div className="flex flex-wrap gap-3">
                    <button
                        type="button"
                        onClick={acceptProject}
                        className="inline-flex items-center gap-2 rounded-xl bg-teal-600 text-white px-4 py-2 text-sm font-medium hover:bg-teal-700"
                    >
                        <CheckCircle2 className="w-4 h-4" />
                        تایید نهایی تحویل
                    </button>
                </div>

                <form onSubmit={requestRevision} className="pt-2 flex flex-col sm:flex-row gap-2">
                    <input
                        type="text"
                        value={revisionNote}
                        onChange={(e) => setRevisionNote(e.target.value)}
                        placeholder="توضیح اصلاحیه مورد نیاز..."
                        className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                    />
                    <button
                        type="submit"
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-600 text-white px-4 py-2 text-sm font-medium hover:bg-amber-700"
                    >
                        <RotateCcw className="w-4 h-4" />
                        ثبت اصلاحیه
                    </button>
                </form>
            </section>

            <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
                <div className="flex items-center gap-2">
                    <GraduationCap className="w-5 h-5 text-teal-600" />
                    <h2 className="font-bold text-slate-900">آکادمی و آموزش‌های پروژه</h2>
                </div>

                {!academy?.hasAccess ? (
                    <p className="text-sm text-slate-500 bg-slate-50 rounded-xl p-4">
                        {academy?.reason ?? "پس از تایید نهایی تحویل پروژه، ویدیوهای آموزشی برای شما باز می‌شوند."}
                    </p>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {tutorials.map((tut) => (
                            <div key={tut.id} className="rounded-xl border border-slate-200 p-4 space-y-1.5">
                                <div className="font-semibold text-sm text-slate-900">{tut.title}</div>
                                {tut.videoUrl && (
                                    <a
                                        href={tut.videoUrl}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="text-xs text-teal-600 hover:underline inline-block"
                                    >
                                        مشاهده ویدیو
                                    </a>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </section>
        </PanelShell>
    );
}
