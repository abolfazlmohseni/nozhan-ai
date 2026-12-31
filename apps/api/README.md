# Noujan Tech OS — Core API (`apps/api`)

> **Persian Frontend Setup & Troubleshooting Guide (RTL-safe):** [docs/operations/frontend-api-guide-fa.md](../../docs/operations/frontend-api-guide-fa.md)

NestJS 12 (ESM) + Prisma 7 + PostgreSQL backend providing authentication, multi-company / multi-project RBAC, public site content, service catalog, CRM quote requests, immutable contract snapshots with Step-Up OTP signing, Zibal installment billing, and site linking.

## Quick Start

```bash
cd apps/api
npm ci
npx prisma migrate deploy
npx prisma generate
npm run start:dev
```

- **Base URL:** `http://localhost:3000/api/v1` (configurable via `PORT`)
- **Interactive API Docs (Swagger UI):** `http://localhost:3000/api/v1/docs`
- **OpenAPI 3.1 Spec (for Postman / Frontend Codegen):** `http://localhost:3000/api/v1/openapi.json`
- **Health Check:** `http://localhost:3000/api/v1/health`

Environment variables are validated on startup in `src/config/env.validation.ts` (`DATABASE_URL`, `OTP_SECRET`, `SMS_*`, `ZIBAL_*`, optional `CORS_ORIGINS`, `TRUST_PROXY`).

---

## Global API Conventions

- **Prefix:** All API routes live under `/api/v1` (root `GET /` stays available for basic liveness greeting).
- **Authentication:** Protected endpoints require `Authorization: Bearer <accessToken>`.
- **Request Tracing:** Every response includes `X-Request-Id`. Valid client-supplied `X-Request-Id` headers are echoed back.
- **Standard Error Envelope:**
  ```json
  {
    "code": "AUTH_REQUIRED",
    "message": "AUTH_REQUIRED",
    "fieldErrors": [],
    "requestId": "9f6c..."
  }
  ```
