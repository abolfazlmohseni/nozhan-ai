-- Migration #32: Flexible Recurring Billing Periods (WEEKLY, BI_MONTHLY, CUSTOM_DAYS, CUSTOM_MONTHS)
-- and Project Extra-Budget Proposals & Execution Reports (e.g. SEO Reportage / Backlinks / Campaigns)

ALTER TYPE "BillingPeriod" ADD VALUE IF NOT EXISTS 'WEEKLY';
ALTER TYPE "BillingPeriod" ADD VALUE IF NOT EXISTS 'BI_MONTHLY';
ALTER TYPE "BillingPeriod" ADD VALUE IF NOT EXISTS 'CUSTOM_DAYS';
ALTER TYPE "BillingPeriod" ADD VALUE IF NOT EXISTS 'CUSTOM_MONTHS';

ALTER TABLE "service_plans"
  ADD COLUMN IF NOT EXISTS "isRecurring" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "billingPeriod" "BillingPeriod",
  ADD COLUMN IF NOT EXISTS "customIntervalValue" INTEGER;

ALTER TABLE "service_subscriptions"
  ADD COLUMN IF NOT EXISTS "customIntervalValue" INTEGER;

DO $$ BEGIN CREATE TYPE "BudgetProposalCategory" AS ENUM ('REPORTAGE','BACKLINK','AD_CAMPAIGN','PLUGIN_OR_THEME','CONTENT_PRODUCTION','CUSTOM_ADDON'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "BudgetProposalStatus" AS ENUM ('DRAFT','AWAITING_CLIENT_APPROVAL','APPROVED_AWAITING_PAYMENT','PAID_IN_PROGRESS','COMPLETED','REJECTED','CANCELLED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "project_budget_proposals" (
  "id" UUID NOT NULL,
  "proposalNo" VARCHAR(40) NOT NULL,
  "companyId" UUID NOT NULL,
  "projectId" UUID NOT NULL,
  "invoiceId" UUID,
  "category" "BudgetProposalCategory" NOT NULL DEFAULT 'REPORTAGE',
  "title" VARCHAR(200) NOT NULL,
  "summary" TEXT,
  "items" JSONB NOT NULL DEFAULT '[]',
  "attachmentAssetIds" JSONB NOT NULL DEFAULT '[]',
  "subtotalAmount" BIGINT NOT NULL,
  "taxRateBps" INTEGER NOT NULL DEFAULT 0,
  "taxAmount" BIGINT NOT NULL DEFAULT 0,
  "totalAmount" BIGINT NOT NULL,
  "currency" VARCHAR(10) NOT NULL DEFAULT 'IRR',
  "status" "BudgetProposalStatus" NOT NULL DEFAULT 'AWAITING_CLIENT_APPROVAL',
  "createdById" UUID NOT NULL,
  "clientDecidedById" UUID,
  "clientDecidedAt" TIMESTAMPTZ(3),
  "clientNote" VARCHAR(1000),
  "executionReportText" TEXT,
  "executionLinks" JSONB NOT NULL DEFAULT '[]',
  "executionAttachmentAssetIds" JSONB NOT NULL DEFAULT '[]',
  "completedById" UUID,
  "completedAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "project_budget_proposals_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "project_budget_proposals_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "project_budget_proposals_projectId_companyId_fkey" FOREIGN KEY ("projectId","companyId") REFERENCES "projects"("id","companyId") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "project_budget_proposals_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "invoices"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "project_budget_proposals_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "project_budget_proposals_clientDecidedById_fkey" FOREIGN KEY ("clientDecidedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "project_budget_proposals_completedById_fkey" FOREIGN KEY ("completedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE UNIQUE INDEX IF NOT EXISTS "project_budget_proposals_proposalNo_key" ON "project_budget_proposals"("proposalNo");
CREATE UNIQUE INDEX IF NOT EXISTS "project_budget_proposals_invoiceId_key" ON "project_budget_proposals"("invoiceId");
CREATE INDEX IF NOT EXISTS "project_budget_proposals_projectId_companyId_status_createdAt_idx" ON "project_budget_proposals"("projectId","companyId","status","createdAt");
CREATE INDEX IF NOT EXISTS "project_budget_proposals_companyId_status_createdAt_idx" ON "project_budget_proposals"("companyId","status","createdAt");
