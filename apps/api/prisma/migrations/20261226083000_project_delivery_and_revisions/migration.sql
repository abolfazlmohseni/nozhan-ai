-- Project Delivery Stages & Contractual Revision Requests (quota from signed contract planSnapshot.revisions)

CREATE TYPE "ProjectDeliveryStage" AS ENUM ('ONBOARDING', 'IN_PROGRESS', 'DELIVERED_FOR_REVIEW', 'REVISION_REQUESTED', 'REVISION_IN_PROGRESS', 'ACCEPTED');
CREATE TYPE "RevisionRequestStatus" AS ENUM ('REQUESTED', 'PENDING_QUOTE', 'AWAITING_PAYMENT', 'IN_PROGRESS', 'DELIVERED', 'REJECTED', 'CANCELLED');

ALTER TABLE "projects"
  ADD COLUMN "deliveryStage" "ProjectDeliveryStage" NOT NULL DEFAULT 'ONBOARDING',
  ADD COLUMN "deliveredAt" TIMESTAMPTZ(3),
  ADD COLUMN "deliveryRound" INTEGER NOT NULL DEFAULT 0 CHECK ("deliveryRound" >= 0),
  ADD COLUMN "additionalRevisionsGranted" INTEGER NOT NULL DEFAULT 0 CHECK ("additionalRevisionsGranted" >= 0 AND "additionalRevisionsGranted" <= 1000);

-- Projects already accepted by the client move straight to the ACCEPTED delivery stage
UPDATE "projects" SET "deliveryStage" = 'ACCEPTED' WHERE "clientAcceptedAt" IS NOT NULL;

CREATE TABLE "project_revision_requests" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "companyId" UUID NOT NULL,
  "projectId" UUID NOT NULL,
  "sequenceNo" INTEGER NOT NULL CHECK ("sequenceNo" > 0),
  "deliveryRound" INTEGER NOT NULL CHECK ("deliveryRound" >= 0),
  "title" VARCHAR(200) NOT NULL,
  "description" TEXT,
  "items" JSONB NOT NULL DEFAULT '[]',
  "attachmentAssetIds" JSONB NOT NULL DEFAULT '[]',
  "isBillable" BOOLEAN NOT NULL DEFAULT false,
  "quotedAmount" BIGINT CHECK ("quotedAmount" IS NULL OR "quotedAmount" > 0),
  "invoiceId" UUID,
  "status" "RevisionRequestStatus" NOT NULL DEFAULT 'REQUESTED',
  "requestedById" UUID NOT NULL,
  "handledById" UUID,
  "rejectionReason" VARCHAR(1000),
  "staffNote" VARCHAR(2000),
  "startedAt" TIMESTAMPTZ(3),
  "deliveredAt" TIMESTAMPTZ(3),
  "closedAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "project_revision_requests_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "project_revision_requests_billable_check" CHECK ("isBillable" = true OR ("quotedAmount" IS NULL AND "invoiceId" IS NULL)),
  CONSTRAINT "project_revision_requests_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "project_revision_requests_projectId_companyId_fkey" FOREIGN KEY ("projectId", "companyId") REFERENCES "projects"("id", "companyId") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "project_revision_requests_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "invoices"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "project_revision_requests_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "project_revision_requests_handledById_fkey" FOREIGN KEY ("handledById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);

CREATE UNIQUE INDEX "project_revision_requests_invoiceId_key" ON "project_revision_requests"("invoiceId");
CREATE UNIQUE INDEX "project_revision_requests_projectId_sequenceNo_key" ON "project_revision_requests"("projectId", "sequenceNo");
CREATE INDEX "project_revision_requests_projectId_companyId_status_idx" ON "project_revision_requests"("projectId", "companyId", "status");
CREATE INDEX "project_revision_requests_status_createdAt_idx" ON "project_revision_requests"("status", "createdAt");

-- Database-level guarantee: at most ONE open revision round per project at any time
CREATE UNIQUE INDEX "project_revision_requests_one_open_per_project"
  ON "project_revision_requests"("projectId")
  WHERE "status" IN ('REQUESTED', 'PENDING_QUOTE', 'AWAITING_PAYMENT', 'IN_PROGRESS');

-- Seed delivery & revision permissions
INSERT INTO "permissions" ("id", "name", "code", "description", "scope", "audience", "moduleKey", "isSensitive", "isDelegable", "createdAt", "updatedAt")
VALUES
  (gen_random_uuid(), 'Manage project delivery and revisions', 'projects.delivery.manage', 'Move projects through delivery stages, grant extra revisions, quote, start, deliver, or reject revision requests.', 'SYSTEM', 'ADMIN', 'projects', true, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Request project revisions', 'project.revisions.request', 'Submit or cancel contractual revision requests after a project delivery.', 'PROJECT', 'CUSTOMER', 'projects', false, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("code") DO NOTHING;

INSERT INTO "role_permissions" ("roleId", "permissionId", "scope")
SELECT r."id", p."id", r."scope"
FROM "roles" r
JOIN "permissions" p ON (p."code" = 'project.revisions.request' AND p."scope" = 'PROJECT' AND r."scope" = 'PROJECT' AND r."code" = 'project-owner')
WHERE r."isActive" = true AND r."deletedAt" IS NULL AND p."isActive" = true AND p."deletedAt" IS NULL
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
