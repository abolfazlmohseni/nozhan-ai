# Contracts Module

Manages versioned contract templates (`ServicePlanContractVersion`) and immutable customer contract snapshots (`CustomerContract`).

## Lifecycle & Immutability

- Draft template versions can be edited; publishing computes a SHA-256 `contentHash` and locks the version permanently.
- Authenticated users with a verified phone can create a contract for a published `FIXED` plan, optionally linked to a project (`project.contracts.manage`) or referencing a signed parent contract as an addendum (`addendumOfId`).
- Each contract stores an immutable `contractNo`, rendered `bodySnapshot`, `planSnapshot`, `totalAmount` (`BIGINT` Rial), and `paymentSchedule`. Later edits to plans or templates never affect existing contracts.
- Contract signing supports both direct acceptance and purpose-bound **Step-Up OTP** (`AUTH_STEP_UP` bound to `sessionId + contractId`), writing `StepUpGrant`, `AuditLog`, and `OutboxEvent('contract.signed')` atomically, and generating a write-once private **PDF artifact** (`pdfStorageKey`, SHA-256 `pdfHash`).
- Admin staff with `contracts.manage` can list/filter all contracts and record contract **termination (`TERMINATED`)** with a required reason while preserving all historical snapshots and PDF hashes.

- **Contract Seller & Tax Settings (`ContractSettingsProfile`):** Supports separate `INDIVIDUAL` (non-tax) and `ORGANIZATION` (official tax invoice + VAT, default `1000` bps = 10%) seller profiles with legal identity, signatory info, and uploaded `MediaAsset` images for digital signature (`signatureAssetId`), company stamp (`stampAssetId`), and letterhead logo (`logoAssetId`). When creating a contract (`requiresOfficialTaxInvoice` or `ORGANIZATION` customer), VAT is calculated in exact `BigInt` Rial, added to `totalAmount` and `paymentSchedule`, and the seller identity + asset SHA-256 hashes are snapshotted onto the contract and its signed PDF.

- **Dynamic Custom Contract Parameters (`ContractCustomParameter`) & Conditional PDF Download Gate:** Admins can add custom `{{key}}` parameters from the UI (`TEXT`, `DOMAIN`, `URL`, `NUMBER`, `DATE`, `SELECT`) with `BEFORE_SIGN` or `AFTER_PAYMENT` collection stages (default seeded: `domain` collected `AFTER_PAYMENT` with `blocksPdfDownload: true`). When `requirePaymentForPdfDownload: true` is enabled in `ContractSettingsProfile`, `GET /contracts/:contractId/pdf` enforces payment first (`409 CONTRACT_PDF_REQUIRES_PAYMENT`) and then verifies all blocking parameters are submitted via `PUT /contracts/:contractId/parameters` (`409 CONTRACT_PDF_BLOCKED_MISSING_PARAMETERS`).

- **Multi-Language PDF Engine (`DocumentLocaleConfig` + `PDFKit`):** Configure unlimited languages (`fa`, `en`, `ar`, etc.) via `GET/PUT/DELETE /admin/contracts/locales/:locale` with uploaded custom `.ttf`/`.otf` Regular & Bold fonts, RTL/LTR direction with Persian/Arabic ligature shaping, page size (`A4`/`A5`/`LETTER`), exact margins in `mm`, contract/invoice numbering prefixes (`contractNoPrefix`, `invoiceNoPrefix`), branded header with seller logo, bordered features & payment schedule tables, embedded signature & stamp box, and automatic `Page X of Y` (`صفحه ۱ از ۳`) page numbers on every page.

## Endpoints (`/api/v1`)

- **Public:** `GET /public/contracts/plans/:planId/template`, `GET /public/contracts/tax-preview`
- **Admin (`contracts.manage`):** `GET/PUT /admin/contracts/settings` & `/:profileType`, `GET/PUT/DELETE /admin/contracts/locales` & `/:locale`, `GET/POST/PATCH/DELETE /admin/contracts/parameters`, `GET/POST /admin/contracts/plans/:planId/templates`, `PATCH .../:versionId`, `POST .../:versionId/publish`, `GET /admin/contracts`, `GET /admin/contracts/:contractId`, `POST /admin/contracts/:contractId/terminate`
- **Customer (Bearer):** `POST /contracts`, `GET /contracts/:contractId`, `PUT /contracts/:contractId/parameters`, `GET /contracts/:contractId/pdf`, `POST /contracts/:contractId/sign`, `POST /contracts/:contractId/sign/challenge`, `POST /contracts/:contractId/sign/confirm`, `GET /projects/:projectId/contracts` (`project.contracts.read`)
