-- Professional Audit Log Engine (IP Index, Retention & Cold Gzip Archiving) + Controlled One-Time Customer Phone Change Workflow

CREATE INDEX IF NOT EXISTS "audit_logs_ipAddress_createdAt_idx" ON "audit_logs"("ipAddress", "createdAt");

CREATE TABLE "audit_retention_policies" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "key" VARCHAR(50) NOT NULL DEFAULT 'default',
  "hotRetentionDays" INTEGER NOT NULL DEFAULT 90 CHECK ("hotRetentionDays" >= 7 AND "hotRetentionDays" <= 3650),
  "criticalRetentionDays" INTEGER NOT NULL DEFAULT 365 CHECK ("criticalRetentionDays" >= 30 AND "criticalRetentionDays" <= 3650),
  "archiveBeforePurge" BOOLEAN NOT NULL DEFAULT true,
  "maxBatchSize" INTEGER NOT NULL DEFAULT 5000 CHECK ("maxBatchSize" >= 100 AND "maxBatchSize" <= 50000),
  "captureHttpMutations" BOOLEAN NOT NULL DEFAULT true,
  "updatedById" UUID,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "audit_retention_policies_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "audit_retention_policies_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE UNIQUE INDEX "audit_retention_policies_key_key" ON "audit_retention_policies"("key");

CREATE TABLE "audit_log_archives" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "fromDate" TIMESTAMPTZ(3) NOT NULL,
  "toDate" TIMESTAMPTZ(3) NOT NULL,
  "recordCount" INTEGER NOT NULL CHECK ("recordCount" > 0),
  "compressedSizeBytes" BIGINT NOT NULL CHECK ("compressedSizeBytes" > 0),
  "sha256" CHAR(64) NOT NULL,
  "storagePath" VARCHAR(500) NOT NULL,
  "createdById" UUID,
  "purgedFromHotDbAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "audit_log_archives_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "audit_log_archives_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE INDEX "audit_log_archives_fromDate_toDate_idx" ON "audit_log_archives"("fromDate", "toDate");
CREATE INDEX "audit_log_archives_createdAt_idx" ON "audit_log_archives"("createdAt");

CREATE TYPE "PhoneChangeRequestStatus" AS ENUM ('PENDING_APPROVAL', 'APPROVED_UNLOCKED', 'COMPLETED', 'REJECTED', 'EXPIRED', 'CANCELLED');

CREATE TABLE "phone_change_requests" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "userId" UUID NOT NULL,
  "oldPhone" VARCHAR(20) NOT NULL,
  "proposedNewPhone" VARCHAR(20),
  "finalNewPhone" VARCHAR(20),
  "reason" VARCHAR(1000) NOT NULL,
  "status" "PhoneChangeRequestStatus" NOT NULL DEFAULT 'PENDING_APPROVAL',
  "requestedIp" INET,
  "requestedUserAgent" TEXT,
  "reviewedById" UUID,
  "reviewedAt" TIMESTAMPTZ(3),
  "reviewNote" VARCHAR(1000),
  "unlockExpiresAt" TIMESTAMPTZ(3),
  "completedAt" TIMESTAMPTZ(3),
  "completedIp" INET,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "phone_change_requests_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "phone_change_requests_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "phone_change_requests_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE INDEX "phone_change_requests_userId_status_createdAt_idx" ON "phone_change_requests"("userId", "status", "createdAt");
CREATE INDEX "phone_change_requests_status_createdAt_idx" ON "phone_change_requests"("status", "createdAt");

-- At most ONE open phone change request per user at any time
CREATE UNIQUE INDEX "phone_change_requests_one_open_per_user"
  ON "phone_change_requests"("userId")
  WHERE "status" IN ('PENDING_APPROVAL', 'APPROVED_UNLOCKED');

-- Seed default audit retention policy (90 days hot DB, 365 days critical events, gzip archive before purge)
INSERT INTO "audit_retention_policies" (
  "id", "key", "hotRetentionDays", "criticalRetentionDays", "archiveBeforePurge", "maxBatchSize", "captureHttpMutations", "createdAt", "updatedAt"
)
VALUES (
  gen_random_uuid(), 'default', 90, 365, true, 5000, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
)
ON CONFLICT ("key") DO NOTHING;

-- Seed audit permissions
INSERT INTO "permissions" ("id", "name", "code", "description", "scope", "audience", "moduleKey", "isSensitive", "isDelegable", "createdAt", "updatedAt")
VALUES
  (gen_random_uuid(), 'Read system audit logs', 'audit.read', 'Search, filter, and inspect system-wide user and admin activity logs.', 'SYSTEM', 'ADMIN', 'audit', true, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Manage audit retention and phone changes', 'audit.manage', 'Configure log retention/archiving, run cold archive-and-prune jobs, and approve one-time customer phone changes.', 'SYSTEM', 'ADMIN', 'audit', true, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("code") DO NOTHING;
