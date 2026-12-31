export type PanelRole = "admin" | "staff" | "client";

export interface AuthMePayload {
    user: {
        id: string;
        phone: string;
        firstName?: string | null;
        lastName?: string | null;
        email?: string | null;
    };
    isStaff?: boolean;
    permissions: string[];
    activeContext?: {
        companyId: string | null;
        projectId: string | null;
    };
    companies?: Array<{
        id: string;
        name: string;
        customerType?: "INDIVIDUAL" | "ORGANIZATION";
    }>;
}

const ADMIN_PERMS = [
    "audit.read",
    "audit.manage",
    "admin.roles.manage",
    "companies.manage",
    "public-content.manage",
    "catalog.manage",
    "quote-requests.manage",
    "contracts.manage",
    "billing.manage",
    "forms.manage",
    "storage.manage",
    "academy.manage",
    "projects.delivery.manage",
];

export function resolvePrimaryRole(me: AuthMePayload): PanelRole {
    const perms = new Set(me.permissions ?? []);
    if (perms.has("*") || ADMIN_PERMS.some((p) => perms.has(p))) {
        return "admin";
    }
    if (me.isStaff) {
        return "staff";
    }
    return "client";
}

export function roleBasePath(role: PanelRole): string {
    return `/panel/${role}`;
}
