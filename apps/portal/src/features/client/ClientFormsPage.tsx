import { useCallback, useEffect, useState } from "react";
import { FileQuestion, RefreshCw } from "lucide-react";
import { extractItems, portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { useAuth } from "../../shared/auth/authContext";
import { useBusy } from "../../shared/hooks/useBusy";
import {
    Button,
    EmptyState,
    GlassCard,
    LoadingInline,
    SectionHeader,
    StatusBadge,
} from "../../shared/components/UiPrimitives";

export default function ClientFormsPage() {
    const { activeProjectId } = useAuth();
    const [forms, setForms] = useState<Array<Record<string, unknown>>>([]);
    const [submissions, setSubmissions] = useState<Array<Record<string, unknown>>>([]);
    const [loading, setLoading] = useState(true);
    const { isBusy, run } = useBusy();

    const load = useCallback(async () => {
        if (!activeProjectId) {
            setLoading(false);
            return;
        }
        setLoading(true);
        try {
            const [fRes, sRes] = await Promise.allSettled([
                portalApi<unknown>(API.projects.formsApplicable(activeProjectId)),
                portalApi<unknown>(API.projects.formsSubmissions(activeProjectId)),
            ]);
            if (fRes.status === "fulfilled") setForms(extractItems(fRes.value));
            if (sRes.status === "fulfilled") setSubmissions(extractItems(sRes.value));
        } finally {
            setLoading(false);
        }
    }, [activeProjectId]);

    useEffect(() => {
        void load();
    }, [load]);

    return (
        <div className="space-y-6">
            <SectionHeader
                title="فرم‌های پروژه"
                subtitle="فرم‌های نیازمند تکمیل و تاریخچه پاسخ‌های ارسال‌شده شما برای پروژه فعال."
                actions={
                    <Button variant="secondary" size="sm" loading={isBusy("refresh")} onClick={() => void run("refresh", load)}>
                        <RefreshCw className="h-4 w-4" /> بروزرسانی
                    </Button>
                }
            />
            {!activeProjectId ? (
                <GlassCard><EmptyState title="پروژه فعالی انتخاب نشده است" /></GlassCard>
            ) : loading ? (
                <GlassCard><LoadingInline /></GlassCard>
            ) : (
                <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                    <GlassCard>
                        <h2 className="mb-4 flex items-center gap-2 text-base font-black text-slate-900 dark:text-white">
                            <FileQuestion className="h-5 w-5 text-[#08738C] dark:text-cyan-400" />
                            فرم‌های قابل تکمیل ({forms.length})
                        </h2>
                        {forms.length === 0 ? <EmptyState title="فرم فعالی برای این پروژه وجود ندارد" /> : (
                            <div className="space-y-3">
                                {forms.map((f) => (
                                    <div key={String(f.id)} className="rounded-2xl border border-slate-200/70 p-4 dark:border-white/10">
                                        <p className="text-sm font-black text-slate-900 dark:text-white">{String(f.title ?? f.name ?? f.id)}</p>
                                    </div>
                                ))}
                            </div>
                        )}
                    </GlassCard>
                    <GlassCard>
                        <h2 className="mb-4 text-base font-black text-slate-900 dark:text-white">پاسخ‌های ارسال‌شده ({submissions.length})</h2>
                        {submissions.length === 0 ? <EmptyState title="پاسخی ثبت نشده است" /> : (
                            <div className="space-y-3">
                                {submissions.map((s) => (
                                    <div key={String(s.id)} className="flex items-center justify-between rounded-2xl border border-slate-200/70 p-4 dark:border-white/10">
                                        <span className="text-sm font-bold text-slate-900 dark:text-white">{String(s.formTitle ?? s.id)}</span>
                                        <StatusBadge status={String(s.status ?? "PENDING")} />
                                    </div>
                                ))}
                            </div>
                        )}
                    </GlassCard>
                </div>
            )}
        </div>
    );
}
