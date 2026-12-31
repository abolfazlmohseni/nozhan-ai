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
const ClientDeliveryPage = lazy(() => import("./features/client/ClientDeliveryPage"));
const ClientBudgetProposalsPage = lazy(() => import("./features/client/ClientBudgetProposalsPage"));
const ClientAcademyPage = lazy(() => import("./features/client/ClientAcademyPage"));
const ClientFormsPage = lazy(() => import("./features/client/ClientFormsPage"));
const ClientContractsPage = lazy(() => import("./features/client/ClientContractsPage"));
const ClientBillingPage = lazy(() => import("./features/client/ClientBillingPage"));
const ClientPackagesPage = lazy(() => import("./features/client/ClientPackagesPage"));
const ClientTicketsPage = lazy(() => import("./features/client/ClientTicketsPage"));
const ClientTeamPage = lazy(() => import("./features/client/ClientTeamPage"));
const ClientProfilePage = lazy(() => import("./features/client/ClientProfilePage"));

// Lazy-loaded Staff Pages
const StaffQueuePage = lazy(() => import("./features/staff/StaffQueuePage"));
const StaffWorkspacesPage = lazy(() => import("./features/staff/StaffWorkspacesPage"));

// Lazy-loaded Admin Pages — Overview
const AdminOverviewPage = lazy(() => import("./features/admin/AdminOverviewPage"));

// Companies & Projects
const AdminCompaniesPage = lazy(() => import("./features/admin/AdminCompaniesPage"));
const AdminCompanyKycPage = lazy(() => import("./features/admin/AdminCompanyKycPage"));
const AdminCompanyStaffPage = lazy(() => import("./features/admin/AdminCompanyStaffPage"));
const AdminProjectsPage = lazy(() => import("./features/admin/AdminProjectsPage"));
const AdminProjectStaffPage = lazy(() => import("./features/admin/AdminProjectStaffPage"));
const AdminBudgetProposalsPage = lazy(() => import("./features/admin/AdminBudgetProposalsPage"));

// Sales & Catalog
const AdminServicesPage = lazy(() => import("./features/admin/AdminServicesPage"));
const AdminCategoriesPage = lazy(() => import("./features/admin/AdminCategoriesPage"));
const AdminPlansPage = lazy(() => import("./features/admin/AdminPlansPage"));
const AdminCustomPackagesPage = lazy(() => import("./features/admin/AdminCustomPackagesPage"));

// Contracts & Billing
const AdminContractsPage = lazy(() => import("./features/admin/AdminContractsPage"));
const AdminContractSettingsPage = lazy(() => import("./features/admin/AdminContractSettingsPage"));
const AdminContractTemplatesPage = lazy(() => import("./features/admin/AdminContractTemplatesPage"));
const AdminInvoicesPage = lazy(() => import("./features/admin/AdminInvoicesPage"));
const AdminOfflinePaymentsPage = lazy(() => import("./features/admin/AdminOfflinePaymentsPage"));
const AdminSubscriptionsPage = lazy(() => import("./features/admin/AdminSubscriptionsPage"));
const AdminPaymentMethodsPage = lazy(() => import("./features/admin/AdminPaymentMethodsPage"));
const AdminFinanceToolsPage = lazy(() => import("./features/admin/AdminFinanceToolsPage"));

// Delivery & Support
const AdminRevisionsPage = lazy(() => import("./features/admin/AdminRevisionsPage"));
const AdminDeliveryControlPage = lazy(() => import("./features/admin/AdminDeliveryControlPage"));
const AdminTicketsPage = lazy(() => import("./features/admin/AdminTicketsPage"));
const AdminSupportDepartmentsPage = lazy(() => import("./features/admin/AdminSupportDepartmentsPage"));

// Workforce & Roles
const AdminStaffPage = lazy(() => import("./features/admin/AdminStaffPage"));
const AdminRolesPage = lazy(() => import("./features/admin/AdminRolesPage"));
const AdminNotificationsPage = lazy(() => import("./features/admin/AdminNotificationsPage"));

// Content & Comments
const AdminPublicContentPage = lazy(() => import("./features/admin/AdminPublicContentPage"));
const AdminQuotesPage = lazy(() => import("./features/admin/AdminQuotesPage"));
const AdminArticlesPage = lazy(() => import("./features/admin/AdminArticlesPage"));
const AdminFormsPage = lazy(() => import("./features/admin/AdminFormsPage"));
const AdminCommentsPage = lazy(() => import("./features/admin/AdminCommentsPage"));

