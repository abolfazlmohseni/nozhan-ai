import { useCallback, useEffect, useState } from "react";
import { Bell, BellOff, CheckCheck, RefreshCw, X } from "lucide-react";
import { portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { extractItems, formatDateFa } from "../../shared/security/url";
import { useBusy } from "../../shared/hooks/useBusy";
import { Button, EmptyState, FeedbackBanner, LoadingInline } from "../../shared/components/UiPrimitives";

interface NotificationItem {
    id: string;
    title?: string;
    body?: string;
    message?: string;
    type?: string;
    isRead?: boolean;
    readAt?: string | null;
    createdAt?: string;
}

export function NotificationsDrawer({
    open,
    onClose,
    onUnreadChange,
}: {
    open: boolean;
    onClose: () => void;
    onUnreadChange?: (count: number) => void;
}) {
    const [items, setItems] = useState<NotificationItem[]>([]);
    const [loading, setLoading] = useState(false);
    const { isBusy, run } = useBusy();
    const [feedback, setFeedback] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);
    const [pushSupported] = useState(
        () => typeof window !== "undefined" && "Notification" in window && "serviceWorker" in navigator
    );

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const res = await portalApi<unknown>(API.notifications.mine);
            const list = extractItems<NotificationItem>(res);
            setItems(list);
            const unread = list.filter((n) => !n.isRead && !n.readAt).length;
            onUnreadChange?.(unread);
        } catch (err) {
            setFeedback({
                type: "error",
                text: err instanceof Error ? err.message : "خطا در دریافت اعلان‌ها",
            });
        } finally {
            setLoading(false);
        }
    }, [onUnreadChange]);

    useEffect(() => {
        if (open) void load();
    }, [open, load]);

    const markRead = async (id: string) => {
        try {
            await portalApi(API.notifications.read(id), { method: "POST" });
            await load();
        } catch (err) {
            setFeedback({
                type: "error",
                text: err instanceof Error ? err.message : "خطا در ثبت وضعیت خوانده‌شده",
            });
        }
    };

    const markAllRead = async () => {
        await run("mark-all", async () => {
            try {
                await portalApi(API.notifications.readAll, { method: "POST" });
                setFeedback({ type: "success", text: "همهٔ اعلان‌ها خوانده شدند." });
                await load();
            } catch (err) {
                setFeedback({
                    type: "error",
                    text: err instanceof Error ? err.message : "خطا در بروزرسانی اعلان‌ها",
                });
            }
        });
    };

    const subscribePush = async () => {
        setFeedback(null);
        await run("push-sub", async () => {
            try {
                if (!pushSupported) {
                    throw new Error("مرورگر شما از اعلان وب پشتیبانی نمی‌کند.");
                }
                const permission = await Notification.requestPermission();
                if (permission !== "granted") {
                    throw new Error("اجازهٔ نمایش اعلان توسط مرورگر داده نشد.");
                }
                const keyRes = await portalApi<{ publicKey?: string; key?: string }>(
                    API.notifications.vapidKey
                );
                const publicKey = keyRes?.publicKey || keyRes?.key;
                if (!publicKey) {
                    throw new Error("کلید عمومی اعلان وب از سرور دریافت نشد.");
                }
                const reg = await navigator.serviceWorker.ready;
                const sub = await reg.pushManager.subscribe({
                    userVisibleOnly: true,
                    applicationServerKey: publicKey,
                });
                await portalApi(API.notifications.subscribe, {
                    method: "POST",
                    body: JSON.stringify(sub.toJSON()),
                });
                setFeedback({ type: "success", text: "اعلان مرورگر فعال شد." });
            } catch (err) {
                setFeedback({
                    type: "error",
                    text: err instanceof Error ? err.message : "خطا در فعال‌سازی اعلان وب",
                });
            }
        });
    };

    const unsubscribePush = async () => {
        await run("push-unsub", async () => {
            try {
                const reg = await navigator.serviceWorker.ready;
                const sub = await reg.pushManager.getSubscription();
                if (sub) {
                    await portalApi(API.notifications.unsubscribe, {
                        method: "POST",
                        body: JSON.stringify({ endpoint: sub.endpoint }),
                    });
                    await sub.unsubscribe();
                }
                setFeedback({ type: "info", text: "اعلان مرورگر غیرفعال شد." });
            } catch (err) {
                setFeedback({
                    type: "error",
                    text: err instanceof Error ? err.message : "خطا در لغو اشتراک اعلان",
                });
            }
        });
    };

    if (!open) return null;

    return (
        <div
            className="fixed inset-0 z-50 flex justify-start bg-slate-950/45 backdrop-blur-sm"
            onClick={onClose}
        >
            <aside
                onClick={(e) => e.stopPropagation()}
                aria-label="اعلان‌ها"
                className="flex h-full w-full max-w-md flex-col border-r border-[var(--border-card)] bg-[var(--surface-elevated)] p-5 shadow-2xl"
            >
                <div className="flex items-center justify-between border-b border-slate-200/70 pb-3.5 dark:border-white/10">
                    <div className="flex items-center gap-2">
                        <Bell className="h-5 w-5 text-[#08738C] dark:text-cyan-400" />
                        <h2 className="text-base font-black text-slate-900 dark:text-white">
                            اعلان‌های من
                        </h2>
                    </div>
                    <div className="flex items-center gap-1">
                        <Button variant="ghost" size="sm" onClick={() => void load()}>
                            <RefreshCw className="h-4 w-4" />
                        </Button>
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label="بستن"
                            className="rounded-xl p-1.5 text-slate-500 hover:bg-slate-900/5 dark:text-slate-400 dark:hover:bg-white/10"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                    <Button variant="secondary" size="sm" loading={isBusy("mark-all")} onClick={() => void markAllRead()}>
                        <CheckCheck className="h-4 w-4" />
                        خواندن همه
                    </Button>
                    {pushSupported && (
                        <>
                            <Button variant="secondary" size="sm" loading={isBusy("push-sub")} onClick={() => void subscribePush()}>
                                <Bell className="h-3.5 w-3.5" />
                                فعال‌سازی پوش
                            </Button>
                            <Button variant="ghost" size="sm" loading={isBusy("push-unsub")} onClick={() => void unsubscribePush()}>
                                <BellOff className="h-3.5 w-3.5" />
                                لغو پوش
                            </Button>
                        </>
                    )}
                </div>

                <div className="mt-3 flex-1 overflow-y-auto">
                    {feedback && (
                        <FeedbackBanner
                            type={feedback.type}
                            message={feedback.text}
                            onDismiss={() => setFeedback(null)}
                        />
                    )}

                    {loading ? (
                        <LoadingInline />
                    ) : items.length === 0 ? (
                        <EmptyState
                            title="اعلانی وجود ندارد"
                            description="رویدادهای مالی، تیکت‌ها و وضعیت پروژه‌ها اینجا نمایش داده می‌شوند."
                        />
                    ) : (
                        <div className="space-y-2.5">
                            {items.map((n) => {
                                const unread = !n.isRead && !n.readAt;
                                return (
                                    <div
                                        key={n.id}
                                        className={`rounded-2xl border p-3.5 transition ${
                                            unread
                                                ? "border-cyan-400/45 bg-cyan-500/8 dark:bg-cyan-500/10"
                                                : "border-slate-200/70 bg-white/40 dark:border-white/10 dark:bg-white/5"
                                        }`}
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <p className="text-sm font-bold text-slate-900 dark:text-white">
                                                {n.title || "اعلان سیستم"}
                                            </p>
                                            {unread && (
                                                <button
                                                    type="button"
                                                    onClick={() => void markRead(n.id)}
                                                    className="shrink-0 text-[11px] font-bold text-[#08738C] hover:underline dark:text-cyan-400"
                                                >
                                                    خوانده شد
                                                </button>
                                            )}
                                        </div>
                                        <p className="mt-1 text-xs leading-6 text-slate-600 dark:text-slate-300">
                                            {n.body || n.message || "—"}
                                        </p>
                                        <p className="mt-1.5 text-[11px] text-slate-400">
                                            {formatDateFa(n.createdAt)}
                                        </p>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </aside>
        </div>
    );
}
