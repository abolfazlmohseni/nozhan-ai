import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Plus, RefreshCw } from "lucide-react";
import { portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { extractItems } from "../../shared/security/url";
import { useBusy } from "../../shared/hooks/useBusy";
import { AcademyCapabilitySelect } from "../../shared/components/Pickers";
import {
    Button,
    EmptyState,
    FeedbackBanner,
    Field,
    GlassCard,
    Input,
    LoadingInline,
    SectionHeader,
    Tabs,
} from "../../shared/components/UiPrimitives";

export default function AdminAcademyPage() {
    const [tab, setTab] = useState("tutorials");
    const [caps, setCaps] = useState<Array<Record<string, unknown>>>([]);
    const [tutorials, setTutorials] = useState<Array<Record<string, unknown>>>([]);
    const [missing, setMissing] = useState<Array<Record<string, unknown>>>([]);
    const [capName, setCapName] = useState("");
    const [tutTitle, setTutTitle] = useState("");
    const [tutCapId, setTutCapId] = useState("");
    const [loading, setLoading] = useState(true);
    const { isBusy, run } = useBusy();
    const [feedback, setFeedback] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const [cRes, tRes, mRes] = await Promise.allSettled([
                portalApi<unknown>(API.admin.academyCapabilities),
                portalApi<unknown>(API.admin.academyTutorials),
                portalApi<unknown>(API.admin.academyMissingVideos),
            ]);
            if (cRes.status === "fulfilled") setCaps(extractItems(cRes.value));
            if (tRes.status === "fulfilled") setTutorials(extractItems(tRes.value));
            if (mRes.status === "fulfilled") setMissing(extractItems(mRes.value));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    const handleCreateCap = async (e: FormEvent) => {
        e.preventDefault();
        await run("create-cap", async () => {
            try {
                await portalApi(API.admin.academyCapabilities, {
                    method: "POST",
                    body: JSON.stringify({ name: capName.trim() }),
                });
                setCapName("");
                setFeedback({ type: "success", text: "قابلیت آموزشی ثبت شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ثبت قابلیت" });
            }
        });
    };

    const handleCreateTut = async (e: FormEvent) => {
        e.preventDefault();
        await run("create-tut", async () => {
            try {
                await portalApi(API.admin.academyTutorials, {
                    method: "POST",
                    body: JSON.stringify({ title: tutTitle.trim(), capabilityId: tutCapId || undefined }),
                });
                setTutTitle("");
                setTutCapId("");
                setFeedback({ type: "success", text: "درس آموزشی ایجاد شد." });
                await load();
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ایجاد درس" });
            }
        });
    };

    return (
        <div>
            <SectionHeader
                title="آکادمی، قابلیت‌های آموزشی و ویدیوهای مفقود"
                subtitle="مدیریت آموزش‌های اختصاصی مشتریان و پایش ویدیوهای تکمیل‌نشده"
                actions={
                    <Button variant="secondary" onClick={() => void load()}>
                        <RefreshCw className="h-4 w-4" />
                    </Button>
                }
            />
            {feedback && (
                <FeedbackBanner type={feedback.type} message={feedback.text} onDismiss={() => setFeedback(null)} />
            )}

            <Tabs
                active={tab}
                onChange={setTab}
                tabs={[
                    { id: "tutorials", label: "آموزش‌ها", badge: tutorials.length },
                    { id: "capabilities", label: "قابلیت‌ها", badge: caps.length },
                    { id: "missing", label: "ویدیوهای مفقود", badge: missing.length },
                ]}
            />

            {loading ? <LoadingInline /> : tab === "tutorials" ? (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                    <GlassCard>
                        <form onSubmit={handleCreateTut} className="space-y-3">
                            <Field label="عنوان درس"><Input value={tutTitle} onChange={(e) => setTutTitle(e.target.value)} required /></Field>
                            <Field label="انتخاب قابلیت آموزشی (اختیاری)"><AcademyCapabilitySelect value={tutCapId} onChange={setTutCapId} /></Field>
                            <Button type="submit" loading={isBusy("create-tut")}><Plus className="h-4 w-4" /> افزودن درس</Button>
                        </form>
                    </GlassCard>
                    <GlassCard>
                        {tutorials.length === 0 ? <EmptyState title="درسی ثبت نشده" /> : (
                            <div className="space-y-2">
                                {tutorials.map((t, i) => (
                                    <div key={String(t.id ?? i)} className="rounded-2xl border border-slate-200/70 p-3 dark:border-white/10">
                                        <p className="text-sm font-bold">{String(t.title ?? t.id)}</p>
                                    </div>
                                ))}
                            </div>
                        )}
                    </GlassCard>
                </div>
            ) : tab === "capabilities" ? (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                    <GlassCard>
                        <form onSubmit={handleCreateCap} className="space-y-3">
                            <Field label="نام قابلیت آموزشی"><Input value={capName} onChange={(e) => setCapName(e.target.value)} required /></Field>
                            <Button type="submit" loading={isBusy("create-cap")}><Plus className="h-4 w-4" /> افزودن</Button>
                        </form>
                    </GlassCard>
                    <GlassCard>
                        {caps.length === 0 ? <EmptyState title="قابلیتی ثبت نشده" /> : (
                            <div className="space-y-2">
                                {caps.map((c, i) => (
                                    <div key={String(c.id ?? i)} className="rounded-2xl border border-slate-200/70 p-3 dark:border-white/10">
                                        <p className="text-sm font-bold">{String(c.name ?? c.title ?? c.id)}</p>
                                        <p className="text-xs text-slate-500" dir="ltr">{String(c.id ?? "")}</p>
                                    </div>
                                ))}
                            </div>
                        )}
                    </GlassCard>
                </div>
            ) : (
                <GlassCard>
                    {missing.length === 0 ? <EmptyState title="هیچ ویدیوی مفقودی وجود ندارد" /> : (
                        <div className="space-y-2">
                            {missing.map((m, i) => (
                                <div key={String(m.id ?? i)} className="rounded-2xl border border-rose-300/60 bg-rose-500/8 p-3 text-sm font-bold text-rose-800 dark:border-rose-400/25 dark:text-rose-200">
                                    {String(m.title ?? m.name ?? m.id)}
                                </div>
                            ))}
                        </div>
                    )}
                </GlassCard>
            )}
        </div>
    );
}