// System & Security
const AdminSmsPage = lazy(() => import("./features/admin/AdminSmsPage"));
const AdminStoragePage = lazy(() => import("./features/admin/AdminStoragePage"));
const AdminAcademyPage = lazy(() => import("./features/admin/AdminAcademyPage"));
const AdminAuditPage = lazy(() => import("./features/admin/AdminAuditPage"));
const AdminPhoneChangesPage = lazy(() => import("./features/admin/AdminPhoneChangesPage"));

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
                                        <Route path="delivery" element={<ClientDeliveryPage />} />
                                        <Route path="budget-proposals" element={<ClientBudgetProposalsPage />} />
                                        <Route path="academy" element={<ClientAcademyPage />} />
                                        <Route path="forms" element={<ClientFormsPage />} />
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

                                        {/* Companies & Projects */}
                                        <Route path="companies" element={<AdminCompaniesPage />} />
                                        <Route path="companies/kyc" element={<AdminCompanyKycPage />} />
                                        <Route path="companies/staff" element={<AdminCompanyStaffPage />} />
                                        <Route path="projects" element={<AdminProjectsPage />} />
                                        <Route path="projects/staff" element={<AdminProjectStaffPage />} />
                                        <Route path="budget-proposals" element={<AdminBudgetProposalsPage />} />

                                        {/* Sales & Catalog */}
                                        <Route path="services" element={<AdminServicesPage />} />
                                        <Route path="categories" element={<AdminCategoriesPage />} />
                                        <Route path="plans" element={<AdminPlansPage />} />
                                        <Route path="custom-packages" element={<AdminCustomPackagesPage />} />
                                        <Route path="catalog" element={<Navigate to="/admin/plans" replace />} />

                                        {/* Contracts & Billing */}
                                        <Route path="contracts" element={<AdminContractsPage />} />
                                        <Route path="contracts/settings" element={<AdminContractSettingsPage />} />
                                        <Route path="contracts/templates" element={<AdminContractTemplatesPage />} />
                                        <Route path="billing" element={<Navigate to="/admin/billing/invoices" replace />} />
                                        <Route path="billing/invoices" element={<AdminInvoicesPage />} />
                                        <Route path="billing/offline-payments" element={<AdminOfflinePaymentsPage />} />
                                        <Route path="billing/subscriptions" element={<AdminSubscriptionsPage />} />
                                        <Route path="billing/methods" element={<AdminPaymentMethodsPage />} />
                                        <Route path="billing/tools" element={<AdminFinanceToolsPage />} />

                                        {/* Delivery & Support */}
                                        <Route path="delivery" element={<Navigate to="/admin/delivery/revisions" replace />} />
                                        <Route path="delivery/revisions" element={<AdminRevisionsPage />} />
                                        <Route path="delivery/control" element={<AdminDeliveryControlPage />} />
                                        <Route path="support" element={<Navigate to="/admin/support/tickets" replace />} />
                                        <Route path="support/tickets" element={<AdminTicketsPage />} />
                                        <Route path="support/departments" element={<AdminSupportDepartmentsPage />} />

                                        {/* Workforce & Roles */}
                                        <Route path="workforce" element={<Navigate to="/admin/staff" replace />} />
                                        <Route path="staff" element={<AdminStaffPage />} />
                                        <Route path="roles" element={<AdminRolesPage />} />
                                        <Route path="notifications" element={<AdminNotificationsPage />} />

                                        {/* Content & Comments */}
                                        <Route path="cms" element={<Navigate to="/admin/cms/public" replace />} />
                                        <Route path="cms/public" element={<AdminPublicContentPage />} />
                                        <Route path="cms/quotes" element={<AdminQuotesPage />} />
                                        <Route path="cms/articles" element={<AdminArticlesPage />} />
                                        <Route path="cms/forms" element={<AdminFormsPage />} />
                                        <Route path="comments" element={<AdminCommentsPage />} />

                                        {/* System & Security */}
                                        <Route path="sms" element={<AdminSmsPage />} />
                                        <Route path="storage" element={<AdminStoragePage />} />
                                        <Route path="academy" element={<AdminAcademyPage />} />
                                        <Route path="audit" element={<AdminAuditPage />} />
                                        <Route path="phone-changes" element={<AdminPhoneChangesPage />} />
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
