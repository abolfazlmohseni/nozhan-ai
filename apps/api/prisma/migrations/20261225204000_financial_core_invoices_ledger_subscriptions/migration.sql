-- Financial Core (Chapter 4): Official Invoices, Append-Only Wallet/Ledger, Project Expenses & Recurring Subscriptions

CREATE TYPE "InvoiceStatus" AS ENUM ('DRAFT', 'ISSUED', 'PARTIAL', 'PAID', 'VOID', 'OVERDUE');
CREATE TYPE "LedgerDirection" AS ENUM ('CREDIT', 'DEBIT');
CREATE TYPE "LedgerSourceType" AS ENUM ('WALLET_TOPUP', 'INVOICE_PAYMENT', 'REFUND', 'ADJUSTMENT');
CREATE TYPE "ExpenseCategory" AS ENUM ('STAFF', 'HOSTING', 'TEMPLATE', 'LICENSE', 'COMMISSION', 'OTHER');
CREATE TYPE "BillingPeriod" AS ENUM ('MONTHLY', 'QUARTERLY', 'SEMI_ANNUAL', 'ANNUAL');
CREATE TYPE "SubscriptionStatus" AS ENUM ('ACTIVE', 'GRACE', 'SUSPENDED', 'CANCELLED');

CREATE TABLE "service_subscriptions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "companyId" UUID NOT NULL,
  "projectId" UUID,
  "siteId" UUID,
  "servicePlanId" UUID,
  "title" VARCHAR(200) NOT NULL,
  "billingPeriod" "BillingPeriod" NOT NULL,
  "price" BIGINT NOT NULL CHECK ("price" >= 0),
  "currency" VARCHAR(10) NOT NULL DEFAULT 'IRR',
  "graceDays" INTEGER NOT NULL DEFAULT 7 CHECK ("graceDays" >= 0 AND "graceDays" <= 90),
  "status" "SubscriptionStatus" NOT NULL DEFAULT 'ACTIVE',
  "startsAt" TIMESTAMPTZ(3) NOT NULL,
  "currentPeriodStart" TIMESTAMPTZ(3) NOT NULL,
  "currentPeriodEnd" TIMESTAMPTZ(3) NOT NULL,
  "suspendedAt" TIMESTAMPTZ(3),
  "cancelledAt" TIMESTAMPTZ(3),
  "autoSuspendExempt" BOOLEAN NOT NULL DEFAULT false,
  "createdById" UUID NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "service_subscriptions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "service_subscriptions_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "service_subscriptions_projectId_companyId_fkey" FOREIGN KEY ("projectId", "companyId") REFERENCES "projects"("id", "companyId") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "service_subscriptions_siteId_companyId_fkey" FOREIGN KEY ("siteId", "companyId") REFERENCES "sites"("id", "companyId") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "service_subscriptions_servicePlanId_fkey" FOREIGN KEY ("servicePlanId") REFERENCES "service_plans"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "service_subscriptions_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);

CREATE INDEX "service_subscriptions_companyId_status_idx" ON "service_subscriptions"("companyId", "status");
CREATE INDEX "service_subscriptions_currentPeriodEnd_status_idx" ON "service_subscriptions"("currentPeriodEnd", "status");

CREATE TABLE "invoices" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "invoiceNo" VARCHAR(40) NOT NULL,
  "companyId" UUID NOT NULL,
  "projectId" UUID,
  "contractId" UUID,
  "subscriptionId" UUID,
  "billingPeriodKey" VARCHAR(30),
  "billingProfileSnapshot" JSONB,
  "status" "InvoiceStatus" NOT NULL DEFAULT 'DRAFT',
  "subtotal" BIGINT NOT NULL CHECK ("subtotal" >= 0),
  "discount" BIGINT NOT NULL DEFAULT 0 CHECK ("discount" >= 0),
  "taxAmount" BIGINT NOT NULL DEFAULT 0 CHECK ("taxAmount" >= 0),
  "totalAmount" BIGINT NOT NULL CHECK ("totalAmount" >= 0),
  "paidAmount" BIGINT NOT NULL DEFAULT 0 CHECK ("paidAmount" >= 0),
  "currency" VARCHAR(10) NOT NULL DEFAULT 'IRR',
  "dueAt" TIMESTAMPTZ(3),
  "issuedAt" TIMESTAMPTZ(3),
  "paidAt" TIMESTAMPTZ(3),
  "voidedAt" TIMESTAMPTZ(3),
  "voidedById" UUID,
  "voidReason" VARCHAR(1000),
  "taxRegistryId" VARCHAR(100),
  "receiptAssetRef" VARCHAR(500),
  "createdById" UUID NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "invoices_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "invoices_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "invoices_projectId_companyId_fkey" FOREIGN KEY ("projectId", "companyId") REFERENCES "projects"("id", "companyId") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "invoices_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "customer_contracts"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "invoices_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "service_subscriptions"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "invoices_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "invoices_voidedById_fkey" FOREIGN KEY ("voidedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);

