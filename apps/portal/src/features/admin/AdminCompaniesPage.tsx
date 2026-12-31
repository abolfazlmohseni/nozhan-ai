import { useState, type FormEvent } from "react";
import { Building2, CheckCircle2, PlusCircle } from "lucide-react";
import { Link } from "react-router-dom";
import { portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { useBusy } from "../../shared/hooks/useBusy";
import { registerSessionCompany, useKnownCompanies } from "../../shared/components/Pickers";
import {
    Button,
    EmptyState,
    FeedbackBanner,
    Field,
    GlassCard,
    Input,
    SectionHeader,
    Select,
} from "../../shared/components/UiPrimitives";

const INDUSTRY_OPTIONS: Array<{ value: string; label: string }> = [
    { value: "", label: "— انتخاب حوزه فعالیت (اختیاری) —" },
    { value: "ecommerce", label: "فروشگاهی و تجارت الکترونیک (ecommerce)" },
    { value: "fintech", label: "مالی و فین‌تک (fintech)" },
    { value: "saas", label: "نرم‌افزار و SaaS" },
    { value: "healthcare", label: "پزشکی و سلامت (healthcare)" },
    { value: "education", label: "آموزش و آکادمی (education)" },
    { value: "real-estate", label: "املاک و ساختمان (real-estate)" },
    { value: "food-beverage", label: "رستوران و مواد غذایی (food-beverage)" },
    { value: "travel", label: "گردشگری و سفر (travel)" },
    { value: "industrial", label: "صنعتی و تولیدی (industrial)" },
    { value: "logistics", label: "لجستیک و حمل‌ونقل (logistics)" },
    { value: "legal", label: "حقوقی (legal)" },
    { value: "consulting", label: "مشاوره کسب‌وکار (consulting)" },
    { value: "media", label: "رسانه و تولید محتوا (media)" },
    { value: "automotive", label: "خودرو و قطعات (automotive)" },
    { value: "beauty-wellness", label: "زیبایی و سلامت (beauty-wellness)" },
    { value: "other", label: "سایر (وارد کردن شناسه انگلیسی)" },
];

const COMPANY_ERROR_MAP: Record<string, string> = {
    INVALID_COMPANY_NAME: "نام شرکت الزامی است و نباید بیشتر از ۲۰۰ کاراکتر باشد.",
    INVALID_PHONE: "شماره موبایل مالک باید با فرمت صحیح ایرانی (مثلاً 09123456789) وارد شود.",
    INVALID_INDUSTRY: "حوزه فعالیت در بک‌اند فقط با حروف کوچک انگلیسی، عدد و خط تیره (مثل ecommerce) پذیرفته می‌شود.",
    INVALID_CUSTOMER_TYPE: "نوع مشتری نامعتبر است.",
    COMPANY_PERMISSION_CATALOG_INCOMPLETE: "کاتالوگ مجوزهای پیش‌فرض شرکت در دیتابیس بک‌اند ناقص است. لازم است seed مجوزها در بک‌اند اجرا شود.",
};

export default function AdminCompaniesPage() {
    const companies = useKnownCompanies();
    const { isBusy, run } = useBusy();
    const [feedback, setFeedback] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);

    const [name, setName] = useState("");
    const [ownerPhone, setOwnerPhone] = useState("");
    const [customerType, setCustomerType] = useState<"INDIVIDUAL" | "ORGANIZATION">("ORGANIZATION");
    const [industryKey, setIndustryKey] = useState("");
    const [customIndustry, setCustomIndustry] = useState("");
    const [lastCreated, setLastCreated] = useState<{ id: string; name: string } | null>(null);

    const handleCreate = async (e: FormEvent) => {
        e.preventDefault();
        setFeedback(null);

        const cleanName = name.trim();
        const cleanPhone = ownerPhone.trim().replace(/\s+/g, "");
        if (!cleanName || cleanName.length > 200) {
            setFeedback({ type: "error", text: COMPANY_ERROR_MAP.INVALID_COMPANY_NAME });
            return;
        }
        if (!/^09\d{9}$/.test(cleanPhone)) {
            setFeedback({ type: "error", text: "شماره موبایل مالک را با فرمت 11 رقمی 09xxxxxxxxx وارد کنید." });
            return;
        }

        const resolvedIndustry =
            industryKey === "other" ? customIndustry.trim().toLowerCase() : industryKey;
        if (resolvedIndustry && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(resolvedIndustry)) {
            setFeedback({ type: "error", text: COMPANY_ERROR_MAP.INVALID_INDUSTRY });
            return;
        }

        await run("create-company", async () => {
            try {
                const payload: Record<string, unknown> = {
                    name: cleanName,
                    ownerPhone: cleanPhone,
                    customerType,
                };
                if (resolvedIndustry) payload.industry = resolvedIndustry;
                const res = await portalApi<Record<string, unknown>>(API.admin.companies, {
                    method: "POST",
                    body: JSON.stringify(payload),
                });
                const comp = (res.company as Record<string, unknown> | undefined) ?? res;
                const id = String(comp.id ?? "");
                const createdName = String(comp.name ?? cleanName);
                if (id) {
                    registerSessionCompany({
                        id,
                        label: createdName,
                        sublabel: customerType === "ORGANIZATION" ? "حقوقی" : "حقیقی",
                    });
                    setLastCreated({ id, name: createdName });
                }
                setName("");
                setOwnerPhone("");
                setIndustryKey("");
                setCustomIndustry("");
                setFeedback({
                    type: "success",
                    text: `شرکت «${createdName}» با موفقیت ایجاد شد و به فهرست انتخابگرهای پنل اضافه گردید.`,
                });
            } catch (err) {
                const raw = err instanceof Error ? err.message : "";
                setFeedback({
                    type: "error",
                    text: COMPANY_ERROR_MAP[raw] ?? (raw || "خطا در ایجاد شرکت"),
                });
            }
        });
    };

    return (
        <div className="space-y-6">
            <SectionHeader
                title="مدیریت شرکت‌ها"
                subtitle="ایجاد حساب شرکت یا مشتری جدید و دسترسی سریع به بخش‌های احراز هویت و تخصیص پرسنل."
                actions={
                    <div className="flex flex-wrap gap-2">
                        <Link to="/admin/companies/kyc">
                            <Button variant="secondary" size="sm">بررسی KYC</Button>
                        </Link>
                        <Link to="/admin/companies/staff">
                            <Button variant="secondary" size="sm">تخصیص پرسنل</Button>
                        </Link>
                        <Link to="/admin/projects">
                            <Button variant="secondary" size="sm">صفحه پروژه‌ها</Button>
                        </Link>
                    </div>
                }
            />

            {feedback && (
                <FeedbackBanner type={feedback.type} message={feedback.text} onDismiss={() => setFeedback(null)} />
            )}

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
                <GlassCard className="xl:col-span-2">
                    <h2 className="mb-4 flex items-center gap-2 text-base font-black text-zinc-900 dark:text-white">
                        <PlusCircle className="h-5 w-5 text-zinc-700 dark:text-zinc-200" />
                        ایجاد شرکت جدید
                    </h2>
                    <form onSubmit={handleCreate} className="space-y-4">
                        <Field label="نام شرکت یا کسب‌وکار *">
                            <Input
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder="مثلاً: فناوری هوشمند نوژان"
                                required
                            />
                        </Field>
                        <Field label="شماره موبایل مالک شرکت *" hint="فرمت: 09xxxxxxxxx">
                            <Input
                                value={ownerPhone}
                                onChange={(e) => setOwnerPhone(e.target.value)}
                                placeholder="09123456789"
                                dir="ltr"
                                required
                            />
                        </Field>
                        <Field label="نوع مشتری">
                            <Select
                                value={customerType}
                                onChange={(e) => setCustomerType(e.target.value as "INDIVIDUAL" | "ORGANIZATION")}
                            >
                                <option value="ORGANIZATION">حقوقی (سازمان / شرکت)</option>
                                <option value="INDIVIDUAL">حقیقی (شخص)</option>
                            </Select>
                        </Field>
                        <Field
                            label="حوزه فعالیت (اختیاری)"
                            hint="بک‌اند شناسه انگلیسی استاندارد دریافت می‌کند؛ از لیست انتخاب کنید."
                        >
                            <Select
                                value={industryKey}
                                onChange={(e) => setIndustryKey(e.target.value)}
                            >
                                {INDUSTRY_OPTIONS.map((opt) => (
                                    <option key={opt.value || "none"} value={opt.value}>
                                        {opt.label}
                                    </option>
                                ))}
                            </Select>
                        </Field>
                        {industryKey === "other" && (
                            <Field
                                label="شناسه انگلیسی حوزه فعالیت"
                                hint="فقط حروف کوچک انگلیسی، عدد و خط تیره (مثال: pet-shop)"
                            >
                                <Input
                                    value={customIndustry}
                                    onChange={(e) => setCustomIndustry(e.target.value)}
                                    placeholder="custom-industry"
                                    dir="ltr"
                                    required
                                />
                            </Field>
                        )}
                        <Button type="submit" loading={isBusy("create-company")} className="w-full">
                            <PlusCircle className="h-4 w-4" />
                            ثبت شرکت جدید
                        </Button>
                    </form>

                    {lastCreated && (
                        <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.06] p-3 text-xs text-emerald-800 dark:text-emerald-300">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                            <div className="min-w-0">
                                <p className="font-bold">آخرین شرکت ثبت‌شده: {lastCreated.name}</p>
                                <p className="mt-0.5 truncate font-mono opacity-80" dir="ltr">{lastCreated.id}</p>
                            </div>
                        </div>
                    )}
                </GlassCard>

                <GlassCard className="xl:col-span-3">
                    <h2 className="mb-4 flex items-center gap-2 text-base font-black text-zinc-900 dark:text-white">
                        <Building2 className="h-5 w-5 text-zinc-700 dark:text-zinc-200" />
                        شرکت‌های در دسترس این نشست ({companies.length})
                    </h2>
                    <p className="mb-4 text-xs leading-6 text-zinc-500 dark:text-zinc-400">
                        بک‌اند در حال حاضر endpoint فهرست سراسری شرکت‌ها (GET /admin/companies) را ندارد؛ بنابراین شرکت‌هایی که حساب شما به آن‌ها دسترسی دارد و شرکت‌هایی که در این نشست می‌سازید در اینجا و در تمام انتخابگرهای پنل با نام نمایش داده می‌شوند.
                    </p>
                    {companies.length === 0 ? (
                        <EmptyState
                            title="هنوز شرکتی در این نشست ثبت نشده است"
                            description="از فرم کناری یک شرکت جدید ایجاد کنید تا بلافاصله در این فهرست و همه انتخابگرها ظاهر شود."
                        />
                    ) : (
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            {companies.map((c) => (
                                <div
                                    key={c.id}
                                    className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--border-card)] bg-zinc-50/80 p-4 dark:bg-white/[0.025]"
                                >
                                    <div>
                                        <p className="text-sm font-black text-zinc-900 dark:text-white">{c.label}</p>
                                        {c.sublabel && (
                                            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{c.sublabel}</p>
                                        )}
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                        <Link to={`/admin/projects?companyId=${encodeURIComponent(c.id)}`}>
                                            <Button variant="secondary" size="sm">پروژه‌ها</Button>
                                        </Link>
                                        <Link to={`/admin/companies/kyc?companyId=${encodeURIComponent(c.id)}`}>
                                            <Button variant="secondary" size="sm">KYC</Button>
                                        </Link>
                                        <Link to={`/admin/companies/staff?companyId=${encodeURIComponent(c.id)}`}>
                                            <Button variant="secondary" size="sm">پرسنل</Button>
                                        </Link>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </GlassCard>
            </div>
        </div>
    );
}
