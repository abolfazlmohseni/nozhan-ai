# Billing Module

Manages service plan payment milestones, customer installment records, Zibal gateway integration, official invoices, append-only company wallets/ledgers, refunds, project expenses/profitability, and recurring service subscriptions.

## Endpoints (`/api/v1`)

### Payment Milestones & Zibal Installments

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/public/billing/plans/:planId/milestones` | Public | Returns active payment milestones for a published plan |
| `GET` | `/admin/billing/plans/:planId/milestones` | `billing.manage` | Lists payment milestones for a plan |
| `PUT` | `/admin/billing/plans/:planId/milestones` | `billing.manage` | Replaces payment schedule (percentages must total exactly `100`) |
| `GET` | `/admin/billing/gateways` | `billing.manage` | Returns configured gateway status without exposing secrets |
| `POST` | `/contracts/:contractId/payments/:milestoneCode/request` | Contract owner | Starts or resumes a Zibal installment payment (only for `SIGNED` contracts; retries after `FAILED` request a fresh `trackId`) |
| `GET` | `/billing/zibal/callback` | Public (Zibal redirect) | Verifies transaction directly with Zibal, checks amount and `orderId`, and atomically marks `PAID` + writes `AuditLog` + `OutboxEvent` |
| `GET` | `/projects/:projectId/billing/installments` | `project.billing.read` | Lists installments for contracts linked to the project |

### Official Invoices

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/admin/billing/invoices` | `billing.manage` | Creates an invoice (`DRAFT` or `ISSUED`), computes exact `BigInt` totals + basis-point VAT, and snapshots the company's current `CompanyBillingProfile` |
| `GET` | `/admin/billing/invoices` | `billing.manage` | Paginated invoice listing with `companyId`, `projectId`, and `status` filters |
| `POST` | `/admin/billing/invoices/:invoiceId/issue` | `billing.manage` | Issues a `DRAFT` invoice, refreshes billing profile snapshot, and emits `invoice.issued` outbox event |
| `POST` | `/admin/billing/invoices/:invoiceId/record-payment` | `billing.manage` | Records an idempotent offline/manual payment with optional receipt reference and tax registry ID |
| `POST` | `/admin/billing/invoices/:invoiceId/void` | `billing.manage` | Voids an unpaid invoice (blocks voiding paid/partial invoices; invoices are never physically deleted) |
| `POST` | `/admin/billing/invoices/:invoiceId/refunds` | `billing.manage` | Books a compensating `CREDIT` refund to the company wallet ledger and adjusts invoice paid balance |
| `GET` | `/companies/:companyId/invoices` | `company.billing.read` or `billing.manage` | Lists issued/settled/voided invoices for a company |
| `GET` | `/invoices/:invoiceId` | Company/Project billing read or `billing.manage` | Reads invoice details, line items, and linked ledger entries |

### Wallet, Append-Only Ledger, Expenses & Profitability

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/companies/:companyId/wallet` | `company.billing.read` or `billing.manage` | Rebuilds company wallet balance from `SUM(CREDIT) - SUM(DEBIT)` over `ledger_entries` |
| `POST` | `/companies/:companyId/wallet/payments` | `company.wallet.pay` or `billing.manage` | Pays an invoice from wallet using a PostgreSQL `FOR UPDATE` row lock and unique `idempotencyKey` |
| `POST` | `/admin/billing/companies/:companyId/wallet/topups` | `billing.manage` | Credits a company wallet via an append-only `CREDIT` ledger entry |
| `POST` | `/admin/billing/projects/:projectId/expenses` | `billing.manage` | Records a direct project expense (`STAFF`, `HOSTING`, `TEMPLATE`, `LICENSE`, `COMMISSION`, `OTHER`) |
| `GET` | `/admin/billing/projects/:projectId/profitability` | `billing.manage` | Computes project profitability separating `cashFlow`, `receivables`, `expenses.byCategory`, and `realizedNetProfit` |

### Recurring Subscriptions & Renewals

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/admin/billing/subscriptions` | `billing.manage` | Creates a recurring subscription (`MONTHLY`, `QUARTERLY`, `SEMI_ANNUAL`, `ANNUAL`) with `graceDays` and `autoSuspendExempt` |
| `POST` | `/admin/billing/subscriptions/:subscriptionId/renew` | `billing.manage` | Generates one unique renewal invoice per `(subscriptionId, billingPeriodKey)` idempotently |
| `POST` | `/admin/billing/subscriptions/:subscriptionId/suspend` | `billing.manage` | Controlled suspension enforcing `autoSuspendExempt` and overdue invoice checks without deleting sites/hosting |
| `POST` | `/admin/billing/subscriptions/:subscriptionId/unsuspend` | `billing.manage` | Idempotently restores a suspended subscription to `ACTIVE` |
| `GET` | `/companies/:companyId/subscriptions` | `company.billing.read` or `billing.manage` | Lists recurring subscriptions for a company |

### Configurable Payment Methods & Offline Receipts

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` / `POST` / `PATCH` / `DELETE` | `/admin/billing/payment-methods` & `/:methodId` | `billing.manage` | Configure payment methods (`ONLINE_GATEWAY`, `CARD_TO_CARD`, `BANK_TRANSFER`, `WALLET`, `CHEQUE`) with `INDIVIDUAL`/`ORGANIZATION` restrictions, min/max amount bounds, and card/IBAN instructions |
| `GET` | `/companies/:companyId/billing/payment-methods` | `company.billing.read` / `.pay` | Lists payment methods allowed for this company's legal customer type (`INDIVIDUAL` vs `ORGANIZATION`) and optional amount |
| `GET` / `POST` | `/companies/:companyId/billing/offline-payments` | `company.billing.pay` | Submits an idempotent card-to-card, bank transfer, or cheque receipt (`FINANCIAL_RECEIPT` asset) for an invoice or contract installment |
| `GET` / `POST` | `/admin/billing/offline-payments` & `/:requestId/review` | `billing.manage` | Lists and approves/rejects offline payments; approval atomically marks the linked invoice or contract installment paid |

## Notes

- Gateway settings are read from `ZIBAL_MERCHANT`, `ZIBAL_CALLBACK_URL`, and `ZIBAL_TIMEOUT_MS`.
- All monetary amounts are stored as `BIGINT` in **IRR (Rial)** and serialized safely for JSON responses (`refNumber` is serialized as `string | null`).
- Ledger entries are append-only (`CREDIT` / `DEBIT`); corrections and refunds are booked as compensating entries rather than mutating historical records.
