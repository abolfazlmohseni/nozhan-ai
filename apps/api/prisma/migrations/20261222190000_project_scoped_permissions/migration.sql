CREATE TYPE "PermissionAudience" AS ENUM ('ADMIN', 'CUSTOMER');

ALTER TABLE "permissions"
  ADD COLUMN "audience" "PermissionAudience" NOT NULL DEFAULT 'ADMIN',
  ADD COLUMN "moduleKey" VARCHAR(100) NOT NULL DEFAULT 'core';

UPDATE "permissions"
SET "audience" = CASE WHEN "scope" = 'SYSTEM' THEN 'ADMIN'::"PermissionAudience" ELSE 'CUSTOMER'::"PermissionAudience" END,
    "moduleKey" = CASE
      WHEN "code" LIKE 'sms.%' THEN 'sms'
      WHEN "code" LIKE 'public-content.%' THEN 'public-site'
      WHEN "code" LIKE 'contracts.%' OR "code" LIKE 'project.contracts.%' THEN 'contracts'
      WHEN "code" LIKE 'billing.%' OR "code" LIKE 'project.billing.%' THEN 'billing'
      WHEN "code" LIKE 'catalog.%' THEN 'catalog'
      WHEN "code" LIKE 'quote-requests.%' THEN 'crm'
      WHEN "code" LIKE 'company.%' THEN 'companies'
      WHEN "code" LIKE 'project.%' OR "code" LIKE 'projects.%' THEN 'projects'
      ELSE 'core'
    END;

