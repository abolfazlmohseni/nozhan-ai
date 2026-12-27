ALTER TABLE "public_quote_requests"
  ADD COLUMN "servicePlanId" UUID,
  ALTER COLUMN "subtotal" DROP NOT NULL,
  ALTER COLUMN "discount" DROP NOT NULL,
  ALTER COLUMN "total" DROP NOT NULL,
  ALTER COLUMN "currency" DROP NOT NULL,
  ALTER COLUMN "estimatedDays" DROP NOT NULL;

ALTER TABLE "public_quote_requests"
  ADD CONSTRAINT "public_quote_requests_service_plan_fkey"
  FOREIGN KEY ("servicePlanId") REFERENCES "service_plans"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

CREATE TABLE "customer_contracts" (
  "id" UUID NOT NULL,
  "customerUserId" UUID NOT NULL,
  "servicePlanId" UUID NOT NULL,
  "contractVersionId" UUID NOT NULL,
  "customerName" VARCHAR(150) NOT NULL,
  "customerPhone" VARCHAR(20) NOT NULL,
  "customerEmail" VARCHAR(254),
  "title" VARCHAR(200) NOT NULL,
  "bodySnapshot" TEXT NOT NULL,
  "planSnapshot" JSONB NOT NULL,
  "paymentSchedule" JSONB NOT NULL,
  "totalAmount" INTEGER NOT NULL,
  "currency" VARCHAR(10) NOT NULL,
  "status" VARCHAR(30) NOT NULL DEFAULT 'AWAITING_SIGNATURE',
  "signedAt" TIMESTAMPTZ(3),
  "signatureName" VARCHAR(150),
  "signatureIp" INET,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "customer_contracts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "customer_contracts_plan_fkey" FOREIGN KEY ("servicePlanId") REFERENCES "service_plans"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "customer_contracts_customer_fkey" FOREIGN KEY ("customerUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "customer_contracts_version_fkey" FOREIGN KEY ("contractVersionId") REFERENCES "service_plan_contract_versions"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "customer_contracts_valid_amount_check" CHECK ("totalAmount" > 0 AND btrim("customerName") <> ''),
  CONSTRAINT "customer_contracts_signature_check" CHECK (("status" <> 'SIGNED') OR ("signedAt" IS NOT NULL AND "signatureName" IS NOT NULL))
);
CREATE INDEX "customer_contracts_phone_created_idx" ON "customer_contracts"("customerPhone", "createdAt");
CREATE INDEX "customer_contracts_status_created_idx" ON "customer_contracts"("status", "createdAt");

CREATE TABLE "customer_contract_payments" (
  "id" UUID NOT NULL,
  "contractId" UUID NOT NULL,
  "milestoneCode" VARCHAR(100) NOT NULL,
  "title" VARCHAR(150) NOT NULL,
  "amount" INTEGER NOT NULL,
  "currency" VARCHAR(10) NOT NULL,
  "status" VARCHAR(30) NOT NULL DEFAULT 'PENDING',
  "gateway" VARCHAR(30) NOT NULL DEFAULT 'ZIBAL',
  "trackId" BIGINT,
  "refNumber" BIGINT,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  "paidAt" TIMESTAMPTZ(3),
  CONSTRAINT "customer_contract_payments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "customer_contract_payments_contract_fkey" FOREIGN KEY ("contractId") REFERENCES "customer_contracts"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "customer_contract_payments_valid_amount_check" CHECK ("amount" > 0 AND btrim("milestoneCode") <> '' AND btrim("title") <> '')
);
CREATE UNIQUE INDEX "customer_contract_payments_track_id_key" ON "customer_contract_payments"("trackId");
CREATE UNIQUE INDEX "customer_contract_payments_contract_milestone_key" ON "customer_contract_payments"("contractId", "milestoneCode");
CREATE INDEX "customer_contract_payments_contract_status_idx" ON "customer_contract_payments"("contractId", "status");

CREATE FUNCTION "prevent_customer_contract_snapshot_mutation"() RETURNS trigger AS $$
BEGIN
  IF OLD."bodySnapshot" IS DISTINCT FROM NEW."bodySnapshot"
     OR OLD."planSnapshot" IS DISTINCT FROM NEW."planSnapshot"
     OR OLD."paymentSchedule" IS DISTINCT FROM NEW."paymentSchedule"
     OR OLD."totalAmount" IS DISTINCT FROM NEW."totalAmount"
     OR OLD."currency" IS DISTINCT FROM NEW."currency"
     OR OLD."contractVersionId" IS DISTINCT FROM NEW."contractVersionId" THEN
    RAISE EXCEPTION 'Customer contract snapshots are immutable' USING ERRCODE = '55000';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER "customer_contract_snapshots_immutable"
BEFORE UPDATE ON "customer_contracts"
FOR EACH ROW EXECUTE FUNCTION "prevent_customer_contract_snapshot_mutation"();
