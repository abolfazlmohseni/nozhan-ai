import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
    type ReactNode,
} from "react";
import {
    portalApi,
    registerUnauthorizedHandler,
    setPortalToken,
} from "../api/client";
import { API } from "../api/endpoints";
import { consumeHashAccessToken } from "../security/url";

export type PortalRole = "ADMIN" | "STAFF" | "CLIENT";

export interface AuthMeUser {
    id: string;
    phone: string;
    firstName?: string | null;
    lastName?: string | null;
    fullName?: string | null;
    email?: string | null;
}

export interface AuthCompany {
    id: string;
    name: string;
    roles?: string[];
}

export interface AuthProject {
    id: string;
    companyId?: string;
    name: string;
    code?: string;
}

export interface AuthRoleEntry {
    code: string;
    scope?: string;
    permissions?: string[];
}

export interface AuthMembershipProject {
    id: string;
    name: string;
    code?: string;
    status?: string;
    membershipId?: string | null;
    roles?: AuthRoleEntry[];
    permissions?: string[];
}

export interface AuthMembership {
    id: string;
    company: { id: string; name: string };
    roles?: AuthRoleEntry[];
    permissions?: string[];
    projects?: AuthMembershipProject[];
}

export interface AuthStaffPayload {
    roles?: AuthRoleEntry[];
    permissions?: string[];
}

export interface AuthMePayload {
    user: AuthMeUser;
    systemPermissions?: string[];
    permissions?: string[];
    roles?: string[];
    isAdmin?: boolean;
    isStaff?: boolean;
    companies?: AuthCompany[];
    projects?: AuthProject[];
    memberships?: AuthMembership[];
    staff?: AuthStaffPayload | null;
    activeContext?: {
        companyId?: string | null;
        projectId?: string | null;
        activeCompanyId?: string | null;
        activeProjectId?: string | null;
    } | null;
}

