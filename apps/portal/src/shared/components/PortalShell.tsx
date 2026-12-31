import { useMemo, useState, type ReactNode } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
    Bell,
    Briefcase,
    Building2,
    CalendarClock,
    ChevronDown,
    ChevronLeft,
    ChevronUp,
    ClipboardCheck,
    CreditCard,
    FileCode2,
    FileQuestion,
    FileSignature,
    FileSpreadsheet,
    FolderKanban,
    GraduationCap,
    HardDrive,
    Headphones,
    HelpCircle,
    Layers,
    LayoutDashboard,
    Lightbulb,
    LogOut,
    Menu,
    MessageSquare,
    MessageSquareText,
    Moon,
    Newspaper,
    PackagePlus,
    Receipt,
    RefreshCcw,
    Search,
    Settings2,
    ShieldAlert,
    ShieldCheck,
    Smartphone,
    Sparkles,
    Sun,
    Tags,
    Truck,
    UserCheck,
    UserCog,
    Users,
    WalletCards,
    X,
} from "lucide-react";
import { env } from "../config/env";
import { useAuth, type PortalRole } from "../auth/authContext";
import { roleHomePath } from "../auth/guards";
import { useTheme } from "../theme/ThemeProvider";
import { PAGE_GUIDES } from "../constants/pageGuides";
import { NotificationsDrawer } from "../../features/notifications/NotificationsDrawer";
import { cn } from "./UiPrimitives";

interface NavItem {
    to: string;
    label: string;
    icon: ReactNode;
    end?: boolean;
}

interface NavGroup {
    title: string;
    items: NavItem[];
}

const CLIENT_GROUPS: NavGroup[] = [
    {
        title: "پیشخوان",
        items: [
            { to: "/client", label: "نمای کلی", icon: <LayoutDashboard className="h-4 w-4" />, end: true },
        ],
    },
    {
        title: "پروژه‌ها و اجرا",
        items: [
            { to: "/client/projects", label: "پروژه‌ها و سایت‌ها", icon: <FolderKanban className="h-4 w-4" /> },
            { to: "/client/delivery", label: "تحویل، ریویژن و درخواست‌ها", icon: <Truck className="h-4 w-4" /> },
            { to: "/client/budget-proposals", label: "پروپوزال هزینه‌های جانبی", icon: <WalletCards className="h-4 w-4" /> },
            { to: "/client/academy", label: "آکادمی و ویدیوها", icon: <GraduationCap className="h-4 w-4" /> },
            { to: "/client/forms", label: "فرم‌های پروژه", icon: <FileQuestion className="h-4 w-4" /> },
        ],
    },
    {
        title: "مالی و قرارداد",
        items: [
            { to: "/client/contracts", label: "قراردادها و امضا", icon: <FileSignature className="h-4 w-4" /> },
            { to: "/client/billing", label: "فاکتور، کیف پول و اشتراک", icon: <CreditCard className="h-4 w-4" /> },
            { to: "/client/packages", label: "پکیج‌ساز سفارشی", icon: <PackagePlus className="h-4 w-4" /> },
        ],
    },
    {
        title: "ارتباطات و حساب",
        items: [
            { to: "/client/tickets", label: "پشتیبانی و تیکت‌ها", icon: <Headphones className="h-4 w-4" /> },
            { to: "/client/team", label: "تیم و دسترسی‌ها", icon: <Users className="h-4 w-4" /> },
            { to: "/client/profile", label: "پروفایل و نشست‌ها", icon: <UserCheck className="h-4 w-4" /> },
        ],
    },
];

const STAFF_GROUPS: NavGroup[] = [
    {
        title: "عملیات",
        items: [
            { to: "/staff", label: "صف کارهای من", icon: <ClipboardCheck className="h-4 w-4" />, end: true },
            { to: "/staff/workspaces", label: "فضای شرکت و پروژه", icon: <Briefcase className="h-4 w-4" /> },
        ],
    },
];

