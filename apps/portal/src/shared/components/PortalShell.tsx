import { useState, type ReactNode } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
    Bell,
    Briefcase,
    Building2,
    ClipboardCheck,
    CreditCard,
    FileCode2,
    FileSignature,
    FolderKanban,
    GraduationCap,
    HardDrive,
    Headphones,
    LayoutDashboard,
    LogOut,
    Menu,
    MessageSquareText,
    Moon,
    PackagePlus,
    ShieldCheck,
    Sparkles,
    Sun,
    Truck,
    UserCheck,
    Users,
    X,
} from "lucide-react";
import { env } from "../config/env";
import { useAuth, type PortalRole } from "../auth/authContext";
import { roleHomePath } from "../auth/guards";
import { useTheme } from "../theme/ThemeProvider";
import { NotificationsDrawer } from "../../features/notifications/NotificationsDrawer";
import { cn } from "./UiPrimitives";

interface NavItem {
    to: string;
    label: string;
    icon: ReactNode;
    end?: boolean;
}

const CLIENT_NAV: NavItem[] = [
    { to: "/client", label: "نمای کلی", icon: <LayoutDashboard className="h-4 w-4" />, end: true },
    { to: "/client/projects", label: "پروژه‌ها و فضاهای کار", icon: <FolderKanban className="h-4 w-4" /> },
    { to: "/client/contracts", label: "قراردادها و امضا", icon: <FileSignature className="h-4 w-4" /> },
    { to: "/client/billing", label: "مالی، فاکتور و کیف پول", icon: <CreditCard className="h-4 w-4" /> },
    { to: "/client/packages", label: "پکیج‌ساز سفارشی", icon: <PackagePlus className="h-4 w-4" /> },
    { to: "/client/tickets", label: "پشتیبانی و تیکت‌ها", icon: <Headphones className="h-4 w-4" /> },
    { to: "/client/team", label: "تیم و دسترسی‌ها", icon: <Users className="h-4 w-4" /> },
    { to: "/client/profile", label: "پروفایل و نشست‌ها", icon: <UserCheck className="h-4 w-4" /> },
];

const STAFF_NAV: NavItem[] = [
    { to: "/staff", label: "صف کارهای من", icon: <ClipboardCheck className="h-4 w-4" />, end: true },
    { to: "/staff/workspaces", label: "فضای شرکت و پروژه", icon: <Briefcase className="h-4 w-4" /> },
];

const ADMIN_NAV: NavItem[] = [
    { to: "/admin", label: "پیشخوان مدیریت", icon: <LayoutDashboard className="h-4 w-4" />, end: true },
    { to: "/admin/companies", label: "شرکت‌ها و پروژه‌ها", icon: <Building2 className="h-4 w-4" /> },
    { to: "/admin/catalog", label: "کاتالوگ و پکیج‌ها", icon: <Sparkles className="h-4 w-4" /> },
    { to: "/admin/contracts", label: "قراردادها و مالیات", icon: <FileSignature className="h-4 w-4" /> },
    { to: "/admin/billing", label: "مالی، اشتراک و درگاه", icon: <CreditCard className="h-4 w-4" /> },
    { to: "/admin/delivery", label: "تحویل، ریویژن و درخواست‌ها", icon: <Truck className="h-4 w-4" /> },
    { to: "/admin/workforce", label: "پرسنل، نقش‌ها و تسک‌ها", icon: <Users className="h-4 w-4" /> },
    { to: "/admin/support", label: "پشتیبانی و دپارتمان‌ها", icon: <Headphones className="h-4 w-4" /> },
    { to: "/admin/cms", label: "محتوا، مقالات و فرم‌ها", icon: <FileCode2 className="h-4 w-4" /> },
    { to: "/admin/sms", label: "پیامک و الگوها", icon: <MessageSquareText className="h-4 w-4" /> },
    { to: "/admin/storage", label: "فضای ذخیره‌سازی و فایل", icon: <HardDrive className="h-4 w-4" /> },
    { to: "/admin/academy", label: "آکادمی و ویدیوها", icon: <GraduationCap className="h-4 w-4" /> },
    { to: "/admin/audit", label: "لاگ حسابرسی و تغییر شماره", icon: <ShieldCheck className="h-4 w-4" /> },
];

const ROLE_LABELS: Record<PortalRole, string> = {
    ADMIN: "مدیریت",
    STAFF: "پرسنل",
    CLIENT: "مشتری",
};

