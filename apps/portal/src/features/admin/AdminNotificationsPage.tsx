import { useState, type FormEvent } from "react";
import { Bell, Send } from "lucide-react";
import { portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { useBusy } from "../../shared/hooks/useBusy";
import {
    Button,
    FeedbackBanner,
    Field,
    GlassCard,
    Input,
    SectionHeader,
    Textarea,
} from "../../shared/components/UiPrimitives";

export default function AdminNotificationsPage() {
    const [title, setTitle] = useState("");
    const [body, setBody] = useState("");
    const [targetUserId, setTargetUserId] = useState("");
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const { isBusy, run } = useBusy();

    const handleSend = async (e: FormEvent) => {
        e.preventDefault();
        setFeedback(null);
        await run("send-notif", async () => {
            try {
                await portalApi(API.notifications.adminSend, {
                    method: "POST",
                    body: JSON.stringify({
                        title: title.trim(),
                        body: body.trim(),
                        userId: targetUserId.trim() || undefined,
                    }),
                });
                setTitle("");
                setBody("");
                setTargetUserId("");
                setFeedback({ type: "success", text: "اعلان با موفقیت ارسال شد." });
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ارسال اعلان" });
            }
        });
    };

    return (
        <div className="space-y-6">
            <SectionHeader
                title="ارسال اعلان سیستمی و پوش"
                subtitle="ارسال اعلان مستقیم به یک کاربر خاص یا ارسال عمومی به کاربران."
            />
            {feedback && (
                <FeedbackBanner type={feedback.type} message={feedback.text} onDismiss={() => setFeedback(null)} />
            )}
            <GlassCard className="w-full">
                <h2 className="mb-4 flex items-center gap-2 text-base font-black text-zinc-900 dark:text-white">
                    <Bell className="h-5 w-5 text-zinc-700 dark:text-zinc-200" />
                    فرم ارسال اعلان
                </h2>
                <form onSubmit={handleSend} className="space-y-4">
                    <Field label="عنوان اعلان">
                        <Input value={title} onChange={(e) => setTitle(e.target.value)} required />
                    </Field>
                    <Field label="متن اعلان">
                        <Textarea value={body} onChange={(e) => setBody(e.target.value)} required />
                    </Field>
                    <Field label="شناسه کاربر گیرنده (اختیاری)" hint="خالی بگذارید تا به همه کاربران ارسال شود">
                        <Input value={targetUserId} onChange={(e) => setTargetUserId(e.target.value)} dir="ltr" placeholder="UUID کاربر" />
                    </Field>
                    <Button type="submit" loading={isBusy("send-notif")}>
                        <Send className="h-4 w-4" />
                        ارسال اعلان
                    </Button>
                </form>
            </GlassCard>
        </div>
    );
}
