import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, Keyboard, ListFilter, Loader2, Search } from "lucide-react";
import { portalApi, extractItems } from "../api/client";
import { API } from "../api/endpoints";
import { useAuth } from "../auth/authContext";
import { cn, Input, Select } from "./UiPrimitives";

export interface EntityOption {
    id: string;
    label: string;
    sublabel?: string;
    companyId?: string;
}

const COMPANIES_STORAGE_KEY = "nozhan_session_companies";
const PROJECTS_STORAGE_KEY = "nozhan_session_projects";

function loadMapFromStorage(key: string): Map<string, EntityOption> {
    const map = new Map<string, EntityOption>();
    if (typeof window === "undefined") return map;
    try {
        const raw = window.sessionStorage.getItem(key);
        if (!raw) return map;
        const arr = JSON.parse(raw) as EntityOption[];
        if (Array.isArray(arr)) {
            for (const item of arr) {
                if (item && typeof item.id === "string" && item.id) {
                    map.set(item.id, item);
                }
            }
        }
    } catch {
        // ignore corrupt storage
    }
    return map;
}

function saveMapToStorage(key: string, map: Map<string, EntityOption>) {
    if (typeof window === "undefined") return;
    try {
        window.sessionStorage.setItem(key, JSON.stringify(Array.from(map.values())));
    } catch {
        // ignore quota errors
    }
}

const sessionCompanies = loadMapFromStorage(COMPANIES_STORAGE_KEY);
const sessionProjects = loadMapFromStorage(PROJECTS_STORAGE_KEY);

export type RegistryScope = "companies" | "projects" | "staff" | "all";
const scopeListeners: Record<Exclude<RegistryScope, "all">, Set<() => void>> = {
    companies: new Set(),
    projects: new Set(),
    staff: new Set(),
};
const scopeVersions: Record<Exclude<RegistryScope, "all">, number> = {
    companies: 0,
    projects: 0,
    staff: 0,
};

function bumpScope(scope: Exclude<RegistryScope, "all">) {
    scopeVersions[scope] += 1;
    for (const fn of scopeListeners[scope]) fn();
}

export function notifyEntityChanged(scope: RegistryScope = "all") {
    if (scope === "all") {
        bumpScope("companies");
        bumpScope("projects");
        bumpScope("staff");
        return;
    }
    bumpScope(scope);
}

/**
 * Updates cached project entries without triggering fetch loops in ProjectSelect.
 * Use `registerSessionProject` (with notify=true) only after user-initiated creates/updates.
 */
export function cacheSessionProjects(options: EntityOption[]) {
    let changed = false;
    for (const option of options) {
        if (!option.id) continue;
        const prev = sessionProjects.get(option.id);
        if (
            !prev ||
            prev.label !== option.label ||
            prev.sublabel !== option.sublabel ||
            prev.companyId !== option.companyId
        ) {
            sessionProjects.set(option.id, option);
            changed = true;
        }
    }
    if (changed) {
        saveMapToStorage(PROJECTS_STORAGE_KEY, sessionProjects);
    }
}

export function registerSessionCompany(option: EntityOption, notify = true) {
    if (!option.id) return;
    sessionCompanies.set(option.id, option);
    saveMapToStorage(COMPANIES_STORAGE_KEY, sessionCompanies);
    if (notify) bumpScope("companies");
}

export function registerSessionProject(option: EntityOption, notify = true) {
    if (!option.id) return;
    sessionProjects.set(option.id, option);
    saveMapToStorage(PROJECTS_STORAGE_KEY, sessionProjects);
    if (notify) bumpScope("projects");
}

function useScopeTick(scope: Exclude<RegistryScope, "all">): number {
    const [tick, setTick] = useState(scopeVersions[scope]);
    useEffect(() => {
        const fn = () => setTick(scopeVersions[scope]);
        scopeListeners[scope].add(fn);
        return () => {
            scopeListeners[scope].delete(fn);
        };
    }, [scope]);
    return tick;
}

