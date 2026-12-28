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
            <div className="w-full max-w-md rounded-3xl border border-[var(--border-card)] bg-[var(--surface-elevated)] p-7 text-center shadow-[0_20px_50px_rgba(15,23,42,0.1)] backdrop-blur-xl dark:shadow-none">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-tr from-cyan-400 via-sky-500 to-violet-500 text-slate-950 shadow-lg shadow-cyan-500/25">
                    <Lock className="h-6 w-6" />
                </div>
                <h1 className="mt-5 text-xl font-black text-slate-900 dark:text-white">
                    ورود به پورتال نوژان تک
                </h1>
                <p className="mt-2.5 text-sm leading-7 text-slate-600 dark:text-slate-300">
                    برای مشاهدهٔ داشبوردها و مدیریت پروژه‌ها، ابتدا از صفحهٔ ورود سایت
                    اصلی با شماره موبایل خود وارد شوید.
                </p>
                {error && (
                    <div className="mt-4 rounded-xl border border-amber-300/60 bg-amber-50/90 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-400/25 dark:bg-amber-950/40 dark:text-amber-200">
                        {error}
                    </div>
                )}
                <div className="mt-6 flex flex-col gap-2.5">
                    <a
                        href={env.loginUrl}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-violet-500 via-indigo-500 to-cyan-500 px-5 py-3 text-sm font-bold text-white shadow-md shadow-indigo-500/25 transition hover:brightness-105"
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
        <div className="flex min-h-dvh items-center justify-center gap-2.5 text-sm font-medium text-slate-500 dark:text-slate-300">
            <Loader2 className="h-5 w-5 animate-spin text-[#08738C] dark:text-cyan-400" />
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
            <div className="w-full max-w-md rounded-3xl border border-[var(--border-card)] bg-[var(--surface-elevated)] p-7 text-center shadow-xl backdrop-blur-xl">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-400">
                    <ShieldAlert className="h-7 w-7" />
                </div>
                <h1 className="mt-4 text-lg font-black text-slate-900 dark:text-white">
                    عدم دسترسی به این بخش
                </h1>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                    حساب کاربری شما مجوز ورود به این پنل را ندارد.
                </p>
                <a
                    href={roleHomePath(primaryRole)}
                    className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-slate-800 dark:bg-cyan-500 dark:text-slate-950"
                >
                    <span>بازگشت به داشبورد مجاز</span>
                </a>
            </div>
        </div>
    );
}
