# CRM Module

Handles incoming public consultation, custom quote, and fixed-plan quote requests (`PublicQuoteRequest`) along with staff triage and status auditing.

## Rules

- CRM never owns or recalculates plan prices independently. When `planId` is supplied (`requestType: "PLAN"`), pricing is snapshotted from the `catalog` module (`BIGINT` Rial).
- Consultation and custom quote requests omit `planId` and set `requestType` to `CONSULTATION` or `CUSTOM`.
- `POST /api/v1/public/quotes` is protected with an IP sliding-window rate limit (5 requests/minute).
- Supported statuses: `NEW`, `CONTACTED`, `IN_PROGRESS`, `QUOTED`, `ACCEPTED`, `REJECTED`, `CLOSED`. Every status change is recorded in `AuditLog`.

## Endpoints (`/api/v1`)

- **Public:** `POST /public/quotes`
- **Admin (`quote-requests.manage`):** `GET /admin/quote-requests`, `GET /admin/quote-requests/:id`, `PATCH /admin/quote-requests/:id/status`