interface AuthContextValue {
    me: AuthMePayload | null;
    loading: boolean;
    error: string | null;
    isAuthenticated: boolean;
    primaryRole: PortalRole;
    availableRoles: PortalRole[];
    activeCompanyId: string | null;
    activeProjectId: string | null;
    refreshMe: () => Promise<void>;
    switchContext: (companyId: string | null, projectId: string | null) => Promise<void>;
    logout: () => Promise<void>;
    hasPermission: (code: string) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function normalizeMePayload(raw: AuthMePayload | null): AuthMePayload | null {
    if (!raw || !raw.user) return raw;

    const companies: AuthCompany[] =
        raw.companies && raw.companies.length > 0
            ? raw.companies
            : (raw.memberships ?? []).map((m) => ({
                  id: m.company.id,
                  name: m.company.name,
                  roles: (m.roles ?? []).map((r) => r.code),
              }));

    const projects: AuthProject[] =
        raw.projects && raw.projects.length > 0
            ? raw.projects
            : (raw.memberships ?? []).flatMap((m) =>
                  (m.projects ?? []).map((p) => ({
                      id: p.id,
                      companyId: m.company.id,
                      name: p.name,
                      code: p.code,
                  }))
              );

    const staffRoleCodes = (raw.staff?.roles ?? []).map((r) => r.code);
    const membershipRoleCodes = (raw.memberships ?? []).flatMap((m) =>
        (m.roles ?? []).map((r) => r.code)
    );
    const mergedRoles = Array.from(
        new Set([...(raw.roles ?? []), ...staffRoleCodes, ...membershipRoleCodes])
    );

    const staffPerms = raw.staff?.permissions ?? [];
    const membershipPerms = (raw.memberships ?? []).flatMap((m) => m.permissions ?? []);
    const mergedSystemPerms = Array.from(
        new Set([...(raw.systemPermissions ?? []), ...staffPerms])
    );
    const mergedPerms = Array.from(
        new Set([...(raw.permissions ?? []), ...staffPerms, ...membershipPerms])
    );

    const activeCompanyId =
        raw.activeContext?.activeCompanyId ?? raw.activeContext?.companyId ?? null;
    const activeProjectId =
        raw.activeContext?.activeProjectId ?? raw.activeContext?.projectId ?? null;

    return {
        ...raw,
        companies,
        projects,
        roles: mergedRoles,
        systemPermissions: mergedSystemPerms,
        permissions: mergedPerms,
        isStaff: raw.isStaff === true || Boolean(raw.staff),
        isAdmin:
            raw.isAdmin === true ||
            staffRoleCodes.some((c) => {
                const up = c.toUpperCase();
                return up === "SYSTEM_ADMIN" || up.includes("ADMIN") || up.includes("SUPER");
            }),
        activeContext: {
            companyId: activeCompanyId,
            projectId: activeProjectId,
            activeCompanyId,
            activeProjectId,
        },
    };
}

function resolveRoles(me: AuthMePayload | null): PortalRole[] {
    if (!me) return [];
    const perms = new Set([
        ...(me.systemPermissions ?? []),
        ...(me.permissions ?? []),
    ]);
    const roleNames = [
        ...(me.roles ?? []),
        ...(me.staff?.roles ?? []).map((r) => r.code),
    ].map((r) => r.toUpperCase());
    const roles: PortalRole[] = [];

    const isAdmin =
        me.isAdmin === true ||
        roleNames.some((r) => r === "SYSTEM_ADMIN" || r.includes("ADMIN") || r.includes("SUPER")) ||
        Array.from(perms).some(
            (p) =>
                p.startsWith("admin.") ||
                p === "companies.manage" ||
                p === "catalog.manage" ||
                p === "audit.manage"
        );

    const isStaff =
        me.isStaff === true ||
        Boolean(me.staff) ||
        isAdmin ||
        roleNames.some(
            (r) =>
                r.includes("STAFF") ||
                r.includes("DEVELOPER") ||
                r.includes("DESIGNER") ||
                r.includes("SALES") ||
                r.includes("ACCOUNTANT") ||
                r.includes("SUPPORT")
        ) ||
        Array.from(perms).some((p) => p.startsWith("staff."));

    if (isAdmin) roles.push("ADMIN");
    if (isStaff) roles.push("STAFF");
    roles.push("CLIENT");
    return roles;
}

export function AuthProvider({ children }: { children: ReactNode }) {
    const [me, setMe] = useState<AuthMePayload | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const refreshMe = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const data = await portalApi<AuthMePayload>(API.auth.me, {
                method: "GET",
            });
            setMe(normalizeMePayload(data));
        } catch (err) {
            setMe(null);
            if (err instanceof Error && !/401/.test(err.message)) {
                setError(err.message);
            }
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        // Consume one-time fragment token from apps/web login redirect into JS memory
        const hashToken = consumeHashAccessToken();
        if (hashToken) {
            setPortalToken(hashToken);
        }

        registerUnauthorizedHandler(() => {
            setMe(null);
        });

        void refreshMe();

        return () => {
            registerUnauthorizedHandler(null);
        };
    }, [refreshMe]);

    const switchContext = useCallback(
        async (companyId: string | null, projectId: string | null) => {
            await portalApi(API.auth.contextSwitch, {
                method: "POST",
                body: JSON.stringify({ companyId, projectId }),
            });
            await refreshMe();
        },
        [refreshMe]
    );

    const logout = useCallback(async () => {
        try {
            await portalApi(API.auth.logout, { method: "POST" });
        } catch {
            // ignore network errors on logout
        } finally {
            setPortalToken(null);
            setMe(null);
        }
    }, []);

    const availableRoles = useMemo(() => resolveRoles(me), [me]);
    const primaryRole: PortalRole = availableRoles[0] ?? "CLIENT";

    const hasPermission = useCallback(
        (code: string) => {
            if (!me) return false;
            if (primaryRole === "ADMIN") return true;
            const perms = [
                ...(me.systemPermissions ?? []),
                ...(me.permissions ?? []),
            ];
            return perms.includes(code);
        },
        [me, primaryRole]
    );

    const activeCompanyId =
        me?.activeContext?.companyId ?? me?.companies?.[0]?.id ?? null;
    const activeProjectId =
        me?.activeContext?.projectId ?? me?.projects?.[0]?.id ?? null;

    const value = useMemo<AuthContextValue>(
        () => ({
            me,
            loading,
            error,
            isAuthenticated: Boolean(me?.user),
            primaryRole,
            availableRoles,
            activeCompanyId,
            activeProjectId,
            refreshMe,
            switchContext,
            logout,
            hasPermission,
        }),
        [
            me,
            loading,
            error,
            primaryRole,
            availableRoles,
            activeCompanyId,
            activeProjectId,
            refreshMe,
            switchContext,
            logout,
            hasPermission,
        ]
    );

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
    const ctx = useContext(AuthContext);
    if (!ctx) {
        throw new Error("useAuth must be used inside AuthProvider");
    }
    return ctx;
}
