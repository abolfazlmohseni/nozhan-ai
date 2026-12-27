"use client";

import React, { useEffect, useState } from "react";
import { PanelShell } from "@/components/panel/PanelShell";
import { panelFetch } from "@/lib/panel/api";
import { PANEL_API } from "@/lib/panel/endpoints";
import type { AuthMePayload } from "@/lib/panel/auth";

interface MemberRow {
    id: string;
    userId?: string;
    phone?: string;
    fullName?: string;
    roleName?: string;
}

export default function ClientTeamPage() {
    const [members, setMembers] = useState<MemberRow[]>([]);

    useEffect(() => {
        panelFetch<AuthMePayload>(PANEL_API.auth.me)
            .then((me) => {
                const cid = me.activeContext?.companyId ?? me.companies?.[0]?.id;
                if (!cid) return;
                panelFetch<MemberRow[] | { items: MemberRow[] }>(PANEL_API.client.companyMembers(cid))
                    .then((r) => setMembers(Array.isArray(r) ? r : r.items ?? []))
                    .catch(() => { });
            })
            .catch(() => { });
    }, []);

    return (
        <PanelShell
            role="client"
            title="اعضای شرکت و نقش‌ها"
            subtitle="مدیریت همکاران و سطوح دسترسی داخل شرکت"
        >
            <div className="rounded-2xl bg-white border border-slate-200 divide-y divide-slate-100">
                {members.length === 0 ? (
                    <div className="p-8 text-center text-sm text-slate-400">عضوی ثبت نشده است.</div>
                ) : (
                    members.map((m) => (
                        <div key={m.id} className="p-4 flex items-center justify-between text-sm">
                            <div>
                                <div className="font-semibold text-slate-900">{m.fullName ?? m.phone ?? m.id}</div>
                                {m.phone && <div className="text-xs text-slate-500">{m.phone}</div>}
                            </div>
                            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs">{m.roleName ?? "عضو"}</span>
                        </div>
                    ))
                )}
            </div>
        </PanelShell>
    );
}
