-- Migration #30: Ticket Departments, Exclusive Claim & Transfer Privacy, Plan Support Duration/Quota/Recharge, and Client IP Tracking

-- Plan support configuration
ALTER TABLE "service_plans"
  ADD COLUMN IF NOT EXISTS "supportDurationMonths" INTEGER NOT NULL DEFAULT 6,
  ADD COLUMN IF NOT EXISTS "monthlyTicketLimit" INTEGER,
  ADD COLUMN IF NOT EXISTS "ticketRechargePrice" BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "ticketRechargePackSize" INTEGER NOT NULL DEFAULT 5;

-- Enums
DO $$ BEGIN CREATE TYPE "TicketDepartmentRoutingMode" AS ENUM ('DEPARTMENT_POOL','PROJECT_ASSIGNED_ONLY','ROLE_RESTRICTED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "TicketRechargeStatus" AS ENUM ('PENDING_PAYMENT','CREDITED','CANCELLED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Ticket Departments
CREATE TABLE IF NOT EXISTS "ticket_departments" (
  "id" UUID NOT NULL,
  "code" VARCHAR(80) NOT NULL,
  "name" VARCHAR(150) NOT NULL,
  "description" VARCHAR(500),
  "routingMode" "TicketDepartmentRoutingMode" NOT NULL DEFAULT 'DEPARTMENT_POOL',
  "managerStaffId" UUID,
  "allowedRoleIds" JSONB NOT NULL DEFAULT '[]',
  "allowedStaffIds" JSONB NOT NULL DEFAULT '[]',
  "consumesPlanQuota" BOOLEAN NOT NULL DEFAULT true,
  "isVisibleToCustomers" BOOLEAN NOT NULL DEFAULT true,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "ticket_departments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ticket_departments_managerStaffId_fkey" FOREIGN KEY ("managerStaffId") REFERENCES "staff_members"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE UNIQUE INDEX IF NOT EXISTS "ticket_departments_code_key" ON "ticket_departments"("code");
CREATE INDEX IF NOT EXISTS "ticket_departments_isActive_sortOrder_idx" ON "ticket_departments"("isActive","sortOrder");

-- SupportTicket enhancements
ALTER TABLE "support_tickets"
  ADD COLUMN IF NOT EXISTS "departmentId" UUID,
  ADD COLUMN IF NOT EXISTS "createdByIp" INET,
  ADD COLUMN IF NOT EXISTS "claimedByStaffId" UUID,
  ADD COLUMN IF NOT EXISTS "claimedAt" TIMESTAMPTZ(3),
  ADD COLUMN IF NOT EXISTS "consumesQuota" BOOLEAN NOT NULL DEFAULT false;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'support_tickets_departmentId_fkey') THEN
    ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "ticket_departments"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'support_tickets_claimedByStaffId_fkey') THEN
    ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_claimedByStaffId_fkey" FOREIGN KEY ("claimedByStaffId") REFERENCES "staff_members"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "support_tickets_projectId_consumesQuota_createdAt_idx" ON "support_tickets"("projectId","consumesQuota","createdAt");
CREATE INDEX IF NOT EXISTS "support_tickets_departmentId_claimedByStaffId_status_idx" ON "support_tickets"("departmentId","claimedByStaffId","status");
CREATE INDEX IF NOT EXISTS "support_tickets_claimedByStaffId_status_idx" ON "support_tickets"("claimedByStaffId","status");

-- SupportTicketMessage IP column
ALTER TABLE "support_ticket_messages"
  ADD COLUMN IF NOT EXISTS "senderIp" INET;

-- Ticket Transfer Logs
CREATE TABLE IF NOT EXISTS "ticket_transfer_logs" (
  "id" UUID NOT NULL,
  "ticketId" UUID NOT NULL,
  "fromStaffId" UUID,
  "toStaffId" UUID NOT NULL,
  "transferredByUserId" UUID NOT NULL,
  "reason" VARCHAR(500),
  "ipAddress" INET,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ticket_transfer_logs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ticket_transfer_logs_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "support_tickets"("id") ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT "ticket_transfer_logs_fromStaffId_fkey" FOREIGN KEY ("fromStaffId") REFERENCES "staff_members"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "ticket_transfer_logs_toStaffId_fkey" FOREIGN KEY ("toStaffId") REFERENCES "staff_members"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "ticket_transfer_logs_transferredByUserId_fkey" FOREIGN KEY ("transferredByUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE INDEX IF NOT EXISTS "ticket_transfer_logs_ticketId_createdAt_idx" ON "ticket_transfer_logs"("ticketId","createdAt");

-- Ticket Quota Recharges
CREATE TABLE IF NOT EXISTS "ticket_quota_recharges" (
  "id" UUID NOT NULL,
  "companyId" UUID NOT NULL,
  "projectId" UUID NOT NULL,
  "invoiceId" UUID,
  "ticketsGranted" INTEGER NOT NULL,
  "ticketsUsed" INTEGER NOT NULL DEFAULT 0,
  "amount" BIGINT NOT NULL,
  "currency" VARCHAR(10) NOT NULL DEFAULT 'IRR',
  "status" "TicketRechargeStatus" NOT NULL DEFAULT 'PENDING_PAYMENT',
  "requestedById" UUID NOT NULL,
  "creditedAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "ticket_quota_recharges_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ticket_quota_recharges_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "ticket_quota_recharges_projectId_companyId_fkey" FOREIGN KEY ("projectId","companyId") REFERENCES "projects"("id","companyId") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "ticket_quota_recharges_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "invoices"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "ticket_quota_recharges_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE UNIQUE INDEX IF NOT EXISTS "ticket_quota_recharges_invoiceId_key" ON "ticket_quota_recharges"("invoiceId");
CREATE INDEX IF NOT EXISTS "ticket_quota_recharges_projectId_status_idx" ON "ticket_quota_recharges"("projectId","status");
