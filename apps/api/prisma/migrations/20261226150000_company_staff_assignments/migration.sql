-- Migration #29: Company-level staff assignments (e.g. assigning an internal accountant to one specific company)
CREATE TABLE IF NOT EXISTS "company_staff_assignments" (
  "id" UUID NOT NULL,
  "companyId" UUID NOT NULL,
  "staffMemberId" UUID NOT NULL,
  "role" "StaffProjectRole" NOT NULL DEFAULT 'ACCOUNTANT',
  "customRoleTitle" VARCHAR(120),
  "canViewCompanyInfo" BOOLEAN NOT NULL DEFAULT true,
  "canViewAllCompanyProjects" BOOLEAN NOT NULL DEFAULT false,
  "canViewCustomerContact" BOOLEAN NOT NULL DEFAULT true,
  "canViewFinancialSummary" BOOLEAN NOT NULL DEFAULT false,
  "canViewFinancialAmounts" BOOLEAN NOT NULL DEFAULT false,
  "canManageInvoicesAndPayments" BOOLEAN NOT NULL DEFAULT false,
  "canManageContracts" BOOLEAN NOT NULL DEFAULT false,
  "canManageTasks" BOOLEAN NOT NULL DEFAULT false,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "assignedById" UUID NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "company_staff_assignments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "company_staff_assignments_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "company_staff_assignments_staffMemberId_fkey" FOREIGN KEY ("staffMemberId") REFERENCES "staff_members"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "company_staff_assignments_assignedById_fkey" FOREIGN KEY ("assignedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE UNIQUE INDEX IF NOT EXISTS "company_staff_assignments_companyId_staffMemberId_key" ON "company_staff_assignments"("companyId","staffMemberId");
CREATE INDEX IF NOT EXISTS "company_staff_assignments_staffMemberId_isActive_idx" ON "company_staff_assignments"("staffMemberId","isActive");
CREATE INDEX IF NOT EXISTS "company_staff_assignments_companyId_isActive_idx" ON "company_staff_assignments"("companyId","isActive");
