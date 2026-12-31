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
                "rounded-2xl border border-[var(--border-card)] bg-[var(--surface-elevated)] p-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)] backdrop-blur-2xl transition-colors dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] sm:p-6",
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
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
                <h1 className="text-xl font-black tracking-tight text-zinc-950 dark:text-white sm:text-2xl">
                    {title}
                </h1>
                {subtitle && (
                    <p className="mt-1 text-sm leading-6 text-zinc-500 dark:text-zinc-400">
                        {subtitle}
                    </p>
                )}
            </div>
            {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
        </div>
    );
}

export function StatCard({
    label,
    value,
    hint,
    icon,
    accent = "neutral",
}: {
    label: string;
    value: string | number;
    hint?: string;
    icon: ReactNode;
    accent?: "neutral" | "cyan" | "violet" | "emerald" | "amber" | "rose";
}) {
    const accentMap: Record<string, string> = {
        neutral: "bg-zinc-900/5 text-zinc-800 dark:bg-white/[0.08] dark:text-zinc-100",
        cyan: "bg-cyan-500/10 text-cyan-700 dark:bg-cyan-400/10 dark:text-cyan-300",
        violet: "bg-zinc-900/5 text-zinc-800 dark:bg-white/[0.08] dark:text-zinc-100",
        emerald: "bg-emerald-500/10 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300",
        amber: "bg-amber-500/10 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300",
        rose: "bg-rose-500/10 text-rose-700 dark:bg-rose-400/10 dark:text-rose-300",
    };

    return (
        <GlassCard className="flex items-start justify-between gap-4 p-5">
            <div className="min-w-0">
                <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                    {label}
                </p>
                <p className="mt-2 truncate text-2xl font-black tabular-nums text-zinc-950 dark:text-white">
                    {value}
                </p>
                {hint && (
                    <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                        {hint}
                    </p>
                )}
            </div>
            <div
                className={cn(
                    "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-zinc-200/70 dark:border-white/10",
                    accentMap[accent]
                )}
            >
                {icon}
            </div>
        </GlassCard>
    );
}

const STATUS_LABELS_FA: Record<string, string> = {
    ACTIVE: "فعال",
    PAID: "پرداخت‌شده",
    APPROVED: "تایید‌شده",
    VERIFIED: "احرازشده",
    COMPLETED: "تکمیل‌شده",
    DELIVERED: "تحویل‌شده",
    PUBLISHED: "منتشر‌شده",
    SIGNED: "امضاشده",
    OPEN: "باز",
    ISSUED: "صادرشده",
    IN_PROGRESS: "در حال انجام",
    PENDING: "در انتظار",
    WAITING: "در انتظار",
    DRAFT: "پیش‌نویس",
    REVIEW: "در حال بررسی",
    REJECTED: "ردشده",
    VOID: "باطل‌شده",
    CANCELLED: "لغوشده",
    TERMINATED: "خاتمه‌یافته",
    SUSPENDED: "معلق",
    CLOSED: "بسته‌شده",
    SPAM: "اسپم",
    HIDDEN: "مخفی",
    UNPUBLISHED: "منتشرنشده",
    PENDING_ADMIN_SETUP: "در انتظار پیکربندی مدیر",
    READY_FOR_CUSTOMER: "آماده نهایی‌سازی / ارسال به مشتری",
    CONTRACT_CREATED: "قرارداد صادرشده",
    QUEUED: "در صف انجام",
    PENDING_MANAGER_REVIEW: "در انتظار بررسی مدیر",
    MANAGER_CHANGES_REQUESTED: "نیازمند اصلاح پرسنل",
    AWAITING_CLIENT_REVIEW: "در انتظار تایید مشتری",
    APPROVED_COMPLETED: "تکمیل و تاییدشده",
    AWAITING_CLIENT_APPROVAL: "در انتظار تایید مشتری",
    APPROVED_AWAITING_PAYMENT: "تاییدشده (در انتظار پرداخت)",
    PAID_IN_PROGRESS: "پرداخت‌شده / در حال اجرا",
};

