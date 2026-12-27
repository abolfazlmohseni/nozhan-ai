CREATE TABLE "public_content" (
    "id" UUID NOT NULL,
    "key" VARCHAR(100) NOT NULL,
    "payload" JSONB NOT NULL,
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "publishedAt" TIMESTAMPTZ(3),
    CONSTRAINT "public_content_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "public_content_key_key" ON "public_content"("key");

CREATE TABLE "public_quote_requests" (
    "id" UUID NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "phone" VARCHAR(20) NOT NULL,
    "email" VARCHAR(254),
    "configuration" JSONB NOT NULL,
    "subtotal" INTEGER NOT NULL,
    "discount" INTEGER NOT NULL,
    "total" INTEGER NOT NULL,
    "currency" VARCHAR(10) NOT NULL,
    "estimatedDays" INTEGER NOT NULL,
    "status" VARCHAR(30) NOT NULL DEFAULT 'NEW',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "public_quote_requests_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "public_quote_requests_amounts_check" CHECK (
      "subtotal" >= 0 AND "discount" >= 0 AND "discount" <= "subtotal"
      AND "total" = "subtotal" - "discount" AND "estimatedDays" >= 0
    )
);

CREATE INDEX "public_quote_requests_status_createdAt_idx" ON "public_quote_requests"("status", "createdAt");
CREATE INDEX "public_quote_requests_phone_createdAt_idx" ON "public_quote_requests"("phone", "createdAt");

WITH "content_permission" AS (
    INSERT INTO "permissions" (
        "id", "name", "code", "description", "scope", "isSensitive", "isDelegable", "createdAt", "updatedAt"
    ) VALUES (
        gen_random_uuid(), 'Manage public website content', 'public-content.manage',
        'Create and publish public website content and pricing.', 'SYSTEM', false, false,
        CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    )
    ON CONFLICT ("code") DO UPDATE SET "updatedAt" = "permissions"."updatedAt"
    RETURNING "id"
)
INSERT INTO "role_permissions" ("roleId", "permissionId", "scope")
SELECT "roles"."id", "content_permission"."id", 'SYSTEM'
FROM "roles", "content_permission"
WHERE "roles"."scope" = 'SYSTEM' AND "roles"."code" = 'SYSTEM_ADMIN'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