export function useKnownCompanies(): EntityOption[] {
    const { me } = useAuth();
    const tick = useScopeTick("companies");
    return useMemo(() => {
        void tick;
        const map = new Map<string, EntityOption>();
        for (const c of me?.companies ?? []) {
            if (c.id) map.set(c.id, { id: c.id, label: c.name || c.id });
        }
        for (const [id, opt] of sessionCompanies.entries()) {
            map.set(id, opt);
        }
        return Array.from(map.values());
    }, [me?.companies, tick]);
}

export function useKnownProjects(companyId?: string): EntityOption[] {
    const { me } = useAuth();
    const tick = useScopeTick("projects");
    return useMemo(() => {
        void tick;
        const map = new Map<string, EntityOption>();
        for (const p of me?.projects ?? []) {
            if (!p.id) continue;
            if (companyId && p.companyId && p.companyId !== companyId) continue;
            map.set(p.id, { id: p.id, label: p.name || p.id, companyId: p.companyId });
        }
        for (const [id, opt] of sessionProjects.entries()) {
            if (companyId && opt.companyId && opt.companyId !== companyId) continue;
            map.set(id, opt);
        }
        return Array.from(map.values());
    }, [me?.projects, companyId, tick]);
}

/**
 * Reusable dropdown with an optional fallback toggle for manual UUID entry
 * (only shown when explicitly enabled for endpoints that lack a global list API).
 */
function HybridSelect({
    value,
    onChange,
    options,
    placeholder = "انتخاب کنید...",
    loading = false,
    allowManual = false,
    required = false,
    disabled = false,
    manualPlaceholder = "شناسه (UUID) را وارد کنید",
    emptyText = "موردی یافت نشد",
    className,
}: {
    value: string;
    onChange: (value: string) => void;
    options: EntityOption[];
    placeholder?: string;
    loading?: boolean;
    allowManual?: boolean;
    required?: boolean;
    disabled?: boolean;
    manualPlaceholder?: string;
    emptyText?: string;
    className?: string;
}) {
    const [manual, setManual] = useState(false);

    useEffect(() => {
        if (!loading && options.length === 0 && allowManual && value) {
            setManual(true);
        }
    }, [loading, options.length, allowManual, value]);

    if (manual && allowManual) {
        return (
            <div className={cn("space-y-1.5", className)}>
                <Input
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    placeholder={manualPlaceholder}
                    dir="ltr"
                    required={required}
                    disabled={disabled}
                />
                {options.length > 0 && (
                    <button
                        type="button"
                        onClick={() => setManual(false)}
                        className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-bold text-[#08738C] hover:underline dark:text-cyan-400"
                    >
                        <ListFilter className="h-3 w-3" />
                        بازگشت به انتخاب از فهرست
                    </button>
                )}
            </div>
        );
    }

    return (
        <div className={cn("space-y-1.5", className)}>
            <div className="relative">
                <Select
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    required={required}
                    disabled={disabled || loading}
                >
                    <option value="">
                        {loading
                            ? "در حال دریافت فهرست..."
                            : options.length === 0
                              ? emptyText
                              : placeholder}
                    </option>
                    {options.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                            {opt.label}
                            {opt.sublabel ? ` (${opt.sublabel})` : ""}
                        </option>
                    ))}
                </Select>
                {loading && (
                    <Loader2 className="pointer-events-none absolute top-3 left-3 h-4 w-4 animate-spin text-[#08738C] dark:text-cyan-400" />
                )}
            </div>
            {allowManual && (
                <button
                    type="button"
                    onClick={() => setManual(true)}
                    className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-slate-500 transition hover:text-[#08738C] dark:text-slate-400 dark:hover:text-cyan-400"
                >
                    <Keyboard className="h-3 w-3" />
                    مورد نظر در لیست نیست؟ ورود دستی شناسه
                </button>
            )}
        </div>
    );
}

