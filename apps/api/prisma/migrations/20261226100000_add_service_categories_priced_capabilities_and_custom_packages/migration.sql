-- CreateEnum
CREATE TYPE "CustomPackageOrigin" AS ENUM ('CUSTOMER_BUILDER', 'ADMIN_ASSISTED');

-- CreateEnum
CREATE TYPE "CustomPackageStatus" AS ENUM ('DRAFT', 'PENDING_ADMIN_SETUP', 'READY_FOR_CUSTOMER', 'CONTRACT_CREATED', 'ACCEPTED', 'CANCELLED');

-- DropIndex
DROP INDEX "customer_contracts_terminatedById_idx";

-- AlterTable
ALTER TABLE "audit_log_archives" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "audit_retention_policies" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "company_billing_profiles" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "contract_custom_parameters" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "contract_settings_profiles" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "delivery_settings" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "document_locale_configs" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "feature_capabilities" ADD COLUMN     "currency" VARCHAR(10) NOT NULL DEFAULT 'IRR',
ADD COLUMN     "deliveryDaysImpact" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "isRequiredInCustomBuilder" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "isSelectableInCustomBuilder" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "requiresTraining" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "serviceId" UUID,
ADD COLUMN     "sortOrder" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "unitPrice" BIGINT NOT NULL DEFAULT 0,
ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "form_definitions" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "invoice_lines" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "invoices" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "ledger_entries" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "media_asset_replicas" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "media_assets" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "offline_payment_requests" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "outbox_events" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "payment_method_configs" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "phone_change_requests" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "project_capabilities" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "project_client_requests" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "project_expenses" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "project_form_submissions" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "project_revision_requests" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "service_plans" ADD COLUMN     "categoryId" UUID;

-- AlterTable
ALTER TABLE "service_subscriptions" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "sites" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "storage_backends" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "storage_routing_rules" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "tutorial_progress" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "tutorials" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "wallet_accounts" ALTER COLUMN "id" DROP DEFAULT;

