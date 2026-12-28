import { Suspense, lazy } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./shared/auth/authContext";
import {
    LoadingScreen,
    ProtectedRoute,
    RoleGuard,
    UnauthorizedScreen,
    roleHomePath,
} from "./shared/auth/guards";
import { AmbientBackground } from "./shared/components/AmbientBackground";
import { PortalShell } from "./shared/components/PortalShell";
import { ThemeProvider } from "./shared/theme/ThemeProvider";

// Lazy-loaded Client Pages
const ClientOverviewPage = lazy(() => import("./features/client/ClientOverviewPage"));
const ClientProjectsPage = lazy(() => import("./features/client/ClientProjectsPage"));
const ClientContractsPage = lazy(() => import("./features/client/ClientContractsPage"));
const ClientBillingPage = lazy(() => import("./features/client/ClientBillingPage"));
const ClientPackagesPage = lazy(() => import("./features/client/ClientPackagesPage"));
const ClientTicketsPage = lazy(() => import("./features/client/ClientTicketsPage"));
const ClientTeamPage = lazy(() => import("./features/client/ClientTeamPage"));
const ClientProfilePage = lazy(() => import("./features/client/ClientProfilePage"));

// Lazy-loaded Staff Pages
const StaffQueuePage = lazy(() => import("./features/staff/StaffQueuePage"));
const StaffWorkspacesPage = lazy(() => import("./features/staff/StaffWorkspacesPage"));

// Lazy-loaded Admin Pages
const AdminOverviewPage = lazy(() => import("./features/admin/AdminOverviewPage"));
const AdminCompaniesPage = lazy(() => import("./features/admin/AdminCompaniesPage"));
const AdminCatalogPage = lazy(() => import("./features/admin/AdminCatalogPage"));
const AdminContractsPage = lazy(() => import("./features/admin/AdminContractsPage"));
const AdminBillingPage = lazy(() => import("./features/admin/AdminBillingPage"));
const AdminDeliveryPage = lazy(() => import("./features/admin/AdminDeliveryPage"));
const AdminWorkforcePage = lazy(() => import("./features/admin/AdminWorkforcePage"));
const AdminSupportPage = lazy(() => import("./features/admin/AdminSupportPage"));
const AdminCmsPage = lazy(() => import("./features/admin/AdminCmsPage"));
const AdminSmsPage = lazy(() => import("./features/admin/AdminSmsPage"));
const AdminStoragePage = lazy(() => import("./features/admin/AdminStoragePage"));
const AdminAcademyPage = lazy(() => import("./features/admin/AdminAcademyPage"));
const AdminAuditPage = lazy(() => import("./features/admin/AdminAuditPage"));

function HomeRedirect() {
    const { primaryRole } = useAuth();
    return <Navigate to={roleHomePath(primaryRole)} replace />;
}

export default function App() {
    return (
        <ThemeProvider>
            <AuthProvider>
                <BrowserRouter>
                    <AmbientBackground />
                    <Suspense fallback={<LoadingScreen />}>
                        <Routes>
                            <Route element={<ProtectedRoute />}>
                                <Route path="/" element={<HomeRedirect />} />

                                <Route element={<RoleGuard allowedRoles={["CLIENT", "STAFF", "ADMIN"]} />}>
                                    <Route path="/client" element={<PortalShell activeRole="CLIENT" />}>
                                        <Route index element={<ClientOverviewPage />} />
                                        <Route path="projects" element={<ClientProjectsPage />} />
                                        <Route path="contracts" element={<ClientContractsPage />} />
                                        <Route path="billing" element={<ClientBillingPage />} />
                                        <Route path="packages" element={<ClientPackagesPage />} />
                                        <Route path="tickets" element={<ClientTicketsPage />} />
                                        <Route path="team" element={<ClientTeamPage />} />
                                        <Route path="profile" element={<ClientProfilePage />} />
                                    </Route>
                                </Route>

                                <Route element={<RoleGuard allowedRoles={["STAFF", "ADMIN"]} />}>
                                    <Route path="/staff" element={<PortalShell activeRole="STAFF" />}>
                                        <Route index element={<StaffQueuePage />} />
                                        <Route path="workspaces" element={<StaffWorkspacesPage />} />
                                    </Route>
                                </Route>

                                <Route element={<RoleGuard allowedRoles={["ADMIN"]} />}>
                                    <Route path="/admin" element={<PortalShell activeRole="ADMIN" />}>
                                        <Route index element={<AdminOverviewPage />} />
                                        <Route path="companies" element={<AdminCompaniesPage />} />
                                        <Route path="catalog" element={<AdminCatalogPage />} />
                                        <Route path="contracts" element={<AdminContractsPage />} />
                                        <Route path="billing" element={<AdminBillingPage />} />
                                        <Route path="delivery" element={<AdminDeliveryPage />} />
                                        <Route path="workforce" element={<AdminWorkforcePage />} />
                                        <Route path="support" element={<AdminSupportPage />} />
                                        <Route path="cms" element={<AdminCmsPage />} />
                                        <Route path="sms" element={<AdminSmsPage />} />
                                        <Route path="storage" element={<AdminStoragePage />} />
                                        <Route path="academy" element={<AdminAcademyPage />} />
                                        <Route path="audit" element={<AdminAuditPage />} />
                                    </Route>
                                </Route>

                                <Route path="/unauthorized" element={<UnauthorizedScreen />} />
                            </Route>
                            <Route path="*" element={<Navigate to="/" replace />} />
                        </Routes>
                    </Suspense>
                </BrowserRouter>
            </AuthProvider>
        </ThemeProvider>
    );
}
