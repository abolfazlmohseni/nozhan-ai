-- Contract immutable PDF storage metadata & admin termination fields

ALTER TABLE "customer_contracts"
  ADD COLUMN "pdfStorageKey" VARCHAR(500),
  ADD COLUMN "pdfHash" CHAR(64),
  ADD COLUMN "terminatedAt" TIMESTAMPTZ(3),
  ADD COLUMN "terminatedById" UUID,
  ADD COLUMN "terminationReason" VARCHAR(1000);

ALTER TABLE "customer_contracts"
  ADD CONSTRAINT "customer_contracts_terminatedById_fkey"
  FOREIGN KEY ("terminatedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

CREATE INDEX "customer_contracts_terminatedById_idx" ON "customer_contracts"("terminatedById");
