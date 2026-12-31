import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, Globe2, Plus, RefreshCw, Save, Settings2, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { ApiError, portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { useBusy } from "../../shared/hooks/useBusy";
import {
    Button,
    FeedbackBanner,
    Field,
    GlassCard,
    Input,
    LoadingInline,
    SectionHeader,
    Select,
    StatusBadge,
    Tabs,
    Textarea,
} from "../../shared/components/UiPrimitives";

type ContentKey =
    | "hero"
    | "site"
    | "portfolio"
    | "templates"
    | "team"
    | "testimonials"
    | "faqs"
    | "process"
    | "seo";

const CONTENT_SECTIONS: Array<{ key: ContentKey; label: string; description: string }> = [
    { key: "hero", label: "بخش هیرو (صفحه اصلی)", description: "تیتر اصلی، توضیح کوتاه، دکمه‌ها و آمار شاخص بالای صفحه اول." },
    { key: "site", label: "اطلاعات پایه سایت و فوتر", description: "بخش درباره ما، آمارها، بنر پایانی (CTA)، لینک‌های فوتر و اطلاعات تماس." },
    { key: "portfolio", label: "نمونه‌کارها", description: "فهرست پروژه‌های نمایش‌داده‌شده در بخش نمونه‌کارهای صفحه اصلی." },
    { key: "templates", label: "قالب‌های آماده", description: "قالب‌ها و دموهای قابل مشاهده در صفحات /templates/[slug]." },
    { key: "team", label: "اعضای تیم", description: "معرفی تیم در صفحه اصلی و صفحه درباره ما." },
    { key: "testimonials", label: "نظرات مشتریان", description: "دیدگاه‌های تاییدشده مشتریان در صفحه اصلی." },
    { key: "faqs", label: "سوالات متداول", description: "پرسش و پاسخ‌های متداول در صفحه اصلی." },
    { key: "process", label: "مراحل انجام کار", description: "گام‌های فرآیند همکاری از مشاوره تا تحویل." },
    { key: "seo", label: "تنظیمات سئو عمومی (SEO)", description: "عنوان پیش‌فرض، توضیحات متا، کلمات کلیدی و تصویر OpenGraph." },
];

const PAGE_KEYS = [
    { key: "home", label: "صفحه اصلی (/)" },
    { key: "services", label: "صفحه خدمات (/services)" },
    { key: "about", label: "صفحه درباره ما (/about)" },
    { key: "contact", label: "صفحه تماس و شروع پروژه (/contact)" },
];

function asRec(v: unknown): Record<string, unknown> {
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

function asList(v: unknown, nestedKey?: string): Array<Record<string, unknown>> {
    if (Array.isArray(v)) return v.filter((x): x is Record<string, unknown> => Boolean(x && typeof x === "object"));
    const rec = asRec(v);
    if (nestedKey && Array.isArray(rec[nestedKey])) {
        return (rec[nestedKey] as unknown[]).filter((x): x is Record<string, unknown> => Boolean(x && typeof x === "object"));
    }
    if (Array.isArray(rec.items)) {
        return (rec.items as unknown[]).filter((x): x is Record<string, unknown> => Boolean(x && typeof x === "object"));
    }
    return [];
}

function str(v: unknown, fallback = ""): string {
    return typeof v === "string" ? v : v === undefined || v === null ? fallback : String(v);
}

function linesToArray(text: string): string[] {
    return text.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
}

function arrayToLines(v: unknown): string {
    return Array.isArray(v) ? v.map((x) => String(x ?? "")).filter(Boolean).join("\n") : "";
}

function ListRepeater<T extends Record<string, unknown>>({
    title,
    items,
    emptyItem,
    addLabel,
    onChange,
    renderItem,
}: {
    title: string;
    items: T[];
    emptyItem: () => T;
    addLabel: string;
    onChange: (next: T[]) => void;
    renderItem: (item: T, index: number, update: (patch: Partial<T>) => void) => React.ReactNode;
}) {
    const updateAt = (index: number, patch: Partial<T>) => {
        onChange(items.map((it, i) => (i === index ? { ...it, ...patch } : it)));
    };
    const removeAt = (index: number) => {
        onChange(items.filter((_, i) => i !== index));
    };

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-black text-zinc-900 dark:text-white">
                    {title} ({items.length})
                </h3>
                <Button type="button" variant="secondary" size="sm" onClick={() => onChange([...items, emptyItem()])}>
                    <Plus className="h-3.5 w-3.5" />
                    {addLabel}
                </Button>
            </div>
            {items.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[var(--border-card)] px-4 py-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
                    هنوز موردی اضافه نشده است. روی «{addLabel}» کلیک کنید.
                </div>
            ) : (
                <div className="space-y-3">
                    {items.map((item, idx) => (
                        <div
                            key={idx}
                            className="rounded-2xl border border-[var(--border-card)] bg-zinc-50/70 p-4 dark:bg-white/[0.025]"
                        >
                            <div className="mb-3 flex items-center justify-between border-b border-[var(--border-card)] pb-2">
                                <span className="text-xs font-bold text-zinc-500 tabular-nums dark:text-zinc-400">
                                    مورد #{idx + 1}
                                </span>
                                <Button type="button" variant="danger" size="sm" onClick={() => removeAt(idx)}>
                                    <Trash2 className="h-3.5 w-3.5" />
                                    حذف
                                </Button>
                            </div>
                            {renderItem(item, idx, (patch) => updateAt(idx, patch))}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

export default function AdminPublicContentPage() {
    const [tab, setTab] = useState("content");
    const [contentKey, setContentKey] = useState<ContentKey>("hero");
    const [isPublished, setIsPublished] = useState(true);
    const [existsOnServer, setExistsOnServer] = useState<boolean | null>(null);
    const [loading, setLoading] = useState(false);
    const [feedback, setFeedback] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);
    const { isBusy, run } = useBusy();

    // Structured states per content key
    const [hero, setHero] = useState<Record<string, unknown>>({});
    const [site, setSite] = useState<Record<string, unknown>>({});
    const [portfolio, setPortfolio] = useState<Array<Record<string, unknown>>>([]);
    const [templates, setTemplates] = useState<Array<Record<string, unknown>>>([]);
    const [team, setTeam] = useState<Array<Record<string, unknown>>>([]);
    const [testimonials, setTestimonials] = useState<Array<Record<string, unknown>>>([]);
    const [faqs, setFaqs] = useState<Array<Record<string, unknown>>>([]);
    const [processSteps, setProcessSteps] = useState<Array<Record<string, unknown>>>([]);
    const [seo, setSeo] = useState<Record<string, unknown>>({});

    // Page settings state
    const [pageKey, setPageKey] = useState("home");
    const [pagePublished, setPagePublished] = useState(true);
    const [pageSettings, setPageSettings] = useState<Record<string, unknown>>({});
    const [loadingPage, setLoadingPage] = useState(false);

    const hydrateContent = useCallback((key: ContentKey, rawData: unknown) => {
        if (key === "hero") setHero(asRec(rawData));
        else if (key === "site") setSite(asRec(rawData));
        else if (key === "portfolio") setPortfolio(asList(rawData, "items"));
        else if (key === "templates") setTemplates(asList(rawData, "items"));
        else if (key === "team") setTeam(asList(rawData, "team"));
        else if (key === "testimonials") setTestimonials(asList(rawData, "testimonials"));
        else if (key === "faqs") setFaqs(asList(rawData, "faqs"));
        else if (key === "process") setProcessSteps(asList(rawData, "steps"));
        else if (key === "seo") setSeo(asRec(rawData));
    }, []);

    const loadContent = useCallback(
        async (key: ContentKey) => {
            setLoading(true);
            setFeedback(null);
            try {
                const res = await portalApi<Record<string, unknown>>(API.admin.publicContentKey(key));
                setExistsOnServer(true);
                setIsPublished(Boolean(res.isPublished ?? true));
                hydrateContent(key, res.data ?? {});
            } catch (err) {
                const isNotFound =
                    (err instanceof ApiError && err.status === 404) ||
                    (err instanceof Error && err.message === "PUBLIC_CONTENT_NOT_FOUND");
                if (isNotFound) {
                    setExistsOnServer(false);
                    setIsPublished(true);
                    hydrateContent(
                        key,
                        ["portfolio", "templates", "team", "testimonials", "faqs", "process"].includes(key) ? [] : {}
                    );
                    setFeedback({
                        type: "info",
                        text: `بخش «${CONTENT_SECTIONS.find((s) => s.key === key)?.label ?? key}» هنوز در دیتابیس ذخیره نشده است؛ فرم را تکمیل و ذخیره کنید تا ایجاد شود.`,
                    });
                } else {
                    setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در دریافت محتوا" });
                }
            } finally {
                setLoading(false);
            }
        },
        [hydrateContent]
    );

    const loadPageSettings = useCallback(async (pk: string) => {
        setLoadingPage(true);
        setFeedback(null);
        try {
            const res = await portalApi<Record<string, unknown>>(API.admin.pageSettingKey(pk));
            setPagePublished(Boolean(res.isPublished ?? false));
            setPageSettings(asRec(res.settings));
        } catch (err) {
            setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در دریافت تنظیمات صفحه" });
        } finally {
            setLoadingPage(false);
        }
    }, []);

    useEffect(() => {
        if (tab === "content") {
            void loadContent(contentKey);
        } else {
            void loadPageSettings(pageKey);
        }
    }, [tab, contentKey, pageKey, loadContent, loadPageSettings]);

    const buildContentData = (): unknown => {
        switch (contentKey) {
            case "hero":
                return hero;
            case "site":
                return site;
            case "portfolio":
                return { items: portfolio };
            case "templates":
                return { items: templates };
            case "team":
                return team;
            case "testimonials":
                return testimonials;
            case "faqs":
                return faqs;
            case "process":
                return processSteps;
            case "seo":
                return seo;
        }
    };

    const handleSaveContent = async (e: FormEvent) => {
        e.preventDefault();
        setFeedback(null);
        await run("save-content", async () => {
            try {
                await portalApi(API.admin.publicContentKey(contentKey), {
                    method: "PUT",
                    body: JSON.stringify({
                        isPublished,
                        data: buildContentData(),
                    }),
                });
                setExistsOnServer(true);
                setFeedback({ type: "success", text: "محتوای بخش با موفقیت ذخیره و به‌روزرسانی شد." });
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ذخیره محتوا" });
            }
        });
    };

    const handleSavePageSettings = async (e: FormEvent) => {
        e.preventDefault();
        setFeedback(null);
        await run("save-page-settings", async () => {
            try {
                await portalApi(API.admin.pageSettingKey(pageKey), {
                    method: "PUT",
                    body: JSON.stringify({
                        isPublished: pagePublished,
                        settings: pageSettings,
                    }),
                });
                setFeedback({ type: "success", text: "تنظیمات صفحه با موفقیت ذخیره شد." });
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ذخیره تنظیمات صفحه" });
            }
        });
    };

    const activeSectionMeta = CONTENT_SECTIONS.find((s) => s.key === contentKey);
    const siteAbout = asRec(site.about);
    const siteCta = asRec(site.ctaBanner);
    const siteFooter = asRec(site.footer);
    const siteContact = asRec(siteFooter.contact);
    const siteStats = asList(site.stats);
    const siteServicesLinks = asList(siteFooter.servicesLinks);
    const siteCompanyLinks = asList(siteFooter.companyLinks);

    const toggleSetting = (k: string, defaultVal = true) => {
        const cur = typeof pageSettings[k] === "boolean" ? (pageSettings[k] as boolean) : defaultVal;
        setPageSettings((prev) => ({ ...prev, [k]: !cur }));
    };

    const getBool = (k: string, defaultVal = true) =>
        typeof pageSettings[k] === "boolean" ? (pageSettings[k] as boolean) : defaultVal;

    return (
        <div className="space-y-6">
            <SectionHeader
                title="محتوای سایت عمومی"
                subtitle="ویرایش تصویری و بدون کد بخش‌های داینامیک سایت اصلی، نمونه‌کارها، تیم و تنظیمات صفحات."
                actions={
                    <div className="flex flex-wrap gap-2">
                        <Link to="/admin/services">
                            <Button variant="secondary" size="sm">
                                خدمات و قیمت‌ها
                                <ArrowLeft className="h-3.5 w-3.5" />
                            </Button>
                        </Link>
                        <Link to="/admin/plans">
                            <Button variant="secondary" size="sm">
                                پلن‌ها و تعرفه‌ها
                                <ArrowLeft className="h-3.5 w-3.5" />
                            </Button>
                        </Link>
                    </div>
                }
            />

            <Tabs
                active={tab}
                onChange={setTab}
                tabs={[
                    { id: "content", label: "محتوای بخش‌ها (public-content)" },
                    { id: "pages", label: "تنظیمات صفحات (page-settings)" },
                ]}
            />

            {feedback && (
                <FeedbackBanner type={feedback.type} message={feedback.text} onDismiss={() => setFeedback(null)} />
            )}

            {tab === "content" ? (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
                    <GlassCard className="h-fit space-y-1.5 p-3 lg:col-span-1">
                        <p className="px-2 pb-1.5 text-[11px] font-bold text-zinc-400 dark:text-zinc-500">
                            بخش‌های قابل ویرایش
                        </p>
                        {CONTENT_SECTIONS.map((sec) => {
                            const active = sec.key === contentKey;
                            return (
                                <button
                                    key={sec.key}
                                    type="button"
                                    onClick={() => setContentKey(sec.key)}
                                    className={
                                        active
                                            ? "w-full cursor-pointer rounded-xl bg-zinc-950 px-3 py-2.5 text-right text-xs font-bold text-white transition dark:bg-white dark:text-zinc-950"
                                            : "w-full cursor-pointer rounded-xl px-3 py-2.5 text-right text-xs font-medium text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-white/[0.06] dark:hover:text-white"
                                    }
                                >
                                    {sec.label}
                                </button>
                            );
                        })}

                        <div className="mt-3 rounded-xl border border-[var(--border-card)] bg-zinc-50/70 p-3 text-[11px] leading-5 text-zinc-500 dark:bg-white/[0.02] dark:text-zinc-400">
                            بخش‌های <strong className="text-zinc-800 dark:text-zinc-200">خدمات</strong> و{" "}
                            <strong className="text-zinc-800 dark:text-zinc-200">تعرفه‌ها (pricing)</strong>{" "}
                            به‌صورت خودکار از کاتالوگ خدمات و پلن‌ها تغذیه می‌شوند.
                        </div>
                    </GlassCard>

                    <GlassCard className="lg:col-span-3">
                        <div className="mb-5 flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-card)] pb-4">
                            <div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <Globe2 className="h-5 w-5 text-zinc-700 dark:text-zinc-200" />
                                    <h2 className="text-base font-black text-zinc-900 dark:text-white">
                                        {activeSectionMeta?.label}
                                    </h2>
                                    {existsOnServer === true && (
                                        <StatusBadge status={isPublished ? "PUBLISHED" : "DRAFT"} />
                                    )}
                                    {existsOnServer === false && (
                                        <span className="inline-flex items-center rounded-md border border-amber-500/25 bg-amber-500/[0.08] px-2 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                                            ایجاد نشده
                                        </span>
                                    )}
                                </div>
                                <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                                    {activeSectionMeta?.description}
                                </p>
                            </div>
                            <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                loading={loading}
                                onClick={() => void loadContent(contentKey)}
                            >
                                <RefreshCw className="h-3.5 w-3.5" />
                                بارگذاری مجدد
                            </Button>
                        </div>

                        {loading ? (
                            <LoadingInline />
                        ) : (
                            <form onSubmit={handleSaveContent} className="space-y-5">
                                {contentKey === "hero" && (
                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                        <Field label="برچسب بالای تیتر (Badge)">
                                            <Input value={str(hero.badge)} onChange={(e) => setHero({ ...hero, badge: e.target.value })} placeholder="استودیو دیجیتال نوژان" />
                                        </Field>
                                        <Field label="تیتر خط اول">
                                            <Input value={str(hero.titleLine1)} onChange={(e) => setHero({ ...hero, titleLine1: e.target.value })} placeholder="ساخت محصولات وب مدرن" />
                                        </Field>
                                        <Field label="تیتر برجسته (هایلایت)">
                                            <Input value={str(hero.titleHighlight)} onChange={(e) => setHero({ ...hero, titleHighlight: e.target.value })} placeholder="برای رشد واقعی کسب‌وکار" />
                                        </Field>
                                        <Field label="مقدار آپتایم / عدد شاخص">
                                            <Input value={str(hero.uptimeValue)} onChange={(e) => setHero({ ...hero, uptimeValue: e.target.value })} placeholder="99.9%" dir="ltr" />
                                        </Field>
                                        <div className="sm:col-span-2">
                                            <Field label="توضیحات اصلی هیرو">
                                                <Textarea value={str(hero.description)} onChange={(e) => setHero({ ...hero, description: e.target.value })} placeholder="توضیح کوتاه و شفاف درباره خدمات اصلی..." />
                                            </Field>
                                        </div>
                                        <Field label="متن دکمه اصلی">
                                            <Input value={str(hero.primaryCtaLabel)} onChange={(e) => setHero({ ...hero, primaryCtaLabel: e.target.value })} placeholder="شروع پروژه" />
                                        </Field>
                                        <Field label="لینک دکمه اصلی">
                                            <Input value={str(hero.primaryCtaHref)} onChange={(e) => setHero({ ...hero, primaryCtaHref: e.target.value })} placeholder="/contact?start=1" dir="ltr" />
                                        </Field>
                                        <Field label="متن دکمه دوم">
                                            <Input value={str(hero.secondaryCtaLabel)} onChange={(e) => setHero({ ...hero, secondaryCtaLabel: e.target.value })} placeholder="مشاهده خدمات" />
                                        </Field>
                                        <Field label="لینک دکمه دوم">
                                            <Input value={str(hero.secondaryCtaHref)} onChange={(e) => setHero({ ...hero, secondaryCtaHref: e.target.value })} placeholder="/services" dir="ltr" />
                                        </Field>
                                        <Field label="عنوان کارت هوش مصنوعی / دستیار">
                                            <Input value={str(hero.aiCardTitle)} onChange={(e) => setHero({ ...hero, aiCardTitle: e.target.value })} />
                                        </Field>
                                        <Field label="زیرعنوان کارت">
                                            <Input value={str(hero.aiCardSubtitle)} onChange={(e) => setHero({ ...hero, aiCardSubtitle: e.target.value })} />
                                        </Field>
                                    </div>
                                )}

                                {contentKey === "site" && (
                                    <div className="space-y-6">
                                        <div className="space-y-3 rounded-2xl border border-[var(--border-card)] p-4">
                                            <h3 className="text-sm font-black text-zinc-900 dark:text-white">هویت برند (هدر و فوتر)</h3>
                                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                                <Field label="نام برند (فارسی)">
                                                    <Input value={str(asRec(site.brand).brandName ?? site.brandName)} onChange={(e) => setSite({ ...site, brand: { ...asRec(site.brand), brandName: e.target.value } })} placeholder="نوژان تک" />
                                                </Field>
                                                <Field label="نام انگلیسی برند">
                                                    <Input value={str(asRec(site.brand).brandEnglish ?? site.brandEnglish)} onChange={(e) => setSite({ ...site, brand: { ...asRec(site.brand), brandEnglish: e.target.value } })} placeholder="NOZHAN TECH" dir="ltr" />
                                                </Field>
                                                <Field label="حرف لوگو (۱-۲ کاراکتر)">
                                                    <Input value={str(asRec(site.brand).logoLetter ?? site.logoLetter)} onChange={(e) => setSite({ ...site, brand: { ...asRec(site.brand), logoLetter: e.target.value } })} placeholder="N" dir="ltr" />
                                                </Field>
                                                <div className="sm:col-span-2">
                                                    <Field label="شعار / توضیح کوتاه فوتر">
                                                        <Input value={str(asRec(site.brand).tagline ?? site.tagline)} onChange={(e) => setSite({ ...site, brand: { ...asRec(site.brand), tagline: e.target.value } })} placeholder="طراحی و توسعهٔ وب‌سایت..." />
                                                    </Field>
                                                </div>
                                                <Field label="متن کپی‌رایت">
                                                    <Input value={str(asRec(site.brand).copyright ?? site.copyright)} onChange={(e) => setSite({ ...site, brand: { ...asRec(site.brand), copyright: e.target.value } })} placeholder="© ۱۴۰۵ نوژان تک. تمامی حقوق محفوظ است." />
                                                </Field>
                                            </div>
                                        </div>

                                        <div className="space-y-3 rounded-2xl border border-[var(--border-card)] p-4">
                                            <h3 className="text-sm font-black text-zinc-900 dark:text-white">بخش درباره ما (صفحه اصلی)</h3>
                                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                                <Field label="تیتر خط اول">
                                                    <Input value={str(siteAbout.titleLine1 ?? siteAbout.title)} onChange={(e) => setSite({ ...site, about: { ...siteAbout, titleLine1: e.target.value, title: e.target.value } })} />
                                                </Field>
                                                <Field label="تیتر خط دوم (اختیاری)">
                                                    <Input value={str(siteAbout.titleLine2)} onChange={(e) => setSite({ ...site, about: { ...siteAbout, titleLine2: e.target.value } })} />
                                                </Field>
                                                <Field label="تیتر فرعی / برچسب">
                                                    <Input value={str(siteAbout.badge)} onChange={(e) => setSite({ ...site, about: { ...siteAbout, badge: e.target.value } })} />
                                                </Field>
                                                <div className="sm:col-span-2">
                                                    <Field label="متن توضیحات">
                                                        <Textarea value={str(siteAbout.description)} onChange={(e) => setSite({ ...site, about: { ...siteAbout, description: e.target.value } })} />
                                                    </Field>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="space-y-3 rounded-2xl border border-[var(--border-card)] p-4">
                                            <h3 className="text-sm font-black text-zinc-900 dark:text-white">بنر دعوت به اقدام (CTA Banner)</h3>
                                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                                <Field label="عنوان بنر">
                                                    <Input value={str(siteCta.title)} onChange={(e) => setSite({ ...site, ctaBanner: { ...siteCta, title: e.target.value } })} />
                                                </Field>
                                                <Field label="متن دکمه">
                                                    <Input value={str(siteCta.buttonLabel)} onChange={(e) => setSite({ ...site, ctaBanner: { ...siteCta, buttonLabel: e.target.value } })} />
                                                </Field>
                                                <Field label="لینک دکمه">
                                                    <Input value={str(siteCta.buttonHref)} onChange={(e) => setSite({ ...site, ctaBanner: { ...siteCta, buttonHref: e.target.value } })} placeholder="/contact?start=1" dir="ltr" />
                                                </Field>
                                                <Field label="زیرعنوان">
                                                    <Input value={str(siteCta.subtitle)} onChange={(e) => setSite({ ...site, ctaBanner: { ...siteCta, subtitle: e.target.value } })} />
                                                </Field>
                                            </div>
                                        </div>

                                        <ListRepeater
                                            title="آمارهای کلیدی"
                                            items={siteStats}
                                            addLabel="افزودن آمار"
                                            emptyItem={() => ({ value: "", label: "" })}
                                            onChange={(next) => setSite({ ...site, stats: next })}
                                            renderItem={(it, _idx, upd) => (
                                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                                    <Field label="عدد / مقدار">
                                                        <Input value={str(it.value)} onChange={(e) => upd({ value: e.target.value })} placeholder="+۵۰" />
                                                    </Field>
                                                    <Field label="عنوان">
                                                        <Input value={str(it.label)} onChange={(e) => upd({ label: e.target.value })} placeholder="پروژه موفق" />
                                                    </Field>
                                                </div>
                                            )}
                                        />

                                        <div className="space-y-3 rounded-2xl border border-[var(--border-card)] p-4">
                                            <h3 className="text-sm font-black text-zinc-900 dark:text-white">اطلاعات تماس فوتر</h3>
                                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                                <Field label="تلفن">
                                                    <Input value={str(siteContact.phone)} onChange={(e) => setSite({ ...site, footer: { ...siteFooter, contact: { ...siteContact, phone: e.target.value } } })} dir="ltr" />
                                                </Field>
                                                <Field label="ایمیل">
                                                    <Input value={str(siteContact.email)} onChange={(e) => setSite({ ...site, footer: { ...siteFooter, contact: { ...siteContact, email: e.target.value } } })} dir="ltr" />
                                                </Field>
                                                <div className="sm:col-span-2">
                                                    <Field label="نشانی">
                                                        <Input value={str(siteContact.address)} onChange={(e) => setSite({ ...site, footer: { ...siteFooter, contact: { ...siteContact, address: e.target.value } } })} />
                                                    </Field>
                                                </div>
                                            </div>
                                        </div>

                                        <ListRepeater
                                            title="لینک‌های خدمات در فوتر"
                                            items={siteServicesLinks}
                                            addLabel="افزودن لینک خدمات"
                                            emptyItem={() => ({ label: "", href: "/services" })}
                                            onChange={(next) => setSite({ ...site, footer: { ...siteFooter, servicesLinks: next } })}
                                            renderItem={(it, _idx, upd) => (
                                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                                    <Field label="عنوان لینک"><Input value={str(it.label)} onChange={(e) => upd({ label: e.target.value })} /></Field>
                                                    <Field label="آدرس لینک"><Input value={str(it.href)} onChange={(e) => upd({ href: e.target.value })} dir="ltr" /></Field>
                                                </div>
                                            )}
                                        />

                                        <ListRepeater
                                            title="لینک‌های شرکت در فوتر"
                                            items={siteCompanyLinks}
                                            addLabel="افزودن لینک شرکت"
                                            emptyItem={() => ({ label: "", href: "/" })}
                                            onChange={(next) => setSite({ ...site, footer: { ...siteFooter, companyLinks: next } })}
                                            renderItem={(it, _idx, upd) => (
                                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                                    <Field label="عنوان لینک"><Input value={str(it.label)} onChange={(e) => upd({ label: e.target.value })} /></Field>
                                                    <Field label="آدرس لینک"><Input value={str(it.href)} onChange={(e) => upd({ href: e.target.value })} dir="ltr" /></Field>
                                                </div>
                                            )}
                                        />
                                    </div>
                                )}

                                {contentKey === "portfolio" && (
                                    <ListRepeater
                                        title="آیتم‌های نمونه‌کار"
                                        items={portfolio}
                                        addLabel="افزودن نمونه‌کار"
                                        emptyItem={() => ({ slug: "", title: "", category: "corporate", summary: "", description: "", tags: [], liveUrl: "", imageUrl: "" })}
                                        onChange={setPortfolio}
                                        renderItem={(it, _idx, upd) => (
                                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                                <Field label="عنوان پروژه"><Input value={str(it.title)} onChange={(e) => upd({ title: e.target.value })} /></Field>
                                                <Field label="نامک انگلیسی (slug)"><Input value={str(it.slug)} onChange={(e) => upd({ slug: e.target.value })} dir="ltr" placeholder="acme-store" /></Field>
                                                <Field label="دسته‌بندی"><Input value={str(it.category)} onChange={(e) => upd({ category: e.target.value })} dir="ltr" placeholder="ecommerce" /></Field>
                                                <Field label="لینک دموی زنده"><Input value={str(it.liveUrl)} onChange={(e) => upd({ liveUrl: e.target.value })} dir="ltr" placeholder="https://..." /></Field>
                                                <div className="sm:col-span-2">
                                                    <Field label="آدرس تصویر"><Input value={str(it.imageUrl)} onChange={(e) => upd({ imageUrl: e.target.value })} dir="ltr" placeholder="https://..." /></Field>
                                                </div>
                                                <div className="sm:col-span-2">
                                                    <Field label="خلاصه کوتاه"><Textarea value={str(it.summary)} onChange={(e) => upd({ summary: e.target.value })} className="min-h-[68px]" /></Field>
                                                </div>
                                                <div className="sm:col-span-2">
                                                    <Field label="تکنولوژی‌ها / برچسب‌ها (هر خط یک مورد)">
                                                        <Textarea value={arrayToLines(it.tags)} onChange={(e) => upd({ tags: linesToArray(e.target.value) })} className="min-h-[68px]" />
                                                    </Field>
                                                </div>
                                            </div>
                                        )}
                                    />
                                )}

                                {contentKey === "templates" && (
                                    <ListRepeater
                                        title="قالب‌های آماده"
                                        items={templates}
                                        addLabel="افزودن قالب"
                                        emptyItem={() => ({ slug: "", title: "", subtitle: "", category: "", priceLabel: "", demoUrl: "", features: [] })}
                                        onChange={setTemplates}
                                        renderItem={(it, _idx, upd) => (
                                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                                <Field label="عنوان قالب"><Input value={str(it.title)} onChange={(e) => upd({ title: e.target.value })} /></Field>
                                                <Field label="نامک انگلیسی (slug)"><Input value={str(it.slug)} onChange={(e) => upd({ slug: e.target.value })} dir="ltr" /></Field>
                                                <Field label="زیرعنوان"><Input value={str(it.subtitle)} onChange={(e) => upd({ subtitle: e.target.value })} /></Field>
                                                <Field label="برچسب قیمت"><Input value={str(it.priceLabel)} onChange={(e) => upd({ priceLabel: e.target.value })} placeholder="۱۵ میلیون تومان" /></Field>
                                                <Field label="دسته‌بندی"><Input value={str(it.category)} onChange={(e) => upd({ category: e.target.value })} /></Field>
                                                <Field label="لینک دمو"><Input value={str(it.demoUrl)} onChange={(e) => upd({ demoUrl: e.target.value })} dir="ltr" /></Field>
                                                <div className="sm:col-span-2">
                                                    <Field label="امکانات (هر خط یک مورد)">
                                                        <Textarea value={arrayToLines(it.features)} onChange={(e) => upd({ features: linesToArray(e.target.value) })} className="min-h-[70px]" />
                                                    </Field>
                                                </div>
                                            </div>
                                        )}
                                    />
                                )}

                                {contentKey === "team" && (
                                    <ListRepeater
                                        title="اعضای تیم"
                                        items={team}
                                        addLabel="افزودن عضو تیم"
                                        emptyItem={() => ({ name: "", role: "", bio: "", linkHref: "/about", avatarUrl: "" })}
                                        onChange={setTeam}
                                        renderItem={(it, _idx, upd) => (
                                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                                <Field label="نام و نام خانوادگی"><Input value={str(it.name)} onChange={(e) => upd({ name: e.target.value })} /></Field>
                                                <Field label="سمت / نقش"><Input value={str(it.role)} onChange={(e) => upd({ role: e.target.value })} /></Field>
                                                <Field label="لینک پروفایل"><Input value={str(it.linkHref)} onChange={(e) => upd({ linkHref: e.target.value })} dir="ltr" placeholder="/about" /></Field>
                                                <Field label="آدرس تصویر آواتار"><Input value={str(it.avatarUrl)} onChange={(e) => upd({ avatarUrl: e.target.value })} dir="ltr" /></Field>
                                                <div className="sm:col-span-2">
                                                    <Field label="معرفی کوتاه"><Textarea value={str(it.bio)} onChange={(e) => upd({ bio: e.target.value })} className="min-h-[68px]" /></Field>
                                                </div>
                                            </div>
                                        )}
                                    />
                                )}

                                {contentKey === "testimonials" && (
                                    <ListRepeater
                                        title="نظرات مشتریان"
                                        items={testimonials}
                                        addLabel="افزودن نظر"
                                        emptyItem={() => ({ name: "", role: "", company: "", quote: "", rating: 5 })}
                                        onChange={setTestimonials}
                                        renderItem={(it, _idx, upd) => (
                                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                                <Field label="نام مشتری"><Input value={str(it.name)} onChange={(e) => upd({ name: e.target.value })} /></Field>
                                                <Field label="سمت"><Input value={str(it.role)} onChange={(e) => upd({ role: e.target.value })} /></Field>
                                                <Field label="شرکت"><Input value={str(it.company)} onChange={(e) => upd({ company: e.target.value })} /></Field>
                                                <div className="sm:col-span-2">
                                                    <Field label="متن نظر"><Textarea value={str(it.quote)} onChange={(e) => upd({ quote: e.target.value })} className="min-h-[68px]" /></Field>
                                                </div>
                                                <Field label="امتیاز (۱ تا ۵)">
                                                    <Input type="number" min={1} max={5} value={str(it.rating, "5")} onChange={(e) => upd({ rating: Number(e.target.value) || 5 })} dir="ltr" />
                                                </Field>
                                            </div>
                                        )}
                                    />
                                )}

                                {contentKey === "faqs" && (
                                    <ListRepeater
                                        title="سوالات متداول"
                                        items={faqs}
                                        addLabel="افزودن سوال"
                                        emptyItem={() => ({ question: "", answer: "" })}
                                        onChange={setFaqs}
                                        renderItem={(it, _idx, upd) => (
                                            <div className="space-y-3">
                                                <Field label="پرسش"><Input value={str(it.question)} onChange={(e) => upd({ question: e.target.value })} /></Field>
                                                <Field label="پاسخ"><Textarea value={str(it.answer)} onChange={(e) => upd({ answer: e.target.value })} className="min-h-[76px]" /></Field>
                                            </div>
                                        )}
                                    />
                                )}

                                {contentKey === "process" && (
                                    <ListRepeater
                                        title="مراحل انجام کار"
                                        items={processSteps}
                                        addLabel="افزودن مرحله"
                                        emptyItem={() => ({ stepNumber: String(processSteps.length + 1), title: "", description: "" })}
                                        onChange={setProcessSteps}
                                        renderItem={(it, _idx, upd) => (
                                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                                <Field label="شماره مرحله"><Input value={str(it.stepNumber)} onChange={(e) => upd({ stepNumber: e.target.value })} dir="ltr" /></Field>
                                                <div className="sm:col-span-2">
                                                    <Field label="عنوان مرحله"><Input value={str(it.title)} onChange={(e) => upd({ title: e.target.value })} /></Field>
                                                </div>
                                                <div className="sm:col-span-3">
                                                    <Field label="شرح مرحله"><Textarea value={str(it.description)} onChange={(e) => upd({ description: e.target.value })} className="min-h-[68px]" /></Field>
                                                </div>
                                            </div>
                                        )}
                                    />
                                )}

                                {contentKey === "seo" && (
                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                        <Field label="عنوان پیش‌فرض سایت (Title)">
                                            <Input value={str(seo.title)} onChange={(e) => setSeo({ ...seo, title: e.target.value })} />
                                        </Field>
                                        <Field label="دامنه اصلی (Canonical Base URL)">
                                            <Input value={str(seo.canonicalBaseUrl)} onChange={(e) => setSeo({ ...seo, canonicalBaseUrl: e.target.value })} dir="ltr" placeholder="https://nozhan.ai" />
                                        </Field>
                                        <div className="sm:col-span-2">
                                            <Field label="توضیحات متا (Meta Description)">
                                                <Textarea value={str(seo.description)} onChange={(e) => setSeo({ ...seo, description: e.target.value })} />
                                            </Field>
                                        </div>
                                        <Field label="تصویر OpenGraph (URL)">
                                            <Input value={str(seo.ogImage)} onChange={(e) => setSeo({ ...seo, ogImage: e.target.value })} dir="ltr" />
                                        </Field>
                                        <Field label="کلمات کلیدی (با ویرگول جدا کنید)">
                                            <Input
                                                value={Array.isArray(seo.keywords) ? seo.keywords.join(", ") : str(seo.keywords)}
                                                onChange={(e) =>
                                                    setSeo({
                                                        ...seo,
                                                        keywords: e.target.value.split(",").map((k) => k.trim()).filter(Boolean),
                                                    })
                                                }
                                            />
                                        </Field>
                                    </div>
                                )}

                                <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-card)] pt-4">
                                    <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-zinc-700 dark:text-zinc-200">
                                        <input
                                            type="checkbox"
                                            checked={isPublished}
                                            onChange={(e) => setIsPublished(e.target.checked)}
                                            className="h-4 w-4 accent-zinc-900 dark:accent-white"
                                        />
                                        انتشار در سایت عمومی (isPublished)
                                    </label>
                                    <Button type="submit" loading={isBusy("save-content")}>
                                        <Save className="h-4 w-4" />
                                        ذخیره محتوای این بخش
                                    </Button>
                                </div>
                            </form>
                        )}
                    </GlassCard>
                </div>
            ) : (
                <GlassCard className="w-full">
                    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-card)] pb-4">
                        <div className="flex items-center gap-2">
                            <Settings2 className="h-5 w-5 text-zinc-700 dark:text-zinc-200" />
                            <h2 className="text-base font-black text-zinc-900 dark:text-white">
                                تنظیمات نمایش صفحات عمومی
                            </h2>
                        </div>
                        <div className="min-w-[220px]">
                            <Select value={pageKey} onChange={(e) => setPageKey(e.target.value)}>
                                {PAGE_KEYS.map((p) => (
                                    <option key={p.key} value={p.key}>{p.label}</option>
                                ))}
                            </Select>
                        </div>
                    </div>

                    {loadingPage ? (
                        <LoadingInline />
                    ) : (
                        <form onSubmit={handleSavePageSettings} className="space-y-5">
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <Field label="عنوان سئو صفحه (seoTitle)">
                                    <Input
                                        value={str(pageSettings.seoTitle)}
                                        onChange={(e) => setPageSettings({ ...pageSettings, seoTitle: e.target.value })}
                                    />
                                </Field>
                                <Field label="تیتر اصلی صفحه (heroTitle)">
                                    <Input
                                        value={str(pageSettings.heroTitle)}
                                        onChange={(e) => setPageSettings({ ...pageSettings, heroTitle: e.target.value })}
                                    />
                                </Field>
                                <div className="sm:col-span-2">
                                    <Field label="توضیحات سئو صفحه (seoDescription)">
                                        <Textarea
                                            value={str(pageSettings.seoDescription)}
                                            onChange={(e) => setPageSettings({ ...pageSettings, seoDescription: e.target.value })}
                                            className="min-h-[76px]"
                                        />
                                    </Field>
                                </div>
                                <div className="sm:col-span-2">
                                    <Field label="زیرعنوان بالای صفحه (heroSubtitle)">
                                        <Textarea
                                            value={str(pageSettings.heroSubtitle)}
                                            onChange={(e) => setPageSettings({ ...pageSettings, heroSubtitle: e.target.value })}
                                            className="min-h-[72px]"
                                        />
                                    </Field>
                                </div>
                            </div>

                            {pageKey === "home" && (
                                <div className="space-y-2.5 rounded-2xl border border-[var(--border-card)] p-4">
                                    <h3 className="text-xs font-black text-zinc-900 dark:text-white">
                                        نمایش / مخفی‌سازی سکشن‌های صفحه اصلی
                                    </h3>
                                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                                        {[
                                            ["showStats", "نمایش آمارها"],
                                            ["showServices", "نمایش خدمات"],
                                            ["showPortfolio", "نمایش نمونه‌کارها"],
                                            ["showPricing", "نمایش تعرفه‌ها و پلن‌ها"],
                                            ["showTeam", "نمایش اعضای تیم"],
                                            ["showTestimonials", "نمایش نظرات مشتریان"],
                                            ["showFaq", "نمایش سوالات متداول"],
                                            ["showProcess", "نمایش مراحل انجام کار"],
                                        ].map(([k, label]) => (
                                            <label
                                                key={k}
                                                className="flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-card)] bg-zinc-50/70 px-3 py-2 text-xs font-bold text-zinc-700 dark:bg-white/[0.025] dark:text-zinc-200"
                                            >
                                                <input
                                                    type="checkbox"
                                                    checked={getBool(k, true)}
                                                    onChange={() => toggleSetting(k, true)}
                                                    className="h-4 w-4 accent-zinc-900 dark:accent-white"
                                                />
                                                {label}
                                            </label>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-card)] pt-4">
                                <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-zinc-700 dark:text-zinc-200">
                                    <input
                                        type="checkbox"
                                        checked={pagePublished}
                                        onChange={(e) => setPagePublished(e.target.checked)}
                                        className="h-4 w-4 accent-zinc-900 dark:accent-white"
                                    />
                                    فعال و منتشرشده (isPublished)
                                </label>
                                <Button type="submit" loading={isBusy("save-page-settings")}>
                                    <Save className="h-4 w-4" />
                                    ذخیره تنظیمات صفحه
                                </Button>
                            </div>
                        </form>
                    )}
                </GlassCard>
            )}
        </div>
    );
}
