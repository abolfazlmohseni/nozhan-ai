# Academy & Entitlement-Based Training Module

Maps structured feature capabilities (`FeatureCapability`) to both standard service plans (`ServicePlanCapability`) and custom/dedicated projects (`ProjectCapability`), enforces strict training unlock gates, and alerts admins whenever any plan or custom project capability is missing a published training video.

## Access & Unlock Rules

1. **Standard Plans, Service Capabilities & Custom Projects:**
   - Capabilities can be scoped to a `Service` (`serviceId`), carry custom-builder pricing (`unitPrice`, `deliveryDaysImpact`, `isSelectableInCustomBuilder`, `isRequiredInCustomBuilder`), and declare `requiresTraining` (default `true`).
   - Non-training perks (such as Free Domain or 6-Month Support) set `requiresTraining: false` and are automatically excluded from missing-video alerts.
   - Standard plans bind to normalized `FeatureCapability` records; custom projects can attach existing capabilities or define new `CUSTOM` capabilities inline (`POST /admin/academy/projects/:projectId/capabilities`).
2. **Admin Missing-Video Alert Dashboard (`GET /admin/academy/missing-videos`):**
   - Automatically detects every capability with `requiresTraining: true` used on any active plan or project (including custom project features) that does not have a **published** tutorial with an attached video (`videoAssetId` in `TRAINING_MEDIA` or `externalVideoUrl`).
   - Flags `CRITICAL` alerts for active projects and `WARNING` alerts for catalog plans with exact action codes (`RECORD_UPLOAD_AND_CREATE_TUTORIAL`, `RECORD_UPLOAD_AND_ATTACH_VIDEO`, `PUBLISH_TUTORIAL`).
3. **Strict Customer Unlock Gate (Client Acceptance + Full Settlement):**
   - A customer can ONLY view tutorials or stream training videos for a project after:
     1. Official client acceptance sign-off has been submitted (`POST /projects/:projectId/accept`), **AND**
     2. All project contract installments and project invoices are 100% settled (`PAID`, zero remaining balance).
   - Once unlocked, the customer only sees published tutorials matching the project's active capabilities (`ANY` / `ALL` match mode).

## Endpoints (`/api/v1`)

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` / `POST` / `PATCH` | `/admin/academy/capabilities` & `/:capabilityId` | `academy.manage` | List, create, or update feature capabilities (`serviceId`, `requiresTraining`, `unitPrice`, `deliveryDaysImpact`, builder flags) |
| `GET` / `PUT` | `/admin/academy/plans/:planId/capabilities` | `academy.manage` | View or replace capabilities bound to a service plan |
| `GET` / `POST` | `/admin/academy/projects/:projectId/capabilities` | `academy.manage` | View or grant standard/custom capabilities on a project (returns immediate missing-video warnings) |
| `POST` | `/admin/academy/projects/:projectId/capabilities/sync-plan` | `academy.manage` | Sync capabilities from signed project contract plans onto the project |
| `GET` / `POST` / `PATCH` | `/admin/academy/tutorials` & `/:tutorialId` | `academy.manage` | Create, link to `TRAINING_MEDIA` video assets, map capabilities, and publish tutorials |
| `GET` | `/admin/academy/missing-videos` | `academy.manage` | Admin dashboard alerts listing every plan/project capability lacking a published training video |
| `POST` | `/projects/:projectId/accept` | `project.acceptance.submit` / `projects.manage` | Submit official client acceptance sign-off for a project |
| `GET` | `/projects/:projectId/academy/access-status` | `project.academy.read` / `company.academy.read` | Check lock status (`clientAccepted`, `isSettled`, remaining amounts, lock reasons) |
| `GET` | `/projects/:projectId/academy/tutorials` | `project.academy.read` / `company.academy.read` | List unlocked capability-matched tutorials with user progress |
| `PUT` | `/projects/:projectId/academy/tutorials/:tutorialId/progress` | `project.academy.read` / `company.academy.read` | Record user learning progress (`0..100`) |
| `GET` | `/projects/:projectId/academy/tutorials/:tutorialId/video` | `project.academy.read` / `company.academy.read` | Stream verified private training video after enforcing acceptance, settlement, and capability gates |