- **UUID Validation:** Malformed UUID path parameters return `400 VALIDATION_FAILED`.
- **Monetary Values:** Stored in PostgreSQL as `BIGINT` in **IRR (Rial)**.
- **Security Headers:** `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, and `Cache-Control: no-store` on all non-public routes.
- **Iran IP Enforcement (`@RequireIranIp()`):** Sensitive legal & financial actions (contract signing & termination, Zibal/wallet/offline payments, phone number change, KYC/billing profile updates, and project acceptance) require an Iranian IP (`O(log N)` in-memory CIDR table + trusted proxy country header when `TRUST_PROXY=true`; localhost allowed in non-production). Blocked attempts return `403 IRAN_IP_REQUIRED` and are logged to `audit_logs`.

---

## Authentication & Sessions

Login uses mobile OTP (Iranian mobile format `09XXXXXXXXX` or `+989XXXXXXXXX`) with rate limiting, cooldown, attempt caps, and atomic consumption.

| Method | Path (`/api/v1`) | Access | Request / Response |
| --- | --- | --- | --- |
| `POST` | `/auth/otp/request` | Public | `{ "phone": "09123456789" }` -> `202` generic acknowledgement |
| `POST` | `/auth/otp/verify` | Public | `{ "phone": "09123456789", "code": "123456" }` -> `{ user, accessToken, tokenType, expiresAt }` |
| `GET` | `/auth/me` | Bearer | Current user, active company/project memberships, roles, effective permissions, and `activeContext` |
| `PATCH` | `/auth/me` | Bearer | Update own `fullName` or `email` (audited with old/new diff & client IP; phone cannot be edited directly) |
| `GET` / `POST` | `/auth/phone-change/{status,requests,challenge,confirm}` | Bearer | Controlled one-time customer phone change workflow (requires admin unlock, then OTP to new phone) |
| `GET` | `/auth/permissions` | Bearer | Permission catalog grouped by `moduleKey` with `audience`, `scope`, and `isDelegable` |
| `POST` | `/auth/context/switch` | Bearer | `{ "companyId": "<uuid\|null>", "projectId": "<uuid\|null>" }` (verified against active memberships) |
| `GET` | `/auth/sessions` | Bearer | Lists active sessions for the current user (`isCurrent` flag, no raw/hashed tokens) |
| `POST` | `/auth/sessions/:sessionId/revoke` | Bearer | `{ "reason": "LOST_DEVICE" }` -> revokes one of the user's own sessions |
| `POST` | `/auth/logout` | Bearer | Revokes current session -> `204` |

---

## Public Website, Catalog & CRM Endpoints

| Method | Path (`/api/v1`) | Description |
| --- | --- | --- |
| `GET` | `/public/site` | All published sections in one response (`services` and `pricing` are served from the catalog) |
| `GET` | `/public/content/:key` | Single published section: `site`, `hero`, `services`, `pricing`, `portfolio`, `templates`, `team`, `testimonials`, `faqs`, `process`, or `seo` |
| `GET` | `/public/pages/:pageKey/settings` | Published JSON settings for a page (`home`, `services`, `pricing`, `contact`, etc.) |
| `GET` | `/public/services` | Published services with their published plans |
| `GET` | `/public/services/:slug` | Single published service and its published plans |
| `GET` | `/public/services/plans/:planId/price` | Published plan price, currency, billing type, and delivery days |
| `GET` | `/public/portfolio/:slug` | Single portfolio item from the published portfolio section |
| `GET` | `/public/templates/:slug` | Single template item from the published templates section |
| `GET` | `/public/contracts/plans/:planId/template` | Currently published immutable contract template for a plan |
| `GET` | `/public/billing/plans/:planId/milestones` | Active payment milestone schedule (sums to 100%) for a published plan |
| `GET` / `POST` | `/public/services/:serviceId/builder` & `/public/services/:serviceId/custom-package/estimate` | Interactive custom package builder metadata (categories + priced capabilities with `requiresTraining`) and real-time server-side price/VAT/delivery estimator |
| `POST` / `GET` | `/custom-packages`, `/custom-packages/mine`, `/custom-packages/:packageId` | Customer self-service custom package submission and tracking (both self-built and admin-provisioned deals, with contract & invoice links) |
| `POST` | `/public/quotes` | Rate-limited (5 req/min per IP) consultation, custom quote, or fixed-plan quote request |

### Catalog Pricing & CRM Quotes

Plan prices live exclusively in the `catalog` module (`public_content` key `pricing` is derived from catalog and cannot be edited separately).

`POST /api/v1/public/quotes` accepts:
```json
{
  "name": "Ali Rezaei",
  "phone": "09123456789",
  "email": "ali@example.com",
  "requestType": "CONSULTATION",
  "configuration": { "topic": "Corporate website" }
}
```
- For a fixed published plan, pass `planId` (and `requestType: "PLAN"` or omit `requestType`) so pricing is snapshotted from `catalog`.
- For consultation or custom requests, omit `planId` and set `requestType` to `"CONSULTATION"` or `"CUSTOM"`.

---

## Customer Contracts & Zibal Payments

Requires a valid Bearer session (contract creation also requires a verified phone). Contracts can only be created for published `FIXED` plans that have both a published contract template and a valid 100% milestone schedule.

| Method | Path (`/api/v1`) | Description |
| --- | --- | --- |
| `POST` | `/contracts` | Creates an immutable contract snapshot (`contractNo`, template body, plan snapshot, schedule). Body: `{ "servicePlanId": "<uuid>", "projectId": "<uuid?>", "addendumOfId": "<uuid?>", "name": "...", "email": "..." }`. Linking `projectId` requires `project.contracts.manage`. |
| `GET` | `/contracts/:contractId` | Reads a contract (owner or project member with `project.contracts.read`). |
| `GET` | `/contracts/:contractId/pdf` | Downloads the immutable private signed PDF (verifies SHA-256 hash, payment gate, and required custom parameters; owner, `project.contracts.read`, or `contracts.manage`). |
| `PUT` | `/contracts/:contractId/parameters` | Submits/updates custom contract parameter values (e.g. `domain` collected after payment; also syncs from bound project forms). |
| `POST` | `/contracts/:contractId/sign` | Direct contract acceptance: `{ "accept": true, "name": "..." }`. |
| `POST` | `/contracts/:contractId/sign/challenge` | Issues a purpose-bound **Step-Up OTP** (`AUTH_STEP_UP`) tied to `sessionId + contractId` -> `202 { challengeId, expiresAt }`. |
| `POST` | `/contracts/:contractId/sign/confirm` | Atomically verifies Step-Up OTP, records `StepUpGrant`, signs contract, and writes `AuditLog` + `OutboxEvent`. Body: `{ "challengeId": "<uuid>", "code": "123456", "accept": true, "name": "..." }`. |
| `GET` | `/projects/:projectId/contracts` | Lists contracts linked to a project (requires `project.contracts.read`). |
| `GET` | `/projects/:projectId/billing/installments` | Lists payment installments for project contracts (requires `project.billing.read`). |
| `POST` | `/contracts/:contractId/payments/:milestoneCode/request` | Initiates Zibal payment (resumes active `PENDING` payment or requests a fresh `trackId` after `FAILED`). |
| `GET` | `/billing/zibal/callback` | Zibal redirect callback; performs server-side verification, amount/order matching, and atomic `PAID` + `AuditLog` + `OutboxEvent`. |

---

## Companies, Projects & Sites (Multi-Tenant RBAC)

Permission `audience` is `ADMIN` or `CUSTOMER`; `scope` is `SYSTEM`, `COMPANY`, or `PROJECT`. Server-side enforcement is always authoritative.

| Method | Path (`/api/v1`) | Required Permission | Description |
| --- | --- | --- | --- |
| `POST` | `/admin/companies` | `companies.manage` | Creates company and assigns initial owner (`{ "name": "...", "ownerPhone": "0912..." }`) |
| `GET` | `/companies/:companyId/members` | `company.members.read` | Lists active company members and roles |
| `PUT` | `/companies/:companyId/members/access` | `company.members.manage` | Grants/updates company access (delegation limited to caller's own delegable permissions) |
| `DELETE` | `/companies/:companyId/members/:userId` | `company.members.manage` | Deactivates company & project memberships, clears active sessions for that company, bumps `authzVersion` |
| `DELETE` | `/companies/:companyId/members/:userId/roles/:roleId` | `company.members.manage` | Revokes a non-protected company role |
| `GET` | `/companies/:companyId/projects` | `projects.read` | Lists active company projects |
| `POST` | `/companies/:companyId/projects` | `projects.manage` | Creates a project (`{ "name": "...", "code": "slug" }`) and assigns creator as project owner |
| `GET` | `/projects/:projectId/members` | `project.members.manage` | Lists active project members |
| `PUT` | `/projects/:projectId/members/access` | `project.members.manage` | Grants/updates project-scoped access |
| `DELETE` | `/projects/:projectId/members/:userId` | `project.members.manage` | Removes project member and clears `activeProjectId` in sessions |
| `DELETE` | `/projects/:projectId/members/:userId/roles/:roleId` | `project.members.manage` | Revokes a non-protected project role |
| `GET` | `/companies/:companyId/sites` | `sites.read` | Lists registered sites for the company |
| `POST` | `/companies/:companyId/sites` | `sites.manage` | Registers a normalized HTTPS site (`{ "domain": "example.ir", "environment": "PRODUCTION" }`) |
| `GET` / `PUT` | `/companies/:companyId/billing-profile` | `company.billing_profile.read` / `.manage` | Read or version-update legal/contractual identity (`INDIVIDUAL` / `ORGANIZATION`) & representative |
| `PATCH` | `/admin/companies/:companyId/billing-profile/kyc` | `companies.manage` | Approve (`VERIFIED`) or reject (`REJECTED`) company KYC profile |
| `GET` / `POST` / `PATCH` / `POST(publish)` | `/admin/forms...` & `/admin/form-submissions...` | `forms.manage` | Dynamic form builder by `customerTypes` & `industries` (guilds) + submission review |
| `GET` / `PUT` / `POST` | `/projects/:projectId/forms/applicable`, `/:formId/draft`, `/submit` | `project.forms.read` / `.submit` | Resolve matching onboarding forms, save incomplete drafts, and submit validated answers |
| `GET` | `/projects/:projectId/site-links` | `project.sites.read` | Lists sites linked to the project |
| `POST` | `/projects/:projectId/site-links` | `project.sites.manage` | Links a same-company site (`{ "siteId": "<uuid>" }`) enforced by composite PostgreSQL FK |

---

## Admin Panel Endpoints

All admin endpoints require Bearer authentication plus the corresponding `SYSTEM` permission (`SYSTEM_ADMIN` holds all active `ADMIN` system permissions).

| Method | Path (`/api/v1`) | Required Permission | Description |
| --- | --- | --- | --- |
| `GET` / `PUT` | `/admin/public-content` & `/:key` | `public-content.manage` | List, read, and save public JSON sections (audited) |
| `GET` / `PUT` | `/admin/page-settings` & `/:pageKey` | `public-content.manage` | List, read, and save page-level JSON settings (audited) |
| `GET` / `POST` / `PATCH` / `DELETE` | `/admin/services`, `/:serviceId/{categories,capabilities,plans}` | `catalog.manage` | Manage services, optional plan categories, priced service capabilities (`requiresTraining` flag), and plans with inline `categoryId`, `capabilityIds`, and 100% payment `milestones` |
| `GET` / `POST` / `PATCH` | `/admin/custom-packages`, `/:packageId/{configure,finalize}` | `catalog.manage` | Review customer custom packages or provision custom/contact-us deals end-to-end (auto-create customer account + company + project + capabilities + payment milestones + contract + official invoice) |
| `GET` / `PATCH` | `/admin/quote-requests` & `/:id/status` | `quote-requests.manage` | Filter/paginate leads and update statuses (`NEW`, `CONTACTED`, `IN_PROGRESS`, `QUOTED`, `ACCEPTED`, `REJECTED`, `CLOSED`) |
| `GET` / `POST` / `PATCH` / `POST(publish)` | `/admin/contracts/plans/:planId/templates...` | `contracts.manage` | Manage draft/published immutable contract template versions |
| `GET` / `PUT` | `/admin/contracts/settings`, `/:profileType`, `/public/contracts/tax-preview` | `contracts.manage` / Public | Configure INDIVIDUAL & ORGANIZATION seller legal identity, uploaded signature/stamp/logo image assets, and VAT rates |
| `GET` / `PUT` | `/admin/contracts/locales`, `/admin/contracts/locales/:locale` | `contracts.manage` | Configure multi-language executive PDF layout per locale (`fa`, `en`, etc.): uploaded `.ttf`/`.otf` fonts, mm margins, contract/invoice numbering prefixes, and page numbering |
| `GET` / `POST` / `PATCH` / `DELETE` | `/admin/contracts/parameters` & `/:parameterId` | `contracts.manage` | Define dynamic custom contract parameters (e.g. `domain`), collection timing (`BEFORE_SIGN` / `AFTER_PAYMENT`), and PDF download gates |
| `GET` / `POST(terminate)` | `/admin/contracts`, `/:contractId`, `/:contractId/terminate` | `contracts.manage` | List/filter customer contracts and record audited termination (`TERMINATED`) |
| `GET` / `PUT` | `/admin/billing/plans/:planId/milestones` | `billing.manage` | Read or replace payment milestones (must total 100%) |
| `GET` | `/admin/billing/gateways` | `billing.manage` | Read public gateway configuration (secrets never returned) |
| `POST` / `GET` | `/admin/billing/invoices`, `/invoices/:invoiceId`, `/invoices/:invoiceId/pdf`, `/admin/billing/invoices/:invoiceId/{issue,record-payment,void,refunds}` | `billing.manage` / `company.billing.read` | Official invoices with seller & buyer snapshots (for frontend rendering), cached non-blocking server PDF download (`X-Content-Hash`), manual payments, void, and refunds |
| `GET` / `POST` | `/companies/:companyId/{invoices,wallet,wallet/payments,subscriptions}` | `company.billing.read` / `company.wallet.pay` | Company invoices, append-only ledger wallet balance, wallet invoice payment (`FOR UPDATE`), and subscriptions |
| `POST` / `GET` | `/admin/billing/companies/:companyId/wallet/topups`, `/admin/billing/projects/:projectId/{expenses,profitability}` | `billing.manage` | Wallet top-ups, categorized direct project expenses, and cash/receivables/profitability report |
| `POST` | `/admin/billing/subscriptions`, `/:subscriptionId/{renew,suspend,unsuspend}` | `billing.manage` | Flexible recurring subscriptions (`WEEKLY`, `MONTHLY`, `BI_MONTHLY`, `QUARTERLY`, `SEMI_ANNUAL`, `ANNUAL`, `CUSTOM_DAYS`, `CUSTOM_MONTHS`), idempotent renewal invoicing, and exempt-aware suspension |
| `GET` / `POST` | `/admin/projects/:projectId/budget-proposals`, `/admin/budget-proposals/:proposalId/{mark-paid,complete}`, `/projects/:projectId/budget-proposals`, `/:proposalId/{approve,reject}` | `billing.manage` / `project.billing.read` | Extra-budget proposals outside contract/subscription (e.g. SEO reportage, backlinks, ad campaigns) with customer approval (`@RequireIranIp()`), automatic separate invoice issuance, execution report + published URLs, and push notifications |
| `GET` / `POST` / `PATCH` / `DELETE` | `/admin/storage/backends`, `/routing-rules/:category`, `/assets` | `storage.manage` | Configure Local/S3/HTTP/FTP/SFTP storage backends, category routing (`SINGLE` / `MULTI_SELECTED` / `ALL_ACTIVE`), deduplication, and legal-safe compression |
| `POST` / `GET` | `/storage/assets/upload`, `/storage/assets/upload-limits`, `/storage/assets/:assetId/download`, `/public/media/:assetId` | `company.assets.upload` / `.read` or Public | Multipart upload with configurable per-category max size (`maxFileSizeBytes`), magic-byte checks, duplicate image/video rejection, smart compression, and replica-failover download |
| `GET` / `POST` / `PATCH` / `DELETE` | `/admin/billing/payment-methods`, `/admin/billing/offline-payments/:requestId/review` | `billing.manage` | Configurable payment methods (`CARD_TO_CARD`, `BANK_TRANSFER`, `ONLINE_GATEWAY`, `WALLET`, `CHEQUE`) per `INDIVIDUAL`/`ORGANIZATION` & offline receipt review |
| `GET` / `POST` / `PUT` / `PATCH` | `/admin/academy/{capabilities,plans/:planId/capabilities,projects/:projectId/capabilities,tutorials,missing-videos}` | `academy.manage` | Standard plan & custom project capabilities, training video linking, and missing-video alert dashboard |
| `GET` / `POST` / `PUT` | `/projects/:projectId/delivery`, `/projects/:projectId/{revisions,client-requests}`, `/admin/delivery/settings`, `/admin/projects/:projectId/delivery/*`, `/admin/project-revisions/:revisionId/*` | `project.revisions.request` / `projects.delivery.manage` | Delivery stages (`ONBOARDING` -> `IN_PROGRESS` <-> `WAITING_FOR_CLIENT` -> `DELIVERED_FOR_REVIEW` <-> `REVISION_REQUESTED` -> `ACCEPTED`), contractual revision quotas, client info requests with timer pause + SMS reminders, and configurable internal staff deadline buffer |
| `POST` / `GET` / `PUT` | `/projects/:projectId/accept`, `/projects/:projectId/academy/{access-status,tutorials,tutorials/:tutorialId/video}` | `project.acceptance.submit` / `project.academy.read` | Client project acceptance sign-off & settlement-gated capability-matched tutorials + protected video streaming |
| `GET` / `PUT` / `POST` | `/admin/audit/{logs,stats,retention-policy,archives,maintenance/archive-and-prune,phone-change-requests}` | `audit.read` / `audit.manage` | Filterable system-wide activity logs (with IP/time/diff), gzip cold archiving to prevent DB bloat, and one-time customer phone change unlock |
| `GET` / `PUT` | `/admin/access/staff/:userId` | `admin.roles.manage` | Inspect or replace system permissions of an active staff member |
| `GET` / `POST` / `PATCH` / `DELETE` | `/admin/roles`, `/admin/roles/:roleId/assign(/:staffMemberId)`, `/companies/:companyId/roles`, `/companies/:companyId/roles/:roleId/assign` | `admin.roles.manage` / `company.members.manage` | Create, edit, delete, and assign reusable custom roles with dynamic permission checklists for both Admin staff and Customer companies |
| `GET` / `PUT` / `POST` / `DELETE` | `/admin/staff`, `/admin/companies/:companyId/staff`, `/admin/projects/:projectId/{staff,tasks}`, `/admin/tasks/:taskId/review`, `/staff/{companies/:companyId/workspace,projects/:projectId/workspace,tasks/mine,tasks/:taskId/start,tasks/:taskId/submit}`, `/projects/:projectId/client-tasks/*` | `admin.roles.manage` / `companies.manage` / `projects.delivery.manage` / Staff / `project.read` | Staff onboarding, company-scoped & project-scoped staff assignments with granular financial visibility (Tech vs Sales vs Accountant), sequential single-active-task lock, hidden queued task details, client revision priority lock, and client-visible task approval |
| `GET` / `POST` / `DELETE` | `/notifications/push/{vapid-public-key,subscribe,unsubscribe}`, `/notifications/{mine,:id/read,read-all}`, `/admin/notifications/send` | Public / Bearer / `admin.roles.manage` | In-app notification bell feed + Web Push (VAPID) / FCM / APNS device subscription management |
| `GET` / `POST` / `PUT` | `/admin/sms/{senders,senders/sync,patterns,patterns/sync,events/registry,events/bindings,logs}`, `/admin/jobs/{status,:jobKey/run}` | `admin.roles.manage` | SMS admin management (senders, patterns, event bindings, logs) and background Cron scheduler (`client-reminders`, `subscription-overdue`, `audit-archive`) |
| `GET` / `POST` / `PUT` / `PATCH` | `/support/departments`, `/companies/:companyId/support/departments`, `/companies/:companyId/members/:userId/ticket-departments`, `/admin/support/departments*`, `/projects/:projectId/support/{quota,recharge}`, `/companies/:companyId/tickets`, `/tickets/:ticketId/*`, `/admin/tickets/:ticketId/{claim,transfer,messages}` | Company member / Staff / `admin.roles.manage` | Department-based support ticketing with customer member department access, anti-IDOR configurable ticket attachment size limits, exclusive claim lock, transfer privacy revocation, plan support duration & monthly ticket quotas + paid recharge packs, full audit logging, and client IP tracking |
| `GET` / `POST` / `PATCH` / `DELETE` | `/public/{article-categories,articles,articles/:slug}`, `/admin/{article-categories,articles,articles/:id/publish}` | Public / `public-content.manage` | CMS blog & articles with categories, tags, reading time, view counter, and SEO metadata |
| `GET` / `POST` / `PUT` / `PATCH` / `DELETE` | `/public/comments/{settings/:targetType,:targetType/:targetId,:id/react,:id/report}`, `/comments/:id`, `/admin/comments/{settings,stats,bulk-moderate,:id/moderate,:id/reply,:id/pin}` | Public / Bearer / `public-content.manage` | Standalone polymorphic multi-level comments module (`ARTICLE`, `SERVICE`, `PORTFOLIO`, `TUTORIAL`, `CUSTOM`) with per-target approval/anti-spam settings, star ratings, reactions, reporting, pinning, official replies, and push notifications |

---

## SMS Integration Status

Internal SMS provider services (`IPPanel` and `Mock`) are wired for OTP and event delivery (`AUTH_LOGIN`, `AUTH_STEP_UP`, etc.). HTTP management controllers under `src/modules/sms/` are not yet registered in `SmsModule`.

## Verification Commands

```bash
npx prisma migrate deploy
npx prisma generate
npm run lint
npm test
npm run test:e2e
npm run build
```

## Module Documentation

- [Billing Module](./src/modules/billing/README.md)
- [Catalog Module](./src/modules/catalog/README.md)
- [Companies Module](./src/modules/companies/README.md)
- [Contracts Module](./src/modules/contracts/README.md)
- [CRM Module](./src/modules/crm/README.md)
- [Projects Module](./src/modules/projects/README.md)
- [Public Site Module](./src/modules/public-site/README.md)
- [Sites Module](./src/modules/sites/README.md)
- [Dynamic Forms Module](./src/modules/forms/README.md)
- [Storage & Media Upload Module](./src/modules/storage/README.md)
- [Academy & Entitlement-Based Training Module](./src/modules/academy/README.md)
- [Project Delivery & Contractual Revisions Module](./src/modules/delivery/README.md)
- [Audit Log Engine & Controlled Phone Change Module](./src/modules/audit/README.md)
