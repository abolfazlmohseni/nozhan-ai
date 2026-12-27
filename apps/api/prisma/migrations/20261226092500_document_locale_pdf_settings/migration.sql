-- Multi-Language Document PDF Settings (Fonts, Margins, RTL/LTR, Numbering Prefixes, Page Numbers, Tables)

CREATE TYPE "TextDirection" AS ENUM ('RTL', 'LTR');

ALTER TABLE "service_plan_contract_versions"
  ADD COLUMN "locale" VARCHAR(16) NOT NULL DEFAULT 'fa';

ALTER TABLE "customer_contracts"
  ADD COLUMN "locale" VARCHAR(16) NOT NULL DEFAULT 'fa';

CREATE TABLE "document_locale_configs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "locale" VARCHAR(16) NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "direction" "TextDirection" NOT NULL DEFAULT 'RTL',
  "isDefault" BOOLEAN NOT NULL DEFAULT false,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "regularFontAssetId" UUID,
  "boldFontAssetId" UUID,
  "fontSizePt" INTEGER NOT NULL DEFAULT 11 CHECK ("fontSizePt" >= 8 AND "fontSizePt" <= 20),
  "headingFontSizePt" INTEGER NOT NULL DEFAULT 15 CHECK ("headingFontSizePt" >= 10 AND "headingFontSizePt" <= 30),
  "lineHeight" DOUBLE PRECISION NOT NULL DEFAULT 1.6 CHECK ("lineHeight" >= 1.0 AND "lineHeight" <= 2.5),
  "pageSize" VARCHAR(20) NOT NULL DEFAULT 'A4',
  "marginTopMm" INTEGER NOT NULL DEFAULT 20 CHECK ("marginTopMm" >= 5 AND "marginTopMm" <= 60),
  "marginRightMm" INTEGER NOT NULL DEFAULT 18 CHECK ("marginRightMm" >= 5 AND "marginRightMm" <= 60),
  "marginBottomMm" INTEGER NOT NULL DEFAULT 22 CHECK ("marginBottomMm" >= 5 AND "marginBottomMm" <= 60),
  "marginLeftMm" INTEGER NOT NULL DEFAULT 18 CHECK ("marginLeftMm" >= 5 AND "marginLeftMm" <= 60),
  "contractNoPrefix" VARCHAR(20) NOT NULL DEFAULT 'CNT',
  "invoiceNoPrefix" VARCHAR(20) NOT NULL DEFAULT 'INV',
  "numberSeparator" VARCHAR(5) NOT NULL DEFAULT '-',
  "includeDateInNumber" BOOLEAN NOT NULL DEFAULT true,
  "showPageNumbers" BOOLEAN NOT NULL DEFAULT true,
  "pageNumberFormat" VARCHAR(80) NOT NULL DEFAULT 'صفحه {page} از {total}',
  "showHeader" BOOLEAN NOT NULL DEFAULT true,
  "showFooter" BOOLEAN NOT NULL DEFAULT true,
  "showFeaturesTable" BOOLEAN NOT NULL DEFAULT true,
  "showPaymentScheduleTable" BOOLEAN NOT NULL DEFAULT true,
  "showSignatureStampBox" BOOLEAN NOT NULL DEFAULT true,
  "primaryColorHex" VARCHAR(12) NOT NULL DEFAULT '#0F172A',
  "accentColorHex" VARCHAR(12) NOT NULL DEFAULT '#0D9488',
  "labels" JSONB NOT NULL DEFAULT '{}',
  "updatedById" UUID,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "document_locale_configs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "document_locale_configs_regularFontAssetId_fkey" FOREIGN KEY ("regularFontAssetId") REFERENCES "media_assets"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "document_locale_configs_boldFontAssetId_fkey" FOREIGN KEY ("boldFontAssetId") REFERENCES "media_assets"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "document_locale_configs_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);

CREATE UNIQUE INDEX "document_locale_configs_locale_key" ON "document_locale_configs"("locale");
CREATE INDEX "document_locale_configs_isActive_isDefault_idx" ON "document_locale_configs"("isActive", "isDefault");

-- Seed default Persian (fa, RTL) and English (en, LTR) document PDF presets
INSERT INTO "document_locale_configs" (
  "id", "locale", "name", "direction", "isDefault", "isActive",
  "contractNoPrefix", "invoiceNoPrefix", "pageNumberFormat", "labels", "createdAt", "updatedAt"
)
VALUES
  (
    gen_random_uuid(), 'fa', 'فارسی (ایران)', 'RTL', true, true,
    'CNT', 'INV', 'صفحه {page} از {total}',
    '{"documentTitle":"قرارداد رسمی خدمات طراحی و توسعه","contractNo":"شماره قرارداد","date":"تاریخ امضا","sellerHeading":"طرف اول (مجری / فروشنده)","buyerHeading":"طرف دوم (کارفرما / خریدار)","featuresHeading":"جدول امکانات و تعهدات فنی پلن","paymentHeading":"جدول زمان‌بندی و اقساط پرداخت","financialHeading":"خلاصه مالی و مالیات","clausesHeading":"مفاد و شرایط قرارداد","signaturesHeading":"امضا و مهر طرفین","subtotal":"مبلغ پایه","tax":"مالیات بر ارزش افزوده","total":"مبلغ کل نهایی"}'::jsonb,
    CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
  ),
  (
    gen_random_uuid(), 'en', 'English (International)', 'LTR', false, true,
    'CNT-EN', 'INV-EN', 'Page {page} of {total}',
    '{"documentTitle":"Official Service & Development Agreement","contractNo":"Contract No","date":"Signed Date","sellerHeading":"First Party (Service Provider)","buyerHeading":"Second Party (Client)","featuresHeading":"Included Features & Scope","paymentHeading":"Payment Milestones Schedule","financialHeading":"Financial & Tax Summary","clausesHeading":"Terms & Conditions","signaturesHeading":"Signatures & Official Stamp","subtotal":"Subtotal","tax":"VAT / Tax","total":"Grand Total"}'::jsonb,
    CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
  )
ON CONFLICT ("locale") DO NOTHING;
