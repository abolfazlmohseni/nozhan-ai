-- Contract Settings Profiles (Individual vs Organization/Tax, Seller Identity, Signature & Stamp Assets, VAT Rules)

CREATE TABLE "contract_settings_profiles" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "profileType" "CustomerType" NOT NULL,
  "sellerName" VARCHAR(200) NOT NULL,
  "sellerNationalId" VARCHAR(20),
  "sellerRegistrationNo" VARCHAR(50),
  "sellerEconomicCode" VARCHAR(50),
  "sellerPhone" VARCHAR(30),
  "sellerEmail" VARCHAR(254),
  "sellerPostalCode" VARCHAR(20),
  "sellerAddress" VARCHAR(1000),
  "signatoryName" VARCHAR(150),
  "signatoryTitle" VARCHAR(120),
  "signatureAssetId" UUID,
  "stampAssetId" UUID,
  "logoAssetId" UUID,
  "officialTaxInvoiceEnabled" BOOLEAN NOT NULL DEFAULT false,
  "defaultTaxRateBps" INTEGER NOT NULL DEFAULT 0 CHECK ("defaultTaxRateBps" >= 0 AND "defaultTaxRateBps" <= 10000),
  "taxTitle" VARCHAR(120) NOT NULL DEFAULT 'مالیات بر ارزش افزوده',
  "defaultFooterNote" VARCHAR(1000),
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "updatedById" UUID,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "contract_settings_profiles_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "contract_settings_profiles_signatureAssetId_fkey" FOREIGN KEY ("signatureAssetId") REFERENCES "media_assets"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "contract_settings_profiles_stampAssetId_fkey" FOREIGN KEY ("stampAssetId") REFERENCES "media_assets"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "contract_settings_profiles_logoAssetId_fkey" FOREIGN KEY ("logoAssetId") REFERENCES "media_assets"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "contract_settings_profiles_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);

CREATE UNIQUE INDEX "contract_settings_profiles_profileType_key" ON "contract_settings_profiles"("profileType");

ALTER TABLE "customer_contracts"
  ADD COLUMN "requiresOfficialTaxInvoice" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "sellerProfileType" "CustomerType" NOT NULL DEFAULT 'INDIVIDUAL',
  ADD COLUMN "sellerProfileSnapshot" JSONB,
  ADD COLUMN "subtotalAmount" BIGINT,
  ADD COLUMN "taxRateBps" INTEGER NOT NULL DEFAULT 0 CHECK ("taxRateBps" >= 0 AND "taxRateBps" <= 10000),
  ADD COLUMN "taxAmount" BIGINT NOT NULL DEFAULT 0 CHECK ("taxAmount" >= 0);

-- Backfill subtotalAmount for existing contracts
UPDATE "customer_contracts" SET "subtotalAmount" = "totalAmount" WHERE "subtotalAmount" IS NULL;

-- Seed default INDIVIDUAL (0% non-tax) and ORGANIZATION (10% VAT official tax invoice) seller profiles
INSERT INTO "contract_settings_profiles" (
  "id", "profileType", "sellerName", "signatoryTitle", "officialTaxInvoiceEnabled", "defaultTaxRateBps", "taxTitle", "createdAt", "updatedAt"
)
VALUES
  (gen_random_uuid(), 'INDIVIDUAL', 'نوژان تک (قرارداد اشخاص حقیقی)', 'مجری پروژه', false, 0, 'بدون مالیات ارزش افزوده', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'ORGANIZATION', 'شرکت نوژان تک (قرارداد رسمی و مالیاتی)', 'مدیرعامل', true, 1000, 'مالیات بر ارزش افزوده (۱۰٪)', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("profileType") DO NOTHING;
