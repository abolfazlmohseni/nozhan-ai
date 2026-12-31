"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
    Bell,
    Building2,
    CheckCheck,
    CreditCard,
    FileSignature,
    FolderKanban,
    LayoutDashboard,
    LifeBuoy,
    LogOut,
    Menu,
    Package,
    ShieldCheck,
    UserCog,
    Users,
    X,
} from "lucide-react";
import { panelFetch } from "@/lib/panel/api";
import { PANEL_API } from "@/lib/panel/endpoints";
import type { AuthMePayload, PanelRole } from "@/lib/panel/auth";

interface NavDef {
    label: string;
    href: string;
    icon: React.ComponentType<{ className?: string }>;
}

const CLIENT_NAV: NavDef[] = [
    { label: "نمای کلی", href: "/panel/client", icon: LayoutDashboard },
    { label: "قراردادها", href: "/panel/client/contracts", icon: FileSignature },
    { label: "مالی و کیف‌پول", href: "/panel/client/billing", icon: CreditCard },
    { label: "پکیج‌های اختصاصی", href: "/panel/client/packages", icon: Package },
    { label: "تیکت‌ها", href: "/panel/client/tickets", icon: LifeBuoy },
    { label: "تیم و نقش‌ها", href: "/panel/client/team", icon: Users },
    { label: "پروفایل و امنیت", href: "/panel/client/profile", icon: UserCog },
];

interface NotificationItem {
    id: string;
    title: string;
    body: string;
    isRead: boolean;
}

interface NotificationsPayload {
    unreadCount: number;
    items: NotificationItem[];
}

interface PanelShellProps {
    role: PanelRole;
    title: string;
    subtitle?: string;
    navItems?: NavDef[];
    children: React.ReactNode;
}

