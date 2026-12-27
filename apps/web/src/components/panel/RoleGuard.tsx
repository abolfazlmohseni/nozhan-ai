"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { panelFetch } from "@/lib/panel/api";
import { PANEL_API } from "@/lib/panel/endpoints";
import {
    resolvePrimaryRole,
    roleBasePath,
    type AuthMePayload,
    type PanelRole,
} from "@/lib/panel/auth";

interface RoleGuardProps {
    allowedRole: PanelRole;
    children: React.ReactNode;
}

export function RoleGuard({ allowedRole, children }: RoleGuardProps) {
    const router = useRouter();
    const [authorized, setAuthorized] = useState(false);

    useEffect(() => {
        let active = true;
        panelFetch<AuthMePayload>(PANEL_API.auth.me)
            .then((me) => {
                if (!active) return;
                const primary = resolvePrimaryRole(me);
                // ادمین می‌تواند برای بررسی وضعیت به نماهای دیگر هم سر بزند، ولی پرسنل/مشتری خیر
                const ok =
                    primary === allowedRole ||
                    (primary === "admin" && allowedRole !== "admin");
                if (!ok) {
                    router.replace(roleBasePath(primary));
                    return;
                }
                setAuthorized(true);
            })
            .catch(() => {
                if (active) router.replace("/login");
            });

        return () => {
            active = false;
        };
    }, [allowedRole, router]);

    if (!authorized) {
        return (
            <div
                dir="rtl"
                className="min-h-[60vh] flex items-center justify-center text-sm text-slate-500"
            >
                در حال بررسی سطح دسترسی...
            </div>
        );
    }

    return <>{children}</>;
}
