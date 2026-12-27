-- Migration #28: Workforce (Staff Specialty, Project Staff Permissions, Sequential Tasks),
-- In-App & Push Notifications, Support Ticketing, and CMS Articles/Blog

-- StaffMember enhancements
ALTER TABLE "staff_members"
  ADD COLUMN IF NOT EXISTS "specialty" VARCHAR(100),
  ADD COLUMN IF NOT EXISTS "supervisorStaffId" UUID;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'staff_members_supervisorStaffId_fkey') THEN
    ALTER TABLE "staff_members"
      ADD CONSTRAINT "staff_members_supervisorStaffId_fkey"
      FOREIGN KEY ("supervisorStaffId") REFERENCES "staff_members"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
  END IF;
END $$;

-- Enums
DO $$ BEGIN CREATE TYPE "StaffProjectRole" AS ENUM ('WEB_DESIGNER','DEVELOPER','ACCOUNTANT','SALES','PROJECT_MANAGER','CONTENT_EDITOR','QA','CUSTOM'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "ProjectTaskStatus" AS ENUM ('QUEUED','IN_PROGRESS','PENDING_MANAGER_REVIEW','MANAGER_CHANGES_REQUESTED','AWAITING_CLIENT_REVIEW','CLIENT_REVISION_REQUESTED','APPROVED_COMPLETED','CANCELLED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "TaskReportAction" AS ENUM ('SUBMITTED_FOR_REVIEW','MANAGER_APPROVED','MANAGER_REJECTED','CLIENT_APPROVED','CLIENT_REQUESTED_REVISION','NOTE'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "PushChannel" AS ENUM ('WEB_PUSH','FCM','APNS'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "TicketPriority" AS ENUM ('LOW','MEDIUM','HIGH','URGENT'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "TicketStatus" AS ENUM ('OPEN','WAITING_FOR_STAFF','WAITING_FOR_CLIENT','RESOLVED','CLOSED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "TicketCategory" AS ENUM ('TECHNICAL','BILLING','CONTRACT','GENERAL'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "ArticleStatus" AS ENUM ('DRAFT','PUBLISHED','ARCHIVED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Workforce tables
CREATE TABLE IF NOT EXISTS "project_staff_assignments" (
  "id" UUID NOT NULL,
  "companyId" UUID NOT NULL,
  "projectId" UUID NOT NULL,
  "staffMemberId" UUID NOT NULL,
  "role" "StaffProjectRole" NOT NULL DEFAULT 'DEVELOPER',
  "customRoleTitle" VARCHAR(120),
  "reportsToStaffId" UUID,
  "canViewProjectInfo" BOOLEAN NOT NULL DEFAULT true,
  "canViewCustomerContact" BOOLEAN NOT NULL DEFAULT false,
  "canViewFinancialSummary" BOOLEAN NOT NULL DEFAULT false,
  "canViewFinancialAmounts" BOOLEAN NOT NULL DEFAULT false,
  "canManageInvoicesAndPayments" BOOLEAN NOT NULL DEFAULT false,
  "canManageTasks" BOOLEAN NOT NULL DEFAULT false,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "assignedById" UUID NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "project_staff_assignments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "project_staff_assignments_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "project_staff_assignments_projectId_companyId_fkey" FOREIGN KEY ("projectId","companyId") REFERENCES "projects"("id","companyId") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "project_staff_assignments_staffMemberId_fkey" FOREIGN KEY ("staffMemberId") REFERENCES "staff_members"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "project_staff_assignments_reportsToStaffId_fkey" FOREIGN KEY ("reportsToStaffId") REFERENCES "staff_members"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "project_staff_assignments_assignedById_fkey" FOREIGN KEY ("assignedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE UNIQUE INDEX IF NOT EXISTS "project_staff_assignments_projectId_staffMemberId_key" ON "project_staff_assignments"("projectId","staffMemberId");
CREATE INDEX IF NOT EXISTS "project_staff_assignments_staffMemberId_isActive_idx" ON "project_staff_assignments"("staffMemberId","isActive");
CREATE INDEX IF NOT EXISTS "project_staff_assignments_projectId_companyId_isActive_idx" ON "project_staff_assignments"("projectId","companyId","isActive");

CREATE TABLE IF NOT EXISTS "project_tasks" (
  "id" UUID NOT NULL,
  "companyId" UUID NOT NULL,
  "projectId" UUID NOT NULL,
  "assigneeStaffId" UUID NOT NULL,
  "assignedByUserId" UUID NOT NULL,
  "reviewerStaffId" UUID,
  "sequenceOrder" INTEGER NOT NULL DEFAULT 1,
  "title" VARCHAR(200) NOT NULL,
  "description" TEXT,
  "attachmentAssetIds" JSONB NOT NULL DEFAULT '[]',
  "notifyClientAfterApproval" BOOLEAN NOT NULL DEFAULT false,
  "allowClientRevision" BOOLEAN NOT NULL DEFAULT true,
  "status" "ProjectTaskStatus" NOT NULL DEFAULT 'QUEUED',
  "revisionCount" INTEGER NOT NULL DEFAULT 0,
  "dueAt" TIMESTAMPTZ(3),
  "startedAt" TIMESTAMPTZ(3),
  "submittedAt" TIMESTAMPTZ(3),
  "managerReviewedAt" TIMESTAMPTZ(3),
  "clientReviewedAt" TIMESTAMPTZ(3),
  "completedAt" TIMESTAMPTZ(3),
  "latestSubmissionNote" TEXT,
  "latestSubmissionAssetIds" JSONB NOT NULL DEFAULT '[]',
  "latestFeedbackNote" TEXT,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "project_tasks_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "project_tasks_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "project_tasks_projectId_companyId_fkey" FOREIGN KEY ("projectId","companyId") REFERENCES "projects"("id","companyId") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "project_tasks_assigneeStaffId_fkey" FOREIGN KEY ("assigneeStaffId") REFERENCES "staff_members"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "project_tasks_assignedByUserId_fkey" FOREIGN KEY ("assignedByUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "project_tasks_reviewerStaffId_fkey" FOREIGN KEY ("reviewerStaffId") REFERENCES "staff_members"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE INDEX IF NOT EXISTS "project_tasks_assigneeStaffId_status_sequenceOrder_idx" ON "project_tasks"("assigneeStaffId","status","sequenceOrder");
CREATE INDEX IF NOT EXISTS "project_tasks_projectId_status_sequenceOrder_idx" ON "project_tasks"("projectId","status","sequenceOrder");
CREATE INDEX IF NOT EXISTS "project_tasks_projectId_notifyClientAfterApproval_status_idx" ON "project_tasks"("projectId","notifyClientAfterApproval","status");

CREATE TABLE IF NOT EXISTS "project_task_reports" (
  "id" UUID NOT NULL,
  "taskId" UUID NOT NULL,
  "actorUserId" UUID NOT NULL,
  "action" "TaskReportAction" NOT NULL,
  "note" TEXT,
  "attachmentAssetIds" JSONB NOT NULL DEFAULT '[]',
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "project_task_reports_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "project_task_reports_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "project_tasks"("id") ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT "project_task_reports_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE INDEX IF NOT EXISTS "project_task_reports_taskId_createdAt_idx" ON "project_task_reports"("taskId","createdAt");

-- Notifications & Push Subscriptions
CREATE TABLE IF NOT EXISTS "notifications" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "title" VARCHAR(200) NOT NULL,
  "body" TEXT NOT NULL,
  "type" VARCHAR(80) NOT NULL,
  "resourceType" VARCHAR(80),
  "resourceId" VARCHAR(150),
  "data" JSONB NOT NULL DEFAULT '{}',
  "isRead" BOOLEAN NOT NULL DEFAULT false,
  "readAt" TIMESTAMPTZ(3),
  "pushDispatchedAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "notifications_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "notifications_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE INDEX IF NOT EXISTS "notifications_userId_isRead_createdAt_idx" ON "notifications"("userId","isRead","createdAt");
CREATE INDEX IF NOT EXISTS "notifications_createdAt_idx" ON "notifications"("createdAt");

CREATE TABLE IF NOT EXISTS "push_subscriptions" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "channel" "PushChannel" NOT NULL DEFAULT 'WEB_PUSH',
  "endpoint" VARCHAR(2048) NOT NULL,
  "p256dh" VARCHAR(255),
  "auth" VARCHAR(255),
  "deviceLabel" VARCHAR(150),
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "lastUsedAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "push_subscriptions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "push_subscriptions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE UNIQUE INDEX IF NOT EXISTS "push_subscriptions_endpoint_key" ON "push_subscriptions"("endpoint");
CREATE INDEX IF NOT EXISTS "push_subscriptions_userId_isActive_idx" ON "push_subscriptions"("userId","isActive");

-- Support Ticketing
CREATE TABLE IF NOT EXISTS "support_tickets" (
  "id" UUID NOT NULL,
  "ticketNo" VARCHAR(40) NOT NULL,
  "companyId" UUID NOT NULL,
  "projectId" UUID,
  "createdByUserId" UUID NOT NULL,
  "assignedStaffId" UUID,
  "subject" VARCHAR(200) NOT NULL,
  "category" "TicketCategory" NOT NULL DEFAULT 'GENERAL',
  "priority" "TicketPriority" NOT NULL DEFAULT 'MEDIUM',
  "status" "TicketStatus" NOT NULL DEFAULT 'OPEN',
  "lastMessageAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "resolvedAt" TIMESTAMPTZ(3),
  "closedAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "support_tickets_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "support_tickets_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "support_tickets_projectId_companyId_fkey" FOREIGN KEY ("projectId","companyId") REFERENCES "projects"("id","companyId") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "support_tickets_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "support_tickets_assignedStaffId_fkey" FOREIGN KEY ("assignedStaffId") REFERENCES "staff_members"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE UNIQUE INDEX IF NOT EXISTS "support_tickets_ticketNo_key" ON "support_tickets"("ticketNo");
CREATE INDEX IF NOT EXISTS "support_tickets_companyId_status_lastMessageAt_idx" ON "support_tickets"("companyId","status","lastMessageAt");
CREATE INDEX IF NOT EXISTS "support_tickets_assignedStaffId_status_idx" ON "support_tickets"("assignedStaffId","status");
CREATE INDEX IF NOT EXISTS "support_tickets_status_priority_lastMessageAt_idx" ON "support_tickets"("status","priority","lastMessageAt");

CREATE TABLE IF NOT EXISTS "support_ticket_messages" (
  "id" UUID NOT NULL,
  "ticketId" UUID NOT NULL,
  "senderUserId" UUID NOT NULL,
  "isStaffReply" BOOLEAN NOT NULL DEFAULT false,
  "isInternal" BOOLEAN NOT NULL DEFAULT false,
  "body" TEXT NOT NULL,
  "attachmentAssetIds" JSONB NOT NULL DEFAULT '[]',
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "support_ticket_messages_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "support_ticket_messages_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "support_tickets"("id") ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT "support_ticket_messages_senderUserId_fkey" FOREIGN KEY ("senderUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE INDEX IF NOT EXISTS "support_ticket_messages_ticketId_createdAt_idx" ON "support_ticket_messages"("ticketId","createdAt");

-- CMS Blog & Articles
CREATE TABLE IF NOT EXISTS "article_categories" (
  "id" UUID NOT NULL,
  "slug" VARCHAR(150) NOT NULL,
  "name" VARCHAR(150) NOT NULL,
  "description" VARCHAR(500),
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "isPublished" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  "deletedAt" TIMESTAMPTZ(3),
  CONSTRAINT "article_categories_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "article_categories_slug_key" ON "article_categories"("slug");
CREATE INDEX IF NOT EXISTS "article_categories_isPublished_deletedAt_sortOrder_idx" ON "article_categories"("isPublished","deletedAt","sortOrder");

CREATE TABLE IF NOT EXISTS "articles" (
  "id" UUID NOT NULL,
  "categoryId" UUID,
  "slug" VARCHAR(200) NOT NULL,
  "title" VARCHAR(250) NOT NULL,
  "excerpt" VARCHAR(600),
  "body" TEXT NOT NULL,
  "coverAssetId" UUID,
  "status" "ArticleStatus" NOT NULL DEFAULT 'DRAFT',
  "publishedAt" TIMESTAMPTZ(3),
  "readingTimeMinutes" INTEGER NOT NULL DEFAULT 3,
  "viewCount" INTEGER NOT NULL DEFAULT 0,
  "tags" JSONB NOT NULL DEFAULT '[]',
  "metaTitle" VARCHAR(200),
  "metaDescription" VARCHAR(500),
  "canonicalUrl" VARCHAR(2048),
  "keywords" JSONB NOT NULL DEFAULT '[]',
  "authorUserId" UUID NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  "deletedAt" TIMESTAMPTZ(3),
  CONSTRAINT "articles_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "articles_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "article_categories"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "articles_coverAssetId_fkey" FOREIGN KEY ("coverAssetId") REFERENCES "media_assets"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "articles_authorUserId_fkey" FOREIGN KEY ("authorUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE UNIQUE INDEX IF NOT EXISTS "articles_slug_key" ON "articles"("slug");
CREATE INDEX IF NOT EXISTS "articles_status_deletedAt_publishedAt_idx" ON "articles"("status","deletedAt","publishedAt");
CREATE INDEX IF NOT EXISTS "articles_categoryId_status_deletedAt_idx" ON "articles"("categoryId","status","deletedAt");