export function PanelShell({
    role,
    title,
    subtitle,
    navItems = CLIENT_NAV,
    children,
}: PanelShellProps) {
    const pathname = usePathname();
    const router = useRouter();

    const [me, setMe] = useState<AuthMePayload | null>(null);
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [notifOpen, setNotifOpen] = useState(false);
    const [switching, setSwitching] = useState(false);
    const [notifications, setNotifications] = useState<NotificationsPayload>({
        unreadCount: 0,
        items: [],
    });

    useEffect(() => {
        panelFetch<AuthMePayload>(PANEL_API.auth.me)
            .then(setMe)
            .catch(() => { });
        panelFetch<NotificationsPayload>(PANEL_API.notifications.mine)
            .then(setNotifications)
            .catch(() => { });
    }, []);

    const activeCompanyId = useMemo(
        () => me?.activeContext?.companyId ?? me?.companies?.[0]?.id ?? "",
        [me]
    );

    async function handleCompanySwitch(companyId: string) {
        setSwitching(true);
        try {
            await panelFetch(PANEL_API.auth.switchContext, {
                method: "POST",
                body: JSON.stringify({ companyId, projectId: null }),
            });
            const updated = await panelFetch<AuthMePayload>(PANEL_API.auth.me);
            setMe(updated);
            router.refresh();
        } finally {
            setSwitching(false);
        }
    }

    async function handleMarkAllRead() {
        await panelFetch(PANEL_API.notifications.readAll, { method: "POST" });
        setNotifications((prev) => ({
            unreadCount: 0,
            items: prev.items.map((x) => ({ ...x, isRead: true })),
        }));
    }

    async function handleLogout() {
        try {
            await panelFetch(PANEL_API.auth.logout, { method: "POST" });
        } finally {
            window.localStorage.removeItem("noujan_access_token");
            router.replace("/login");
        }
    }

    const roleBadge =
        role === "admin" ? "مدیریت سیستم" : role === "staff" ? "میز کار پرسنل" : "پرتال مشتری";

    return (
        <div dir="rtl" className="min-h-screen bg-slate-50 text-slate-900 flex">
            {sidebarOpen && (
                <div
                    className="fixed inset-0 bg-slate-900/40 z-30 lg:hidden"
                    onClick={() => setSidebarOpen(false)}
                />
            )}

            <aside
                className={`fixed inset-y-0 right-0 z-40 w-72 bg-white border-l border-slate-200 flex flex-col transition-transform lg:static lg:translate-x-0 ${sidebarOpen ? "translate-x-0" : "translate-x-full"
                    }`}
            >
                <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-teal-600 text-white flex items-center justify-center">
                            <ShieldCheck className="w-4 h-4" />
                        </div>
                        <div>
                            <div className="text-sm font-bold leading-none">نوژان تک OS</div>
                            <div className="text-[11px] text-slate-500 mt-1">{roleBadge}</div>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => setSidebarOpen(false)}
                        className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                        aria-label="بستن منو"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {role === "client" && me?.companies && me.companies.length > 0 && (
                    <div className="p-4 border-b border-slate-100">
                        <label className="flex items-center gap-1.5 text-xs font-medium text-slate-500 mb-2">
                            <Building2 className="w-3.5 h-3.5" />
                            شرکت / حساب فعال
                        </label>
                        <select
                            disabled={switching}
                            value={activeCompanyId}
                            onChange={(e) => handleCompanySwitch(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-600"
                        >
                            {me.companies.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.name}
                                </option>
                            ))}
                        </select>
                    </div>
                )}

                <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
                    {navItems.map((item) => {
                        const Icon = item.icon;
                        const isActive =
                            item.href === `/panel/${role}`
                                ? pathname === item.href
                                : pathname.startsWith(item.href);

                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                onClick={() => setSidebarOpen(false)}
                                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${isActive
                                        ? "bg-teal-600 text-white shadow-sm"
                                        : "text-slate-700 hover:bg-slate-100"
                                    }`}
                            >
                                <Icon className="w-4 h-4 shrink-0" />
                                <span>{item.label}</span>
                            </Link>
                        );
                    })}
                </nav>

                <div className="p-3 border-t border-slate-200 space-y-1.5">
                    {me?.activeContext?.projectId && role === "client" && (
                        <Link
                            href={`/panel/client/projects/${me.activeContext.projectId}`}
                            className="flex items-center gap-2 rounded-xl bg-slate-100 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-200"
                        >
                            <FolderKanban className="w-4 h-4 text-teal-600" />
                            <span>پروژه فعال</span>
                        </Link>
                    )}
                    <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-medium text-rose-600 hover:bg-rose-50"
                    >
                        <LogOut className="w-4 h-4" />
                        خروج
                    </button>
                </div>
            </aside>

            <div className="flex-1 min-w-0 flex flex-col">
                <header className="h-16 bg-white border-b border-slate-200 px-4 lg:px-8 flex items-center justify-between sticky top-0 z-20">
                    <div className="flex items-center gap-3 min-w-0">
                        <button
                            type="button"
                            onClick={() => setSidebarOpen(true)}
                            className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-700"
                            aria-label="باز کردن منو"
                        >
                            <Menu className="w-5 h-5" />
                        </button>
                        <div className="min-w-0">
                            <h1 className="text-base lg:text-lg font-bold text-slate-900 truncate">
                                {title}
                            </h1>
                            {subtitle && (
                                <p className="text-xs text-slate-500 truncate">{subtitle}</p>
                            )}
                        </div>
                    </div>

                    <div className="relative flex items-center gap-3">
                        {me?.user?.phone && (
                            <span className="hidden sm:inline-block text-xs text-slate-500 bg-slate-100 px-3 py-1.5 rounded-xl">
                                {me.user.phone}
                            </span>
                        )}
                        <button
                            type="button"
                            onClick={() => setNotifOpen((prev) => !prev)}
                            className="relative p-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50"
                            aria-label="اعلان‌ها"
                        >
                            <Bell className="w-5 h-5" />
                            {notifications.unreadCount > 0 && (
                                <span className="absolute -top-1 -left-1 min-w-5 h-5 px-1 rounded-full bg-teal-600 text-white text-[11px] flex items-center justify-center">
                                    {notifications.unreadCount}
                                </span>
                            )}
                        </button>

                        {notifOpen && (
                            <div className="absolute left-0 top-13 w-80 rounded-2xl bg-white border border-slate-200 shadow-xl p-3 z-50">
                                <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
                                    <span className="text-sm font-semibold">اعلان‌ها</span>
                                    <button
                                        type="button"
                                        onClick={handleMarkAllRead}
                                        className="flex items-center gap-1 text-xs text-teal-600 hover:underline"
                                    >
                                        <CheckCheck className="w-3.5 h-3.5" />
                                        خواندن همه
                                    </button>
                                </div>
                                <div className="max-h-72 overflow-y-auto space-y-2">
                                    {notifications.items.length === 0 ? (
                                        <p className="text-xs text-slate-400 py-6 text-center">
                                            اعلانی وجود ندارد.
                                        </p>
                                    ) : (
                                        notifications.items.map((n) => (
                                            <div
                                                key={n.id}
                                                className={`rounded-xl p-2.5 text-xs ${n.isRead
                                                        ? "bg-slate-50 text-slate-600"
                                                        : "bg-teal-50/70 text-slate-900"
                                                    }`}
                                            >
                                                <div className="font-semibold">{n.title}</div>
                                                <p className="mt-0.5 text-slate-600">{n.body}</p>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                </header>

                <main className="flex-1 p-4 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
                    {children}
                </main>
            </div>
        </div>
    );
}
