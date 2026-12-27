-- P0 Core Upgrade: BigInt Rial monetary columns, Site/ProjectSite composite-FK isolation,
-- OutboxEvent table, optimistic locking version, authzVersion, and contract number/addendum.

-- 1. Upgrade monetary columns from INTEGER to BIGINT (Rial)
ALTER TABLE "service_plans"
  ALTER COLUMN "price" TYPE BIGINT;

ALTER TABLE "public_quote_requests"
  ALTER COLUMN "subtotal" TYPE BIGINT,
  ALTER COLUMN "discount" TYPE BIGINT,
  ALTER COLUMN "total" TYPE BIGINT;

ALTER TABLE "customer_contracts"
  ALTER COLUMN "totalAmount" TYPE BIGINT,
  ADD COLUMN "contractNo" VARCHAR(40),
  ADD COLUMN "addendumOfId" UUID;

CREATE UNIQUE INDEX "customer_contracts_contractNo_key" ON "customer_contracts"("contractNo");

ALTER TABLE "customer_contracts"
  ADD CONSTRAINT "customer_contracts_addendumOfId_fkey"
  FOREIGN KEY ("addendumOfId") REFERENCES "customer_contracts"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

ALTER TABLE "customer_contract_payments"
  ALTER COLUMN "amount" TYPE BIGINT;

-- 2. Add authzVersion on company_members and optimistic lock version on projects
ALTER TABLE "company_members"
  ADD COLUMN "authzVersion" BIGINT NOT NULL DEFAULT 1;

ALTER TABLE "projects"
  ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1;

-- 3. Sites & ProjectSites with composite same-company foreign keys
CREATE TYPE "SiteEnvironment" AS ENUM ('PRODUCTION', 'STAGING');
CREATE TYPE "SiteStatus" AS ENUM ('PENDING', 'ACTIVE', 'SUSPENDED', 'MIGRATED');

CREATE TABLE "sites" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "companyId" UUID NOT NULL,
  "domainAscii" VARCHAR(253) NOT NULL,
  "siteUrl" VARCHAR(500) NOT NULL,
  "environment" "SiteEnvironment" NOT NULL DEFAULT 'PRODUCTION',
  "status" "SiteStatus" NOT NULL DEFAULT 'PENDING',
  "createdById" UUID NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  "deletedAt" TIMESTAMPTZ(3),
  CONSTRAINT "sites_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "sites_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "sites_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);

CREATE UNIQUE INDEX "sites_id_companyId_key" ON "sites"("id", "companyId");
CREATE UNIQUE INDEX "sites_companyId_domainAscii_environment_key" ON "sites"("companyId", "domainAscii", "environment");
CREATE INDEX "sites_companyId_status_deletedAt_idx" ON "sites"("companyId", "status", "deletedAt");

CREATE TABLE "project_sites" (
  "projectId" UUID NOT NULL,
  "siteId" UUID NOT NULL,
  "companyId" UUID NOT NULL,
  "createdById" UUID NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "project_sites_pkey" PRIMARY KEY ("projectId", "siteId"),
  CONSTRAINT "project_sites_projectId_companyId_fkey" FOREIGN KEY ("projectId", "companyId") REFERENCES "projects"("id", "companyId") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "project_sites_siteId_companyId_fkey" FOREIGN KEY ("siteId", "companyId") REFERENCES "sites"("id", "companyId") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "project_sites_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);

CREATE INDEX "project_sites_siteId_companyId_idx" ON "project_sites"("siteId", "companyId");

-- 4. Transactional Outbox table
CREATE TABLE "outbox_events" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "aggregateType" VARCHAR(100) NOT NULL,
  "aggregateId" VARCHAR(150) NOT NULL,
  "eventType" VARCHAR(150) NOT NULL,
  "payload" JSONB NOT NULL,
  "dedupeKey" VARCHAR(200),
  "status" VARCHAR(30) NOT NULL DEFAULT 'PENDING',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "availableAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "publishedAt" TIMESTAMPTZ(3),
  "lastError" VARCHAR(500),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "outbox_events_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "outbox_events_dedupeKey_key" ON "outbox_events"("dedupeKey");
CREATE INDEX "outbox_events_status_availableAt_idx" ON "outbox_events"("status", "availableAt");
CREATE INDEX "outbox_events_aggregateType_aggregateId_idx" ON "outbox_events"("aggregateType", "aggregateId");

-- 5. Seed site management permissions for company/project scopes
INSERT INTO "permissions" ("id", "name", "code", "description", "scope", "audience", "moduleKey", "isSensitive", "isDelegable", "createdAt", "updatedAt")
VALUES
  (gen_random_uuid(), 'Read company sites', 'sites.read', 'View registered sites for this company.', 'COMPANY', 'CUSTOMER', 'sites', false, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Manage company sites', 'sites.manage', 'Register and manage sites for this company.', 'COMPANY', 'CUSTOMER', 'sites', true, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Read project sites', 'project.sites.read', 'View sites linked to an authorized project.', 'PROJECT', 'CUSTOMER', 'sites', false, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Link sites to project', 'project.sites.manage', 'Link same-company sites to an authorized project.', 'PROJECT', 'CUSTOMER', 'sites', true, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("code") DO NOTHING;

INSERT INTO "role_permissions" ("roleId", "permissionId", "scope")
SELECT r."id", p."id", r."scope"
FROM "roles" r
JOIN "permissions" p ON (
  (p."code" IN ('sites.read', 'sites.manage') AND p."scope" = 'COMPANY' AND r."scope" = 'COMPANY' AND r."code" = 'company-owner')
  OR (p."code" IN ('project.sites.read', 'project.sites.manage') AND p."scope" = 'PROJECT' AND r."scope" = 'PROJECT' AND r."code" = 'project-owner')
)
WHERE r."isActive" = true AND r."deletedAt" IS NULL AND p."isActive" = true AND p."deletedAt" IS NULL
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