-- CreateTable
CREATE TABLE "service_categories" (
    "id" UUID NOT NULL,
    "serviceId" UUID NOT NULL,
    "slug" VARCHAR(150) NOT NULL,
    "title" VARCHAR(150) NOT NULL,
    "description" VARCHAR(500),
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isPublished" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "deletedAt" TIMESTAMPTZ(3),

    CONSTRAINT "service_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "custom_packages" (
    "id" UUID NOT NULL,
    "packageNo" VARCHAR(40) NOT NULL,
    "serviceId" UUID NOT NULL,
    "categoryId" UUID,
    "companyId" UUID,
    "projectId" UUID,
    "customerUserId" UUID,
    "generatedPlanId" UUID,
    "contractId" UUID,
    "invoiceId" UUID,
    "origin" "CustomPackageOrigin" NOT NULL DEFAULT 'CUSTOMER_BUILDER',
    "status" "CustomPackageStatus" NOT NULL DEFAULT 'PENDING_ADMIN_SETUP',
    "title" VARCHAR(200) NOT NULL,
    "notes" TEXT,
    "customerName" VARCHAR(150),
    "customerPhone" VARCHAR(20),
    "customerEmail" VARCHAR(254),
    "subtotalAmount" BIGINT NOT NULL DEFAULT 0,
    "discountAmount" BIGINT NOT NULL DEFAULT 0,
    "requiresOfficialTaxInvoice" BOOLEAN NOT NULL DEFAULT false,
    "taxRateBps" INTEGER NOT NULL DEFAULT 0,
    "taxAmount" BIGINT NOT NULL DEFAULT 0,
    "totalAmount" BIGINT NOT NULL DEFAULT 0,
    "currency" VARCHAR(10) NOT NULL DEFAULT 'IRR',
    "estimatedDeliveryDays" INTEGER,
    "revisions" INTEGER,
    "milestones" JSONB NOT NULL DEFAULT '[]',
    "createdById" UUID,
    "configuredById" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "custom_packages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "custom_package_items" (
    "id" UUID NOT NULL,
    "customPackageId" UUID NOT NULL,
    "capabilityId" UUID,
    "code" VARCHAR(100) NOT NULL,
    "title" VARCHAR(150) NOT NULL,
    "unitPrice" BIGINT NOT NULL DEFAULT 0,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "lineTotal" BIGINT NOT NULL DEFAULT 0,
    "requiresTraining" BOOLEAN NOT NULL DEFAULT true,
    "deliveryDaysImpact" INTEGER NOT NULL DEFAULT 0,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "custom_package_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "service_categories_serviceId_isPublished_deletedAt_sortOrde_idx" ON "service_categories"("serviceId", "isPublished", "deletedAt", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "service_categories_serviceId_slug_key" ON "service_categories"("serviceId", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "custom_packages_packageNo_key" ON "custom_packages"("packageNo");

-- CreateIndex
CREATE UNIQUE INDEX "custom_packages_contractId_key" ON "custom_packages"("contractId");

-- CreateIndex
CREATE UNIQUE INDEX "custom_packages_invoiceId_key" ON "custom_packages"("invoiceId");

-- CreateIndex
CREATE INDEX "custom_packages_serviceId_status_createdAt_idx" ON "custom_packages"("serviceId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "custom_packages_customerUserId_createdAt_idx" ON "custom_packages"("customerUserId", "createdAt");

-- CreateIndex
CREATE INDEX "custom_packages_companyId_createdAt_idx" ON "custom_packages"("companyId", "createdAt");

-- CreateIndex
CREATE INDEX "custom_package_items_customPackageId_sortOrder_idx" ON "custom_package_items"("customPackageId", "sortOrder");

-- CreateIndex
CREATE INDEX "custom_package_items_capabilityId_idx" ON "custom_package_items"("capabilityId");

-- CreateIndex
CREATE INDEX "feature_capabilities_serviceId_isActive_sortOrder_idx" ON "feature_capabilities"("serviceId", "isActive", "sortOrder");

-- CreateIndex
CREATE INDEX "feature_capabilities_requiresTraining_isActive_idx" ON "feature_capabilities"("requiresTraining", "isActive");

-- CreateIndex
CREATE INDEX "service_plans_categoryId_idx" ON "service_plans"("categoryId");

-- RenameForeignKey
ALTER TABLE "customer_contract_payments" RENAME CONSTRAINT "customer_contract_payments_contract_fkey" TO "customer_contract_payments_contractId_fkey";

-- RenameForeignKey
ALTER TABLE "customer_contracts" RENAME CONSTRAINT "customer_contracts_customer_fkey" TO "customer_contracts_customerUserId_fkey";

-- RenameForeignKey
ALTER TABLE "customer_contracts" RENAME CONSTRAINT "customer_contracts_plan_fkey" TO "customer_contracts_servicePlanId_fkey";

-- RenameForeignKey
ALTER TABLE "customer_contracts" RENAME CONSTRAINT "customer_contracts_project_fkey" TO "customer_contracts_projectId_fkey";

-- RenameForeignKey
ALTER TABLE "customer_contracts" RENAME CONSTRAINT "customer_contracts_version_fkey" TO "customer_contracts_servicePlanId_contractVersionId_fkey";

-- RenameForeignKey
ALTER TABLE "project_members" RENAME CONSTRAINT "project_members_company_member_fkey" TO "project_members_userId_companyId_fkey";

-- RenameForeignKey
ALTER TABLE "project_members" RENAME CONSTRAINT "project_members_project_fkey" TO "project_members_projectId_companyId_fkey";

-- RenameForeignKey
ALTER TABLE "project_role_assignments" RENAME CONSTRAINT "project_role_assignments_assigned_by_fkey" TO "project_role_assignments_assignedById_fkey";

-- RenameForeignKey
ALTER TABLE "project_role_assignments" RENAME CONSTRAINT "project_role_assignments_member_fkey" TO "project_role_assignments_projectMemberId_projectId_company_fkey";

-- RenameForeignKey
ALTER TABLE "project_role_assignments" RENAME CONSTRAINT "project_role_assignments_role_fkey" TO "project_role_assignments_roleId_projectId_scope_fkey";

-- RenameForeignKey
ALTER TABLE "projects" RENAME CONSTRAINT "projects_company_fkey" TO "projects_companyId_fkey";

-- RenameForeignKey
ALTER TABLE "projects" RENAME CONSTRAINT "projects_creator_fkey" TO "projects_createdById_fkey";

-- RenameForeignKey
ALTER TABLE "public_quote_requests" RENAME CONSTRAINT "public_quote_requests_service_plan_fkey" TO "public_quote_requests_servicePlanId_fkey";

-- RenameForeignKey
ALTER TABLE "roles" RENAME CONSTRAINT "roles_project_company_fkey" TO "roles_projectId_companyId_fkey";

-- RenameForeignKey
ALTER TABLE "service_plan_contract_versions" RENAME CONSTRAINT "service_plan_contract_versions_createdBy_fkey" TO "service_plan_contract_versions_createdById_fkey";

-- RenameForeignKey
ALTER TABLE "service_plan_contract_versions" RENAME CONSTRAINT "service_plan_contract_versions_plan_fkey" TO "service_plan_contract_versions_servicePlanId_fkey";

-- RenameForeignKey
ALTER TABLE "service_plan_payment_milestones" RENAME CONSTRAINT "service_plan_payment_milestones_plan_fkey" TO "service_plan_payment_milestones_servicePlanId_fkey";

-- RenameForeignKey
ALTER TABLE "service_plans" RENAME CONSTRAINT "service_plans_current_contract_version_fkey" TO "service_plans_id_currentContractVersion_fkey";

-- AddForeignKey
ALTER TABLE "service_categories" ADD CONSTRAINT "service_categories_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "services"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "service_plans" ADD CONSTRAINT "service_plans_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "service_categories"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "feature_capabilities" ADD CONSTRAINT "feature_capabilities_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "services"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "custom_packages" ADD CONSTRAINT "custom_packages_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "services"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "custom_packages" ADD CONSTRAINT "custom_packages_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "service_categories"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "custom_packages" ADD CONSTRAINT "custom_packages_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "custom_packages" ADD CONSTRAINT "custom_packages_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "custom_packages" ADD CONSTRAINT "custom_packages_customerUserId_fkey" FOREIGN KEY ("customerUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "custom_packages" ADD CONSTRAINT "custom_packages_generatedPlanId_fkey" FOREIGN KEY ("generatedPlanId") REFERENCES "service_plans"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "custom_packages" ADD CONSTRAINT "custom_packages_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "customer_contracts"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "custom_packages" ADD CONSTRAINT "custom_packages_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "invoices"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "custom_packages" ADD CONSTRAINT "custom_packages_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "custom_packages" ADD CONSTRAINT "custom_packages_configuredById_fkey" FOREIGN KEY ("configuredById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "custom_package_items" ADD CONSTRAINT "custom_package_items_customPackageId_fkey" FOREIGN KEY ("customPackageId") REFERENCES "custom_packages"("id") ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "custom_package_items" ADD CONSTRAINT "custom_package_items_capabilityId_fkey" FOREIGN KEY ("capabilityId") REFERENCES "feature_capabilities"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- RenameIndex
ALTER INDEX "contract_custom_parameters_isActive_collectionStage_sortOrder_i" RENAME TO "contract_custom_parameters_isActive_collectionStage_sortOrd_idx";

-- RenameIndex
ALTER INDEX "customer_contract_payments_contract_milestone_key" RENAME TO "customer_contract_payments_contractId_milestoneCode_key";

-- RenameIndex
ALTER INDEX "customer_contract_payments_contract_status_idx" RENAME TO "customer_contract_payments_contractId_status_idx";

-- RenameIndex
ALTER INDEX "customer_contract_payments_track_id_key" RENAME TO "customer_contract_payments_trackId_key";

-- RenameIndex
ALTER INDEX "customer_contracts_phone_created_idx" RENAME TO "customer_contracts_customerPhone_createdAt_idx";

-- RenameIndex
ALTER INDEX "customer_contracts_project_created_idx" RENAME TO "customer_contracts_projectId_createdAt_idx";

-- RenameIndex
ALTER INDEX "customer_contracts_status_created_idx" RENAME TO "customer_contracts_status_createdAt_idx";

-- RenameIndex
ALTER INDEX "project_client_requests_smsReminderEnabled_status_nextSmsRemind" RENAME TO "project_client_requests_smsReminderEnabled_status_nextSmsRe_idx";

-- RenameIndex
ALTER INDEX "project_members_company_project_active_idx" RENAME TO "project_members_companyId_projectId_isActive_idx";

-- RenameIndex
ALTER INDEX "project_members_id_project_company_key" RENAME TO "project_members_id_projectId_companyId_key";

-- RenameIndex
ALTER INDEX "project_members_user_project_key" RENAME TO "project_members_userId_projectId_key";

-- RenameIndex
ALTER INDEX "project_role_assignments_assigned_by_idx" RENAME TO "project_role_assignments_assignedById_idx";

-- RenameIndex
ALTER INDEX "project_role_assignments_role_project_scope_idx" RENAME TO "project_role_assignments_roleId_projectId_scope_idx";

-- RenameIndex
ALTER INDEX "projects_company_code_key" RENAME TO "projects_companyId_code_key";

-- RenameIndex
ALTER INDEX "projects_company_status_deleted_idx" RENAME TO "projects_companyId_status_deletedAt_idx";

-- RenameIndex
ALTER INDEX "projects_id_company_id_key" RENAME TO "projects_id_companyId_key";

-- RenameIndex
ALTER INDEX "roles_company_scope_code_key" RENAME TO "roles_companyId_scope_code_key";

-- RenameIndex
ALTER INDEX "roles_id_company_project_scope_key" RENAME TO "roles_id_companyId_projectId_scope_key";

-- RenameIndex
ALTER INDEX "roles_id_project_scope_key" RENAME TO "roles_id_projectId_scope_key";

-- RenameIndex
ALTER INDEX "roles_project_code_key" RENAME TO "roles_projectId_code_key";

-- RenameIndex
ALTER INDEX "service_plan_contract_versions_plan_id_key" RENAME TO "service_plan_contract_versions_servicePlanId_id_key";

-- RenameIndex
ALTER INDEX "service_plan_contract_versions_plan_published_version_idx" RENAME TO "service_plan_contract_versions_servicePlanId_publishedAt_ve_idx";

-- RenameIndex
ALTER INDEX "service_plan_contract_versions_plan_version_key" RENAME TO "service_plan_contract_versions_servicePlanId_version_key";

-- RenameIndex
ALTER INDEX "service_plan_payment_milestones_plan_active_deleted_order_idx" RENAME TO "service_plan_payment_milestones_servicePlanId_isActive_dele_idx";

-- RenameIndex
ALTER INDEX "service_plan_payment_milestones_plan_code_key" RENAME TO "service_plan_payment_milestones_servicePlanId_code_key";