const STATUS_STYLES: Record<string, string> = {
    ACTIVE: "text-emerald-700 dark:text-emerald-400",
    PAID: "text-emerald-700 dark:text-emerald-400",
    APPROVED: "text-emerald-700 dark:text-emerald-400",
    VERIFIED: "text-emerald-700 dark:text-emerald-400",
    COMPLETED: "text-emerald-700 dark:text-emerald-400",
    DELIVERED: "text-emerald-700 dark:text-emerald-400",
    PUBLISHED: "text-emerald-700 dark:text-emerald-400",
    SIGNED: "text-emerald-700 dark:text-emerald-400",
    CONTRACT_CREATED: "text-emerald-700 dark:text-emerald-400",
    READY_FOR_CUSTOMER: "text-sky-700 dark:text-sky-400",
    OPEN: "text-cyan-700 dark:text-cyan-400",
    ISSUED: "text-cyan-700 dark:text-cyan-400",
    IN_PROGRESS: "text-sky-700 dark:text-sky-400",
    QUEUED: "text-zinc-600 dark:text-zinc-300",
    PENDING: "text-amber-700 dark:text-amber-400",
    WAITING: "text-amber-700 dark:text-amber-400",
    CHANGES_REQUESTED: "text-rose-700 dark:text-rose-400",
    DRAFT: "text-zinc-500 dark:text-zinc-400",
    REVIEW: "text-amber-700 dark:text-amber-400",
    REJECTED: "text-rose-700 dark:text-rose-400",
    VOID: "text-rose-700 dark:text-rose-400",
    CANCELLED: "text-rose-700 dark:text-rose-400",
    TERMINATED: "text-rose-700 dark:text-rose-400",
    SUSPENDED: "text-rose-700 dark:text-rose-400",
    CLOSED: "text-zinc-500 dark:text-zinc-400",
    SPAM: "text-rose-700 dark:text-rose-400",
    HIDDEN: "text-zinc-500 dark:text-zinc-400",
};