INSERT INTO "permissions" ("id", "name", "code", "description", "scope", "audience", "moduleKey", "isSensitive", "isDelegable", "createdAt", "updatedAt")
VALUES
  (gen_random_uuid(), 'Manage customer companies', 'companies.manage', 'Create customer companies and assign initial owner access.', 'SYSTEM', 'ADMIN', 'companies', true, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'View company members', 'company.members.read', 'View members of an authorized company.', 'COMPANY', 'CUSTOMER', 'companies', false, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Manage company members', 'company.members.manage', 'Add members and assign company roles within delegated permissions.', 'COMPANY', 'CUSTOMER', 'companies', true, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'View all company contracts', 'company.contracts.read', 'View contract records for all projects in this company.', 'COMPANY', 'CUSTOMER', 'contracts', true, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'View all company billing', 'company.billing.read', 'View payment schedules and statuses for all projects in this company.', 'COMPANY', 'CUSTOMER', 'billing', true, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'View company projects', 'projects.read', 'View projects within an authorized company.', 'COMPANY', 'CUSTOMER', 'projects', false, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Manage company projects', 'projects.manage', 'Create and manage projects within an authorized company.', 'COMPANY', 'CUSTOMER', 'projects', true, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'View project', 'project.read', 'View an individually assigned project.', 'PROJECT', 'CUSTOMER', 'projects', false, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Manage project members', 'project.members.manage', 'Assign project roles within permissions held by the acting user.', 'PROJECT', 'CUSTOMER', 'projects', true, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'View project contracts', 'project.contracts.read', 'View contracts belonging to an authorized project.', 'PROJECT', 'CUSTOMER', 'contracts', true, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'View project billing', 'project.billing.read', 'View payment schedules and statuses for an authorized project.', 'PROJECT', 'CUSTOMER', 'billing', true, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("code") DO NOTHING;

INSERT INTO "role_permissions" ("roleId", "permissionId", "scope")
SELECT r."id", p."id", 'SYSTEM'
FROM "roles" r JOIN "permissions" p ON p."code" = 'companies.manage'
WHERE r."code" = 'SYSTEM_ADMIN' AND r."scope" = 'SYSTEM' AND p."scope" = 'SYSTEM' AND p."isActive" = true AND p."deletedAt" IS NULL
ON CONFLICT ("roleId", "permissionId") DO NOTHING;

ALTER TABLE "user_sessions"
  ADD COLUMN "activeCompanyId" UUID,
  ADD COLUMN "activeProjectId" UUID,
  ADD CONSTRAINT "user_sessions_active_context_check" CHECK ("activeProjectId" IS NULL OR "activeCompanyId" IS NOT NULL);

CREATE TABLE "projects" (
  "id" UUID NOT NULL,
  "companyId" UUID NOT NULL,
  "name" VARCHAR(150) NOT NULL,
  "code" VARCHAR(100) NOT NULL,
  "status" VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
  "createdById" UUID NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  "deletedAt" TIMESTAMPTZ(3),
  CONSTRAINT "projects_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "projects_company_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "projects_creator_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "projects_valid_check" CHECK (btrim("name") <> '' AND btrim("code") <> '')
);
CREATE UNIQUE INDEX "projects_id_company_id_key" ON "projects"("id", "companyId");
CREATE UNIQUE INDEX "projects_company_code_key" ON "projects"("companyId", "code");
CREATE INDEX "projects_company_status_deleted_idx" ON "projects"("companyId", "status", "deletedAt");

ALTER TABLE "roles" ADD COLUMN "projectId" UUID;
ALTER TABLE "roles" DROP CONSTRAINT "roles_scope_owner_check";
ALTER TABLE "roles" ADD CONSTRAINT "roles_scope_context_check" CHECK (
  ("scope" = 'SYSTEM' AND "companyId" IS NULL AND "projectId" IS NULL) OR
  ("scope" = 'COMPANY' AND "companyId" IS NOT NULL AND "projectId" IS NULL) OR
  ("scope" = 'PROJECT' AND "companyId" IS NOT NULL AND "projectId" IS NOT NULL)
);
ALTER TABLE "roles" ADD CONSTRAINT "roles_project_company_fkey"
  FOREIGN KEY ("projectId", "companyId") REFERENCES "projects"("id", "companyId") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE UNIQUE INDEX "roles_id_company_project_scope_key" ON "roles"("id", "companyId", "projectId", "scope");
CREATE UNIQUE INDEX "roles_id_project_scope_key" ON "roles"("id", "projectId", "scope");
CREATE UNIQUE INDEX "roles_company_scope_code_key" ON "roles"("companyId", "scope", "code");
CREATE UNIQUE INDEX "roles_project_code_key" ON "roles"("projectId", "code");
DROP INDEX "roles_companyId_code_key";

CREATE TABLE "project_members" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "companyId" UUID NOT NULL,
  "projectId" UUID NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "project_members_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "project_members_company_member_fkey" FOREIGN KEY ("userId", "companyId") REFERENCES "company_members"("userId", "companyId") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "project_members_project_fkey" FOREIGN KEY ("projectId", "companyId") REFERENCES "projects"("id", "companyId") ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE UNIQUE INDEX "project_members_user_project_key" ON "project_members"("userId", "projectId");
CREATE UNIQUE INDEX "project_members_id_project_company_key" ON "project_members"("id", "projectId", "companyId");
CREATE INDEX "project_members_company_project_active_idx" ON "project_members"("companyId", "projectId", "isActive");

CREATE TABLE "project_role_assignments" (
  "projectMemberId" UUID NOT NULL,
  "projectId" UUID NOT NULL,
  "companyId" UUID NOT NULL,
  "roleId" UUID NOT NULL,
  "assignedById" UUID,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMPTZ(3),
  "scope" "RoleScope" NOT NULL DEFAULT 'PROJECT',
  CONSTRAINT "project_role_assignments_pkey" PRIMARY KEY ("projectMemberId", "roleId"),
  CONSTRAINT "project_role_assignments_member_fkey" FOREIGN KEY ("projectMemberId", "projectId", "companyId") REFERENCES "project_members"("id", "projectId", "companyId") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "project_role_assignments_role_fkey" FOREIGN KEY ("roleId", "projectId", "scope") REFERENCES "roles"("id", "projectId", "scope") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "project_role_assignments_assigned_by_fkey" FOREIGN KEY ("assignedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "project_role_assignments_scope_check" CHECK ("scope" = 'PROJECT'),
  CONSTRAINT "project_role_assignments_expiry_check" CHECK ("expiresAt" IS NULL OR "expiresAt" > "createdAt")
);
CREATE INDEX "project_role_assignments_role_project_scope_idx" ON "project_role_assignments"("roleId", "projectId", "scope");
CREATE INDEX "project_role_assignments_assigned_by_idx" ON "project_role_assignments"("assignedById");
