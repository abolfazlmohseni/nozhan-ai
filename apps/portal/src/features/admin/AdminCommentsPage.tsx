import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
    Check,
    EyeOff,
    MessageSquare,
    Pin,
    RefreshCw,
    Reply,
    Settings2,
    ShieldAlert,
    Trash2,
    X,
} from "lucide-react";
import { ApiError, extractItems, portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { resolvePortalError } from "../../shared/api/errorMessages";
import { useBusy } from "../../shared/hooks/useBusy";
import { COMMENT_STATUS_LABELS, COMMENT_TARGET_TYPES } from "../../shared/constants/billing";
import {
    Button,
    EmptyState,
    FeedbackBanner,
    Field,
    GlassCard,
    Input,
    LoadingInline,
    Modal,
    SectionHeader,
    Select,
    StatCard,
    StatusBadge,
    Textarea,
} from "../../shared/components/UiPrimitives";

export default function AdminCommentsPage() {
    const [stats, setStats] = useState<{ total: number; reportedCount: number; byStatus: Record<string, number> }>({
        total: 0,
        reportedCount: 0,
        byStatus: {},
    });
    const [comments, setComments] = useState<Array<Record<string, unknown>>>([]);
    const [loading, setLoading] = useState(true);
    const [endpointUnavailable, setEndpointUnavailable] = useState(false);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const { isBusy, run } = useBusy();

    // Filters
    const [statusFilter, setStatusFilter] = useState("");
    const [targetTypeFilter, setTargetTypeFilter] = useState("");
    const [reportedOnly, setReportedOnly] = useState(false);
    const [search, setSearch] = useState("");

    // Bulk Selection
    const [selectedIds, setSelectedIds] = useState<string[]>([]);

    // Reply Modal
    const [replyTarget, setReplyTarget] = useState<string | null>(null);
    const [replyBody, setReplyBody] = useState("");
    const [approveParent, setApproveParent] = useState(true);

    // Settings Modal
    const [settingsOpen, setSettingsOpen] = useState(false);
    const [scopeKey, setScopeKey] = useState("GLOBAL");
    const [commentsEnabled, setCommentsEnabled] = useState(true);
    const [requireApproval, setRequireApproval] = useState(true);
    const [autoApproveVerifiedUsers, setAutoApproveVerifiedUsers] = useState(false);
    const [allowGuestComments, setAllowGuestComments] = useState(true);
    const [allowRatings, setAllowRatings] = useState(true);
    const [maxNestingDepth, setMaxNestingDepth] = useState("5");
    const [editWindowMinutes, setEditWindowMinutes] = useState("15");
    const [maxLinksAllowed, setMaxLinksAllowed] = useState("2");
    const [blockedWordsText, setBlockedWordsText] = useState("");

    const load = useCallback(async () => {
        setLoading(true);
        setEndpointUnavailable(false);
        try {
            const qs = new URLSearchParams();
            if (statusFilter) qs.set("status", statusFilter);
            if (targetTypeFilter) qs.set("targetType", targetTypeFilter);
            if (reportedOnly) qs.set("reportedOnly", "true");
            if (search.trim()) qs.set("q", search.trim());
            const [sRes, cRes] = await Promise.allSettled([
                portalApi<{ total: number; reportedCount: number; byStatus: Record<string, number> }>(
                    API.admin.commentsStats
                ),
                portalApi<unknown>(`${API.admin.comments}?${qs.toString()}`),
            ]);
            const isMissing = (reason: unknown) => {
                const msg = reason instanceof Error ? reason.message : "";
                return (reason instanceof ApiError && reason.status === 404) || msg.includes("Cannot GET");
            };
            if (
                (sRes.status === "rejected" && isMissing(sRes.reason)) ||
                (cRes.status === "rejected" && isMissing(cRes.reason))
            ) {
                setEndpointUnavailable(true);
                setComments([]);
                setSelectedIds([]);
                return;
            }
            if (sRes.status === "fulfilled") setStats(sRes.value);
            if (cRes.status === "fulfilled") {
                setComments(extractItems(cRes.value));
                setSelectedIds([]);
            }
        } catch (err) {
            setFeedback({ type: "error", text: resolvePortalError(err, "خطا در دریافت دیدگاه‌ها") });
        } finally {
            setLoading(false);
        }
    }, [statusFilter, targetTypeFilter, reportedOnly, search]);

    useEffect(() => {
        void load();
    }, [load]);

    const moderate = async (id: string, status: string) => {
        await run(`mod-${id}-${status}`, async () => {
            try {
                await portalApi(API.admin.moderateComment(id), {
                    method: "PATCH",
                    body: JSON.stringify({ status }),
                });
                setFeedback({ type: "success", text: `وضعیت دیدگاه به «${COMMENT_STATUS_LABELS[status] ?? status}» تغییر کرد.` });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در تغییر وضعیت دیدگاه" });
            }
        });
    };

    const togglePin = async (id: string, currentlyPinned: boolean) => {
        await run(`pin-${id}`, async () => {
            try {
                await portalApi(API.admin.pinComment(id), {
                    method: "PATCH",
                    body: JSON.stringify({ isPinned: !currentlyPinned }),
                });
                setFeedback({ type: "success", text: !currentlyPinned ? "دیدگاه سنجاق شد." : "سنجاق دیدگاه برداشته شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در تغییر سنجاق" });
            }
        });
    };

    const removeComment = async (id: string) => {
        await run(`del-${id}`, async () => {
            try {
                await portalApi(API.admin.deleteComment(id), { method: "DELETE" });
                setFeedback({ type: "success", text: "دیدگاه حذف شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در حذف دیدگاه" });
            }
        });
    };

    const handleBulk = async (action: "APPROVE" | "REJECT" | "SPAM" | "HIDE" | "DELETE") => {
        if (selectedIds.length === 0) return;
        await run(`bulk-${action}`, async () => {
            try {
                await portalApi(API.admin.bulkModerateComments, {
                    method: "POST",
                    body: JSON.stringify({ commentIds: selectedIds, action }),
                });
                setFeedback({ type: "success", text: `عملیات گروهی روی ${selectedIds.length} دیدگاه انجام شد.` });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در عملیات گروهی" });
            }
        });
    };

    const handleReply = async (e: FormEvent) => {
        e.preventDefault();
        if (!replyTarget) return;
        await run(`reply-${replyTarget}`, async () => {
            try {
                await portalApi(API.admin.replyComment(replyTarget), {
                    method: "POST",
                    body: JSON.stringify({ body: replyBody.trim(), approveParent }),
                });
                setReplyTarget(null);
                setReplyBody("");
                setFeedback({ type: "success", text: "پاسخ رسمی مدیریت ثبت شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ثبت پاسخ" });
            }
        });
    };

    const handleSaveSettings = async (e: FormEvent) => {
        e.preventDefault();
        await run("save-settings", async () => {
            try {
                await portalApi(API.admin.commentSettingsByScope(scopeKey), {
                    method: "PUT",
                    body: JSON.stringify({
                        commentsEnabled,
                        requireApproval,
                        autoApproveVerifiedUsers,
                        allowGuestComments,
                        allowRatings,
                        maxNestingDepth: Math.max(1, Math.min(10, Number(maxNestingDepth) || 5)),
                        editWindowMinutes: Math.max(0, Math.min(1440, Number(editWindowMinutes) || 0)),
                        maxLinksAllowed: Math.max(0, Math.min(20, Number(maxLinksAllowed) || 0)),
                        blockedWords: blockedWordsText
                            .split(",")
                            .map((w) => w.trim())
                            .filter(Boolean),
                    }),
                });
                setSettingsOpen(false);
                setFeedback({ type: "success", text: `تنظیمات دیدگاه برای محدوده ${scopeKey} ذخیره شد.` });
            } catch (err) {
                setFeedback({ type: "error", text: resolvePortalError(err, "خطا در ذخیره تنظیمات") });
            }
        });
    };

    const toggleSelect = (id: string) => {
        setSelectedIds((prev) =>
            prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
        );
    };

    return (
        <div className="space-y-6">
            <SectionHeader
                title="مدیریت دیدگاه‌ها و نظرات"
                subtitle="تایید، رد، پاسخ رسمی، سنجاق‌کردن، مدیریت گزارش‌ها و تنظیمات ضداسپم برای مقالات، خدمات و آموزش‌ها."
                actions={
                    <div className="flex flex-wrap gap-2">
                        <Button variant="secondary" size="sm" onClick={() => setSettingsOpen(true)}>
                            <Settings2 className="h-4 w-4" />
                            تنظیمات دیدگاه‌ها
                        </Button>
                        <Button variant="secondary" size="sm" loading={isBusy("refresh")} onClick={() => void run("refresh", load)}>
                            <RefreshCw className="h-4 w-4" />
                            بروزرسانی
                        </Button>
                    </div>
                }
            />

            {endpointUnavailable && (
                <FeedbackBanner
                    type="info"
                    message="ماژول دیدگاه‌ها (/admin/comments) در مستندات OpenAPI تعریف شده اما پیاده‌سازی آن هنوز در سورس بک‌اند (apps/api/src/modules) اضافه نشده است. پس از افزودن ماژول به بک‌اند، این صفحه به‌صورت خودکار فعال می‌شود."
                />
            )}

            {feedback && (
                <FeedbackBanner type={feedback.type} message={feedback.text} onDismiss={() => setFeedback(null)} />
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard label="کل دیدگاه‌ها" value={stats.total} icon={<MessageSquare className="h-5 w-5" />} accent="cyan" />
                <StatCard label="در انتظار بررسی" value={stats.byStatus.PENDING ?? 0} icon={<RefreshCw className="h-5 w-5" />} accent="amber" />
                <StatCard label="تایید شده" value={stats.byStatus.APPROVED ?? 0} icon={<Check className="h-5 w-5" />} accent="emerald" />
                <StatCard label="گزارش‌شده" value={stats.reportedCount} icon={<ShieldAlert className="h-5 w-5" />} accent="rose" />
            </div>

            <GlassCard>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
                    <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="جستجو در متن یا نام..." />
                    <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                        <option value="">همه وضعیت‌ها</option>
                        {Object.entries(COMMENT_STATUS_LABELS).map(([k, v]) => (
                            <option key={k} value={k}>{v}</option>
                        ))}
                    </Select>
                    <Select value={targetTypeFilter} onChange={(e) => setTargetTypeFilter(e.target.value)}>
                        <option value="">همه بخش‌ها</option>
                        {COMMENT_TARGET_TYPES.map((t) => (
                            <option key={t.value} value={t.value}>{t.label}</option>
                        ))}
                    </Select>
                    <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300/80 px-3.5 py-2 text-xs font-bold text-slate-700 dark:border-white/15 dark:text-slate-200">
                        <input type="checkbox" checked={reportedOnly} onChange={(e) => setReportedOnly(e.target.checked)} className="h-4 w-4 accent-rose-600" />
                        فقط دیدگاه‌های گزارش‌شده
                    </label>
                </div>

                {selectedIds.length > 0 && (
                    <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl border border-cyan-300/60 bg-cyan-50/70 p-3 dark:border-cyan-400/30 dark:bg-cyan-950/30">
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                            {selectedIds.length} مورد انتخاب شده:
                        </span>
                        <Button size="sm" loading={isBusy("bulk-APPROVE")} onClick={() => void handleBulk("APPROVE")}>تایید همه</Button>
                        <Button size="sm" variant="secondary" loading={isBusy("bulk-REJECT")} onClick={() => void handleBulk("REJECT")}>رد همه</Button>
                        <Button size="sm" variant="secondary" loading={isBusy("bulk-SPAM")} onClick={() => void handleBulk("SPAM")}>اسپم</Button>
                        <Button size="sm" variant="danger" loading={isBusy("bulk-DELETE")} onClick={() => void handleBulk("DELETE")}>حذف</Button>
                    </div>
                )}
            </GlassCard>

            <GlassCard>
                {loading ? (
                    <LoadingInline />
                ) : comments.length === 0 ? (
                    <EmptyState title="دیدگاهی با این فیلتر یافت نشد" />
                ) : (
                    <div className="space-y-3">
                        {comments.map((c) => {
                            const id = String(c.id ?? "");
                            const status = String(c.status ?? "PENDING");
                            const author = (c.author ?? {}) as Record<string, unknown>;
                            const authorName =
                                [author.firstName, author.lastName].filter(Boolean).join(" ") ||
                                String(c.guestName ?? author.phone ?? "کاربر مهمان");
                            const pinned = Boolean(c.isPinned);
                            return (
                                <div key={id} className="rounded-2xl border border-slate-200/70 bg-white/60 p-4 dark:border-white/10 dark:bg-white/[0.03]">
                                    <div className="flex flex-wrap items-start justify-between gap-3">
                                        <div className="flex items-start gap-3">
                                            <input
                                                type="checkbox"
                                                checked={selectedIds.includes(id)}
                                                onChange={() => toggleSelect(id)}
                                                className="mt-1 h-4 w-4 accent-[#08738C]"
                                            />
                                            <div>
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="text-sm font-black text-slate-900 dark:text-white">{authorName}</span>
                                                    <StatusBadge status={status} />
                                                    <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600 dark:bg-white/10 dark:text-slate-300">
                                                        {String(c.targetType ?? "")}
                                                    </span>
                                                    {pinned && (
                                                        <span className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-zinc-100 px-2 py-0.5 text-[11px] font-bold text-zinc-700 dark:border-white/15 dark:bg-white/10 dark:text-zinc-200">
                                                            <Pin className="h-3 w-3" /> سنجاق‌شده
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="mt-2 text-sm leading-7 text-slate-700 dark:text-slate-200">{String(c.body ?? "")}</p>
                                            </div>
                                        </div>

                                        <div className="flex flex-wrap gap-1.5">
                                            <Button size="sm" loading={isBusy(`mod-${id}-APPROVED`)} onClick={() => void moderate(id, "APPROVED")}>
                                                <Check className="h-3.5 w-3.5" /> تایید
                                            </Button>
                                            <Button size="sm" variant="secondary" loading={isBusy(`mod-${id}-REJECTED`)} onClick={() => void moderate(id, "REJECTED")}>
                                                <X className="h-3.5 w-3.5" /> رد
                                            </Button>
                                            <Button size="sm" variant="secondary" loading={isBusy(`mod-${id}-HIDDEN`)} onClick={() => void moderate(id, "HIDDEN")}>
                                                <EyeOff className="h-3.5 w-3.5" />
                                            </Button>
                                            <Button size="sm" variant="secondary" onClick={() => setReplyTarget(id)}>
                                                <Reply className="h-3.5 w-3.5" /> پاسخ
                                            </Button>
                                            <Button size="sm" variant="secondary" loading={isBusy(`pin-${id}`)} onClick={() => void togglePin(id, pinned)}>
                                                <Pin className="h-3.5 w-3.5" />
                                            </Button>
                                            <Button size="sm" variant="danger" loading={isBusy(`del-${id}`)} onClick={() => void removeComment(id)}>
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </Button>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </GlassCard>

            <Modal open={Boolean(replyTarget)} onClose={() => setReplyTarget(null)} title="ارسال پاسخ رسمی مدیریت">
                <form onSubmit={handleReply} className="space-y-4">
                    <Field label="متن پاسخ">
                        <Textarea value={replyBody} onChange={(e) => setReplyBody(e.target.value)} required />
                    </Field>
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                        <input type="checkbox" checked={approveParent} onChange={(e) => setApproveParent(e.target.checked)} className="h-4 w-4 accent-[#08738C]" />
                        دیدگاه والد همزمان تایید شود
                    </label>
                    <div className="flex justify-end gap-2">
                        <Button variant="secondary" type="button" onClick={() => setReplyTarget(null)}>انصراف</Button>
                        <Button type="submit" loading={Boolean(replyTarget && isBusy(`reply-${replyTarget}`))}>ارسال پاسخ</Button>
                    </div>
                </form>
            </Modal>

            <Modal open={settingsOpen} onClose={() => setSettingsOpen(false)} title="تنظیمات ماژول دیدگاه‌ها">
                <form onSubmit={handleSaveSettings} className="space-y-4">
                    <Field label="محدوده تنظیمات">
                        <Select value={scopeKey} onChange={(e) => setScopeKey(e.target.value)}>
                            <option value="GLOBAL">سراسری (GLOBAL)</option>
                            {COMMENT_TARGET_TYPES.map((t) => (
                                <option key={t.value} value={t.value}>{t.label} ({t.value})</option>
                            ))}
                        </Select>
                    </Field>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <label className="flex cursor-pointer items-center gap-2 text-xs font-bold"><input type="checkbox" checked={commentsEnabled} onChange={(e) => setCommentsEnabled(e.target.checked)} className="h-4 w-4 accent-zinc-900 dark:accent-white" /> فعال بودن دیدگاه‌ها</label>
                        <label className="flex cursor-pointer items-center gap-2 text-xs font-bold"><input type="checkbox" checked={requireApproval} onChange={(e) => setRequireApproval(e.target.checked)} className="h-4 w-4 accent-zinc-900 dark:accent-white" /> نیاز به تایید ادمین</label>
                        <label className="flex cursor-pointer items-center gap-2 text-xs font-bold"><input type="checkbox" checked={autoApproveVerifiedUsers} onChange={(e) => setAutoApproveVerifiedUsers(e.target.checked)} className="h-4 w-4 accent-zinc-900 dark:accent-white" /> تایید خودکار کاربران احرازشده</label>
                        <label className="flex cursor-pointer items-center gap-2 text-xs font-bold"><input type="checkbox" checked={allowGuestComments} onChange={(e) => setAllowGuestComments(e.target.checked)} className="h-4 w-4 accent-zinc-900 dark:accent-white" /> اجازه نظر کاربر مهمان</label>
                        <label className="flex cursor-pointer items-center gap-2 text-xs font-bold"><input type="checkbox" checked={allowRatings} onChange={(e) => setAllowRatings(e.target.checked)} className="h-4 w-4 accent-zinc-900 dark:accent-white" /> فعال بودن امتیازدهی</label>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <Field label="حداکثر لینک مجاز">
                            <Input type="number" min={0} max={20} value={maxLinksAllowed} onChange={(e) => setMaxLinksAllowed(e.target.value)} dir="ltr" />
                        </Field>
                        <Field label="عمق پاسخ‌های تودرتو">
                            <Input type="number" min={1} max={10} value={maxNestingDepth} onChange={(e) => setMaxNestingDepth(e.target.value)} dir="ltr" />
                        </Field>
                        <Field label="مهلت ویرایش (دقیقه)">
                            <Input type="number" min={0} max={1440} value={editWindowMinutes} onChange={(e) => setEditWindowMinutes(e.target.value)} dir="ltr" />
                        </Field>
                    </div>
                    <Field label="کلمات مسدودشده (با کاما جدا کنید)">
                        <Textarea value={blockedWordsText} onChange={(e) => setBlockedWordsText(e.target.value)} placeholder="spam, casino, ..." />
                    </Field>
                    <div className="flex justify-end gap-2">
                        <Button variant="secondary" type="button" onClick={() => setSettingsOpen(false)}>بستن</Button>
                        <Button type="submit" loading={isBusy("save-settings")}>ذخیره تنظیمات</Button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
