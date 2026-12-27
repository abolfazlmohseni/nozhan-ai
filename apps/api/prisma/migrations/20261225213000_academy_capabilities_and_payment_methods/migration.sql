-- Plan Capabilities, Project Custom Features, Client Acceptance Gate, Academy/Tutorials & Configurable Payment Methods

ALTER TABLE "projects"
  ADD COLUMN "clientAcceptedAt" TIMESTAMPTZ(3),
  ADD COLUMN "clientAcceptedById" UUID,
  ADD COLUMN "clientAcceptanceNote" VARCHAR(1000);

ALTER TABLE "projects"
  ADD CONSTRAINT "projects_clientAcceptedById_fkey"
  FOREIGN KEY ("clientAcceptedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

CREATE TYPE "TutorialMatchMode" AS ENUM ('ANY', 'ALL');
CREATE TYPE "TutorialContentType" AS ENUM ('VIDEO', 'ARTICLE', 'PDF', 'AUDIO');
CREATE TYPE "CapabilitySourceType" AS ENUM ('PLAN', 'CUSTOM');
CREATE TYPE "PaymentMethodType" AS ENUM ('ONLINE_GATEWAY', 'CARD_TO_CARD', 'BANK_TRANSFER', 'WALLET', 'CHEQUE');
CREATE TYPE "OfflinePaymentStatus" AS ENUM ('PENDING_REVIEW', 'APPROVED', 'REJECTED');

CREATE TABLE "feature_capabilities" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "code" VARCHAR(100) NOT NULL,
  "name" VARCHAR(150) NOT NULL,
  "description" VARCHAR(500),
  "moduleGroup" VARCHAR(80) NOT NULL DEFAULT 'core',
  "isCustom" BOOLEAN NOT NULL DEFAULT false,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "feature_capabilities_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "feature_capabilities_code_key" ON "feature_capabilities"("code");
CREATE INDEX "feature_capabilities_moduleGroup_isActive_idx" ON "feature_capabilities"("moduleGroup", "isActive");

CREATE TABLE "service_plan_capabilities" (
  "servicePlanId" UUID NOT NULL,
  "capabilityId" UUID NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "service_plan_capabilities_pkey" PRIMARY KEY ("servicePlanId", "capabilityId"),
  CONSTRAINT "service_plan_capabilities_servicePlanId_fkey" FOREIGN KEY ("servicePlanId") REFERENCES "service_plans"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "service_plan_capabilities_capabilityId_fkey" FOREIGN KEY ("capabilityId") REFERENCES "feature_capabilities"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE INDEX "service_plan_capabilities_capabilityId_idx" ON "service_plan_capabilities"("capabilityId");

CREATE TABLE "project_capabilities" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "companyId" UUID NOT NULL,
  "projectId" UUID NOT NULL,
  "capabilityId" UUID NOT NULL,
  "source" "CapabilitySourceType" NOT NULL DEFAULT 'CUSTOM',
  "notes" VARCHAR(500),
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "grantedById" UUID,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "project_capabilities_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "project_capabilities_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "project_capabilities_projectId_companyId_fkey" FOREIGN KEY ("projectId", "companyId") REFERENCES "projects"("id", "companyId") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "project_capabilities_capabilityId_fkey" FOREIGN KEY ("capabilityId") REFERENCES "feature_capabilities"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "project_capabilities_grantedById_fkey" FOREIGN KEY ("grantedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE UNIQUE INDEX "project_capabilities_projectId_capabilityId_key" ON "project_capabilities"("projectId", "capabilityId");
CREATE INDEX "project_capabilities_projectId_companyId_isActive_idx" ON "project_capabilities"("projectId", "companyId", "isActive");
CREATE INDEX "project_capabilities_capabilityId_isActive_idx" ON "project_capabilities"("capabilityId", "isActive");

CREATE TABLE "tutorials" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "key" VARCHAR(120) NOT NULL,
  "title" VARCHAR(200) NOT NULL,
  "summary" VARCHAR(500),
  "body" TEXT,
  "contentType" "TutorialContentType" NOT NULL DEFAULT 'VIDEO',
  "videoAssetId" UUID,
  "externalVideoUrl" VARCHAR(2048),
  "attachmentAssetId" UUID,
  "matchMode" "TutorialMatchMode" NOT NULL DEFAULT 'ANY',
  "durationMinutes" INTEGER CHECK ("durationMinutes" IS NULL OR "durationMinutes" > 0),
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "isPublished" BOOLEAN NOT NULL DEFAULT false,
  "publishedAt" TIMESTAMPTZ(3),
  "createdById" UUID NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  "deletedAt" TIMESTAMPTZ(3),
  CONSTRAINT "tutorials_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "tutorials_videoAssetId_fkey" FOREIGN KEY ("videoAssetId") REFERENCES "media_assets"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "tutorials_attachmentAssetId_fkey" FOREIGN KEY ("attachmentAssetId") REFERENCES "media_assets"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "tutorials_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE UNIQUE INDEX "tutorials_key_key" ON "tutorials"("key");
CREATE INDEX "tutorials_isPublished_deletedAt_sortOrder_idx" ON "tutorials"("isPublished", "deletedAt", "sortOrder");

CREATE TABLE "tutorial_capabilities" (
  "tutorialId" UUID NOT NULL,
  "capabilityId" UUID NOT NULL,
  CONSTRAINT "tutorial_capabilities_pkey" PRIMARY KEY ("tutorialId", "capabilityId"),
  CONSTRAINT "tutorial_capabilities_tutorialId_fkey" FOREIGN KEY ("tutorialId") REFERENCES "tutorials"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "tutorial_capabilities_capabilityId_fkey" FOREIGN KEY ("capabilityId") REFERENCES "feature_capabilities"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE INDEX "tutorial_capabilities_capabilityId_idx" ON "tutorial_capabilities"("capabilityId");

CREATE TABLE "tutorial_progress" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "userId" UUID NOT NULL,
  "companyId" UUID NOT NULL,
  "projectId" UUID NOT NULL,
  "tutorialId" UUID NOT NULL,
  "progressPercent" INTEGER NOT NULL DEFAULT 0 CHECK ("progressPercent" >= 0 AND "progressPercent" <= 100),
  "completedAt" TIMESTAMPTZ(3),
  "lastViewedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "tutorial_progress_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "tutorial_progress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "tutorial_progress_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "tutorial_progress_projectId_companyId_fkey" FOREIGN KEY ("projectId", "companyId") REFERENCES "projects"("id", "companyId") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "tutorial_progress_tutorialId_fkey" FOREIGN KEY ("tutorialId") REFERENCES "tutorials"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE UNIQUE INDEX "tutorial_progress_userId_projectId_tutorialId_key" ON "tutorial_progress"("userId", "projectId", "tutorialId");
CREATE INDEX "tutorial_progress_projectId_companyId_idx" ON "tutorial_progress"("projectId", "companyId");

CREATE TABLE "payment_method_configs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "code" VARCHAR(80) NOT NULL,
  "title" VARCHAR(150) NOT NULL,
  "type" "PaymentMethodType" NOT NULL,
  "isEnabled" BOOLEAN NOT NULL DEFAULT true,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "allowedCustomerTypes" JSONB NOT NULL DEFAULT '[]',
  "minAmount" BIGINT CHECK ("minAmount" IS NULL OR "minAmount" >= 0),
  "maxAmount" BIGINT CHECK ("maxAmount" IS NULL OR "maxAmount" >= 0),
  "requiresReceiptUpload" BOOLEAN NOT NULL DEFAULT true,
  "requiresManualApproval" BOOLEAN NOT NULL DEFAULT true,
  "details" JSONB NOT NULL DEFAULT '{}',
  "createdById" UUID,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  "deletedAt" TIMESTAMPTZ(3),
  CONSTRAINT "payment_method_configs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "payment_method_configs_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE UNIQUE INDEX "payment_method_configs_code_key" ON "payment_method_configs"("code");
CREATE INDEX "payment_method_configs_isEnabled_deletedAt_sortOrder_idx" ON "payment_method_configs"("isEnabled", "deletedAt", "sortOrder");

CREATE TABLE "offline_payment_requests" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "companyId" UUID NOT NULL,
  "projectId" UUID,
  "paymentMethodId" UUID NOT NULL,
  "invoiceId" UUID,
  "contractPaymentId" UUID,
  "amount" BIGINT NOT NULL CHECK ("amount" > 0),
  "currency" VARCHAR(10) NOT NULL DEFAULT 'IRR',
  "trackingCode" VARCHAR(120) NOT NULL,
  "payerName" VARCHAR(150),
  "paidAt" TIMESTAMPTZ(3),
  "receiptAssetId" UUID,
  "status" "OfflinePaymentStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
  "idempotencyKey" VARCHAR(200) NOT NULL,
  "submittedById" UUID NOT NULL,
  "reviewedById" UUID,
  "reviewedAt" TIMESTAMPTZ(3),
  "reviewNote" VARCHAR(1000),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "offline_payment_requests_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "offline_payment_requests_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "offline_payment_requests_projectId_companyId_fkey" FOREIGN KEY ("projectId", "companyId") REFERENCES "projects"("id", "companyId") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "offline_payment_requests_paymentMethodId_fkey" FOREIGN KEY ("paymentMethodId") REFERENCES "payment_method_configs"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "offline_payment_requests_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "invoices"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "offline_payment_requests_contractPaymentId_fkey" FOREIGN KEY ("contractPaymentId") REFERENCES "customer_contract_payments"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "offline_payment_requests_receiptAssetId_fkey" FOREIGN KEY ("receiptAssetId") REFERENCES "media_assets"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "offline_payment_requests_submittedById_fkey" FOREIGN KEY ("submittedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "offline_payment_requests_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE UNIQUE INDEX "offline_payment_requests_idempotencyKey_key" ON "offline_payment_requests"("idempotencyKey");
CREATE INDEX "offline_payment_requests_companyId_status_createdAt_idx" ON "offline_payment_requests"("companyId", "status", "createdAt");
CREATE INDEX "offline_payment_requests_status_createdAt_idx" ON "offline_payment_requests"("status", "createdAt");
CREATE INDEX "offline_payment_requests_invoiceId_idx" ON "offline_payment_requests"("invoiceId");
CREATE INDEX "offline_payment_requests_contractPaymentId_idx" ON "offline_payment_requests"("contractPaymentId");

-- Seed Academy, Project Acceptance & Offline Payment permissions
INSERT INTO "permissions" ("id", "name", "code", "description", "scope", "audience", "moduleKey", "isSensitive", "isDelegable", "createdAt", "updatedAt")
VALUES
  (gen_random_uuid(), 'Manage academy and feature capabilities', 'academy.manage', 'Manage plan/project capabilities, tutorials, training videos, and missing-video alerts.', 'SYSTEM', 'ADMIN', 'academy', false, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Access company project academy', 'company.academy.read', 'Access unlocked training tutorials for authorized company projects.', 'COMPANY', 'CUSTOMER', 'academy', false, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Access project academy', 'project.academy.read', 'Access unlocked training tutorials and record learning progress for a project.', 'PROJECT', 'CUSTOMER', 'academy', false, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Submit project client acceptance', 'project.acceptance.submit', 'Submit official client acceptance sign-off for a completed project.', 'PROJECT', 'CUSTOMER', 'projects', true, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Submit company payments', 'company.billing.pay', 'View allowed payment methods and submit offline payment receipts for company invoices or contracts.', 'COMPANY', 'CUSTOMER', 'billing', true, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("code") DO NOTHING;

INSERT INTO "role_permissions" ("roleId", "permissionId", "scope")
SELECT r."id", p."id", r."scope"
FROM "roles" r
JOIN "permissions" p ON (
  (p."code" IN ('company.academy.read', 'company.billing.pay') AND p."scope" = 'COMPANY' AND r."scope" = 'COMPANY' AND r."code" = 'company-owner')
  OR
  (p."code" IN ('project.academy.read', 'project.acceptance.submit') AND p."scope" = 'PROJECT' AND r."scope" = 'PROJECT' AND r."code" = 'project-owner')
)
WHERE r."isActive" = true AND r."deletedAt" IS NULL AND p."isActive" = true AND p."deletedAt" IS NULL
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
