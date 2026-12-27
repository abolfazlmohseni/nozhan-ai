CREATE TABLE "page_settings" (
    "id" UUID NOT NULL,
    "pageKey" VARCHAR(150) NOT NULL,
    "settings" JSONB NOT NULL DEFAULT '{}',
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "publishedAt" TIMESTAMPTZ(3),
    CONSTRAINT "page_settings_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "page_settings_pageKey_not_empty_check" CHECK (btrim("pageKey") <> '')
);

CREATE UNIQUE INDEX "page_settings_pageKey_key" ON "page_settings"("pageKey");
