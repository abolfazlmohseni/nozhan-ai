-- Initial authentication migration. Apply using Prisma Migrate.
BEGIN;

-- CreateEnum
CREATE TYPE "RoleScope" AS ENUM ('SYSTEM', 'COMPANY', 'PROJECT');

-- CreateEnum
CREATE TYPE "OtpPurpose" AS ENUM ('REGISTER', 'LOGIN', 'VERIFY_PHONE', 'CHANGE_PHONE', 'STEP_UP');

-- CreateEnum
CREATE TYPE "StepUpMethod" AS ENUM ('SMS_OTP', 'SECURITY_TOKEN');

-- CreateEnum
CREATE TYPE "AuditStatus" AS ENUM ('SUCCESS', 'FAILURE', 'DENIED');

-- CreateEnum
CREATE TYPE "AuditSource" AS ENUM ('WEB', 'API', 'WORKER', 'BOT', 'SYSTEM');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "firstName" TEXT,
    "lastName" TEXT,
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "deletedAt" TIMESTAMPTZ(3),
    "phoneVerifiedAt" TIMESTAMPTZ(3),

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "companies" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "deletedAt" TIMESTAMPTZ(3),

    CONSTRAINT "companies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "company_members" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "company_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff_members" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "employeeCode" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "hiredAt" TIMESTAMPTZ(3) NOT NULL,
    "terminatedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "deletedAt" TIMESTAMPTZ(3),

    CONSTRAINT "staff_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "roles" (
    "id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "code" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "scope" "RoleScope" NOT NULL,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "isProtected" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "deletedAt" TIMESTAMPTZ(3),
    "companyId" UUID,
    "createdById" UUID,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "permissions" (
    "id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "code" VARCHAR(150) NOT NULL,
    "description" TEXT,
    "scope" "RoleScope" NOT NULL,
    "isSensitive" BOOLEAN NOT NULL DEFAULT false,
    "isDelegable" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "deletedAt" TIMESTAMPTZ(3),

    CONSTRAINT "permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_permissions" (
    "roleId" UUID NOT NULL,
    "permissionId" UUID NOT NULL,
    "scope" "RoleScope" NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("roleId","permissionId")
);

-- CreateTable
CREATE TABLE "staff_role_assignments" (
    "staffMemberId" UUID NOT NULL,
    "roleId" UUID NOT NULL,
    "assignedById" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMPTZ(3),
    "scope" "RoleScope" NOT NULL DEFAULT 'SYSTEM',

    CONSTRAINT "staff_role_assignments_pkey" PRIMARY KEY ("staffMemberId","roleId")
);

-- CreateTable
CREATE TABLE "company_role_assignments" (
    "companyMemberId" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "roleId" UUID NOT NULL,
    "assignedById" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMPTZ(3),
    "scope" "RoleScope" NOT NULL DEFAULT 'COMPANY',

    CONSTRAINT "company_role_assignments_pkey" PRIMARY KEY ("companyMemberId","roleId")
);

-- CreateTable
CREATE TABLE "user_sessions" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "tokenHash" VARCHAR(64) NOT NULL,
    "ipAddress" INET,
    "userAgent" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "revokedAt" TIMESTAMPTZ(3),
    "revokedReason" TEXT,
    "authenticatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "trustedDeviceId" UUID,

    CONSTRAINT "user_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "otp_challenges" (
    "id" UUID NOT NULL,
    "userId" UUID,
    "sessionId" UUID,
    "action" VARCHAR(150),
    "resourceType" VARCHAR(100),
    "resourceId" VARCHAR(150),
    "phone" VARCHAR(20) NOT NULL,
    "codeHash" VARCHAR(64) NOT NULL,
    "purpose" "OtpPurpose" NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 5,
    "ipAddress" INET,
    "userAgent" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "consumedAt" TIMESTAMPTZ(3),
    "invalidatedAt" TIMESTAMPTZ(3),

    CONSTRAINT "otp_challenges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "trusted_devices" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "tokenHash" VARCHAR(64) NOT NULL,
    "name" VARCHAR(150),
    "userAgent" TEXT,
    "ipAddress" INET,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "trustedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "revokedAt" TIMESTAMPTZ(3),

    CONSTRAINT "trusted_devices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "security_tokens" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "tokenHash" VARCHAR(64) NOT NULL,
    "tokenPrefix" VARCHAR(12) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUsedAt" TIMESTAMPTZ(3),
    "expiresAt" TIMESTAMPTZ(3),
    "revokedAt" TIMESTAMPTZ(3),
    "revokedReason" TEXT,

    CONSTRAINT "security_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "step_up_grants" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "otpChallengeId" UUID,
    "sessionId" UUID NOT NULL,
    "securityTokenId" UUID,
    "method" "StepUpMethod" NOT NULL,
    "action" VARCHAR(150) NOT NULL,
    "resourceType" VARCHAR(100) NOT NULL,
    "resourceId" VARCHAR(150) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "revokedAt" TIMESTAMPTZ(3),

    CONSTRAINT "step_up_grants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL,
    "actorId" UUID,
    "sessionId" UUID,
    "requestId" VARCHAR(100),
    "action" VARCHAR(150) NOT NULL,
    "resourceType" VARCHAR(100),
    "resourceId" VARCHAR(150),
    "source" "AuditSource" NOT NULL,
    "status" "AuditStatus" NOT NULL,
    "ipAddress" INET,
    "userAgent" TEXT,
    "oldValues" JSONB,
    "newValues" JSONB,
    "metadata" JSONB,
    "errorCode" VARCHAR(100),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_phone_key" ON "users"("phone");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "company_members_companyId_idx" ON "company_members"("companyId");

-- CreateIndex
CREATE UNIQUE INDEX "company_members_id_companyId_key" ON "company_members"("id", "companyId");

-- CreateIndex
CREATE UNIQUE INDEX "company_members_userId_companyId_key" ON "company_members"("userId", "companyId");

-- CreateIndex
CREATE UNIQUE INDEX "staff_members_userId_key" ON "staff_members"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "staff_members_employeeCode_key" ON "staff_members"("employeeCode");

-- CreateIndex
CREATE INDEX "roles_scope_idx" ON "roles"("scope");

-- CreateIndex
CREATE INDEX "roles_createdById_idx" ON "roles"("createdById");

-- CreateIndex
CREATE UNIQUE INDEX "roles_id_companyId_scope_key" ON "roles"("id", "companyId", "scope");

-- CreateIndex
CREATE UNIQUE INDEX "roles_id_scope_key" ON "roles"("id", "scope");

-- CreateIndex
CREATE UNIQUE INDEX "roles_companyId_code_key" ON "roles"("companyId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "permissions_code_key" ON "permissions"("code");

-- CreateIndex
CREATE INDEX "permissions_scope_idx" ON "permissions"("scope");

-- CreateIndex
CREATE UNIQUE INDEX "permissions_id_scope_key" ON "permissions"("id", "scope");

-- CreateIndex
CREATE INDEX "role_permissions_permissionId_scope_idx" ON "role_permissions"("permissionId", "scope");

-- CreateIndex
CREATE INDEX "staff_role_assignments_roleId_scope_idx" ON "staff_role_assignments"("roleId", "scope");

-- CreateIndex
CREATE INDEX "staff_role_assignments_assignedById_idx" ON "staff_role_assignments"("assignedById");

-- CreateIndex
CREATE INDEX "company_role_assignments_roleId_companyId_scope_idx" ON "company_role_assignments"("roleId", "companyId", "scope");

-- CreateIndex
CREATE INDEX "company_role_assignments_companyId_idx" ON "company_role_assignments"("companyId");

-- CreateIndex
CREATE INDEX "company_role_assignments_assignedById_idx" ON "company_role_assignments"("assignedById");

-- CreateIndex
CREATE UNIQUE INDEX "user_sessions_tokenHash_key" ON "user_sessions"("tokenHash");

-- CreateIndex
CREATE INDEX "user_sessions_userId_revokedAt_idx" ON "user_sessions"("userId", "revokedAt");

-- CreateIndex
CREATE INDEX "user_sessions_expiresAt_idx" ON "user_sessions"("expiresAt");

-- CreateIndex
CREATE INDEX "user_sessions_trustedDeviceId_userId_idx" ON "user_sessions"("trustedDeviceId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "user_sessions_id_userId_key" ON "user_sessions"("id", "userId");

-- CreateIndex
CREATE INDEX "otp_challenges_sessionId_userId_idx" ON "otp_challenges"("sessionId", "userId");

-- CreateIndex
CREATE INDEX "otp_challenges_ipAddress_createdAt_idx" ON "otp_challenges"("ipAddress", "createdAt");

-- CreateIndex
CREATE INDEX "otp_challenges_phone_purpose_createdAt_idx" ON "otp_challenges"("phone", "purpose", "createdAt");

-- CreateIndex
CREATE INDEX "otp_challenges_userId_idx" ON "otp_challenges"("userId");

-- CreateIndex
CREATE INDEX "otp_challenges_expiresAt_idx" ON "otp_challenges"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "otp_grant_binding_key" ON "otp_challenges"("id", "sessionId", "userId", "action", "resourceType", "resourceId");

-- CreateIndex
CREATE UNIQUE INDEX "trusted_devices_tokenHash_key" ON "trusted_devices"("tokenHash");

-- CreateIndex
CREATE INDEX "trusted_devices_userId_revokedAt_idx" ON "trusted_devices"("userId", "revokedAt");

-- CreateIndex
CREATE INDEX "trusted_devices_expiresAt_idx" ON "trusted_devices"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "trusted_devices_id_userId_key" ON "trusted_devices"("id", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "security_tokens_tokenHash_key" ON "security_tokens"("tokenHash");

-- CreateIndex
CREATE INDEX "security_tokens_userId_revokedAt_idx" ON "security_tokens"("userId", "revokedAt");

-- CreateIndex
CREATE INDEX "security_tokens_expiresAt_idx" ON "security_tokens"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "security_tokens_id_userId_key" ON "security_tokens"("id", "userId");

-- CreateIndex
CREATE INDEX "step_up_grants_sessionId_action_resourceType_resourceId_idx" ON "step_up_grants"("sessionId", "action", "resourceType", "resourceId");

-- CreateIndex
CREATE INDEX "step_up_grants_otpChallengeId_idx" ON "step_up_grants"("otpChallengeId");

-- CreateIndex
CREATE INDEX "step_up_grants_securityTokenId_userId_idx" ON "step_up_grants"("securityTokenId", "userId");

-- CreateIndex
CREATE INDEX "step_up_grants_expiresAt_idx" ON "step_up_grants"("expiresAt");

-- CreateIndex
CREATE INDEX "audit_logs_actorId_createdAt_idx" ON "audit_logs"("actorId", "createdAt");

-- CreateIndex
CREATE INDEX "audit_logs_sessionId_idx" ON "audit_logs"("sessionId");

-- CreateIndex
CREATE INDEX "audit_logs_action_createdAt_idx" ON "audit_logs"("action", "createdAt");

-- CreateIndex
CREATE INDEX "audit_logs_resourceType_resourceId_createdAt_idx" ON "audit_logs"("resourceType", "resourceId", "createdAt");

-- CreateIndex
CREATE INDEX "audit_logs_status_createdAt_idx" ON "audit_logs"("status", "createdAt");

-- CreateIndex
CREATE INDEX "audit_logs_requestId_idx" ON "audit_logs"("requestId");

-- CreateIndex
CREATE INDEX "audit_logs_createdAt_idx" ON "audit_logs"("createdAt");

-- AddForeignKey
ALTER TABLE "company_members" ADD CONSTRAINT "company_members_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "company_members" ADD CONSTRAINT "company_members_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "staff_members" ADD CONSTRAINT "staff_members_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "roles" ADD CONSTRAINT "roles_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "roles" ADD CONSTRAINT "roles_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_roleId_scope_fkey" FOREIGN KEY ("roleId", "scope") REFERENCES "roles"("id", "scope") ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_permissionId_scope_fkey" FOREIGN KEY ("permissionId", "scope") REFERENCES "permissions"("id", "scope") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "staff_role_assignments" ADD CONSTRAINT "staff_role_assignments_staffMemberId_fkey" FOREIGN KEY ("staffMemberId") REFERENCES "staff_members"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "staff_role_assignments" ADD CONSTRAINT "staff_role_assignments_roleId_scope_fkey" FOREIGN KEY ("roleId", "scope") REFERENCES "roles"("id", "scope") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "staff_role_assignments" ADD CONSTRAINT "staff_role_assignments_assignedById_fkey" FOREIGN KEY ("assignedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "company_role_assignments" ADD CONSTRAINT "company_role_assignments_companyMemberId_companyId_fkey" FOREIGN KEY ("companyMemberId", "companyId") REFERENCES "company_members"("id", "companyId") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "company_role_assignments" ADD CONSTRAINT "company_role_assignments_roleId_companyId_scope_fkey" FOREIGN KEY ("roleId", "companyId", "scope") REFERENCES "roles"("id", "companyId", "scope") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "company_role_assignments" ADD CONSTRAINT "company_role_assignments_assignedById_fkey" FOREIGN KEY ("assignedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "user_sessions" ADD CONSTRAINT "user_sessions_trustedDeviceId_userId_fkey" FOREIGN KEY ("trustedDeviceId", "userId") REFERENCES "trusted_devices"("id", "userId") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "user_sessions" ADD CONSTRAINT "user_sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "otp_challenges" ADD CONSTRAINT "otp_challenges_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "otp_challenges" ADD CONSTRAINT "otp_challenges_sessionId_userId_fkey" FOREIGN KEY ("sessionId", "userId") REFERENCES "user_sessions"("id", "userId") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "trusted_devices" ADD CONSTRAINT "trusted_devices_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "security_tokens" ADD CONSTRAINT "security_tokens_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "step_up_grants" ADD CONSTRAINT "step_up_grants_sessionId_userId_fkey" FOREIGN KEY ("sessionId", "userId") REFERENCES "user_sessions"("id", "userId") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "step_up_grants" ADD CONSTRAINT "step_up_grants_securityTokenId_userId_fkey" FOREIGN KEY ("securityTokenId", "userId") REFERENCES "security_tokens"("id", "userId") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "step_up_grants" ADD CONSTRAINT "step_up_otp_binding_fkey" FOREIGN KEY ("otpChallengeId", "sessionId", "userId", "action", "resourceType", "resourceId") REFERENCES "otp_challenges"("id", "sessionId", "userId", "action", "resourceType", "resourceId") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_sessionId_actorId_fkey" FOREIGN KEY ("sessionId", "actorId") REFERENCES "user_sessions"("id", "userId") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- Custom PostgreSQL security constraints
-- Append to the initial Prisma-generated migration.sql, AFTER table creation.
-- Current phase: SYSTEM and COMPANY roles only. Revisit roles_scope_owner_check when projects are added.
CREATE UNIQUE INDEX roles_system_code_unique ON "roles" ("code") WHERE "scope" = 'SYSTEM';
ALTER TABLE "roles" ADD CONSTRAINT roles_scope_owner_check CHECK (
  ("scope" = 'SYSTEM' AND "companyId" IS NULL) OR
  ("scope" = 'COMPANY' AND "companyId" IS NOT NULL)
);
ALTER TABLE "staff_role_assignments" ADD CONSTRAINT staff_scope_check CHECK ("scope" = 'SYSTEM');
ALTER TABLE "company_role_assignments" ADD CONSTRAINT company_scope_check CHECK ("scope" = 'COMPANY');
ALTER TABLE "staff_role_assignments" ADD CONSTRAINT staff_assignment_expiry_check CHECK ("expiresAt" IS NULL OR "expiresAt" > "createdAt");
ALTER TABLE "company_role_assignments" ADD CONSTRAINT company_assignment_expiry_check CHECK ("expiresAt" IS NULL OR "expiresAt" > "createdAt");
ALTER TABLE "staff_members" ADD CONSTRAINT staff_termination_check CHECK ("terminatedAt" IS NULL OR ("terminatedAt" >= "hiredAt" AND NOT "isActive"));
ALTER TABLE "user_sessions" ADD CONSTRAINT session_time_check CHECK ("expiresAt" > "createdAt" AND "authenticatedAt" >= "createdAt" AND "authenticatedAt" < "expiresAt" AND "lastSeenAt" >= "createdAt" AND ("revokedAt" IS NULL OR "revokedAt" >= "createdAt"));
ALTER TABLE "trusted_devices" ADD CONSTRAINT trusted_device_time_check CHECK ("expiresAt" > "trustedAt" AND "trustedAt" >= "createdAt" AND "lastSeenAt" >= "createdAt" AND ("revokedAt" IS NULL OR "revokedAt" >= "createdAt"));
ALTER TABLE "security_tokens" ADD CONSTRAINT security_token_time_check CHECK (("expiresAt" IS NULL OR "expiresAt" > "createdAt") AND ("lastUsedAt" IS NULL OR "lastUsedAt" >= "createdAt") AND ("revokedAt" IS NULL OR "revokedAt" >= "createdAt"));
ALTER TABLE "otp_challenges" ADD CONSTRAINT otp_attempt_check CHECK ("maxAttempts" BETWEEN 1 AND 10 AND "attempts" BETWEEN 0 AND "maxAttempts");
ALTER TABLE "otp_challenges" ADD CONSTRAINT otp_time_check CHECK ("expiresAt" > "createdAt" AND ("consumedAt" IS NULL OR ("consumedAt" >= "createdAt" AND "consumedAt" < "expiresAt" AND "attempts" < "maxAttempts" AND "invalidatedAt" IS NULL)) AND ("invalidatedAt" IS NULL OR "invalidatedAt" >= "createdAt"));
ALTER TABLE "otp_challenges" ADD CONSTRAINT otp_binding_check CHECK (
  ("purpose" = 'STEP_UP' AND "userId" IS NOT NULL AND "sessionId" IS NOT NULL AND "action" IS NOT NULL AND "resourceType" IS NOT NULL AND "resourceId" IS NOT NULL)
  OR ("purpose" = 'CHANGE_PHONE' AND "userId" IS NOT NULL AND "sessionId" IS NOT NULL AND "action" IS NULL AND "resourceType" IS NULL AND "resourceId" IS NULL)
  OR ("purpose" IN ('REGISTER','LOGIN','VERIFY_PHONE') AND "sessionId" IS NULL AND "action" IS NULL AND "resourceType" IS NULL AND "resourceId" IS NULL)
);
ALTER TABLE "step_up_grants" ADD CONSTRAINT grant_method_check CHECK (
  ("method" = 'SMS_OTP' AND "otpChallengeId" IS NOT NULL AND "securityTokenId" IS NULL)
  OR ("method" = 'SECURITY_TOKEN' AND "securityTokenId" IS NOT NULL AND "otpChallengeId" IS NULL)
);
CREATE UNIQUE INDEX step_up_otp_single_use ON "step_up_grants" ("otpChallengeId") WHERE "otpChallengeId" IS NOT NULL;
ALTER TABLE "step_up_grants" ADD CONSTRAINT grant_time_check CHECK ("expiresAt" > "createdAt" AND "expiresAt" <= "createdAt" + interval '10 minutes' AND ("revokedAt" IS NULL OR "revokedAt" >= "createdAt"));
ALTER TABLE "audit_logs" ADD CONSTRAINT audit_actor_session_check CHECK ("sessionId" IS NULL OR "actorId" IS NOT NULL);
-- Require a consumed, matching OTP when issuing an SMS grant. The application must consume OTP atomically in the same transaction.
CREATE FUNCTION auth_check_grant_otp() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."method" = 'SMS_OTP' THEN
    IF NOT EXISTS (SELECT 1 FROM "otp_challenges" o WHERE o.id = NEW."otpChallengeId" AND o."purpose" = 'STEP_UP' AND o."consumedAt" IS NOT NULL AND o."invalidatedAt" IS NULL AND o."consumedAt" <= NEW."createdAt" AND NEW."createdAt" < o."expiresAt") THEN
      RAISE EXCEPTION 'SMS grant requires a consumed, valid step-up OTP';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER check_grant_otp BEFORE INSERT OR UPDATE OF "otpChallengeId", "method", "createdAt" ON "step_up_grants" FOR EACH ROW EXECUTE FUNCTION auth_check_grant_otp();
-- Append-only audit records. Runtime role must NOT own tables or have DDL rights.
CREATE FUNCTION auth_reject_audit_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Audit logs are append-only';
END;
$$;
CREATE TRIGGER audit_logs_no_update_delete BEFORE UPDATE OR DELETE ON "audit_logs" FOR EACH ROW EXECUTE FUNCTION auth_reject_audit_mutation();
CREATE TRIGGER audit_logs_no_truncate BEFORE TRUNCATE ON "audit_logs" FOR EACH STATEMENT EXECUTE FUNCTION auth_reject_audit_mutation();

COMMIT;
