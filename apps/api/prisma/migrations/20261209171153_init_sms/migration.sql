-- CreateEnum
CREATE TYPE "SmsProviderType" AS ENUM ('IPPANEL', 'MOCK');

-- CreateEnum
CREATE TYPE "SmsPatternStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "SmsDeliveryStatus" AS ENUM ('PENDING', 'PROCESSING', 'ACCEPTED', 'DELIVERED', 'FAILED', 'UNKNOWN', 'CANCELLED', 'SIMULATED');

-- CreateTable
CREATE TABLE "sms_senders" (
    "id" UUID NOT NULL,
    "provider" "SmsProviderType" NOT NULL DEFAULT 'IPPANEL',
    "phoneNumber" VARCHAR(32) NOT NULL,
    "title" VARCHAR(150),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isAvailable" BOOLEAN NOT NULL DEFAULT false,
    "syncedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "sms_senders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sms_patterns" (
    "id" UUID NOT NULL,
    "provider" "SmsProviderType" NOT NULL DEFAULT 'IPPANEL',
    "patternCode" VARCHAR(100) NOT NULL,
    "title" VARCHAR(150),
    "content" TEXT NOT NULL,
    "status" "SmsPatternStatus" NOT NULL DEFAULT 'UNKNOWN',
    "providerStatus" VARCHAR(100),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isAvailable" BOOLEAN NOT NULL DEFAULT false,
    "syncedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "sms_patterns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sms_pattern_variables" (
    "id" UUID NOT NULL,
    "patternId" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "dataType" VARCHAR(50),
    "maxLength" INTEGER,
    "isRequired" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "sms_pattern_variables_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sms_event_bindings" (
    "id" UUID NOT NULL,
    "eventKey" VARCHAR(150) NOT NULL,
    "provider" "SmsProviderType" NOT NULL DEFAULT 'IPPANEL',
    "senderId" UUID NOT NULL,
    "patternId" UUID NOT NULL,
    "variableMapping" JSONB NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "sms_event_bindings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sms_logs" (
    "id" UUID NOT NULL,
    "eventBindingId" UUID NOT NULL,
    "eventKey" VARCHAR(150) NOT NULL,
    "provider" "SmsProviderType" NOT NULL,
    "senderNumber" VARCHAR(32) NOT NULL,
    "patternCode" VARCHAR(100) NOT NULL,
    "recipientMasked" VARCHAR(32) NOT NULL,
    "status" "SmsDeliveryStatus" NOT NULL DEFAULT 'PENDING',
    "providerMessageId" VARCHAR(150),
    "errorCode" VARCHAR(100),
    "requestId" VARCHAR(100),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "acceptedAt" TIMESTAMPTZ(3),
    "deliveredAt" TIMESTAMPTZ(3),

    CONSTRAINT "sms_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "sms_senders_provider_isActive_isAvailable_idx" ON "sms_senders"("provider", "isActive", "isAvailable");

-- CreateIndex
CREATE UNIQUE INDEX "sms_senders_id_provider_key" ON "sms_senders"("id", "provider");

-- CreateIndex
CREATE UNIQUE INDEX "sms_senders_provider_phoneNumber_key" ON "sms_senders"("provider", "phoneNumber");

-- CreateIndex
CREATE INDEX "sms_patterns_provider_status_isActive_idx" ON "sms_patterns"("provider", "status", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "sms_patterns_id_provider_key" ON "sms_patterns"("id", "provider");

-- CreateIndex
CREATE UNIQUE INDEX "sms_patterns_provider_patternCode_key" ON "sms_patterns"("provider", "patternCode");

-- CreateIndex
CREATE UNIQUE INDEX "sms_pattern_variables_patternId_name_key" ON "sms_pattern_variables"("patternId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "sms_event_bindings_eventKey_key" ON "sms_event_bindings"("eventKey");

-- CreateIndex
CREATE INDEX "sms_event_bindings_senderId_provider_idx" ON "sms_event_bindings"("senderId", "provider");

-- CreateIndex
CREATE INDEX "sms_event_bindings_patternId_provider_idx" ON "sms_event_bindings"("patternId", "provider");

-- CreateIndex
CREATE INDEX "sms_logs_eventBindingId_createdAt_idx" ON "sms_logs"("eventBindingId", "createdAt");

-- CreateIndex
CREATE INDEX "sms_logs_eventKey_createdAt_idx" ON "sms_logs"("eventKey", "createdAt");

-- CreateIndex
CREATE INDEX "sms_logs_status_createdAt_idx" ON "sms_logs"("status", "createdAt");

-- CreateIndex
CREATE INDEX "sms_logs_requestId_idx" ON "sms_logs"("requestId");

-- CreateIndex
CREATE UNIQUE INDEX "sms_logs_provider_providerMessageId_key" ON "sms_logs"("provider", "providerMessageId");

-- AddForeignKey
ALTER TABLE "sms_pattern_variables" ADD CONSTRAINT "sms_pattern_variables_patternId_fkey" FOREIGN KEY ("patternId") REFERENCES "sms_patterns"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "sms_event_bindings" ADD CONSTRAINT "sms_event_bindings_senderId_provider_fkey" FOREIGN KEY ("senderId", "provider") REFERENCES "sms_senders"("id", "provider") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "sms_event_bindings" ADD CONSTRAINT "sms_event_bindings_patternId_provider_fkey" FOREIGN KEY ("patternId", "provider") REFERENCES "sms_patterns"("id", "provider") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "sms_logs" ADD CONSTRAINT "sms_logs_eventBindingId_fkey" FOREIGN KEY ("eventBindingId") REFERENCES "sms_event_bindings"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- ==========================================
-- SMS Senders Constraints
-- ==========================================

ALTER TABLE "sms_senders"
ADD CONSTRAINT "sms_senders_phone_not_empty_check"
CHECK (btrim("phoneNumber") <> '');

-- ==========================================
-- SMS Patterns Constraints
-- ==========================================

ALTER TABLE "sms_patterns"
ADD CONSTRAINT "sms_patterns_code_not_empty_check"
CHECK (btrim("patternCode") <> '');

ALTER TABLE "sms_patterns"
ADD CONSTRAINT "sms_patterns_content_not_empty_check"
CHECK (btrim("content") <> '');

-- ==========================================
-- SMS Pattern Variables Constraints
-- ==========================================

ALTER TABLE "sms_pattern_variables"
ADD CONSTRAINT "sms_variables_name_not_empty_check"
CHECK (btrim("name") <> '');

ALTER TABLE "sms_pattern_variables"
ADD CONSTRAINT "sms_variables_max_length_check"
CHECK (
    "maxLength" IS NULL
    OR "maxLength" > 0
);

-- ==========================================
-- SMS Event Bindings Constraints
-- ==========================================

ALTER TABLE "sms_event_bindings"
ADD CONSTRAINT "sms_events_key_not_empty_check"
CHECK (btrim("eventKey") <> '');

ALTER TABLE "sms_event_bindings"
ADD CONSTRAINT "sms_events_mapping_object_check"
CHECK (
    jsonb_typeof("variableMapping") = 'object'
);

-- ==========================================
-- SMS Logs Constraints
-- ==========================================

ALTER TABLE "sms_logs"
ADD CONSTRAINT "sms_logs_event_key_not_empty_check"
CHECK (btrim("eventKey") <> '');

ALTER TABLE "sms_logs"
ADD CONSTRAINT "sms_logs_sender_not_empty_check"
CHECK (btrim("senderNumber") <> '');

ALTER TABLE "sms_logs"
ADD CONSTRAINT "sms_logs_pattern_not_empty_check"
CHECK (btrim("patternCode") <> '');

ALTER TABLE "sms_logs"
ADD CONSTRAINT "sms_logs_recipient_not_empty_check"
CHECK (btrim("recipientMasked") <> '');

ALTER TABLE "sms_logs"
ADD CONSTRAINT "sms_logs_accepted_at_check"
CHECK (
    "acceptedAt" IS NULL
    OR "acceptedAt" >= "createdAt"
);

ALTER TABLE "sms_logs"
ADD CONSTRAINT "sms_logs_delivered_at_check"
CHECK (
    "deliveredAt" IS NULL
    OR (
        "acceptedAt" IS NOT NULL
        AND "deliveredAt" >= "acceptedAt"
    )
);

ALTER TABLE "sms_logs"
ADD CONSTRAINT "sms_logs_accepted_status_check"
CHECK (
    "status" NOT IN ('ACCEPTED', 'DELIVERED')
    OR "acceptedAt" IS NOT NULL
);

ALTER TABLE "sms_logs"
ADD CONSTRAINT "sms_logs_delivered_status_check"
CHECK (
    "status" <> 'DELIVERED'
    OR "deliveredAt" IS NOT NULL
);

ALTER TABLE "sms_logs"
ADD CONSTRAINT "sms_logs_simulated_provider_check"
CHECK (
    "status" <> 'SIMULATED'
    OR "provider" = 'MOCK'
);

ALTER TABLE "sms_logs"
ADD CONSTRAINT "sms_logs_mock_delivery_check"
CHECK (
    "provider" <> 'MOCK'
    OR "status" NOT IN ('ACCEPTED', 'DELIVERED')
);

ALTER TABLE "sms_logs"
ADD CONSTRAINT "sms_logs_mock_timestamps_check"
CHECK (
    "provider" <> 'MOCK'
    OR (
        "acceptedAt" IS NULL
        AND "deliveredAt" IS NULL
    )
);