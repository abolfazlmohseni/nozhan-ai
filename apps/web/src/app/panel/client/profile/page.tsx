"use client";

import React, { useEffect, useState } from "react";
import { PanelShell } from "@/components/panel/PanelShell";
import { panelFetch } from "@/lib/panel/api";
import { PANEL_API } from "@/lib/panel/endpoints";
import type { AuthMePayload } from "@/lib/panel/auth";

export default function ClientProfilePage() {
    const [me, setMe] = useState<AuthMePayload | null>(null);
    const [newPhone, setNewPhone] = useState("");
    const [challengeId, setChallengeId] = useState<string | null>(null);
    const [otp, setOtp] = useState("");
    const [statusMsg, setStatusMsg] = useState<string | null>(null);

    useEffect(() => {
        panelFetch<AuthMePayload>(PANEL_API.auth.me).then(setMe).catch(() => { });
    }, []);

    async function requestPhoneChange(e: React.FormEvent) {
        e.preventDefault();
        const res = await panelFetch<{ challengeId?: string }>(PANEL_API.auth.phoneChangeRequest, {
            method: "POST",
            body: JSON.stringify({ newPhone: newPhone.trim() }),
        });
        if (res?.challengeId) setChallengeId(res.challengeId);
        setStatusMsg("درخواست تغییر شماره ثبت شد.");
    }

    async function confirmPhoneChange(e: React.FormEvent) {
        e.preventDefault();
        await panelFetch(PANEL_API.auth.phoneChangeConfirm, {
            method: "POST",
            body: JSON.stringify({ challengeId, code: otp.trim() }),
        });
        setChallengeId(null);
        setOtp("");
        setStatusMsg("شماره موبایل با موفقیت تایید و به‌روزرسانی شد.");
    }

    return (
        <PanelShell
            role="client"
            title="پروفایل و امنیت حساب"
            subtitle="اطلاعات تماس، نشست‌های فعال و فرآیند تغییر شماره موبایل"
        >
            {statusMsg && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800">
                    {statusMsg}
                </div>
            )}

            <div className="rounded-2xl bg-white border border-slate-200 p-5 text-sm space-y-1">
                <div className="font-bold text-slate-900">شماره فعلی: {me?.user?.phone ?? "—"}</div>
                <div className="text-slate-500">ایمیل: {me?.user?.email ?? "ثبت نشده"}</div>
            </div>

            <form onSubmit={requestPhoneChange} className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
                <h2 className="font-bold text-slate-900">درخواست تغییر شماره موبایل</h2>
                <div className="flex flex-col sm:flex-row gap-3">
                    <input
                        type="tel"
                        required
                        value={newPhone}
                        onChange={(e) => setNewPhone(e.target.value)}
                        placeholder="09xxxxxxxxx"
                        className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                    />
                    <button
                        type="submit"
                        className="rounded-xl bg-teal-600 text-white px-5 py-2.5 text-sm font-medium hover:bg-teal-700"
                    >
                        ثبت درخواست
                    </button>
                </div>
            </form>

            {challengeId && (
                <form onSubmit={confirmPhoneChange} className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
                    <h3 className="font-bold text-slate-900">تایید کد OTP تغییر شماره</h3>
                    <div className="flex flex-col sm:flex-row gap-3">
                        <input
                            type="text"
                            required
                            value={otp}
                            onChange={(e) => setOtp(e.target.value)}
                            placeholder="کد تایید"
                            className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                        />
                        <button
                            type="submit"
                            className="rounded-xl bg-slate-900 text-white px-5 py-2.5 text-sm font-medium"
                        >
                            تایید نهایی
                        </button>
                    </div>
                </form>
            )}
        </PanelShell>
    );
}
