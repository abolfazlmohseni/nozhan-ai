-- Add seller profile snapshot, locale, and immutable PDF cache metadata to invoices
ALTER TABLE "invoices"
  ADD COLUMN IF NOT EXISTS "locale" VARCHAR(16) NOT NULL DEFAULT 'fa',
  ADD COLUMN IF NOT EXISTS "sellerProfileType" "CustomerType" NOT NULL DEFAULT 'INDIVIDUAL',
  ADD COLUMN IF NOT EXISTS "sellerProfileSnapshot" JSONB,
  ADD COLUMN IF NOT EXISTS "pdfStorageKey" VARCHAR(500),
  ADD COLUMN IF NOT EXISTS "pdfHash" CHAR(64);
