"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { panelFetch } from "@/lib/panel/api";
import { PANEL_API } from "@/lib/panel/endpoints";
import { resolvePrimaryRole, roleBasePath, type AuthMePayload } from "@/lib/panel/auth";

export default function PanelEntryPage() {
    const router = useRouter();

    useEffect(() => {
        panelFetch<AuthMePayload>(PANEL_API.auth.me)
            .then((me) => {
                router.replace(roleBasePath(resolvePrimaryRole(me)));
            })
            .catch(() => {
                router.replace("/login");
            });
    }, [router]);

    return (
        <div dir="rtl" className="min-h-screen flex items-center justify-center text-sm text-slate-500">
            در حال انتقال به داشبورد نقش شما...
        </div>
    );
}
