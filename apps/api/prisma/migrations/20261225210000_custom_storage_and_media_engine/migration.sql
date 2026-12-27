-- Custom Multi-Backend Media & Storage Engine (Deduplication, Smart Legal-Safe Compression, Multi-Destination Routing)

CREATE TYPE "StorageDriverType" AS ENUM ('LOCAL_SERVER', 'S3_COMPATIBLE', 'DOWNLOAD_HOST_HTTP', 'DOWNLOAD_HOST_FTP', 'DOWNLOAD_HOST_SFTP');
CREATE TYPE "AssetCategory" AS ENUM (
  'KYC_IDENTITY',
  'CONTRACT_DOCUMENT',
  'FINANCIAL_RECEIPT',
  'ARTICLE_MEDIA',
  'PUBLIC_SITE_MEDIA',
  'TRAINING_MEDIA',
  'PROJECT_ONBOARDING',
  'TICKET_ATTACHMENT',
  'SOFTWARE_ARTIFACT',
  'GENERAL'
);
CREATE TYPE "StorageReplicationMode" AS ENUM ('SINGLE', 'MULTI_SELECTED', 'ALL_ACTIVE');
CREATE TYPE "MediaOptimizationMode" AS ENUM ('NONE', 'LOSSLESS', 'HIGH_QUALITY');
CREATE TYPE "AssetVisibility" AS ENUM ('PRIVATE', 'PUBLIC');
CREATE TYPE "MediaKind" AS ENUM ('IMAGE', 'VIDEO', 'DOCUMENT', 'AUDIO', 'ARCHIVE', 'OTHER');
CREATE TYPE "MediaReplicaStatus" AS ENUM ('SYNCED', 'FAILED', 'DELETED');

CREATE TABLE "storage_backends" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "code" VARCHAR(80) NOT NULL,
  "name" VARCHAR(150) NOT NULL,
  "driverType" "StorageDriverType" NOT NULL,
  "isEnabled" BOOLEAN NOT NULL DEFAULT true,
  "isDefault" BOOLEAN NOT NULL DEFAULT false,
  "priority" INTEGER NOT NULL DEFAULT 100 CHECK ("priority" >= 0 AND "priority" <= 10000),
  "config" JSONB NOT NULL DEFAULT '{}',
  "encryptedCredentials" TEXT,
  "lastHealthStatus" VARCHAR(30),
  "lastHealthCheckedAt" TIMESTAMPTZ(3),
  "lastHealthError" VARCHAR(500),
  "createdById" UUID,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  "deletedAt" TIMESTAMPTZ(3),
  CONSTRAINT "storage_backends_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "storage_backends_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);

CREATE UNIQUE INDEX "storage_backends_code_key" ON "storage_backends"("code");
CREATE INDEX "storage_backends_isEnabled_deletedAt_priority_idx" ON "storage_backends"("isEnabled", "deletedAt", "priority");

CREATE TABLE "storage_routing_rules" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "category" "AssetCategory" NOT NULL,
  "label" VARCHAR(150) NOT NULL,
  "replicationMode" "StorageReplicationMode" NOT NULL DEFAULT 'SINGLE',
  "primaryBackendId" UUID,
  "targetBackendIds" JSONB NOT NULL DEFAULT '[]',
  "visibility" "AssetVisibility" NOT NULL DEFAULT 'PRIVATE',
  "optimizationMode" "MediaOptimizationMode" NOT NULL DEFAULT 'HIGH_QUALITY',
  "legalImmutable" BOOLEAN NOT NULL DEFAULT false,
  "rejectDuplicateImages" BOOLEAN NOT NULL DEFAULT true,
  "rejectDuplicateVideos" BOOLEAN NOT NULL DEFAULT true,
  "rejectDuplicateDocuments" BOOLEAN NOT NULL DEFAULT false,
  "maxFileSizeBytes" BIGINT NOT NULL DEFAULT 52428800 CHECK ("maxFileSizeBytes" > 0),
  "allowedMimeTypes" JSONB NOT NULL DEFAULT '[]',
  "updatedById" UUID,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "storage_routing_rules_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "storage_routing_rules_primaryBackendId_fkey" FOREIGN KEY ("primaryBackendId") REFERENCES "storage_backends"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "storage_routing_rules_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);

CREATE UNIQUE INDEX "storage_routing_rules_category_key" ON "storage_routing_rules"("category");

