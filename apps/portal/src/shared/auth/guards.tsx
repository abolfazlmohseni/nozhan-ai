import { Navigate, Outlet } from "react-router-dom";

export type UserRole = "CLIENT" | "COMPANY" | "ADMIN" | "STAFF";

export interface AuthState {
    isAuthenticated: boolean;
    role?: UserRole;
}

export function ProtectedRoute({ auth }: { auth: AuthState }) {
    if (!auth.isAuthenticated) {
        return <Navigate to="/login" replace />;
    }
    return <Outlet />;
}

export function RoleGuard({
    auth,
    allowedRoles,
}: {
    auth: AuthState;
    allowedRoles: UserRole[];
}) {
    if (!auth.isAuthenticated) {
        return <Navigate to="/login" replace />;
    }
    if (auth.role && !allowedRoles.includes(auth.role)) {
        return <Navigate to="/unauthorized" replace />;
    }
    return <Outlet />;
}
