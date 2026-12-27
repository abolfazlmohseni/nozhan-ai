-- Migration #31: Customer Member Ticket Department Access & Configurable Ticket Upload Limits
ALTER TABLE "company_members"
  ADD COLUMN IF NOT EXISTS "restrictTicketDepartments" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "ticket_departments"
  ADD COLUMN IF NOT EXISTS "maxAttachmentSizeBytes" BIGINT,
  ADD COLUMN IF NOT EXISTS "maxAttachmentsPerMessage" INTEGER NOT NULL DEFAULT 5;

CREATE TABLE IF NOT EXISTS "company_member_department_access" (
  "id" UUID NOT NULL,
  "companyId" UUID NOT NULL,
  "companyMemberId" UUID NOT NULL,
  "departmentId" UUID NOT NULL,
  "grantedById" UUID NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "company_member_department_access_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "company_member_department_access_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "company_member_department_access_companyMemberId_companyId_fkey" FOREIGN KEY ("companyMemberId","companyId") REFERENCES "company_members"("id","companyId") ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT "company_member_department_access_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "ticket_departments"("id") ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT "company_member_department_access_grantedById_fkey" FOREIGN KEY ("grantedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE UNIQUE INDEX IF NOT EXISTS "company_member_department_access_companyMemberId_departmentId_key" ON "company_member_department_access"("companyMemberId","departmentId");
CREATE INDEX IF NOT EXISTS "company_member_department_access_companyId_departmentId_idx" ON "company_member_department_access"("companyId","departmentId");
