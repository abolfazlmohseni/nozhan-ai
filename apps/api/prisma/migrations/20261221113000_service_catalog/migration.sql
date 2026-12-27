CREATE TYPE "ServicePlanBillingType" AS ENUM ('FIXED', 'FROM', 'CUSTOM');

CREATE TABLE "services" (
    "id" UUID NOT NULL,
    "slug" VARCHAR(150) NOT NULL,
    "title" VARCHAR(150) NOT NULL,
    "summary" VARCHAR(500) NOT NULL,
    "description" TEXT NOT NULL,
    "icon" VARCHAR(100),
    "imageUrl" VARCHAR(2048),
    "features" JSONB NOT NULL DEFAULT '[]',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isFeatured" BOOLEAN NOT NULL DEFAULT false,
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "deletedAt" TIMESTAMPTZ(3),
    CONSTRAINT "services_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "services_slug_not_empty_check" CHECK (btrim("slug") <> ''),
    CONSTRAINT "services_title_not_empty_check" CHECK (btrim("title") <> '')
);

CREATE UNIQUE INDEX "services_slug_key" ON "services"("slug");
CREATE INDEX "services_isPublished_deletedAt_sortOrder_idx" ON "services"("isPublished", "deletedAt", "sortOrder");

CREATE TABLE "service_plans" (
    "id" UUID NOT NULL,
    "serviceId" UUID NOT NULL,
    "slug" VARCHAR(150) NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "description" VARCHAR(500),
    "billingType" "ServicePlanBillingType" NOT NULL DEFAULT 'FIXED',
    "price" INTEGER,
    "currency" VARCHAR(10) NOT NULL DEFAULT 'IRR',
    "deliveryDays" INTEGER,
    "revisions" INTEGER,
    "features" JSONB NOT NULL DEFAULT '[]',
    "isFeatured" BOOLEAN NOT NULL DEFAULT false,
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "deletedAt" TIMESTAMPTZ(3),
    CONSTRAINT "service_plans_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "service_plans_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "services"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT "service_plans_slug_not_empty_check" CHECK (btrim("slug") <> ''),
    CONSTRAINT "service_plans_name_not_empty_check" CHECK (btrim("name") <> ''),
    CONSTRAINT "service_plans_amounts_check" CHECK ("price" IS NULL OR "price" >= 0),
    CONSTRAINT "service_plans_metrics_check" CHECK (("deliveryDays" IS NULL OR "deliveryDays" >= 0) AND ("revisions" IS NULL OR "revisions" >= 0))
);

CREATE UNIQUE INDEX "service_plans_serviceId_slug_key" ON "service_plans"("serviceId", "slug");
CREATE INDEX "service_plans_serviceId_isPublished_deletedAt_sortOrder_idx" ON "service_plans"("serviceId", "isPublished", "deletedAt", "sortOrder");