export function PortalShell({ activeRole }: { activeRole: PortalRole }) {
    const {
        me,
        availableRoles,
        activeCompanyId,
        activeProjectId,
        switchContext,
        logout,
    } = useAuth();
    const { isDark, toggleTheme } = useTheme();
    const navigate = useNavigate();
    const location = useLocation();
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [notifOpen, setNotifOpen] = useState(false);
    const [unreadCount, setUnreadCount] = useState(0);
    const [switching, setSwitching] = useState(false);

    const navItems =
        activeRole === "ADMIN"
            ? ADMIN_NAV
            : activeRole === "STAFF"
              ? STAFF_NAV
              : CLIENT_NAV;

    const userName =
        me?.user?.fullName ||
        [me?.user?.firstName, me?.user?.lastName].filter(Boolean).join(" ") ||
        me?.user?.phone ||
        "کاربر نوژان";

    const handleLogout = async () => {
        await logout();
        window.location.replace(env.loginUrl);
    };

    const handleContextChange = async (cid: string | null, pid: string | null) => {
        setSwitching(true);
        try {
            await switchContext(cid, pid);
        } finally {
            setSwitching(false);
        }
    };

    const renderNav = () => (
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
            {navItems.map((item) => (
                <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setSidebarOpen(false)}
                    className={({ isActive }) =>
                        cn(
                            "flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-semibold transition",
                            isActive
                                ? "bg-gradient-to-l from-violet-500/90 via-indigo-500/90 to-cyan-500/90 text-white shadow-md shadow-indigo-500/20"
                                : "text-slate-600 hover:bg-slate-900/5 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
                        )
                    }
                >
                    {item.icon}
                    <span className="truncate">{item.label}</span>
                </NavLink>
            ))}
        </nav>
    );

    return (
        <div className="min-h-dvh">
            {/* Desktop Sidebar */}
            <aside className="fixed inset-y-0 right-0 z-30 hidden w-72 flex-col border-l border-[var(--border-card)] bg-[var(--surface-elevated)] backdrop-blur-xl lg:flex print:hidden">
                <div className="flex h-16 items-center gap-3 border-b border-slate-200/70 px-5 dark:border-white/10">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-cyan-400 via-sky-500 to-violet-500 text-sm font-black text-slate-950 shadow-md shadow-cyan-500/25">
                        N
                    </div>
                    <div className="min-w-0">
                        <p className="truncate text-sm font-black text-slate-900 dark:text-white">
                            {env.appName}
                        </p>
                        <p className="text-[11px] font-semibold text-[#08738C] dark:text-cyan-400">
                            پنل {ROLE_LABELS[activeRole]}
                        </p>
                    </div>
                </div>

                {availableRoles.length > 1 && (
                    <div className="mx-3 mt-3 grid grid-cols-3 gap-1 rounded-2xl border border-slate-200/70 bg-slate-100/70 p-1 dark:border-white/10 dark:bg-white/5">
                        {(["ADMIN", "STAFF", "CLIENT"] as PortalRole[]).map((r) => {
                            const allowed = availableRoles.includes(r);
                            const current = r === activeRole;
                            return (
                                <button
                                    key={r}
                                    type="button"
                                    disabled={!allowed}
                                    onClick={() => navigate(roleHomePath(r))}
                                    className={cn(
                                        "rounded-xl py-1.5 text-[11px] font-bold transition",
                                        current
                                            ? "bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white"
                                            : allowed
                                              ? "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                                              : "cursor-not-allowed opacity-35"
                                    )}
                                >
                                    {ROLE_LABELS[r]}
                                </button>
                            );
                        })}
                    </div>
                )}

                {renderNav()}

                <div className="border-t border-slate-200/70 p-3 dark:border-white/10">
                    <div className="flex items-center justify-between gap-2 rounded-2xl bg-slate-100/75 px-3 py-2.5 dark:bg-white/5">
                        <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                                {userName}
                            </p>
                            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                                {me?.user?.phone || ""}
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => void handleLogout()}
                            title="خروج از حساب"
                            aria-label="خروج از حساب"
                            className="rounded-xl p-2 text-rose-600 transition hover:bg-rose-500/10 dark:text-rose-400"
                        >
                            <LogOut className="h-4 w-4" />
                        </button>
                    </div>
                </div>
            </aside>

            {/* Mobile Drawer */}
            {sidebarOpen && (
                <div
                    className="fixed inset-0 z-40 flex bg-slate-950/50 backdrop-blur-sm lg:hidden"
                    onClick={() => setSidebarOpen(false)}
                >
                    <aside
                        onClick={(e) => e.stopPropagation()}
                        className="flex h-full w-72 flex-col border-l border-[var(--border-card)] bg-[var(--surface-elevated)]"
                    >
                        <div className="flex h-16 items-center justify-between border-b border-slate-200/70 px-5 dark:border-white/10">
                            <span className="text-sm font-black text-slate-900 dark:text-white">
                                {env.appName} — {ROLE_LABELS[activeRole]}
                            </span>
                            <button
                                type="button"
                                onClick={() => setSidebarOpen(false)}
                                aria-label="بستن منو"
                                className="rounded-xl p-1.5 text-slate-500 hover:bg-slate-900/5 dark:text-slate-400"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                        {renderNav()}
                    </aside>
                </div>
            )}

            {/* Main Area */}
            <div className="flex min-h-dvh flex-col lg:pr-72 print:pr-0">
                <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-[var(--border-card)] bg-[var(--surface-elevated)] px-4 backdrop-blur-xl sm:px-6 print:hidden">
                    <div className="flex items-center gap-2.5">
                        <button
                            type="button"
                            onClick={() => setSidebarOpen(true)}
                            aria-label="باز کردن منو"
                            className="rounded-xl border border-slate-300/70 p-2 text-slate-700 lg:hidden dark:border-white/15 dark:text-slate-200"
                        >
                            <Menu className="h-4 w-4" />
                        </button>

                        {/* Context Switcher */}
                        {(me?.companies?.length ?? 0) > 0 && (
                            <select
                                aria-label="انتخاب شرکت فعال"
                                value={activeCompanyId ?? ""}
                                disabled={switching}
                                onChange={(e) =>
                                    void handleContextChange(
                                        e.target.value || null,
                                        activeProjectId
                                    )
                                }
                                className="max-w-[160px] rounded-xl border border-slate-300/70 bg-white/75 px-2.5 py-1.5 text-xs font-bold text-slate-800 outline-none sm:max-w-[200px] dark:border-white/15 dark:bg-slate-900/70 dark:text-slate-100"
                            >
                                {me?.companies?.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        شرکت: {c.name}
                                    </option>
                                ))}
                            </select>
                        )}
                        {(me?.projects?.length ?? 0) > 0 && (
                            <select
                                aria-label="انتخاب پروژه فعال"
                                value={activeProjectId ?? ""}
                                disabled={switching}
                                onChange={(e) =>
                                    void handleContextChange(
                                        activeCompanyId,
                                        e.target.value || null
                                    )
                                }
                                className="hidden max-w-[200px] rounded-xl border border-slate-300/70 bg-white/75 px-2.5 py-1.5 text-xs font-bold text-slate-800 outline-none sm:block dark:border-white/15 dark:bg-slate-900/70 dark:text-slate-100"
                            >
                                {me?.projects?.map((p) => (
                                    <option key={p.id} value={p.id}>
                                        پروژه: {p.name}
                                    </option>
                                ))}
                            </select>
                        )}
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => setNotifOpen(true)}
                            aria-label="اعلان‌ها"
                            className="relative inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-slate-300/70 bg-white/70 text-slate-700 transition hover:bg-white dark:border-white/15 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
                        >
                            <Bell className="h-4 w-4" />
                            {unreadCount > 0 && (
                                <span className="absolute -top-1 -left-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                                    {unreadCount}
                                </span>
                            )}
                        </button>

                        <button
                            type="button"
                            onClick={toggleTheme}
                            aria-pressed={isDark}
                            aria-label={isDark ? "حالت روشن" : "حالت تاریک"}
                            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-slate-300/70 bg-white/70 text-slate-700 transition hover:bg-white dark:border-white/15 dark:bg-white/5 dark:text-amber-300 dark:hover:bg-white/10"
                        >
                            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                        </button>
                    </div>
                </header>

                <main key={location.pathname} className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6">
                    <Outlet />
                </main>
            </div>

            <NotificationsDrawer
                open={notifOpen}
                onClose={() => setNotifOpen(false)}
                onUnreadChange={setUnreadCount}
            />
        </div>
    );
}
