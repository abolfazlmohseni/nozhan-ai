-- Contractual/Legal Identity (BillingProfile) & Dynamic Form Builder (FormDefinition + ProjectFormSubmission)

-- 1. Enums
CREATE TYPE "CustomerType" AS ENUM ('INDIVIDUAL', 'ORGANIZATION');
CREATE TYPE "KycStatus" AS ENUM ('PENDING', 'VERIFIED', 'REJECTED');
CREATE TYPE "FormSubmissionStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'NEEDS_FIX', 'ACCEPTED');

-- 2. Extend companies & projects with customerType and industry (guild/vertical)
ALTER TABLE "companies"
  ADD COLUMN "customerType" "CustomerType" NOT NULL DEFAULT 'INDIVIDUAL',
  ADD COLUMN "industry" VARCHAR(100);

ALTER TABLE "projects"
  ADD COLUMN "industry" VARCHAR(100);

-- 3. Versioned company billing & legal identity profiles
CREATE TABLE "company_billing_profiles" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "companyId" UUID NOT NULL,
  "version" INTEGER NOT NULL,
  "isCurrent" BOOLEAN NOT NULL DEFAULT true,
  "customerType" "CustomerType" NOT NULL,
  "legalFullName" VARCHAR(200) NOT NULL,
  "nationalId" VARCHAR(20),
  "companyNationalId" VARCHAR(20),
  "registrationNo" VARCHAR(50),
  "economicCode" VARCHAR(50),
  "postalCode" VARCHAR(20),
  "address" VARCHAR(1000),
  "representativeName" VARCHAR(150),
  "representativeRole" VARCHAR(100),
  "representativePhone" VARCHAR(20),
  "representativeUserId" UUID,
  "kycStatus" "KycStatus" NOT NULL DEFAULT 'PENDING',
  "kycReviewedById" UUID,
  "kycReviewedAt" TIMESTAMPTZ(3),
  "kycNote" VARCHAR(500),
  "createdById" UUID NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "company_billing_profiles_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "company_billing_profiles_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "company_billing_profiles_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "company_billing_profiles_representativeUserId_fkey" FOREIGN KEY ("representativeUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "company_billing_profiles_kycReviewedById_fkey" FOREIGN KEY ("kycReviewedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);

CREATE UNIQUE INDEX "company_billing_profiles_companyId_version_key" ON "company_billing_profiles"("companyId", "version");
CREATE INDEX "company_billing_profiles_companyId_isCurrent_idx" ON "company_billing_profiles"("companyId", "isCurrent");

-- 4. Link optional billingProfile snapshot to customer_contracts
ALTER TABLE "customer_contracts"
  ADD COLUMN "billingProfileId" UUID,
  ADD COLUMN "billingProfileSnapshot" JSONB;

ALTER TABLE "customer_contracts"
  ADD CONSTRAINT "customer_contracts_billingProfileId_fkey"
  FOREIGN KEY ("billingProfileId") REFERENCES "company_billing_profiles"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- 5. Dynamic versioned Form Definitions (targeted by customerTypes, industries/guilds, optional serviceId)
CREATE TABLE "form_definitions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "code" VARCHAR(100) NOT NULL,
  "version" INTEGER NOT NULL,
  "title" VARCHAR(200) NOT NULL,
  "description" VARCHAR(1000),
  "customerTypes" JSONB NOT NULL DEFAULT '[]',
  "industries" JSONB NOT NULL DEFAULT '[]',
  "serviceId" UUID,
  "fields" JSONB NOT NULL DEFAULT '[]',
  "isPublished" BOOLEAN NOT NULL DEFAULT false,
  "publishedAt" TIMESTAMPTZ(3),
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdById" UUID NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "form_definitions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "form_definitions_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "services"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "form_definitions_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);

CREATE UNIQUE INDEX "form_definitions_code_version_key" ON "form_definitions"("code", "version");
CREATE INDEX "form_definitions_isPublished_isActive_code_idx" ON "form_definitions"("isPublished", "isActive", "code");
CREATE INDEX "form_definitions_serviceId_idx" ON "form_definitions"("serviceId");

