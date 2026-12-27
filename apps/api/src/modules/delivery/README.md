# Project Delivery & Contractual Revisions Module

Manages project delivery stages (`ProjectDeliveryStage`) and contractual revision rounds (`ProjectRevisionRequest`) driven by the `revisions` count snapshotted in signed contracts (`planSnapshot.revisions`).

## Project Delivery Stages

`ONBOARDING` -> `IN_PROGRESS` <-> `WAITING_FOR_CLIENT` (timer paused) -> `DELIVERED_FOR_REVIEW` <-> (`REVISION_REQUESTED` -> `REVISION_IN_PROGRESS` -> `DELIVERED_FOR_REVIEW`) -> `ACCEPTED`

## Internal Staff Deadline Buffer (`DeliverySettings`)

- Configurable via `GET/PUT /admin/delivery/settings` (`FIXED_BUFFER_DAYS`, e.g. `10` days so a `30`-day client project shows `20` days to staff, or `PERCENTAGE`, e.g. `67%`).
- Customers see `clientDeliveryDays` / `clientDueAt` (`GET /projects/:projectId/delivery`), while staff executors see `internalDeliveryDays` / `internalDueAt` (`GET /admin/projects/:projectId/delivery/staff-schedule`).

## Client Information Requests, Timer Pause & Pattern SMS Reminders

- Creating a request (`POST /admin/projects/:projectId/client-requests`) with `pausesDeliveryTimer: true` pauses the project clock (`WAITING_FOR_CLIENT`) and optionally enables pattern-based SMS reminders (`smsEventKey`, default `PROJECT_CLIENT_INFO_REMINDER`, with `smsReminderIntervalHours` & `smsMaxReminders`).
- Resolving/cancelling the request automatically resumes the clock, adds the paused duration to `totalPausedSeconds`, and shifts both `clientDueAt` and `internalDueAt` forward accordingly.
- `POST /admin/projects/:projectId/client-requests/:clientRequestId/remind` dispatches a pattern SMS through `SmsService.sendEvent`.

## Contractual Revision Quota Rules

- **Total Free Allowance:** Sum of `planSnapshot.revisions` across all `SIGNED` contracts linked to the project (including addenda) plus `additionalRevisionsGranted` (for custom projects or goodwill).
- **Single Open Round:** PostgreSQL partial unique index + row-level `FOR UPDATE` lock guarantees at most one open revision request per project at a time.
- **After Quota Is Exhausted:** Submitting a revision returns `409 REVISION_QUOTA_EXHAUSTED` unless `acceptExtraCharge: true` is passed, which opens a billable extra revision (`PENDING_QUOTE` -> admin issues invoice `AWAITING_PAYMENT` -> starts only after invoice is `PAID`).
- **Quota Preservation:** Rejected or cancelled unstarted revision requests do not consume free quota, and any unpaid extra-revision invoice is automatically voided.
- **Client Acceptance Gate:** `POST /projects/:projectId/accept` is blocked while any revision request is open, and transitions `deliveryStage` to `ACCEPTED`.

## Endpoints (`/api/v1`)

- **Customer:** `GET /projects/:projectId/delivery`, `POST /projects/:projectId/revisions`, `POST /projects/:projectId/revisions/:revisionId/cancel`
- **Admin (`projects.delivery.manage`):** `POST /admin/projects/:projectId/delivery/start`, `POST /admin/projects/:projectId/delivery/submit-for-review`, `PUT /admin/projects/:projectId/revisions/allowance`, `GET /admin/project-revisions`, `POST /admin/project-revisions/:revisionId/{quote,start,deliver,reject}`
