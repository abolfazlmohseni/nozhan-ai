ALTER TABLE "service_plans"
ADD COLUMN "currentContractVersion" INTEGER;

CREATE TABLE "service_plan_contract_versions" (
    "id" UUID NOT NULL,
    "servicePlanId" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "body" TEXT NOT NULL,
    "placeholders" JSONB NOT NULL DEFAULT '[]',
    "contentHash" CHAR(64),
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "publishedAt" TIMESTAMPTZ(3),
    CONSTRAINT "service_plan_contract_versions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "service_plan_contract_versions_plan_fkey" FOREIGN KEY ("servicePlanId") REFERENCES "service_plans"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT "service_plan_contract_versions_createdBy_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT "service_plan_contract_versions_valid_check" CHECK ("version" > 0 AND btrim("title") <> '' AND btrim("body") <> '')
);

CREATE UNIQUE INDEX "service_plan_contract_versions_plan_version_key" ON "service_plan_contract_versions"("servicePlanId", "version");
CREATE UNIQUE INDEX "service_plan_contract_versions_plan_id_key" ON "service_plan_contract_versions"("servicePlanId", "id");
CREATE INDEX "service_plan_contract_versions_plan_published_version_idx" ON "service_plan_contract_versions"("servicePlanId", "publishedAt", "version");

ALTER TABLE "service_plans"
ADD CONSTRAINT "service_plans_current_contract_version_fkey"
FOREIGN KEY ("id", "currentContractVersion") REFERENCES "service_plan_contract_versions"("servicePlanId", "version") ON DELETE RESTRICT ON UPDATE RESTRICT;

CREATE FUNCTION "prevent_published_contract_version_mutation"() RETURNS trigger AS $$
BEGIN
  IF OLD."publishedAt" IS NOT NULL THEN
    RAISE EXCEPTION 'Published service plan contract versions are immutable' USING ERRCODE = '55000';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "service_plan_contract_versions_immutable"
BEFORE UPDATE OR DELETE ON "service_plan_contract_versions"
FOR EACH ROW EXECUTE FUNCTION "prevent_published_contract_version_mutation"();

CREATE TABLE "service_plan_payment_milestones" (
    "id" UUID NOT NULL,
    "servicePlanId" UUID NOT NULL,
    "code" VARCHAR(100) NOT NULL,
    "title" VARCHAR(150) NOT NULL,
    "description" VARCHAR(1000),
    "percentage" INTEGER NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "deletedAt" TIMESTAMPTZ(3),
    CONSTRAINT "service_plan_payment_milestones_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "service_plan_payment_milestones_plan_fkey" FOREIGN KEY ("servicePlanId") REFERENCES "service_plans"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT "service_plan_payment_milestones_valid_check" CHECK (btrim("code") <> '' AND btrim("title") <> '' AND "percentage" BETWEEN 1 AND 100)
);

CREATE UNIQUE INDEX "service_plan_payment_milestones_plan_code_key" ON "service_plan_payment_milestones"("servicePlanId", "code");
CREATE INDEX "service_plan_payment_milestones_plan_active_deleted_order_idx" ON "service_plan_payment_milestones"("servicePlanId", "isActive", "deletedAt", "sortOrder");

WITH "domain_permissions" AS (
  INSERT INTO "permissions" ("id", "name", "code", "description", "scope", "isSensitive", "isDelegable", "createdAt", "updatedAt")
  VALUES
    (gen_random_uuid(), 'Manage contract templates', 'contracts.manage', 'Create and publish versioned service plan contract templates.', 'SYSTEM', true, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'Manage billing', 'billing.manage', 'Configure payment milestones and payment gateway settings.', 'SYSTEM', true, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
  ON CONFLICT ("code") DO UPDATE SET "updatedAt" = "permissions"."updatedAt"
  RETURNING "id"
)
INSERT INTO "role_permissions" ("roleId", "permissionId", "scope")
SELECT "roles"."id", "permissions"."id", 'SYSTEM'
FROM "roles" CROSS JOIN "permissions"
WHERE "roles"."scope" = 'SYSTEM' AND "roles"."code" = 'SYSTEM_ADMIN'
  AND "permissions"."code" IN ('contracts.manage', 'billing.manage')
  AND "permissions"."isActive" = true AND "permissions"."deletedAt" IS NULL
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