-- 6. Project Onboarding Form Submissions (composite same-company FK to projects)
CREATE TABLE "project_form_submissions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "projectId" UUID NOT NULL,
  "companyId" UUID NOT NULL,
  "formDefinitionId" UUID NOT NULL,
  "status" "FormSubmissionStatus" NOT NULL DEFAULT 'DRAFT',
  "values" JSONB NOT NULL DEFAULT '{}',
  "submittedById" UUID,
  "submittedAt" TIMESTAMPTZ(3),
  "reviewerId" UUID,
  "reviewedAt" TIMESTAMPTZ(3),
  "reviewNote" VARCHAR(1000),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "project_form_submissions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "project_form_submissions_projectId_companyId_fkey" FOREIGN KEY ("projectId", "companyId") REFERENCES "projects"("id", "companyId") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "project_form_submissions_formDefinitionId_fkey" FOREIGN KEY ("formDefinitionId") REFERENCES "form_definitions"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "project_form_submissions_submittedById_fkey" FOREIGN KEY ("submittedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "project_form_submissions_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);

CREATE UNIQUE INDEX "project_form_submissions_projectId_formDefinitionId_key" ON "project_form_submissions"("projectId", "formDefinitionId");
CREATE INDEX "project_form_submissions_companyId_projectId_status_idx" ON "project_form_submissions"("companyId", "projectId", "status");
CREATE INDEX "project_form_submissions_status_submittedAt_idx" ON "project_form_submissions"("status", "submittedAt");

-- 7. Seed permissions for BillingProfile & Dynamic Forms
INSERT INTO "permissions" ("id", "name", "code", "description", "scope", "audience", "moduleKey", "isSensitive", "isDelegable", "createdAt", "updatedAt")
VALUES
  (gen_random_uuid(), 'Read company billing profile', 'company.billing_profile.read', 'View company legal identity and KYC profile.', 'COMPANY', 'CUSTOMER', 'companies', false, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Manage company billing profile', 'company.billing_profile.manage', 'Update company legal identity and representative details.', 'COMPANY', 'CUSTOMER', 'companies', true, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Manage dynamic form definitions and reviews', 'forms.manage', 'Create, publish dynamic onboarding forms and review project submissions.', 'SYSTEM', 'ADMIN', 'forms', true, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Read company project forms', 'company.forms.read', 'View onboarding forms and submissions across company projects.', 'COMPANY', 'CUSTOMER', 'forms', false, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Submit company project forms', 'company.forms.submit', 'Save drafts and submit onboarding forms across company projects.', 'COMPANY', 'CUSTOMER', 'forms', false, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Read project onboarding forms', 'project.forms.read', 'View onboarding forms and submissions for an authorized project.', 'PROJECT', 'CUSTOMER', 'forms', false, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Submit project onboarding forms', 'project.forms.submit', 'Save drafts and submit onboarding forms for an authorized project.', 'PROJECT', 'CUSTOMER', 'forms', false, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("code") DO NOTHING;

INSERT INTO "role_permissions" ("roleId", "permissionId", "scope")
SELECT r."id", p."id", r."scope"
FROM "roles" r
JOIN "permissions" p ON (
  (p."code" = 'forms.manage' AND p."scope" = 'SYSTEM' AND r."scope" = 'SYSTEM' AND r."code" = 'SYSTEM_ADMIN')
  OR (p."code" IN ('company.billing_profile.read', 'company.billing_profile.manage', 'company.forms.read', 'company.forms.submit') AND p."scope" = 'COMPANY' AND r."scope" = 'COMPANY' AND r."code" = 'company-owner')
  OR (p."code" IN ('project.forms.read', 'project.forms.submit') AND p."scope" = 'PROJECT' AND r."scope" = 'PROJECT' AND r."code" = 'project-owner')
)
WHERE r."isActive" = true AND r."deletedAt" IS NULL AND p."isActive" = true AND p."deletedAt" IS NULL
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
