-- Dynamic Contract Custom Parameters, Conditional PDF Download Gate, Client Info Requests with Timer Pause & Pattern SMS, and Internal Staff Deadline Buffer

ALTER TYPE "ProjectDeliveryStage" ADD VALUE IF NOT EXISTS 'WAITING_FOR_CLIENT';

CREATE TYPE "ContractParameterInputType" AS ENUM ('TEXT', 'DOMAIN', 'URL', 'NUMBER', 'DATE', 'SELECT');
CREATE TYPE "ContractParameterStage" AS ENUM ('BEFORE_SIGN', 'AFTER_PAYMENT');
CREATE TYPE "InternalDeadlineMode" AS ENUM ('FIXED_BUFFER_DAYS', 'PERCENTAGE');
CREATE TYPE "ClientRequestStatus" AS ENUM ('OPEN', 'CUSTOMER_RESPONDED', 'RESOLVED', 'CANCELLED');

ALTER TABLE "contract_settings_profiles"
  ADD COLUMN "requirePaymentForPdfDownload" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "customer_contracts"
  ADD COLUMN "customParameterValues" JSONB NOT NULL DEFAULT '{}';

ALTER TABLE "projects"
  ADD COLUMN "stageBeforeWait" "ProjectDeliveryStage",
  ADD COLUMN "workStartedAt" TIMESTAMPTZ(3),
  ADD COLUMN "clientDeliveryDays" INTEGER CHECK ("clientDeliveryDays" IS NULL OR "clientDeliveryDays" > 0),
  ADD COLUMN "internalDeliveryDays" INTEGER CHECK ("internalDeliveryDays" IS NULL OR "internalDeliveryDays" > 0),
  ADD COLUMN "clientDueAt" TIMESTAMPTZ(3),
  ADD COLUMN "internalDueAt" TIMESTAMPTZ(3),
  ADD COLUMN "timerPausedAt" TIMESTAMPTZ(3),
  ADD COLUMN "totalPausedSeconds" BIGINT NOT NULL DEFAULT 0 CHECK ("totalPausedSeconds" >= 0);

CREATE TABLE "contract_custom_parameters" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "key" VARCHAR(80) NOT NULL,
  "label" VARCHAR(150) NOT NULL,
  "description" VARCHAR(500),
  "inputType" "ContractParameterInputType" NOT NULL DEFAULT 'TEXT',
  "options" JSONB,
  "collectionStage" "ContractParameterStage" NOT NULL DEFAULT 'BEFORE_SIGN',
  "required" BOOLEAN NOT NULL DEFAULT true,
  "blocksPdfDownload" BOOLEAN NOT NULL DEFAULT false,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdById" UUID,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "contract_custom_parameters_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "contract_custom_parameters_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE UNIQUE INDEX "contract_custom_parameters_key_key" ON "contract_custom_parameters"("key");
CREATE INDEX "contract_custom_parameters_isActive_collectionStage_sortOrder_idx" ON "contract_custom_parameters"("isActive", "collectionStage", "sortOrder");

CREATE TABLE "delivery_settings" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "key" VARCHAR(50) NOT NULL DEFAULT 'default',
  "internalDeadlineMode" "InternalDeadlineMode" NOT NULL DEFAULT 'FIXED_BUFFER_DAYS',
  "internalBufferDays" INTEGER NOT NULL DEFAULT 10 CHECK ("internalBufferDays" >= 0 AND "internalBufferDays" <= 365),
  "internalDeadlineRatioPercent" INTEGER NOT NULL DEFAULT 67 CHECK ("internalDeadlineRatioPercent" >= 10 AND "internalDeadlineRatioPercent" <= 100),
  "minInternalDays" INTEGER NOT NULL DEFAULT 1 CHECK ("minInternalDays" >= 1 AND "minInternalDays" <= 365),
  "defaultClientReminderEventKey" VARCHAR(150),
  "defaultClientReminderIntervalHours" INTEGER NOT NULL DEFAULT 24 CHECK ("defaultClientReminderIntervalHours" >= 1 AND "defaultClientReminderIntervalHours" <= 720),
  "defaultClientReminderMaxCount" INTEGER NOT NULL DEFAULT 3 CHECK ("defaultClientReminderMaxCount" >= 1 AND "defaultClientReminderMaxCount" <= 20),
  "updatedById" UUID,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "delivery_settings_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "delivery_settings_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE UNIQUE INDEX "delivery_settings_key_key" ON "delivery_settings"("key");