export function CompanySelect({
    value,
    onChange,
    required,
    allowManual = true,
    placeholder = "انتخاب شرکت...",
}: {
    value: string;
    onChange: (value: string) => void;
    required?: boolean;
    allowManual?: boolean;
    placeholder?: string;
}) {
    const options = useKnownCompanies();
    return (
        <HybridSelect
            value={value}
            onChange={onChange}
            options={options}
            placeholder={placeholder}
            emptyText="شرکتی در نشست فعلی یافت نشد"
            manualPlaceholder="شناسه شرکت (UUID)"
            allowManual={allowManual}
            required={required}
        />
    );
}

export function ProjectSelect({
    value,
    onChange,
    companyId,
    required,
    allowManual = true,
    placeholder = "انتخاب پروژه...",
}: {
    value: string;
    onChange: (value: string) => void;
    companyId?: string;
    required?: boolean;
    allowManual?: boolean;
    placeholder?: string;
}) {
    const known = useKnownProjects(companyId);
    const tick = useScopeTick("projects");
    const [fetched, setFetched] = useState<EntityOption[]>([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        void tick;
        if (!companyId) {
            setFetched([]);
            setLoading(false);
            return;
        }
        let cancelled = false;
        setFetched([]);
        setLoading(true);
        portalApi<unknown>(API.companies.projects(companyId))
            .then((res) => {
                if (cancelled) return;
                const items = extractItems(res)
                    .map((p) => {
                        const id = String(p.id ?? "");
                        const name = String(p.name ?? p.code ?? id);
                        return {
                            id,
                            label: name,
                            sublabel: p.code ? String(p.code) : undefined,
                            companyId,
                        };
                    })
                    .filter((x) => x.id);
                // Persist silently to avoid triggering a self-re-fetch loop.
                cacheSessionProjects(items);
                setFetched(items);
            })
            .catch(() => {
                if (!cancelled) setFetched([]);
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [companyId, tick]);

    const options = useMemo(() => {
        const map = new Map<string, EntityOption>();
        for (const o of known) map.set(o.id, o);
        for (const o of fetched) map.set(o.id, o);
        return Array.from(map.values());
    }, [known, fetched]);

    return (
        <HybridSelect
            value={value}
            onChange={onChange}
            options={options}
            loading={loading}
            placeholder={placeholder}
            emptyText={companyId ? "پروژه‌ای برای این شرکت یافت نشد" : "ابتدا شرکت را انتخاب کنید یا دستی وارد نمایید"}
            manualPlaceholder="شناسه پروژه (UUID)"
            allowManual={allowManual}
            required={required}
        />
    );
}

export function ServiceSelect({
    value,
    onChange,
    required,
    placeholder = "انتخاب خدمت...",
    onServicesLoaded,
}: {
    value: string;
    onChange: (value: string) => void;
    required?: boolean;
    placeholder?: string;
    onServicesLoaded?: (items: Array<Record<string, unknown>>) => void;
}) {
    const [options, setOptions] = useState<EntityOption[]>([]);
    const [loading, setLoading] = useState(true);
    const onLoadedRef = useRef(onServicesLoaded);
    useEffect(() => {
        onLoadedRef.current = onServicesLoaded;
    }, [onServicesLoaded]);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        portalApi<unknown>(API.admin.services)
            .then((res) => {
                if (cancelled) return;
                const items = extractItems(res);
                onLoadedRef.current?.(items);
                setOptions(
                    items
                        .map((s) => ({
                            id: String(s.id ?? ""),
                            label: String(s.title ?? s.name ?? s.slug ?? s.id ?? ""),
                            sublabel: s.slug ? String(s.slug) : undefined,
                        }))
                        .filter((o) => o.id)
                );
            })
            .catch(() => {
                if (!cancelled) setOptions([]);
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, []);

    return (
        <HybridSelect
            value={value}
            onChange={onChange}
            options={options}
            loading={loading}
            placeholder={placeholder}
            emptyText="خدمتی ثبت نشده است"
            required={required}
        />
    );
}

export function PlanSelect({
    value,
    onChange,
    serviceId,
    required,
    allowManual = false,
    placeholder = "انتخاب پلن...",
}: {
    value: string;
    onChange: (value: string) => void;
    serviceId?: string;
    required?: boolean;
    allowManual?: boolean;
    placeholder?: string;
}) {
    const [options, setOptions] = useState<EntityOption[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        portalApi<unknown>(API.admin.services)
            .then((res) => {
                if (cancelled) return;
                const services = extractItems(res);
                const opts: EntityOption[] = [];
                for (const s of services) {
                    if (serviceId && String(s.id ?? "") !== serviceId) continue;
                    const sTitle = String(s.title ?? s.name ?? "");
                    const plans = Array.isArray(s.plans) ? (s.plans as Array<Record<string, unknown>>) : [];
                    for (const p of plans) {
                        const id = String(p.id ?? "");
                        if (!id) continue;
                        opts.push({
                            id,
                            label: String(p.name ?? p.slug ?? id),
                            sublabel: !serviceId && sTitle ? sTitle : p.slug ? String(p.slug) : undefined,
                        });
                    }
                }
                setOptions(opts);
            })
            .catch(() => {
                if (!cancelled) setOptions([]);
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [serviceId]);

    return (
        <HybridSelect
            value={value}
            onChange={onChange}
            options={options}
            loading={loading}
            placeholder={placeholder}
            emptyText="پلنی یافت نشد"
            manualPlaceholder="شناسه پلن (UUID)"
            allowManual={allowManual}
            required={required}
        />
    );
}

export function StaffSelect({
    value,
    onChange,
    required,
    placeholder = "انتخاب پرسنل...",
}: {
    value: string;
    onChange: (value: string) => void;
    required?: boolean;
    placeholder?: string;
}) {
    const tick = useScopeTick("staff");
    const [options, setOptions] = useState<EntityOption[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        void tick;
        let cancelled = false;
        setLoading(true);
        portalApi<unknown>(API.admin.staff)
            .then((res) => {
                if (cancelled) return;
                setOptions(
                    extractItems(res)
                        .map((s) => {
                            const user = (s.user as Record<string, unknown> | undefined) ?? {};
                            const fullName = [user.firstName ?? s.firstName, user.lastName ?? s.lastName]
                                .filter(Boolean)
                                .join(" ");
                            return {
                                id: String(s.id ?? ""),
                                label: fullName || String(s.fullName ?? user.phone ?? s.phone ?? s.employeeCode ?? s.id),
                                sublabel: s.specialty ? String(s.specialty) : user.phone ? String(user.phone) : undefined,
                            };
                        })
                        .filter((o) => o.id)
                );
            })
            .catch(() => {
                if (!cancelled) setOptions([]);
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [tick]);

    return (
        <HybridSelect
            value={value}
            onChange={onChange}
            options={options}
            loading={loading}
            placeholder={placeholder}
            emptyText="پرسنلی ثبت نشده است"
            required={required}
        />
    );
}

export function RoleSelect({
    value,
    onChange,
    companyId,
    required,
    placeholder = "انتخاب نقش...",
}: {
    value: string;
    onChange: (value: string) => void;
    companyId?: string;
    required?: boolean;
    placeholder?: string;
}) {
    const [options, setOptions] = useState<EntityOption[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        const url = companyId ? API.companies.roles(companyId) : API.admin.roles;
        portalApi<unknown>(url)
            .then((res) => {
                if (cancelled) return;
                setOptions(
                    extractItems(res)
                        .map((r) => ({
                            id: String(r.id ?? ""),
                            label: String(r.name ?? r.code ?? r.id),
                            sublabel: r.code ? String(r.code) : undefined,
                        }))
                        .filter((o) => o.id)
                );
            })
            .catch(() => {
                if (!cancelled) setOptions([]);
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [companyId]);

    return (
        <HybridSelect
            value={value}
            onChange={onChange}
            options={options}
            loading={loading}
            placeholder={placeholder}
            emptyText="نقشی تعریف نشده است"
            required={required}
        />
    );
}

export function DepartmentSelect({
    value,
    onChange,
    required,
    placeholder = "انتخاب دپارتمان...",
}: {
    value: string;
    onChange: (value: string) => void;
    required?: boolean;
    placeholder?: string;
}) {
    const [options, setOptions] = useState<EntityOption[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        portalApi<unknown>(API.admin.supportDepartments)
            .then((res) => {
                if (cancelled) return;
                setOptions(
                    extractItems(res)
                        .map((d) => ({
                            id: String(d.id ?? ""),
                            label: String(d.name ?? d.code ?? d.id),
                            sublabel: d.code ? String(d.code) : undefined,
                        }))
                        .filter((o) => o.id)
                );
            })
            .catch(() => {
                if (!cancelled) setOptions([]);
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, []);

    return (
        <HybridSelect
            value={value}
            onChange={onChange}
            options={options}
            loading={loading}
            placeholder={placeholder}
            emptyText="دپارتمانی یافت نشد"
            required={required}
        />
    );
}

export function ContractSelect({
    value,
    onChange,
    required,
    placeholder = "انتخاب قرارداد...",
}: {
    value: string;
    onChange: (value: string) => void;
    required?: boolean;
    placeholder?: string;
}) {
    const [options, setOptions] = useState<EntityOption[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        portalApi<unknown>(API.admin.contracts)
            .then((res) => {
                if (cancelled) return;
                setOptions(
                    extractItems(res)
                        .map((c) => ({
                            id: String(c.id ?? ""),
                            label: String(c.title ?? c.contractNumber ?? c.contractNo ?? c.id),
                            sublabel: c.status ? String(c.status) : undefined,
                        }))
                        .filter((o) => o.id)
                );
            })
            .catch(() => {
                if (!cancelled) setOptions([]);
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, []);

    return (
        <HybridSelect
            value={value}
            onChange={onChange}
            options={options}
            loading={loading}
            placeholder={placeholder}
            emptyText="قراردادی یافت نشد"
            required={required}
        />
    );
}

export function InvoiceSelect({
    value,
    onChange,
    required,
    placeholder = "انتخاب فاکتور...",
}: {
    value: string;
    onChange: (value: string) => void;
    required?: boolean;
    placeholder?: string;
}) {
    const [options, setOptions] = useState<EntityOption[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        portalApi<unknown>(API.admin.invoices)
            .then((res) => {
                if (cancelled) return;
                setOptions(
                    extractItems(res)
                        .map((inv) => ({
                            id: String(inv.id ?? ""),
                            label: String(inv.invoiceNo ?? inv.invoiceNumber ?? inv.id),
                            sublabel: inv.totalAmount ? `${Number(inv.totalAmount).toLocaleString("fa-IR")} ریال` : undefined,
                        }))
                        .filter((o) => o.id)
                );
            })
            .catch(() => {
                if (!cancelled) setOptions([]);
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, []);

    return (
        <HybridSelect
            value={value}
            onChange={onChange}
            options={options}
            loading={loading}
            placeholder={placeholder}
            emptyText="فاکتوری یافت نشد"
            required={required}
        />
    );
}

export function PaymentMethodSelect({
    value,
    onChange,
    required,
    placeholder = "انتخاب روش پرداخت...",
}: {
    value: string;
    onChange: (value: string) => void;
    required?: boolean;
    placeholder?: string;
}) {
    const [options, setOptions] = useState<EntityOption[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        portalApi<unknown>(API.admin.paymentMethods)
            .then((res) => {
                if (cancelled) return;
                setOptions(
                    extractItems(res)
                        .map((m) => ({
                            id: String(m.id ?? ""),
                            label: String(m.title ?? m.name ?? m.code ?? m.id),
                            sublabel: m.type ? String(m.type) : undefined,
                        }))
                        .filter((o) => o.id)
                );
            })
            .catch(() => {
                if (!cancelled) setOptions([]);
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, []);

    return (
        <HybridSelect
            value={value}
            onChange={onChange}
            options={options}
            loading={loading}
            placeholder={placeholder}
            emptyText="روش پرداختی یافت نشد"
            required={required}
        />
    );
}

export function AcademyCapabilitySelect({
    value,
    onChange,
    required,
    placeholder = "انتخاب قابلیت آکادمی...",
}: {
    value: string;
    onChange: (value: string) => void;
    required?: boolean;
    placeholder?: string;
}) {
    const [options, setOptions] = useState<EntityOption[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        portalApi<unknown>(API.admin.academyCapabilities)
            .then((res) => {
                if (cancelled) return;
                setOptions(
                    extractItems(res)
                        .map((c) => ({
                            id: String(c.id ?? ""),
                            label: String(c.title ?? c.name ?? c.code ?? c.id),
                            sublabel: c.code ? String(c.code) : undefined,
                        }))
                        .filter((o) => o.id)
                );
            })
            .catch(() => {
                if (!cancelled) setOptions([]);
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, []);

    return (
        <HybridSelect
            value={value}
            onChange={onChange}
            options={options}
            loading={loading}
            placeholder={placeholder}
            emptyText="قابلیتی یافت نشد"
            required={required}
        />
    );
}

export function StorageBackendSelect({
    value,
    onChange,
    required,
    placeholder = "انتخاب سرور ذخیره‌سازی...",
}: {
    value: string;
    onChange: (value: string) => void;
    required?: boolean;
    placeholder?: string;
}) {
    const [options, setOptions] = useState<EntityOption[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        portalApi<unknown>(API.admin.storageBackends)
            .then((res) => {
                if (cancelled) return;
                setOptions(
                    extractItems(res)
                        .map((b) => ({
                            id: String(b.id ?? ""),
                            label: String(b.name ?? b.code ?? b.id),
                            sublabel: b.driver ?? b.provider ? String(b.driver ?? b.provider) : undefined,
                        }))
                        .filter((o) => o.id)
                );
            })
            .catch(() => {
                if (!cancelled) setOptions([]);
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, []);

    return (
        <HybridSelect
            value={value}
            onChange={onChange}
            options={options}
            loading={loading}
            placeholder={placeholder}
            emptyText="سرور ذخیره‌سازی ثبت نشده است"
            required={required}
        />
    );
}

export interface PermissionItem {
    code: string;
    name: string;
    description?: string | null;
    moduleKey?: string;
    audience?: string;
    scope?: string;
    isSensitive?: boolean;
    isDelegable?: boolean;
}

/**
 * Visual grouped permission picker fetched from GET /auth/permissions.
 * Replaces raw comma-separated permission text inputs.
 */
export function PermissionPicker({
    selected,
    onChange,
    scopeFilter,
    audienceFilter,
}: {
    selected: string[];
    onChange: (codes: string[]) => void;
    scopeFilter?: "SYSTEM" | "COMPANY" | "PROJECT";
    audienceFilter?: "STAFF" | "CUSTOMER";
}) {
    const [items, setItems] = useState<PermissionItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await portalApi<{ permissions?: PermissionItem[] } | PermissionItem[]>(
                API.auth.permissions
            );
            const list = Array.isArray(res) ? res : (res.permissions ?? []);
            setItems(list);
        } catch (err) {
            setError(err instanceof Error ? err.message : "خطا در دریافت فهرست مجوزها");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        return items.filter((p) => {
            if (scopeFilter && p.scope && p.scope !== scopeFilter) return false;
            if (audienceFilter && p.audience && p.audience !== audienceFilter) return false;
            if (!q) return true;
            return (
                p.code.toLowerCase().includes(q) ||
                (p.name ?? "").toLowerCase().includes(q) ||
                (p.description ?? "").toLowerCase().includes(q) ||
                (p.moduleKey ?? "").toLowerCase().includes(q)
            );
        });
    }, [items, scopeFilter, audienceFilter, search]);

    const grouped = useMemo(() => {
        const map = new Map<string, PermissionItem[]>();
        for (const p of filtered) {
            const key = p.moduleKey || "general";
            const arr = map.get(key) ?? [];
            arr.push(p);
            map.set(key, arr);
        }
        return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
    }, [filtered]);

    const toggle = (code: string) => {
        if (selected.includes(code)) {
            onChange(selected.filter((c) => c !== code));
        } else {
            onChange([...selected, code]);
        }
    };

    const toggleGroup = (groupItems: PermissionItem[]) => {
        const codes = groupItems.map((i) => i.code);
        const allSelected = codes.every((c) => selected.includes(c));
        if (allSelected) {
            onChange(selected.filter((c) => !codes.includes(c)));
        } else {
            onChange(Array.from(new Set([...selected, ...codes])));
        }
    };

    if (loading) {
        return (
            <div className="flex items-center gap-2 rounded-2xl border border-slate-200/70 p-4 text-xs text-slate-500 dark:border-white/10">
                <Loader2 className="h-4 w-4 animate-spin text-[#08738C]" />
                در حال دریافت مجوزها از سرور...
            </div>
        );
    }

    if (error) {
        return (
            <div className="rounded-2xl border border-rose-300/60 bg-rose-50/80 p-3 text-xs text-rose-800 dark:border-rose-400/30 dark:bg-rose-950/30 dark:text-rose-200">
                {error}
            </div>
        );
    }

    return (
        <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-3.5 dark:border-white/10 dark:bg-white/[0.03]">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="relative flex-1 min-w-[180px]">
                    <Search className="pointer-events-none absolute top-2.5 right-3 h-4 w-4 text-slate-400" />
                    <Input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="جستجوی مجوز (نام یا کد)..."
                        className="pr-9 py-2 text-xs"
                    />
                </div>
                <span className="rounded-full bg-cyan-500/10 px-2.5 py-1 text-[11px] font-bold text-[#08738C] dark:text-cyan-300">
                    {selected.length} مجوز انتخاب شده
                </span>
            </div>

            {grouped.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-500">مجوزی مطابقت ندارد.</p>
            ) : (
                <div className="max-h-72 space-y-3 overflow-y-auto pr-1">
                    {grouped.map(([moduleKey, perms]) => {
                        const allChecked = perms.every((p) => selected.includes(p.code));
                        return (
                            <div
                                key={moduleKey}
                                className="rounded-2xl border border-slate-200/70 bg-white/80 p-3 dark:border-white/10 dark:bg-slate-900/50"
                            >
                                <div className="mb-2 flex items-center justify-between">
                                    <span className="text-xs font-black uppercase tracking-wide text-slate-700 dark:text-slate-200">
                                        {moduleKey}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => toggleGroup(perms)}
                                        className="cursor-pointer text-[11px] font-bold text-[#08738C] hover:underline dark:text-cyan-400"
                                    >
                                        {allChecked ? "لغو انتخاب دسته" : "انتخاب همه"}
                                    </button>
                                </div>
                                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                                    {perms.map((p) => {
                                        const checked = selected.includes(p.code);
                                        return (
                                            <button
                                                key={p.code}
                                                type="button"
                                                onClick={() => toggle(p.code)}
                                                className={cn(
                                                    "flex cursor-pointer items-start gap-2 rounded-xl border p-2 text-right transition",
                                                    checked
                                                        ? "border-[#08738C]/50 bg-cyan-500/10 text-slate-900 dark:border-cyan-400/50 dark:bg-cyan-500/15 dark:text-white"
                                                        : "border-slate-200/70 bg-transparent text-slate-700 hover:bg-slate-100/70 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5"
                                                )}
                                            >
                                                <span
                                                    className={cn(
                                                        "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border",
                                                        checked
                                                            ? "border-[#08738C] bg-[#08738C] text-white dark:border-cyan-400 dark:bg-cyan-400 dark:text-slate-950"
                                                            : "border-slate-300 dark:border-white/25"
                                                    )}
                                                >
                                                    {checked && <Check className="h-3 w-3" />}
                                                </span>
                                                <span className="min-w-0 flex-1">
                                                    <span className="block text-xs font-bold leading-5">
                                                        {p.name || p.code}
                                                    </span>
                                                    <span className="block truncate text-[10px] text-slate-500 dark:text-slate-400" dir="ltr">
                                                        {p.code}
                                                    </span>
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