export function StatusBadge({ status }: { status?: string | null }) {
    const key = (status ?? "").toUpperCase();
    const matchedKey = Object.keys(STATUS_STYLES).find((k) => key.includes(k));
    const cls = (matchedKey && STATUS_STYLES[matchedKey]) || "text-zinc-600 dark:text-zinc-400";
    const label = STATUS_LABELS_FA[key] ?? (status || "نامشخص");

    return (
        <span className={cn("inline-flex items-center whitespace-nowrap text-xs font-bold", cls)}>
            {label}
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
            "border-emerald-500/25 bg-emerald-500/[0.07] text-emerald-900 dark:border-emerald-400/25 dark:bg-emerald-400/[0.08] dark:text-emerald-200",
        error: "border-rose-500/30 bg-rose-500/[0.07] text-rose-900 dark:border-rose-400/30 dark:bg-rose-400/[0.08] dark:text-rose-200",
        info: "border-zinc-300/80 bg-white/80 text-zinc-800 dark:border-white/15 dark:bg-white/[0.05] dark:text-zinc-200",
    }[type];

    const Icon =
        type === "success" ? CheckCircle2 : type === "error" ? AlertCircle : Info;

    return (
        <div
            role={type === "error" ? "alert" : "status"}
            className={cn(
                "mb-4 flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm backdrop-blur-xl",
                styles
            )}
        >
            <div className="flex items-start gap-2.5">
                <Icon className="mt-0.5 h-4 w-4 shrink-0" />
                <span className="leading-6">{message}</span>
            </div>
            {onDismiss && (
                <button
                    type="button"
                    onClick={onDismiss}
                    aria-label="بستن پیام"
                    className="cursor-pointer rounded-lg p-1 opacity-70 transition hover:opacity-100"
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
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-300/90 bg-zinc-50/40 px-4 py-12 text-center dark:border-white/12 dark:bg-white/[0.015]">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-200/80 bg-white text-zinc-400 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-500">
                <Inbox className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-bold text-zinc-900 dark:text-zinc-100">
                {title}
            </p>
            {description && (
                <p className="mt-1 max-w-md text-xs leading-6 text-zinc-500 dark:text-zinc-400">
                    {description}
                </p>
            )}
            {action && <div className="mt-4">{action}</div>}
        </div>
    );
}

export function LoadingInline({ label = "در حال بارگذاری..." }: { label?: string }) {
    return (
        <div className="flex items-center justify-center gap-2 py-10 text-sm text-zinc-500 dark:text-zinc-400">
            <Loader2 className="h-4 w-4 animate-spin text-zinc-900 dark:text-white" />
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
        <div
            role="tablist"
            className="mb-5 flex flex-wrap gap-1 rounded-2xl border border-[var(--border-card)] bg-[var(--surface-elevated)] p-1.5 backdrop-blur-2xl"
        >
            {tabs.map((t) => {
                const isActive = t.id === active;
                return (
                    <button
                        key={t.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => onChange(t.id)}
                        className={cn(
                            "inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-bold transition sm:text-sm",
                            isActive
                                ? "bg-zinc-950 text-white shadow-sm dark:bg-white dark:text-zinc-950"
                                : "text-zinc-600 hover:bg-zinc-900/5 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-white/[0.08] dark:hover:text-white"
                        )}
                    >
                        <span>{t.label}</span>
                        {t.badge !== undefined && t.badge !== null && (
                            <span
                                className={cn(
                                    "text-[11px] tabular-nums opacity-75"
                                )}
                            >
                                ({t.badge})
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
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
            onClick={onClose}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label={title}
                onClick={(e) => e.stopPropagation()}
                className={cn(
                    "max-h-[88vh] w-full overflow-y-auto rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-glass-strong)] p-6 shadow-2xl backdrop-blur-2xl",
                    maxWidth
                )}
            >
                <div className="mb-4 flex items-center justify-between gap-3 border-b border-zinc-200/80 pb-3 dark:border-white/10">
                    <h2 className="text-base font-black text-zinc-950 dark:text-white">
                        {title}
                    </h2>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="بستن"
                        className="cursor-pointer rounded-lg p-1.5 text-zinc-500 transition hover:bg-zinc-900/5 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-white"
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
            "bg-zinc-950 text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200",
        secondary:
            "border border-zinc-300/90 bg-white/80 text-zinc-900 hover:bg-white dark:border-white/14 dark:bg-white/[0.05] dark:text-zinc-100 dark:hover:bg-white/[0.1]",
        danger: "border border-rose-500/30 bg-rose-600 text-white hover:bg-rose-700 dark:bg-rose-500/20 dark:text-rose-200 dark:hover:bg-rose-500/30",
        ghost: "text-zinc-600 hover:bg-zinc-900/5 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-white/[0.08] dark:hover:text-white",
    }[variant];

    const sizeCls =
        size === "sm"
            ? "px-3 py-1.5 text-xs rounded-xl whitespace-nowrap"
            : "px-4 py-2.5 text-sm rounded-xl whitespace-nowrap";

    return (
        <button
            type={type}
            disabled={disabled || loading}
            className={cn(
                "inline-flex cursor-pointer items-center justify-center gap-2 font-bold transition duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400/50 disabled:cursor-not-allowed disabled:opacity-50",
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
    "w-full rounded-xl border border-zinc-300/85 bg-white/90 px-3.5 py-2.5 text-sm text-zinc-950 placeholder:text-zinc-400 outline-none transition focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10 dark:border-white/12 dark:bg-black/50 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-white/40 dark:focus:ring-white/10";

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
            <span className="block text-xs font-bold text-zinc-700 dark:text-zinc-300">
                {label}
            </span>
            {children}
            {hint && (
                <span className="block text-[11px] leading-5 text-zinc-500 dark:text-zinc-400">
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
        <select className={cn(controlCls, "cursor-pointer", className)} {...rest}>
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
        <div className="overflow-x-auto rounded-2xl border border-zinc-200/80 dark:border-white/10">
            <table className="w-full min-w-[640px] border-collapse text-right text-sm tabular-nums">
                <thead className="bg-zinc-100/80 text-xs font-bold text-zinc-600 dark:bg-white/[0.04] dark:text-zinc-400">
                    <tr>
                        {headers.map((h) => (
                            <th key={h} className="whitespace-nowrap px-4 py-3">
                                {h}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200/70 dark:divide-white/[0.07]">
                    {children}
                </tbody>
            </table>
        </div>
    );
}