const ADMIN_GROUPS: NavGroup[] = [
    {
        title: "عملیات و پیشخوان",
        items: [
            { to: "/admin", label: "پیشخوان مدیریت", icon: <LayoutDashboard className="h-4 w-4" />, end: true },
        ],
    },
    {
        title: "شرکت‌ها و پروژه‌ها",
        items: [
            { to: "/admin/companies", label: "مدیریت شرکت‌ها", icon: <Building2 className="h-4 w-4" /> },
            { to: "/admin/companies/kyc", label: "بررسی احراز هویت (KYC)", icon: <ShieldCheck className="h-4 w-4" /> },
            { to: "/admin/companies/staff", label: "تخصیص پرسنل به شرکت", icon: <UserCog className="h-4 w-4" /> },
            { to: "/admin/projects", label: "مدیریت پروژه‌ها", icon: <FolderKanban className="h-4 w-4" /> },
            { to: "/admin/projects/staff", label: "پرسنل و تسک‌های پروژه", icon: <ClipboardCheck className="h-4 w-4" /> },
            { to: "/admin/budget-proposals", label: "پروپوزال بودجه اضافی", icon: <WalletCards className="h-4 w-4" /> },
        ],
    },
    {
        title: "فروش و کاتالوگ",
        items: [
            { to: "/admin/services", label: "خدمات", icon: <Sparkles className="h-4 w-4" /> },
            { to: "/admin/categories", label: "دسته‌بندی و قابلیت‌ها", icon: <Tags className="h-4 w-4" /> },
            { to: "/admin/plans", label: "پلن‌ها و مایل‌استون‌ها", icon: <Layers className="h-4 w-4" /> },
            { to: "/admin/custom-packages", label: "پکیج‌های سفارشی", icon: <PackagePlus className="h-4 w-4" /> },
        ],
    },
    {
        title: "قرارداد و مالی",
        items: [
            { to: "/admin/contracts", label: "قراردادها", icon: <FileSignature className="h-4 w-4" /> },
            { to: "/admin/contracts/settings", label: "تنظیمات فروشنده و مالیات", icon: <Settings2 className="h-4 w-4" /> },
            { to: "/admin/contracts/templates", label: "قالب‌های قرارداد پلن", icon: <FileSpreadsheet className="h-4 w-4" /> },
            { to: "/admin/billing/invoices", label: "فاکتورها", icon: <Receipt className="h-4 w-4" /> },
            { to: "/admin/billing/offline-payments", label: "بررسی فیش‌های پرداخت", icon: <CreditCard className="h-4 w-4" /> },
            { to: "/admin/billing/subscriptions", label: "اشتراک‌های دوره‌ای", icon: <CalendarClock className="h-4 w-4" /> },
            { to: "/admin/billing/methods", label: "روش‌های پرداخت و درگاه", icon: <WalletCards className="h-4 w-4" /> },
            { to: "/admin/billing/tools", label: "کیف پول، هزینه و سودآوری", icon: <RefreshCcw className="h-4 w-4" /> },
        ],
    },
    {
        title: "تحویل و پشتیبانی",
        items: [
            { to: "/admin/delivery/revisions", label: "صف ریویژن‌ها", icon: <RefreshCcw className="h-4 w-4" /> },
            { to: "/admin/delivery/control", label: "کنترل تحویل و درخواست‌ها", icon: <Truck className="h-4 w-4" /> },
            { to: "/admin/support/tickets", label: "تیکت‌های پشتیبانی", icon: <Headphones className="h-4 w-4" /> },
            { to: "/admin/support/departments", label: "دپارتمان‌های پشتیبانی", icon: <Building2 className="h-4 w-4" /> },
        ],
    },
    {
        title: "نیروی انسانی و دسترسی",
        items: [
            { to: "/admin/staff", label: "مدیریت پرسنل", icon: <Users className="h-4 w-4" /> },
            { to: "/admin/roles", label: "نقش‌ها و مجوزها", icon: <ShieldAlert className="h-4 w-4" /> },
            { to: "/admin/notifications", label: "ارسال اعلان", icon: <Bell className="h-4 w-4" /> },
        ],
    },
    {
        title: "محتوا و ارتباطات",
        items: [
            { to: "/admin/cms/public", label: "محتوای سایت عمومی", icon: <FileCode2 className="h-4 w-4" /> },
            { to: "/admin/cms/quotes", label: "درخواست‌های مشاوره (CRM)", icon: <MessageSquareText className="h-4 w-4" /> },
            { to: "/admin/cms/articles", label: "مقالات و دسته‌بندی", icon: <Newspaper className="h-4 w-4" /> },
            { to: "/admin/cms/forms", label: "فرم‌ساز و پاسخ‌ها", icon: <FileQuestion className="h-4 w-4" /> },
            { to: "/admin/comments", label: "مدیریت دیدگاه‌ها", icon: <MessageSquare className="h-4 w-4" /> },
        ],
    },
    {
        title: "سیستم و امنیت",
        items: [
            { to: "/admin/sms", label: "پیامک و الگوها", icon: <MessageSquareText className="h-4 w-4" /> },
            { to: "/admin/storage", label: "فضای ذخیره‌سازی", icon: <HardDrive className="h-4 w-4" /> },
            { to: "/admin/academy", label: "آکادمی و ویدیوها", icon: <GraduationCap className="h-4 w-4" /> },
            { to: "/admin/audit", label: "لاگ حسابرسی و آرشیو", icon: <ShieldCheck className="h-4 w-4" /> },
            { to: "/admin/phone-changes", label: "درخواست تغییر شماره", icon: <Smartphone className="h-4 w-4" /> },
        ],
    },
];