CREATE TABLE "project_client_requests" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "companyId" UUID NOT NULL,
  "projectId" UUID NOT NULL,
  "title" VARCHAR(200) NOT NULL,
  "description" TEXT,
  "requiredItems" JSONB NOT NULL DEFAULT '[]',
  "pausesDeliveryTimer" BOOLEAN NOT NULL DEFAULT true,
  "status" "ClientRequestStatus" NOT NULL DEFAULT 'OPEN',
  "pausedAt" TIMESTAMPTZ(3),
  "resumedAt" TIMESTAMPTZ(3),
  "pausedSeconds" BIGINT NOT NULL DEFAULT 0 CHECK ("pausedSeconds" >= 0),
  "customerResponseText" TEXT,
  "customerResponseValues" JSONB,
  "customerAttachmentAssetIds" JSONB NOT NULL DEFAULT '[]',
  "respondedAt" TIMESTAMPTZ(3),
  "respondedById" UUID,
  "smsReminderEnabled" BOOLEAN NOT NULL DEFAULT false,
  "smsEventKey" VARCHAR(150),
  "smsReminderIntervalHours" INTEGER NOT NULL DEFAULT 24 CHECK ("smsReminderIntervalHours" >= 1 AND "smsReminderIntervalHours" <= 720),
  "smsMaxReminders" INTEGER NOT NULL DEFAULT 3 CHECK ("smsMaxReminders" >= 1 AND "smsMaxReminders" <= 20),
  "smsSentCount" INTEGER NOT NULL DEFAULT 0 CHECK ("smsSentCount" >= 0),
  "lastSmsSentAt" TIMESTAMPTZ(3),
  "nextSmsReminderAt" TIMESTAMPTZ(3),
  "createdById" UUID NOT NULL,
  "resolvedById" UUID,
  "resolvedAt" TIMESTAMPTZ(3),
  "resolutionNote" VARCHAR(1000),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "project_client_requests_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "project_client_requests_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "project_client_requests_projectId_companyId_fkey" FOREIGN KEY ("projectId", "companyId") REFERENCES "projects"("id", "companyId") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "project_client_requests_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "project_client_requests_respondedById_fkey" FOREIGN KEY ("respondedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "project_client_requests_resolvedById_fkey" FOREIGN KEY ("resolvedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE INDEX "project_client_requests_projectId_companyId_status_idx" ON "project_client_requests"("projectId", "companyId", "status");
CREATE INDEX "project_client_requests_smsReminderEnabled_status_nextSmsReminderAt_idx" ON "project_client_requests"("smsReminderEnabled", "status", "nextSmsReminderAt");

-- Seed default "domain" custom contract parameter (collected after payment, blocks PDF download until provided)
INSERT INTO "contract_custom_parameters" (
  "id", "key", "label", "description", "inputType", "collectionStage", "required", "blocksPdfDownload", "isActive", "sortOrder", "createdAt", "updatedAt"
)
VALUES (
  gen_random_uuid(),
  'domain',
  'نام دامنه سایت',
  'نام دامنه اصلی پروژه که پس از پرداخت و قبل از دانلود قرارداد امضاشده توسط کارفرما ثبت می‌شود.',
  'DOMAIN',
  'AFTER_PAYMENT',
  true,
  true,
  true,
  10,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
)
ON CONFLICT ("key") DO NOTHING;

-- Seed default delivery deadline settings (e.g. 30-day client project => 20-day internal staff deadline via 10-day buffer)
INSERT INTO "delivery_settings" (
  "id", "key", "internalDeadlineMode", "internalBufferDays", "internalDeadlineRatioPercent", "minInternalDays", "defaultClientReminderEventKey", "defaultClientReminderIntervalHours", "defaultClientReminderMaxCount", "createdAt", "updatedAt"
)
VALUES (
  gen_random_uuid(),
  'default',
  'FIXED_BUFFER_DAYS',
  10,
  67,
  1,
  'PROJECT_CLIENT_INFO_REMINDER',
  24,
  3,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
)
ON CONFLICT ("key") DO NOTHING;