CREATE UNIQUE INDEX "invoices_invoiceNo_key" ON "invoices"("invoiceNo");
CREATE UNIQUE INDEX "invoices_subscriptionId_billingPeriodKey_key" ON "invoices"("subscriptionId", "billingPeriodKey");
CREATE INDEX "invoices_companyId_status_createdAt_idx" ON "invoices"("companyId", "status", "createdAt");
CREATE INDEX "invoices_projectId_companyId_idx" ON "invoices"("projectId", "companyId");
CREATE INDEX "invoices_dueAt_status_idx" ON "invoices"("dueAt", "status");

CREATE TABLE "invoice_lines" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "invoiceId" UUID NOT NULL,
  "description" VARCHAR(300) NOT NULL,
  "qty" INTEGER NOT NULL CHECK ("qty" > 0),
  "unitPrice" BIGINT NOT NULL CHECK ("unitPrice" >= 0),
  "discount" BIGINT NOT NULL DEFAULT 0 CHECK ("discount" >= 0),
  "taxRateBps" INTEGER NOT NULL DEFAULT 0 CHECK ("taxRateBps" >= 0 AND "taxRateBps" <= 10000),
  "lineTotal" BIGINT NOT NULL CHECK ("lineTotal" >= 0),
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "invoice_lines_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "invoice_lines_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "invoices"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);

CREATE INDEX "invoice_lines_invoiceId_sortOrder_idx" ON "invoice_lines"("invoiceId", "sortOrder");

CREATE TABLE "wallet_accounts" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "companyId" UUID NOT NULL,
  "currency" VARCHAR(10) NOT NULL DEFAULT 'IRR',
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "wallet_accounts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "wallet_accounts_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);

CREATE UNIQUE INDEX "wallet_accounts_companyId_key" ON "wallet_accounts"("companyId");

CREATE TABLE "ledger_entries" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "accountId" UUID NOT NULL,
  "companyId" UUID NOT NULL,
  "direction" "LedgerDirection" NOT NULL,
  "amount" BIGINT NOT NULL CHECK ("amount" > 0),
  "currency" VARCHAR(10) NOT NULL DEFAULT 'IRR',
  "sourceType" "LedgerSourceType" NOT NULL,
  "sourceId" VARCHAR(150) NOT NULL,
  "idempotencyKey" VARCHAR(200) NOT NULL,
  "invoiceId" UUID,
  "projectId" UUID,
  "notes" VARCHAR(1000),
  "approvedById" UUID NOT NULL,
  "bookedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ledger_entries_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ledger_entries_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "wallet_accounts"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "ledger_entries_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "ledger_entries_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "invoices"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "ledger_entries_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);

CREATE UNIQUE INDEX "ledger_entries_idempotencyKey_key" ON "ledger_entries"("idempotencyKey");
CREATE INDEX "ledger_entries_accountId_bookedAt_idx" ON "ledger_entries"("accountId", "bookedAt");
CREATE INDEX "ledger_entries_companyId_bookedAt_idx" ON "ledger_entries"("companyId", "bookedAt");
CREATE INDEX "ledger_entries_invoiceId_idx" ON "ledger_entries"("invoiceId");

CREATE TABLE "project_expenses" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "companyId" UUID NOT NULL,
  "projectId" UUID NOT NULL,
  "category" "ExpenseCategory" NOT NULL,
  "title" VARCHAR(200) NOT NULL,
  "amount" BIGINT NOT NULL CHECK ("amount" > 0),
  "currency" VARCHAR(10) NOT NULL DEFAULT 'IRR',
  "receiptRef" VARCHAR(500),
  "notes" VARCHAR(1000),
  "approvedById" UUID NOT NULL,
  "bookedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "project_expenses_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "project_expenses_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "project_expenses_projectId_companyId_fkey" FOREIGN KEY ("projectId", "companyId") REFERENCES "projects"("id", "companyId") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "project_expenses_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);

CREATE INDEX "project_expenses_projectId_companyId_category_idx" ON "project_expenses"("projectId", "companyId", "category");
CREATE INDEX "project_expenses_bookedAt_idx" ON "project_expenses"("bookedAt");

-- Seed company.wallet.pay permission
INSERT INTO "permissions" ("id", "name", "code", "description", "scope", "audience", "moduleKey", "isSensitive", "isDelegable", "createdAt", "updatedAt")
VALUES
  (gen_random_uuid(), 'Pay invoices from company wallet', 'company.wallet.pay', 'Use company wallet balance to pay company invoices.', 'COMPANY', 'CUSTOMER', 'billing', true, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("code") DO NOTHING;

INSERT INTO "role_permissions" ("roleId", "permissionId", "scope")
SELECT r."id", p."id", r."scope"
FROM "roles" r
JOIN "permissions" p ON (p."code" = 'company.wallet.pay' AND p."scope" = 'COMPANY' AND r."scope" = 'COMPANY' AND r."code" = 'company-owner')
WHERE r."isActive" = true AND r."deletedAt" IS NULL AND p."isActive" = true AND p."deletedAt" IS NULL
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
