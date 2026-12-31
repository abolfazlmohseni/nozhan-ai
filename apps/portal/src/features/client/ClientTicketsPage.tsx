import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Lock, Paperclip, Plus, Send } from "lucide-react";
import { portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { useAuth } from "../../shared/auth/authContext";
import { extractItems, formatBytes, formatDateFa } from "../../shared/security/url";
import { useBusy } from "../../shared/hooks/useBusy";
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
    StatusBadge,
    Textarea,
} from "../../shared/components/UiPrimitives";

interface Department {
    id: string;
    name?: string;
    title?: string;
}

interface TicketRow {
    id: string;
    subject?: string;
    status?: string;
    priority?: string;
    createdByIp?: string;
    createdAt?: string;
}

interface TicketMessage {
    id?: string;
    body?: string;
    message?: string;
    senderName?: string;
    senderIp?: string;
    createdAt?: string;
}

export default function ClientTicketsPage() {
    const { activeCompanyId } = useAuth();
    const [departments, setDepartments] = useState<Department[]>([]);
    const [tickets, setTickets] = useState<TicketRow[]>([]);
    const [selectedId, setSelectedId] = useState<string>("");
    const [messages, setMessages] = useState<TicketMessage[]>([]);
    const [selectedTicket, setSelectedTicket] = useState<TicketRow | null>(null);
    const [uploadLimit, setUploadLimit] = useState<number | null>(null);

    const [createOpen, setCreateOpen] = useState(false);
    const [subject, setSubject] = useState("");
    const [departmentId, setDepartmentId] = useState("");
    const [priority, setPriority] = useState("NORMAL");
    const [body, setBody] = useState("");
    const [replyBody, setReplyBody] = useState("");
    const [attachmentFile, setAttachmentFile] = useState<File | null>(null);

    const [loading, setLoading] = useState(true);
    const { isBusy, run } = useBusy();
    const [feedback, setFeedback] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);

    const load = useCallback(async () => {
        if (!activeCompanyId) {
            setLoading(false);
            return;
        }
        setLoading(true);
        try {
            const [tRes, dRes, lRes] = await Promise.allSettled([
                portalApi<unknown>(API.companies.tickets(activeCompanyId)),
                portalApi<unknown>(API.companies.supportDepartments(activeCompanyId)),
                portalApi<{ maxFileSizeBytes?: number; ticketAttachmentMaxBytes?: number }>(
                    API.storage.uploadLimits
                ),
            ]);
            if (tRes.status === "fulfilled") {
                const list = extractItems<TicketRow>(tRes.value);
                setTickets(list);
                setSelectedId((prev) => prev || list[0]?.id || "");
            }
            if (dRes.status === "fulfilled") {
                const list = extractItems<Department>(dRes.value);
                setDepartments(list);
                if (list[0]?.id) setDepartmentId((prev) => prev || list[0].id);
            }
            if (lRes.status === "fulfilled" && lRes.value) {
                setUploadLimit(
                    lRes.value.ticketAttachmentMaxBytes ?? lRes.value.maxFileSizeBytes ?? null
                );
            }
        } finally {
            setLoading(false);
        }
    }, [activeCompanyId]);

    const loadThread = useCallback(async (tid: string) => {
        if (!tid) return;
        try {
            const detail = await portalApi<TicketRow & { messages?: TicketMessage[] }>(
                API.support.ticket(tid)
            );
            setSelectedTicket(detail);
            setMessages(Array.isArray(detail?.messages) ? detail.messages : []);
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در بارگذاری تیکت" });
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    useEffect(() => {
        if (selectedId) void loadThread(selectedId);
    }, [selectedId, loadThread]);

    const uploadAttachmentIfAny = async (): Promise<string | undefined> => {
        if (!attachmentFile) return undefined;
        if (uploadLimit && attachmentFile.size > uploadLimit) {
            throw new Error(`حجم فایل بیش از سقف مجاز (${formatBytes(uploadLimit)}) است.`);
        }
        const fd = new FormData();
        fd.append("file", attachmentFile);
        fd.append("category", "TICKET_ATTACHMENT");
        const uploaded = await portalApi<{ id?: string; assetId?: string }>(
            API.storage.upload,
            { method: "POST", body: fd }
        );
        return uploaded?.id || uploaded?.assetId;
    };

    const handleCreate = async (e: FormEvent) => {
        e.preventDefault();
        if (!activeCompanyId || !subject.trim() || !body.trim()) return;
        await run("create", async () => {
            try {
                const assetId = await uploadAttachmentIfAny();
                await portalApi(API.companies.tickets(activeCompanyId), {
                    method: "POST",
                    body: JSON.stringify({
                        subject: subject.trim(),
                        departmentId: departmentId || undefined,
                        priority,
                        body: body.trim(),
                        attachmentAssetIds: assetId ? [assetId] : undefined,
                    }),
                });
                setCreateOpen(false);
                setSubject("");
                setBody("");
                setAttachmentFile(null);
                setFeedback({ type: "success", text: "تیکت جدید با موفقیت ثبت شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ثبت تیکت" });
            }
        });
    };

    const handleReply = async (e: FormEvent) => {
        e.preventDefault();
        if (!selectedId || !replyBody.trim()) return;
        await run("reply", async () => {
            try {
                const assetId = await uploadAttachmentIfAny();
                await portalApi(API.support.ticketMessages(selectedId), {
                    method: "POST",
                    body: JSON.stringify({
                        body: replyBody.trim(),
                        attachmentAssetIds: assetId ? [assetId] : undefined,
                    }),
                });
                setReplyBody("");
                setAttachmentFile(null);
                setFeedback({ type: "success", text: "پاسخ شما ارسال شد." });
                await loadThread(selectedId);
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ارسال پاسخ" });
            }
        });
    };

    const handleClose = async () => {
        if (!selectedId) return;
        await run("close", async () => {
            try {
                await portalApi(API.support.ticketClose(selectedId), { method: "POST" });
                setFeedback({ type: "info", text: "تیکت بسته شد." });
                await load();
                await loadThread(selectedId);
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در بستن تیکت" });
            }
        });
    };

    return (
        <div>
            <SectionHeader
                title="پشتیبانی و تیکت‌ها"
                subtitle={
                    uploadLimit
                        ? `سقف مجاز پیوست فایل: ${formatBytes(uploadLimit)}`
                        : "ارتباط مستقیم با دپارتمان‌های فنی، مالی و فروش"
                }
                actions={
                    <Button onClick={() => setCreateOpen(true)} disabled={!activeCompanyId}>
                        <Plus className="h-4 w-4" />
                        تیکت جدید
                    </Button>
                }
            />

            {feedback && (
                <FeedbackBanner type={feedback.type} message={feedback.text} onDismiss={() => setFeedback(null)} />
            )}

            {loading ? (
                <LoadingInline />
            ) : (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                    <GlassCard>
                        <h2 className="mb-3 text-base font-black text-slate-900 dark:text-white">
                            لیست تیکت‌ها
                        </h2>
                        {tickets.length === 0 ? (
                            <EmptyState title="تیکتی ثبت نشده است" />
                        ) : (
                            <div className="space-y-2">
                                {tickets.map((t) => (
                                    <button
                                        key={t.id}
                                        type="button"
                                        onClick={() => setSelectedId(t.id)}
                                        className={`w-full rounded-2xl border p-3.5 text-right transition ${
                                            t.id === selectedId
                                                ? "border-cyan-400/60 bg-cyan-500/10"
                                                : "border-slate-200/70 hover:bg-slate-900/5 dark:border-white/10 dark:hover:bg-white/5"
                                        }`}
                                    >
                                        <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                                            {t.subject || t.id}
                                        </p>
                                        <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500">
                                            <span>{formatDateFa(t.createdAt)}</span>
                                            <StatusBadge status={t.status} />
                                        </div>
                                    </button>
                                ))}
                            </div>
                        )}
                    </GlassCard>

                    <GlassCard className="lg:col-span-2">
                        {!selectedTicket ? (
                            <EmptyState title="یک تیکت را برای مشاهده گفتگو انتخاب کنید" />
                        ) : (
                            <div className="space-y-4">
                                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 pb-3 dark:border-white/10">
                                    <div>
                                        <h2 className="text-base font-black text-slate-900 dark:text-white">
                                            {selectedTicket.subject}
                                        </h2>
                                        <p className="text-xs text-slate-500" dir="ltr">
                                            {selectedTicket.createdByIp ? `IP: ${selectedTicket.createdByIp}` : selectedTicket.id}
                                        </p>
                                    </div>
                                    <div className="flex gap-2">
                                        <StatusBadge status={selectedTicket.status} />
                                        <Button size="sm" variant="secondary" loading={isBusy("close")} onClick={() => void handleClose()}>
                                            <Lock className="h-3.5 w-3.5" />
                                            بستن تیکت
                                        </Button>
                                    </div>
                                </div>

                                <div className="max-h-96 space-y-3 overflow-y-auto">
                                    {messages.map((m, i) => (
                                        <div key={m.id || i} className="rounded-2xl border border-slate-200/70 bg-white/45 p-3.5 dark:border-white/10 dark:bg-white/5">
                                            <div className="mb-1 flex items-center justify-between text-xs text-slate-500">
                                                <span className="font-bold text-slate-800 dark:text-slate-100">
                                                    {m.senderName || "کاربر"}
                                                </span>
                                                <span dir="ltr">
                                                    {m.senderIp ? `${m.senderIp} · ` : ""}
                                                    {formatDateFa(m.createdAt)}
                                                </span>
                                            </div>
                                            <p className="whitespace-pre-wrap text-sm leading-7 text-slate-700 dark:text-slate-200">
                                                {m.body || m.message}
                                            </p>
                                        </div>
                                    ))}
                                </div>

                                <form onSubmit={handleReply} className="space-y-3 border-t border-slate-200/70 pt-3 dark:border-white/10">
                                    <Textarea
                                        value={replyBody}
                                        onChange={(e) => setReplyBody(e.target.value)}
                                        placeholder="پاسخ خود را بنویسید..."
                                        required
                                    />
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300">
                                            <Paperclip className="h-4 w-4" />
                                            <span>{attachmentFile ? attachmentFile.name : "افزودن پیوست"}</span>
                                            <input
                                                type="file"
                                                className="hidden"
                                                onChange={(e) => setAttachmentFile(e.target.files?.[0] ?? null)}
                                            />
                                        </label>
                                        <Button type="submit" loading={isBusy("reply")}>
                                            <Send className="h-4 w-4" />
                                            ارسال پاسخ
                                        </Button>
                                    </div>
                                </form>
                            </div>
                        )}
                    </GlassCard>
                </div>
            )}

            <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="ثبت تیکت جدید">
                <form onSubmit={handleCreate} className="space-y-3">
                    <Field label="موضوع">
                        <Input value={subject} onChange={(e) => setSubject(e.target.value)} required />
                    </Field>
                    <div className="grid grid-cols-2 gap-3">
                        <Field label="دپارتمان">
                            <Select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
                                {departments.length === 0 && <option value="">پیش‌فرض</option>}
                                {departments.map((d) => (
                                    <option key={d.id} value={d.id}>
                                        {d.title || d.name || d.id}
                                    </option>
                                ))}
                            </Select>
                        </Field>
                        <Field label="اولویت">
                            <Select value={priority} onChange={(e) => setPriority(e.target.value)}>
                                <option value="LOW">کم</option>
                                <option value="NORMAL">عادی</option>
                                <option value="HIGH">بالا</option>
                                <option value="URGENT">فوری</option>
                            </Select>
                        </Field>
                    </div>
                    <Field label="شرح پیام">
                        <Textarea value={body} onChange={(e) => setBody(e.target.value)} required />
                    </Field>
                    <Field label="فایل پیوست (اختیاری)">
                        <Input type="file" onChange={(e) => setAttachmentFile(e.target.files?.[0] ?? null)} />
                    </Field>
                    <div className="flex justify-end gap-2">
                        <Button variant="secondary" onClick={() => setCreateOpen(false)}>انصراف</Button>
                        <Button type="submit" loading={isBusy("create")}>ثبت تیکت</Button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
