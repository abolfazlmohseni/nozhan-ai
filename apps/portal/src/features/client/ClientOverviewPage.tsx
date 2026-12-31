import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
    ArrowLeft,
    CreditCard,
    FileSignature,
    FolderKanban,
    Headphones,
    PackagePlus,
    Wallet,
} from "lucide-react";
import { portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { useAuth } from "../../shared/auth/authContext";
import { extractItems, formatDateFa, formatIrr } from "../../shared/security/url";
import {
    Button,
    EmptyState,
    FeedbackBanner,
    GlassCard,
    LoadingInline,
    SectionHeader,
    StatCard,
    StatusBadge,
} from "../../shared/components/UiPrimitives";

interface ProjectRow {
    id: string;
    name?: string;
    title?: string;
    status?: string;
    code?: string;
    updatedAt?: string;
}

interface InvoiceRow {
    id: string;
    number?: string;
    totalAmount?: number | string;
    status?: string;
    createdAt?: string;
}

interface TicketRow {
    id: string;
    subject?: string;
    status?: string;
    createdAt?: string;
}

export default function ClientOverviewPage() {
    const { me, activeCompanyId } = useAuth();
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [walletBalance, setWalletBalance] = useState<number | string>(0);
    const [projects, setProjects] = useState<ProjectRow[]>([]);
    const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
    const [tickets, setTickets] = useState<TicketRow[]>([]);

    const load = useCallback(async () => {
        if (!activeCompanyId) {
            setLoading(false);
            return;
        }
        setLoading(true);
        setError(null);
        try {
            const [wRes, pRes, iRes, tRes] = await Promise.allSettled([
                portalApi<{ balance?: number | string; availableBalance?: number | string }>(
                    API.companies.wallet(activeCompanyId)
                ),
                portalApi<unknown>(API.companies.projects(activeCompanyId)),
                portalApi<unknown>(API.companies.invoices(activeCompanyId)),
                portalApi<unknown>(API.companies.tickets(activeCompanyId)),
            ]);

            if (wRes.status === "fulfilled" && wRes.value) {
                setWalletBalance(
                    wRes.value.availableBalance ?? wRes.value.balance ?? 0
                );
            }
            if (pRes.status === "fulfilled") {
                setProjects(extractItems<ProjectRow>(pRes.value));
            }
            if (iRes.status === "fulfilled") {
                setInvoices(extractItems<InvoiceRow>(iRes.value));
            }
            if (tRes.status === "fulfilled") {
                setTickets(extractItems<TicketRow>(tRes.value));
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : "خطا در دریافت خلاصه داشبورد");
        } finally {
            setLoading(false);
        }
    }, [activeCompanyId]);

    useEffect(() => {
        void load();
    }, [load]);

    const openInvoices = invoices.filter((i) =>
        ["ISSUED", "OPEN", "PENDING", "UNPAID"].some((k) =>
            (i.status ?? "").toUpperCase().includes(k)
        )
    );
    const openTickets = tickets.filter(
        (t) => !(t.status ?? "").toUpperCase().includes("CLOSED")
    );

    const displayName =
        me?.user?.fullName || me?.user?.firstName || me?.user?.phone || "کاربر گرامی";

    return (
        <div>
            <SectionHeader
                title={`سلام، ${displayName}`}
                subtitle="خلاصهٔ وضعیت کیف پول، پروژه‌های فعال، فاکتورها و تیکت‌های پشتیبانی شما"
                actions={
                    <Link to="/client/packages">
                        <Button>
                            <PackagePlus className="h-4 w-4" />
                            سفارش پکیج سفارشی
                        </Button>
                    </Link>
                }
            />

            {error && (
                <FeedbackBanner
                    type="error"
                    message={error}
                    onDismiss={() => setError(null)}
                />
            )}

            {!activeCompanyId && !loading && (
                <FeedbackBanner
                    type="info"
                    message="هنوز شرکتی به حساب شما متصل نشده است. پس از ثبت اولین سفارش یا اتصال توسط مدیر، اطلاعات این بخش نمایش داده می‌شود."
                />
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard
                    label="موجودی کیف پول"
                    value={formatIrr(walletBalance)}
                    icon={<Wallet className="h-5 w-5" />}
                    accent="emerald"
                />
                <StatCard
                    label="پروژه‌های ثبت‌شده"
                    value={projects.length}
                    icon={<FolderKanban className="h-5 w-5" />}
                    accent="cyan"
                />
                <StatCard
                    label="فاکتورهای باز"
                    value={openInvoices.length}
                    icon={<CreditCard className="h-5 w-5" />}
                    accent="amber"
                />
                <StatCard
                    label="تیکت‌های فعال"
                    value={openTickets.length}
                    icon={<Headphones className="h-5 w-5" />}
                    accent="neutral"
                />
            </div>

            {loading ? (
                <LoadingInline />
            ) : (
                <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-2">
                    <GlassCard>
                        <div className="mb-4 flex items-center justify-between">
                            <h2 className="text-base font-black text-slate-900 dark:text-white">
                                پروژه‌های اخیر
                            </h2>
                            <Link
                                to="/client/projects"
                                className="inline-flex items-center gap-1 text-xs font-bold text-[#08738C] hover:underline dark:text-cyan-400"
                            >
                                مشاهده همه
                                <ArrowLeft className="h-3.5 w-3.5" />
                            </Link>
                        </div>
                        {projects.length === 0 ? (
                            <EmptyState
                                title="هنوز پروژه‌ای ثبت نشده"
                                description="از بخش پروژه‌ها می‌توانید پروژه جدید ایجاد کنید."
                            />
                        ) : (
                            <div className="space-y-2.5">
                                {projects.slice(0, 5).map((p) => (
                                    <div
                                        key={p.id}
                                        className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/70 bg-white/45 px-4 py-3 dark:border-white/10 dark:bg-white/5"
                                    >
                                        <div className="min-w-0">
                                            <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                                                {p.name || p.title || p.id}
                                            </p>
                                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                                {p.code || formatDateFa(p.updatedAt)}
                                            </p>
                                        </div>
                                        <StatusBadge status={p.status} />
                                    </div>
                                ))}
                            </div>
                        )}
                    </GlassCard>

                    <GlassCard>
                        <div className="mb-4 flex items-center justify-between">
                            <h2 className="text-base font-black text-slate-900 dark:text-white">
                                دسترسی سریع
                            </h2>
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            {[
                                {
                                    to: "/client/contracts",
                                    label: "قراردادها و امضای OTP",
                                    icon: <FileSignature className="h-5 w-5" />,
                                },
                                {
                                    to: "/client/billing",
                                    label: "فاکتورها و ثبت فیش واریز",
                                    icon: <CreditCard className="h-5 w-5" />,
                                },
                                {
                                    to: "/client/tickets",
                                    label: "ارسال تیکت پشتیبانی",
                                    icon: <Headphones className="h-5 w-5" />,
                                },
                                {
                                    to: "/client/packages",
                                    label: "ساخت پکیج سفارشی",
                                    icon: <PackagePlus className="h-5 w-5" />,
                                },
                            ].map((q) => (
                                <Link
                                    key={q.to}
                                    to={q.to}
                                    className="flex items-center gap-3 rounded-2xl border border-slate-200/70 bg-white/50 p-4 text-sm font-bold text-slate-800 transition hover:border-cyan-400/50 hover:bg-white dark:border-white/10 dark:bg-white/5 dark:text-slate-100 dark:hover:bg-white/10"
                                >
                                    <span className="text-[#08738C] dark:text-cyan-400">
                                        {q.icon}
                                    </span>
                                    <span>{q.label}</span>
                                </Link>
                            ))}
                        </div>
                    </GlassCard>
                </div>
            )}
        </div>
    );
}
