import { Navigate, Outlet } from "react-router-dom";
import { ArrowLeft, Loader2, Lock, LogIn, ShieldAlert } from "lucide-react";
import { env } from "../config/env";
import { useAuth, type PortalRole } from "./authContext";

export type UserRole = "CLIENT" | "COMPANY" | "ADMIN" | "STAFF";

export function roleHomePath(role: PortalRole): string {
    if (role === "ADMIN") return "/admin";
    if (role === "STAFF") return "/staff";
    return "/client";
}

function UnauthenticatedScreen({ error }: { error?: string | null }) {
    return (
        <div className="relative flex min-h-dvh items-center justify-center p-4">
            <div className="w-full max-w-md rounded-2xl border border-[var(--border-card)] bg-[var(--surface-elevated)] p-7 text-center shadow-[0_20px_50px_rgba(0,0,0,0.08)] backdrop-blur-2xl dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-950 text-white dark:border-white/15 dark:bg-white dark:text-zinc-950">
                    <Lock className="h-5 w-5" />
                </div>
                <h1 className="mt-5 text-xl font-black text-zinc-950 dark:text-white">
                    ورود به پورتال نوژان تک
                </h1>
                <p className="mt-2.5 text-sm leading-7 text-zinc-600 dark:text-zinc-400">
                    برای مشاهدهٔ داشبوردها و مدیریت پروژه‌ها، ابتدا از صفحهٔ ورود سایت
                    اصلی با شماره موبایل خود وارد شوید.
                </p>
                {error && (
                    <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200">
                        {error}
                    </div>
                )}
                <div className="mt-6 flex flex-col gap-2.5">
                    <a
                        href={env.loginUrl}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-950 px-5 py-3 text-sm font-bold text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                    >
                        <LogIn className="h-4 w-4" />
                        <span>ورود از سایت اصلی</span>
                        <ArrowLeft className="h-4 w-4" />
                    </a>
                </div>
            </div>
        </div>
    );
}

export function LoadingScreen() {
    return (
        <div className="flex min-h-dvh items-center justify-center gap-2.5 text-sm font-medium text-zinc-500 dark:text-zinc-400">
            <Loader2 className="h-5 w-5 animate-spin text-zinc-900 dark:text-white" />
            <span>در حال بررسی نشست و مجوزهای شما...</span>
        </div>
    );
}

export function ProtectedRoute() {
    const { isAuthenticated, loading, error } = useAuth();
    if (loading) return <LoadingScreen />;
    if (!isAuthenticated) return <UnauthenticatedScreen error={error} />;
    return <Outlet />;
}

export function RoleGuard({ allowedRoles }: { allowedRoles: PortalRole[] }) {
    const { isAuthenticated, loading, availableRoles, error } = useAuth();
    if (loading) return <LoadingScreen />;
    if (!isAuthenticated) return <UnauthenticatedScreen error={error} />;

    const allowed = allowedRoles.some((r) => availableRoles.includes(r));
    if (!allowed) {
        return <Navigate to="/unauthorized" replace />;
    }
    return <Outlet />;
}

export function UnauthorizedScreen() {
    const { primaryRole } = useAuth();
    return (
        <div className="flex min-h-dvh items-center justify-center p-4">
            <div className="w-full max-w-md rounded-2xl border border-[var(--border-card)] bg-[var(--surface-elevated)] p-7 text-center shadow-2xl backdrop-blur-2xl">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400">
                    <ShieldAlert className="h-6 w-6" />
                </div>
                <h1 className="mt-4 text-lg font-black text-zinc-950 dark:text-white">
                    عدم دسترسی به این بخش
                </h1>
                <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
                    حساب کاربری شما مجوز ورود به این پنل را ندارد.
                </p>
                <a
                    href={roleHomePath(primaryRole)}
                    className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-950 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                >
                    <span>بازگشت به داشبورد مجاز</span>
                </a>
            </div>
        </div>
    );
}
