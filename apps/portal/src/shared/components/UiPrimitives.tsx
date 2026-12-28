import {
    AlertCircle,
    CheckCircle2,
    Inbox,
    Info,
    Loader2,
    X,
} from "lucide-react";
import type {
    ButtonHTMLAttributes,
    InputHTMLAttributes,
    ReactNode,
    SelectHTMLAttributes,
    TextareaHTMLAttributes,
} from "react";

export function cn(...classes: Array<string | false | null | undefined>): string {
    return classes.filter(Boolean).join(" ");
}

export function GlassCard({
    children,
    className,
}: {
    children: ReactNode;
    className?: string;
}) {
    return (
        <div
            className={cn(
                "rounded-3xl border border-[var(--border-card)] bg-[var(--surface-elevated)] p-5 shadow-[0_14px_40px_rgba(15,23,42,0.06)] backdrop-blur-xl transition-colors dark:shadow-none sm:p-6",
                className
            )}
        >
            {children}
        </div>
    );
}

export function SectionHeader({
    title,
    subtitle,
    actions,
}: {
    title: string;
    subtitle?: string;
    actions?: ReactNode;
}) {
    return (
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
                <h1 className="text-xl font-black tracking-tight text-slate-900 dark:text-white sm:text-2xl">
                    {title}
                </h1>
                {subtitle && (
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                        {subtitle}
                    </p>
                )}
            </div>
            {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
    );
}

export function StatCard({
    label,
    value,
    hint,
    icon,
    accent = "cyan",
}: {
    label: string;
    value: string | number;
    hint?: string;
    icon: ReactNode;
    accent?: "cyan" | "violet" | "emerald" | "amber" | "rose";
}) {
    const accentMap: Record<string, string> = {
        cyan: "from-cyan-500/20 to-sky-500/10 text-[#08738C] dark:text-cyan-300",
        violet: "from-violet-500/20 to-indigo-500/10 text-violet-700 dark:text-violet-300",
        emerald: "from-emerald-500/20 to-teal-500/10 text-emerald-700 dark:text-emerald-300",
        amber: "from-amber-500/20 to-orange-500/10 text-amber-700 dark:text-amber-300",
        rose: "from-rose-500/20 to-pink-500/10 text-rose-700 dark:text-rose-300",
    };

    return (
        <GlassCard className="flex items-start justify-between gap-4 p-5">
            <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {label}
                </p>
                <p className="mt-2 truncate text-2xl font-black text-slate-900 dark:text-white">
                    {value}
                </p>
                {hint && (
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {hint}
                    </p>
                )}
            </div>
            <div
                className={cn(
                    "flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br",
                    accentMap[accent]
                )}
            >
                {icon}
            </div>
        </GlassCard>
    );
}

const STATUS_STYLES: Record<string, string> = {
    ACTIVE: "border-emerald-300/60 bg-emerald-500/10 text-emerald-700 dark:border-emerald-400/25 dark:text-emerald-300",
    PAID: "border-emerald-300/60 bg-emerald-500/10 text-emerald-700 dark:border-emerald-400/25 dark:text-emerald-300",
    APPROVED: "border-emerald-300/60 bg-emerald-500/10 text-emerald-700 dark:border-emerald-400/25 dark:text-emerald-300",
    VERIFIED: "border-emerald-300/60 bg-emerald-500/10 text-emerald-700 dark:border-emerald-400/25 dark:text-emerald-300",
    COMPLETED: "border-emerald-300/60 bg-emerald-500/10 text-emerald-700 dark:border-emerald-400/25 dark:text-emerald-300",
    DELIVERED: "border-emerald-300/60 bg-emerald-500/10 text-emerald-700 dark:border-emerald-400/25 dark:text-emerald-300",
    PUBLISHED: "border-emerald-300/60 bg-emerald-500/10 text-emerald-700 dark:border-emerald-400/25 dark:text-emerald-300",
    SIGNED: "border-emerald-300/60 bg-emerald-500/10 text-emerald-700 dark:border-emerald-400/25 dark:text-emerald-300",
    OPEN: "border-cyan-300/60 bg-cyan-500/10 text-[#08738C] dark:border-cyan-400/25 dark:text-cyan-300",
    ISSUED: "border-cyan-300/60 bg-cyan-500/10 text-[#08738C] dark:border-cyan-400/25 dark:text-cyan-300",
    IN_PROGRESS: "border-indigo-300/60 bg-indigo-500/10 text-indigo-700 dark:border-indigo-400/25 dark:text-indigo-300",
    PENDING: "border-amber-300/60 bg-amber-500/10 text-amber-800 dark:border-amber-400/25 dark:text-amber-300",
    WAITING: "border-amber-300/60 bg-amber-500/10 text-amber-800 dark:border-amber-400/25 dark:text-amber-300",
    DRAFT: "border-slate-300/70 bg-slate-500/10 text-slate-700 dark:border-slate-500/30 dark:text-slate-300",
    REVIEW: "border-violet-300/60 bg-violet-500/10 text-violet-700 dark:border-violet-400/25 dark:text-violet-300",
    REJECTED: "border-rose-300/60 bg-rose-500/10 text-rose-700 dark:border-rose-400/25 dark:text-rose-300",
    VOID: "border-rose-300/60 bg-rose-500/10 text-rose-700 dark:border-rose-400/25 dark:text-rose-300",
    CANCELLED: "border-rose-300/60 bg-rose-500/10 text-rose-700 dark:border-rose-400/25 dark:text-rose-300",
    TERMINATED: "border-rose-300/60 bg-rose-500/10 text-rose-700 dark:border-rose-400/25 dark:text-rose-300",
    SUSPENDED: "border-rose-300/60 bg-rose-500/10 text-rose-700 dark:border-rose-400/25 dark:text-rose-300",
    CLOSED: "border-slate-300/70 bg-slate-500/10 text-slate-600 dark:border-slate-500/30 dark:text-slate-300",
};

export function StatusBadge({ status }: { status?: string | null }) {
    const key = (status ?? "—").toUpperCase();
    const matchedKey = Object.keys(STATUS_STYLES).find((k) => key.includes(k));
    const cls =
        (matchedKey && STATUS_STYLES[matchedKey]) ||
        "border-slate-300/70 bg-slate-500/10 text-slate-700 dark:border-slate-500/30 dark:text-slate-300";

    return (
        <span
            className={cn(
                "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold tracking-wide",
                cls
            )}
        >
            {status || "نامشخص"}
        </span>
    );
}

export function FeedbackBanner({
    type = "info",
    message,
    onDismiss,
}: {
    type?: "success" | "error" | "info";
    message: string;
    onDismiss?: () => void;
}) {
    const styles = {
        success:
            "border-emerald-300/60 bg-emerald-50/90 text-emerald-900 dark:border-emerald-400/30 dark:bg-emerald-950/40 dark:text-emerald-200",
        error: "border-rose-300/60 bg-rose-50/90 text-rose-900 dark:border-rose-400/30 dark:bg-rose-950/40 dark:text-rose-200",
        info: "border-cyan-300/60 bg-cyan-50/90 text-slate-800 dark:border-cyan-400/30 dark:bg-cyan-950/40 dark:text-cyan-100",
    }[type];

    const Icon =
        type === "success" ? CheckCircle2 : type === "error" ? AlertCircle : Info;

    return (
        <div
            role={type === "error" ? "alert" : "status"}
            className={cn(
                "mb-4 flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm",
                styles
            )}
        >
            <div className="flex items-center gap-2.5">
                <Icon className="h-4 w-4 shrink-0" />
                <span className="leading-6">{message}</span>
            </div>
            {onDismiss && (
                <button
                    type="button"
                    onClick={onDismiss}
                    aria-label="بستن پیام"
                    className="rounded-lg p-1 opacity-70 transition hover:opacity-100"
                >
                    <X className="h-4 w-4" />
                </button>
            )}
        </div>
    );
}

export function EmptyState({
    title,
    description,
    action,
}: {
    title: string;
    description?: string;
    action?: ReactNode;
}) {
    return (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300/80 px-4 py-12 text-center dark:border-white/15">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-white/5 dark:text-slate-500">
                <Inbox className="h-6 w-6" />
            </div>
            <p className="mt-3 text-sm font-bold text-slate-800 dark:text-slate-100">
                {title}
            </p>
            {description && (
                <p className="mt-1 max-w-sm text-xs leading-6 text-slate-500 dark:text-slate-400">
                    {description}
                </p>
            )}
            {action && <div className="mt-4">{action}</div>}
        </div>
    );
}

export function LoadingInline({ label = "در حال بارگذاری..." }: { label?: string }) {
    return (
        <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500 dark:text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin text-[#08738C] dark:text-cyan-400" />
            <span>{label}</span>
        </div>
    );
}

export function Tabs({
    tabs,
    active,
    onChange,
}: {
    tabs: Array<{ id: string; label: string; badge?: number | string }>;
    active: string;
    onChange: (id: string) => void;
}) {
    return (
        <div className="mb-5 flex flex-wrap gap-1.5 rounded-2xl border border-[var(--border-card)] bg-[var(--surface-elevated)] p-1.5 backdrop-blur-xl">
            {tabs.map((t) => {
                const isActive = t.id === active;
                return (
                    <button
                        key={t.id}
                        type="button"
                        onClick={() => onChange(t.id)}
                        className={cn(
                            "inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition sm:text-sm",
                            isActive
                                ? "bg-gradient-to-l from-violet-500 via-indigo-500 to-cyan-500 text-white shadow-sm shadow-indigo-500/25"
                                : "text-slate-600 hover:bg-slate-900/5 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
                        )}
                    >
                        <span>{t.label}</span>
                        {t.badge !== undefined && t.badge !== null && (
                            <span
                                className={cn(
                                    "rounded-full px-1.5 py-0.5 text-[10px]",
                                    isActive
                                        ? "bg-white/20 text-white"
                                        : "bg-slate-200/80 text-slate-700 dark:bg-white/10 dark:text-slate-200"
                                )}
                            >
                                {t.badge}
                            </span>
                        )}
                    </button>
                );
            })}
        </div>
    );
}

export function Modal({
    open,
    onClose,
    title,
    children,
    maxWidth = "max-w-xl",
}: {
    open: boolean;
    onClose: () => void;
    title: string;
    children: ReactNode;
    maxWidth?: string;
}) {
    if (!open) return null;
    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm"
            onClick={onClose}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label={title}
                onClick={(e) => e.stopPropagation()}
                className={cn(
                    "max-h-[88vh] w-full overflow-y-auto rounded-3xl border border-[var(--border-card)] bg-[var(--surface-elevated)] p-6 shadow-2xl",
                    maxWidth
                )}
            >
                <div className="mb-4 flex items-center justify-between gap-3 border-b border-slate-200/70 pb-3 dark:border-white/10">
                    <h2 className="text-base font-black text-slate-900 dark:text-white">
                        {title}
                    </h2>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="بستن"
                        className="rounded-xl p-1.5 text-slate-500 transition hover:bg-slate-900/5 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>
                {children}
            </div>
        </div>
    );
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: "primary" | "secondary" | "danger" | "ghost";
    size?: "sm" | "md";
    loading?: boolean;
}

export function Button({
    variant = "primary",
    size = "md",
    loading = false,
    disabled,
    className,
    children,
    type = "button",
    ...rest
}: ButtonProps) {
    const variantCls = {
        primary:
            "bg-gradient-to-l from-violet-500 via-indigo-500 to-cyan-500 text-white shadow-sm shadow-indigo-500/20 hover:brightness-105",
        secondary:
            "border border-slate-300/80 bg-white/75 text-slate-800 hover:bg-white dark:border-white/15 dark:bg-white/5 dark:text-slate-100 dark:hover:bg-white/10",
        danger: "bg-rose-600 text-white hover:bg-rose-700",
        ghost: "text-slate-600 hover:bg-slate-900/5 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white",
    }[variant];

    const sizeCls =
        size === "sm" ? "px-3 py-1.5 text-xs rounded-xl" : "px-4 py-2.5 text-sm rounded-xl";

    return (
        <button
            type={type}
            disabled={disabled || loading}
            className={cn(
                "inline-flex cursor-pointer items-center justify-center gap-2 font-bold transition disabled:cursor-not-allowed disabled:opacity-55",
                variantCls,
                sizeCls,
                className
            )}
            {...rest}
        >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {children}
        </button>
    );
}

const controlCls =
    "w-full rounded-xl border border-slate-300/80 bg-white/80 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-[#08738C] focus:ring-2 focus:ring-cyan-500/20 dark:border-white/15 dark:bg-slate-900/60 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-cyan-400";

export function Field({
    label,
    hint,
    children,
}: {
    label: string;
    hint?: string;
    children: ReactNode;
}) {
    return (
        <label className="block space-y-1.5">
            <span className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                {label}
            </span>
            {children}
            {hint && (
                <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                    {hint}
                </span>
            )}
        </label>
    );
}

export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
    return <input className={cn(controlCls, className)} {...rest} />;
}

export function Select({
    className,
    children,
    ...rest
}: SelectHTMLAttributes<HTMLSelectElement>) {
    return (
        <select className={cn(controlCls, className)} {...rest}>
            {children}
        </select>
    );
}

export function Textarea({
    className,
    ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
    return (
        <textarea
            className={cn(controlCls, "min-h-[92px] resize-y", className)}
            {...rest}
        />
    );
}

export function DataTable({
    headers,
    children,
}: {
    headers: string[];
    children: ReactNode;
}) {
    return (
        <div className="overflow-x-auto rounded-2xl border border-slate-200/70 dark:border-white/10">
            <table className="w-full min-w-[640px] border-collapse text-right text-sm">
                <thead className="bg-slate-100/75 text-xs font-bold text-slate-600 dark:bg-white/5 dark:text-slate-300">
                    <tr>
                        {headers.map((h) => (
                            <th key={h} className="whitespace-nowrap px-4 py-3">
                                {h}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 dark:divide-white/10">
                    {children}
                </tbody>
            </table>
        </div>
    );
}
