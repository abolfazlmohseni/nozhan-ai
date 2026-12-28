-- Migration: Polymorphic Multi-Level Comments Module (Articles, Services, Portfolio, Tutorials, Custom)

CREATE TYPE "CommentTargetType" AS ENUM ('ARTICLE', 'SERVICE', 'PORTFOLIO', 'TUTORIAL', 'CUSTOM');
CREATE TYPE "CommentStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'SPAM', 'HIDDEN');
CREATE TYPE "CommentReactionType" AS ENUM ('LIKE', 'DISLIKE');

CREATE TABLE "comment_settings" (
  "id" UUID NOT NULL,
  "scopeKey" VARCHAR(40) NOT NULL,
  "commentsEnabled" BOOLEAN NOT NULL DEFAULT true,
  "requireApproval" BOOLEAN NOT NULL DEFAULT true,
  "autoApproveVerifiedUsers" BOOLEAN NOT NULL DEFAULT false,
  "allowGuestComments" BOOLEAN NOT NULL DEFAULT true,
  "allowRatings" BOOLEAN NOT NULL DEFAULT true,
  "maxNestingDepth" INTEGER NOT NULL DEFAULT 5,
  "maxBodyLength" INTEGER NOT NULL DEFAULT 2000,
  "maxLinksAllowed" INTEGER NOT NULL DEFAULT 2,
  "editWindowMinutes" INTEGER NOT NULL DEFAULT 15,
  "blockedWords" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "updatedById" UUID,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "comment_settings_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "comment_settings_scopeKey_key" UNIQUE ("scopeKey"),
  CONSTRAINT "comment_settings_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);

CREATE TABLE "comments" (
  "id" UUID NOT NULL,
  "targetType" "CommentTargetType" NOT NULL,
  "targetId" VARCHAR(160) NOT NULL,
  "parentId" UUID,
  "rootId" UUID,
  "depth" INTEGER NOT NULL DEFAULT 0,
  "authorUserId" UUID,
  "guestName" VARCHAR(120),
  "guestEmail" VARCHAR(254),
  "body" TEXT NOT NULL,
  "rating" INTEGER,
  "status" "CommentStatus" NOT NULL DEFAULT 'PENDING',
  "isPinned" BOOLEAN NOT NULL DEFAULT false,
  "isOfficialReply" BOOLEAN NOT NULL DEFAULT false,
  "likesCount" INTEGER NOT NULL DEFAULT 0,
  "dislikesCount" INTEGER NOT NULL DEFAULT 0,
  "reportsCount" INTEGER NOT NULL DEFAULT 0,
  "authorIp" VARCHAR(64),
  "userAgent" VARCHAR(512),
  "moderatedById" UUID,
  "moderatedAt" TIMESTAMPTZ(3),
  "moderationNote" VARCHAR(500),
  "editedAt" TIMESTAMPTZ(3),
  "deletedAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "comments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "comments_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "comments"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "comments_authorUserId_fkey" FOREIGN KEY ("authorUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "comments_moderatedById_fkey" FOREIGN KEY ("moderatedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);

CREATE INDEX "comments_targetType_targetId_status_deletedAt_isPinned_createdAt_idx"
  ON "comments"("targetType", "targetId", "status", "deletedAt", "isPinned", "createdAt");
CREATE INDEX "comments_rootId_status_deletedAt_createdAt_idx"
  ON "comments"("rootId", "status", "deletedAt", "createdAt");
CREATE INDEX "comments_parentId_idx" ON "comments"("parentId");
CREATE INDEX "comments_status_reportsCount_createdAt_idx"
  ON "comments"("status", "reportsCount", "createdAt");
CREATE INDEX "comments_authorUserId_createdAt_idx"
  ON "comments"("authorUserId", "createdAt");

CREATE TABLE "comment_reactions" (
  "id" UUID NOT NULL,
  "commentId" UUID NOT NULL,
  "userId" UUID,
  "voterKey" VARCHAR(128) NOT NULL,
  "type" "CommentReactionType" NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "comment_reactions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "comment_reactions_commentId_voterKey_key" UNIQUE ("commentId", "voterKey"),
  CONSTRAINT "comment_reactions_commentId_fkey" FOREIGN KEY ("commentId") REFERENCES "comments"("id") ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT "comment_reactions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE RESTRICT
);

CREATE INDEX "comment_reactions_commentId_type_idx" ON "comment_reactions"("commentId", "type");

CREATE TABLE "comment_reports" (
  "id" UUID NOT NULL,
  "commentId" UUID NOT NULL,
  "reporterUserId" UUID,
  "reporterKey" VARCHAR(128) NOT NULL,
  "reason" VARCHAR(500) NOT NULL,
  "reporterIp" VARCHAR(64),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "comment_reports_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "comment_reports_commentId_reporterKey_key" UNIQUE ("commentId", "reporterKey"),
  CONSTRAINT "comment_reports_commentId_fkey" FOREIGN KEY ("commentId") REFERENCES "comments"("id") ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT "comment_reports_reporterUserId_fkey" FOREIGN KEY ("reporterUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE RESTRICT
);

CREATE INDEX "comment_reports_commentId_createdAt_idx" ON "comment_reports"("commentId", "createdAt");
