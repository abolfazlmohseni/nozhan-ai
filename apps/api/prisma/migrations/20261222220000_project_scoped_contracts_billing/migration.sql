ALTER TABLE "customer_contracts" ADD COLUMN "projectId" UUID;
ALTER TABLE "customer_contracts"
  ADD CONSTRAINT "customer_contracts_project_fkey"
  FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "customer_contracts_project_created_idx" ON "customer_contracts"("projectId", "createdAt");

INSERT INTO "permissions" ("id", "name", "code", "description", "scope", "audience", "moduleKey", "isSensitive", "isDelegable", "createdAt", "updatedAt")
VALUES
  (gen_random_uuid(), 'Manage company project contracts', 'company.contracts.manage', 'Create customer contracts for projects in this company.', 'COMPANY', 'CUSTOMER', 'contracts', true, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Create project contracts', 'project.contracts.manage', 'Create customer contracts for an authorized project.', 'PROJECT', 'CUSTOMER', 'contracts', true, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("code") DO NOTHING;

INSERT INTO "role_permissions" ("roleId", "permissionId", "scope")
SELECT r."id", p."id", r."scope"
FROM "roles" r
JOIN "permissions" p ON (p."code" = 'company.contracts.manage' AND p."scope" = 'COMPANY' AND r."scope" = 'COMPANY' AND r."code" = 'company-owner')
  OR (p."code" = 'project.contracts.manage' AND p."scope" = 'PROJECT' AND r."scope" = 'PROJECT' AND r."code" = 'project-owner')
WHERE r."isActive" = true AND r."deletedAt" IS NULL AND p."isActive" = true AND p."deletedAt" IS NULL
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
