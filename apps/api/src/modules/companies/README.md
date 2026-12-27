# Companies Module

Manages multi-company memberships (`CompanyMember`), company-scoped role delegation, and versioned contractual/legal billing & KYC profiles (`CompanyBillingProfile`).

## Access & Isolation Rules

- A single `User` identity can belong to multiple companies independently.
- Staff with `companies.manage` can create a company via `POST /api/v1/admin/companies` (with optional `customerType: INDIVIDUAL | ORGANIZATION` and `industry` slug) and assign its initial owner (an unverified user record is created if the phone does not exist yet).
- Company members with `company.members.manage` can invite/grant access by phone (`PUT /api/v1/companies/:companyId/members/access`), strictly bounded to active, delegable permissions they hold themselves.
- Protected owner roles cannot be revoked or removed directly without transferring ownership first.
- Removing a company member (`DELETE /api/v1/companies/:companyId/members/:userId`) deactivates their company and project memberships in that company, increments `authzVersion`, clears `activeCompanyId`/`activeProjectId` on active sessions targeting that company, and writes an `AuditLog` without affecting memberships in other companies.
- Company-level permissions (`projects.read`, `company.contracts.read`, `company.contracts.manage`, `company.billing.read`, `company.billing.pay`, `company.wallet.pay`, `company.billing_profile.read`, `company.billing_profile.manage`, `company.forms.read`, `company.forms.submit`, `company.assets.read`, `company.assets.upload`, `company.academy.read`, `sites.read`, `sites.manage`) apply across all projects in that company; use project-scoped permissions to restrict access to a single project.

## Legal / Billing Profile & KYC Endpoints (`/api/v1`)

- `GET /companies/:companyId/billing-profile` (`company.billing_profile.read` or `companies.manage`) — Reads current and historical legal/billing profile versions.
- `PUT /companies/:companyId/billing-profile` (`company.billing_profile.manage` or `companies.manage`) — Creates a new immutable version (`INDIVIDUAL` with validated 10-digit Iranian national ID checksum, or `ORGANIZATION` with 11-digit company national ID, registration number, economic code, and legal representative) and resets KYC to `PENDING`. Automatically snapshotted onto new contracts and official invoices.
- `PATCH /admin/companies/:companyId/billing-profile/kyc` (`companies.manage`) — Reviews KYC status (`VERIFIED` or `REJECTED`) with audit trail.
