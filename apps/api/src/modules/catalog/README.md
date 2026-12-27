# Catalog Module

Owns the normalized catalog of services (`Service`), optional service categories (`ServiceCategory`), priced service capabilities (`FeatureCapability`), plans (`ServicePlan`), and custom packages (`CustomPackage`), serving public website queries, interactive custom package estimation, and admin CRUD / deal provisioning.

## Key Capabilities & Rules

1. **Optional Service Categories (`ServiceCategory`):**
   - A service may group plans into categories (e.g. Web Design -> Corporate Website -> Plan A), OR have no categories at all (e.g. Instagram Management -> Base Page Management Plan with `categoryId: null`).
2. **Service-Scoped Priced Capabilities (`FeatureCapability`):**
   - Every service owns a full catalog of capabilities with `unitPrice` (IRR `BIGINT`), `deliveryDaysImpact`, `isSelectableInCustomBuilder`, `isRequiredInCustomBuilder`, and **`requiresTraining`**.
   - Set `requiresTraining: false` for perks that do not need tutorial videos (such as Free Domain or 6-Month Support) so they never trigger Admin Missing-Video Alerts.
3. **Plans with Inline Capabilities & Payment Milestones:**
   - Creating or updating a plan (`POST/PATCH /admin/services/:serviceId/plans`) accepts optional `categoryId`, `capabilityIds`, and `milestones` (payment phases whose percentages must sum to exactly `100%`) atomically.
4. **Interactive Custom Package Builder:**
   - Customers inspect selectable capabilities (`GET /public/services/:serviceId/builder`), calculate live server-side prices + VAT + delivery days (`POST /public/services/:serviceId/custom-package/estimate`), and submit custom packages (`POST /custom-packages`).
   - Admins configure pricing, discounts, and 100% payment milestones (`PATCH /admin/custom-packages/:packageId/configure`) and finalize into a contract + installments + optional official invoice (`POST /admin/custom-packages/:packageId/finalize`).
5. **Admin-Assisted Custom / Contact-Us Deal Provisioning (`POST /admin/custom-packages`):**
   - For custom plans requiring consultation, admins can auto-create a customer account by phone (plus Company & Project), assign standard/custom capabilities, define 100% payment milestones, generate a `CustomerContract` + installments, and issue an official `Invoice` in a single atomic call. The customer logs in with OTP, views the package (`GET /custom-packages/mine`), signs the contract, and pays.

## Endpoints (`/api/v1`)

- **Public:**
  - `GET /public/services`, `GET /public/services/:slug`, `GET /public/services/plans/:planId/price`
  - `GET /public/services/:serviceId/builder`, `POST /public/services/:serviceId/custom-package/estimate`
- **Customer (Bearer):**
  - `POST /custom-packages`, `GET /custom-packages/mine`, `GET /custom-packages/:packageId`
- **Admin (`catalog.manage`):**
  - `GET/POST/PATCH/DELETE /admin/services...`
  - `GET/POST/PATCH/DELETE /admin/services/:serviceId/categories...`
  - `GET/POST/PATCH/DELETE /admin/services/:serviceId/capabilities...`
  - `POST/PATCH/DELETE /admin/services/:serviceId/plans...`
  - `GET/POST /admin/custom-packages`, `PATCH /admin/custom-packages/:packageId/configure`, `POST /admin/custom-packages/:packageId/finalize`