const ROLE_LABELS: Record<PortalRole, string> = {
    ADMIN: "مدیریت",
    STAFF: "پرسنل",
    CLIENT: "مشتری",
};

function PageGuideStrip({ pathname }: { pathname: string }) {
    const guide = PAGE_GUIDES[pathname];
    const [open, setOpen] = useState(false);

    if (!guide) return null;

    return (
        <div className="mb-6 rounded-2xl border border-[var(--border-card)] bg-[var(--surface-card)] backdrop-blur-xl transition print:hidden">
            <button
                type="button"
                onClick={() => setOpen((prev) => !prev)}
                className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-right"
            >
                <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-100 text-zinc-700 dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-200">
                        <HelpCircle className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                        <span className="text-xs font-black text-zinc-900 dark:text-white">
                            راهنمای این صفحه
                        </span>
                        {!open && (
                            <span className="mr-2 hidden truncate text-xs text-zinc-500 sm:inline dark:text-zinc-400">
                                — {guide.summary}
                            </span>
                        )}
                    </div>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-bold text-zinc-500 dark:text-zinc-400">
                    {open ? "بستن" : "مشاهده مراحل"}
                    {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                </span>
            </button>

            {open && (
                <div className="border-t border-[var(--border-card)] px-4 pb-4 pt-3.5 text-right">
                    <p className="text-xs leading-6 text-zinc-600 dark:text-zinc-300">
                        {guide.summary}
                    </p>
                    {guide.steps.length > 0 && (
                        <ol className="mt-3 space-y-2">
                            {guide.steps.map((step, i) => (
                                <li key={step} className="flex items-start gap-2.5 text-xs leading-6 text-zinc-700 dark:text-zinc-200">
                                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-lg bg-zinc-950 text-[10px] font-black text-white tabular-nums dark:bg-white dark:text-zinc-950">
                                        {i + 1}
                                    </span>
                                    <span>{step}</span>
                                </li>
                            ))}
                        </ol>
                    )}
                    {guide.tip && (
                        <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-500/20 bg-amber-500/[0.06] px-3 py-2.5 text-xs leading-6 text-amber-800 dark:text-amber-300">
                            <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" />
                            <span>{guide.tip}</span>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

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
    const [navQuery, setNavQuery] = useState("");

    const groups = useMemo(
        () =>
            activeRole === "ADMIN"
                ? ADMIN_GROUPS
                : activeRole === "STAFF"
                  ? STAFF_GROUPS
                  : CLIENT_GROUPS,
        [activeRole]
    );

    const filteredGroups = useMemo(() => {
        const q = navQuery.trim().toLowerCase();
        if (!q) return groups;
        return groups
            .map((g) => ({
                ...g,
                items: g.items.filter(
                    (it) =>
                        it.label.toLowerCase().includes(q) ||
                        g.title.toLowerCase().includes(q)
                ),
            }))
            .filter((g) => g.items.length > 0);
    }, [groups, navQuery]);

    const currentGuide = PAGE_GUIDES[location.pathname];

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
        <div className="flex min-h-0 flex-1 flex-col">
            {groups.length > 1 && (
                <div className="px-3 pt-3">
                    <div className="relative">
                        <Search className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
                        <input
                            type="search"
                            value={navQuery}
                            onChange={(e) => setNavQuery(e.target.value)}
                            placeholder="جستجوی سریع بخش..."
                            aria-label="جستجو در منوی پنل"
                            className="w-full rounded-xl border border-zinc-200 bg-zinc-100/80 py-2 pr-8 pl-3 text-xs text-zinc-900 placeholder:text-zinc-400 outline-none transition focus:border-zinc-400 dark:border-white/10 dark:bg-white/[0.04] dark:text-white dark:placeholder:text-zinc-500 dark:focus:border-white/30"
                        />
                    </div>
                </div>
            )}

            <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
                {filteredGroups.length === 0 ? (
                    <p className="px-3 py-6 text-center text-xs text-zinc-400 dark:text-zinc-500">
                        بخشی با این عبارت یافت نشد
                    </p>
                ) : (
                    filteredGroups.map((group) => (
                        <div key={group.title} className="space-y-1">
                            <p className="px-3 pb-0.5 text-[11px] font-bold text-zinc-400 dark:text-zinc-500">
                                {group.title}
                            </p>
                            {group.items.map((item) => (
                                <NavLink
                                    key={item.to}
                                    to={item.to}
                                    end
                                    onClick={() => setSidebarOpen(false)}
                                    className={({ isActive }) =>
                                        cn(
                                            "flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium transition-colors",
                                            isActive
                                                ? "bg-zinc-950 font-bold text-white shadow-sm dark:bg-white dark:text-zinc-950"
                                                : "text-zinc-600 hover:bg-zinc-950/[0.05] hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-white/[0.07] dark:hover:text-white"
                                        )
                                    }
                                >
                                    {item.icon}
                                    <span className="truncate">{item.label}</span>
                                </NavLink>
                            ))}
                        </div>
                    ))
                )}
            </nav>
        </div>
    );

    const renderSidebarHeader = (onClose?: () => void) => (
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-[var(--border-card)] px-5">
            <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-zinc-950 text-sm font-black text-white dark:bg-white dark:text-zinc-950">
                    N
                </div>
                <div className="min-w-0">
                    <p className="truncate text-sm font-black text-zinc-950 dark:text-white">
                        {env.appName}
                    </p>
                    <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                        پنل {ROLE_LABELS[activeRole]}
                    </p>
                </div>
            </div>
            {onClose && (
                <button
                    type="button"
                    onClick={onClose}
                    aria-label="بستن منو"
                    className="rounded-xl p-1.5 text-zinc-500 transition hover:bg-zinc-950/5 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-white"
                >
                    <X className="h-4 w-4" />
                </button>
            )}
        </div>
    );

    return (
        <div className="min-h-dvh">
            <aside className="fixed inset-y-0 right-0 z-30 hidden w-72 flex-col border-l border-[var(--border-card)] bg-[var(--surface-elevated)] backdrop-blur-2xl lg:flex print:hidden">
                {renderSidebarHeader()}

                {availableRoles.length > 1 && (
                    <div className="mx-3 mt-3 grid grid-cols-3 gap-1 rounded-xl border border-[var(--border-card)] bg-zinc-100/80 p-1 dark:bg-white/[0.04]">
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
                                        "cursor-pointer rounded-lg py-1.5 text-[11px] font-bold transition",
                                        current
                                            ? "bg-white text-zinc-950 shadow-sm dark:bg-zinc-800 dark:text-white"
                                            : allowed
                                              ? "text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white"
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

                <div className="shrink-0 border-t border-[var(--border-card)] p-3">
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-card)] bg-zinc-100/70 px-3 py-2.5 dark:bg-white/[0.03]">
                        <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-zinc-900 dark:text-white">
                                {userName}
                            </p>
                            <p className="truncate text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400" dir="ltr">
                                {me?.user?.phone || ""}
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => void handleLogout()}
                            title="خروج از حساب"
                            aria-label="خروج از حساب"
                            className="cursor-pointer rounded-lg p-2 text-rose-600 transition hover:bg-rose-500/10 dark:text-rose-400"
                        >
                            <LogOut className="h-4 w-4" />
                        </button>
                    </div>
                </div>
            </aside>

            {sidebarOpen && (
                <div
                    className="fixed inset-0 z-40 flex bg-black/70 backdrop-blur-sm lg:hidden"
                    onClick={() => setSidebarOpen(false)}
                >
                    <aside
                        onClick={(e) => e.stopPropagation()}
                        className="flex h-full w-72 flex-col border-l border-[var(--border-card)] bg-[var(--surface-elevated)] backdrop-blur-2xl"
                    >
                        {renderSidebarHeader(() => setSidebarOpen(false))}
                        {renderNav()}
                    </aside>
                </div>
            )}

            <div className="flex min-h-dvh flex-col lg:pr-72 print:pr-0">
                <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-[var(--border-card)] bg-[var(--surface-elevated)] px-4 backdrop-blur-2xl sm:px-6 print:hidden">
                    <div className="flex min-w-0 items-center gap-3">
                        <button
                            type="button"
                            onClick={() => setSidebarOpen(true)}
                            aria-label="باز کردن منو"
                            className="rounded-xl border border-[var(--border-card)] p-2 text-zinc-700 lg:hidden dark:text-zinc-200"
                        >
                            <Menu className="h-4 w-4" />
                        </button>

                        {currentGuide && (
                            <nav aria-label="مسیر صفحه" className="hidden min-w-0 items-center gap-1.5 text-xs md:flex">
                                <span className="truncate font-medium text-zinc-400 dark:text-zinc-500">
                                    {currentGuide.group}
                                </span>
                                <ChevronLeft className="h-3.5 w-3.5 shrink-0 text-zinc-400 dark:text-zinc-600" />
                                <span className="truncate font-bold text-zinc-900 dark:text-white">
                                    {currentGuide.title}
                                </span>
                            </nav>
                        )}
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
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
                                className="max-w-[140px] rounded-xl border border-[var(--border-card)] bg-white/80 px-2.5 py-1.5 text-xs font-bold text-zinc-800 outline-none sm:max-w-[180px] dark:bg-zinc-950/80 dark:text-zinc-100"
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
                                className="hidden max-w-[180px] rounded-xl border border-[var(--border-card)] bg-white/80 px-2.5 py-1.5 text-xs font-bold text-zinc-800 outline-none sm:block dark:bg-zinc-950/80 dark:text-zinc-100"
                            >
                                {me?.projects?.map((p) => (
                                    <option key={p.id} value={p.id}>
                                        پروژه: {p.name}
                                    </option>
                                ))}
                            </select>
                        )}

                        <button
                            type="button"
                            onClick={() => setNotifOpen(true)}
                            aria-label="اعلان‌ها"
                            className="relative inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[var(--border-card)] bg-white/70 text-zinc-700 transition hover:bg-zinc-100 dark:bg-white/[0.04] dark:text-zinc-200 dark:hover:bg-white/[0.09]"
                        >
                            <Bell className="h-4 w-4" />
                            {unreadCount > 0 && (
                                <span className="absolute -top-1 -left-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white tabular-nums">
                                    {unreadCount}
                                </span>
                            )}
                        </button>

                        <button
                            type="button"
                            onClick={toggleTheme}
                            aria-pressed={isDark}
                            aria-label={isDark ? "حالت روشن" : "حالت تاریک"}
                            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[var(--border-card)] bg-white/70 text-zinc-700 transition hover:bg-zinc-100 dark:bg-white/[0.04] dark:text-zinc-200 dark:hover:bg-white/[0.09]"
                        >
                            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                        </button>
                    </div>
                </header>

                <main key={location.pathname} className="mx-auto w-full max-w-[1440px] flex-1 p-5 sm:p-8">
                    <PageGuideStrip pathname={location.pathname} />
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