CREATE TABLE "media_assets" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "storageKey" VARCHAR(255) NOT NULL,
  "category" "AssetCategory" NOT NULL,
  "visibility" "AssetVisibility" NOT NULL DEFAULT 'PRIVATE',
  "mediaKind" "MediaKind" NOT NULL,
  "originalFileName" VARCHAR(255) NOT NULL,
  "detectedMimeType" VARCHAR(120) NOT NULL,
  "originalMimeType" VARCHAR(120) NOT NULL,
  "originalSizeBytes" BIGINT NOT NULL CHECK ("originalSizeBytes" > 0),
  "storedSizeBytes" BIGINT NOT NULL CHECK ("storedSizeBytes" > 0),
  "savedBytes" BIGINT NOT NULL DEFAULT 0,
  "originalSha256" CHAR(64) NOT NULL,
  "storedSha256" CHAR(64) NOT NULL,
  "optimizationMode" "MediaOptimizationMode" NOT NULL DEFAULT 'NONE',
  "optimizationApplied" BOOLEAN NOT NULL DEFAULT false,
  "optimizationSummary" JSONB,
  "width" INTEGER,
  "height" INTEGER,
  "companyId" UUID,
  "projectId" UUID,
  "uploadedById" UUID NOT NULL,
  "legalHold" BOOLEAN NOT NULL DEFAULT false,
  "retentionUntil" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  "deletedAt" TIMESTAMPTZ(3),
  CONSTRAINT "media_assets_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "media_assets_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "media_assets_projectId_companyId_fkey" FOREIGN KEY ("projectId", "companyId") REFERENCES "projects"("id", "companyId") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "media_assets_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);

CREATE UNIQUE INDEX "media_assets_storageKey_key" ON "media_assets"("storageKey");
CREATE INDEX "media_assets_originalSha256_mediaKind_deletedAt_idx" ON "media_assets"("originalSha256", "mediaKind", "deletedAt");
CREATE INDEX "media_assets_storedSha256_mediaKind_deletedAt_idx" ON "media_assets"("storedSha256", "mediaKind", "deletedAt");
CREATE INDEX "media_assets_category_deletedAt_createdAt_idx" ON "media_assets"("category", "deletedAt", "createdAt");
CREATE INDEX "media_assets_companyId_category_deletedAt_createdAt_idx" ON "media_assets"("companyId", "category", "deletedAt", "createdAt");
CREATE INDEX "media_assets_projectId_companyId_idx" ON "media_assets"("projectId", "companyId");

CREATE TABLE "media_asset_replicas" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "assetId" UUID NOT NULL,
  "backendId" UUID NOT NULL,
  "remoteKey" VARCHAR(300) NOT NULL,
  "publicUrl" VARCHAR(2048),
  "status" "MediaReplicaStatus" NOT NULL DEFAULT 'SYNCED',
  "sizeBytes" BIGINT NOT NULL CHECK ("sizeBytes" > 0),
  "checksumSha256" CHAR(64) NOT NULL,
  "errorMessage" VARCHAR(500),
  "syncedAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "media_asset_replicas_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "media_asset_replicas_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "media_assets"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "media_asset_replicas_backendId_fkey" FOREIGN KEY ("backendId") REFERENCES "storage_backends"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);

CREATE UNIQUE INDEX "media_asset_replicas_assetId_backendId_key" ON "media_asset_replicas"("assetId", "backendId");
CREATE INDEX "media_asset_replicas_backendId_status_idx" ON "media_asset_replicas"("backendId", "status");

-- Seed storage permissions
INSERT INTO "permissions" ("id", "name", "code", "description", "scope", "audience", "moduleKey", "isSensitive", "isDelegable", "createdAt", "updatedAt")
VALUES
  (gen_random_uuid(), 'Manage storage backends and routing', 'storage.manage', 'Add, configure, test, and delete storage backends (local, cloud S3, download hosts) and category routing rules.', 'SYSTEM', 'ADMIN', 'storage', true, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Upload admin media assets', 'storage.upload', 'Upload media files for articles, public site, training, and internal operations.', 'SYSTEM', 'ADMIN', 'storage', false, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Upload company media assets', 'company.assets.upload', 'Upload files for authorized company KYC, onboarding, and project documents.', 'COMPANY', 'CUSTOMER', 'storage', false, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Read company media assets', 'company.assets.read', 'View and download authorized company media assets.', 'COMPANY', 'CUSTOMER', 'storage', false, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("code") DO NOTHING;

INSERT INTO "role_permissions" ("roleId", "permissionId", "scope")
SELECT r."id", p."id", r."scope"
FROM "roles" r
JOIN "permissions" p ON (p."code" IN ('company.assets.upload', 'company.assets.read') AND p."scope" = 'COMPANY' AND r."scope" = 'COMPANY' AND r."code" = 'company-owner')
WHERE r."isActive" = true AND r."deletedAt" IS NULL AND p."isActive" = true AND p."deletedAt" IS NULL
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
