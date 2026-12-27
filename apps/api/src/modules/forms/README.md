# Dynamic Forms Module

Provides a versioned dynamic form builder targeted by **customer type (`INDIVIDUAL` / `ORGANIZATION`)**, **industry / vertical (`ecommerce`, `education`, `corporate`, etc.)**, and optional `serviceId`, plus project onboarding submissions (`DRAFT -> SUBMITTED -> NEEDS_FIX | ACCEPTED`).

## Core Rules

- Published `FormDefinition` versions are immutable; historical `ProjectFormSubmission` rows stay pinned to the exact `formDefinitionId` used.
- Per-field conditional visibility supports `customerTypes`, `industries`, and `dependsOn` (`equals`, `not_equals`, `in`, `filled`) with circular-dependency (DAG) rejection on save.
- **Contract Parameter Binding (`contractParameterKey`):** Any scalar form field (e.g., `target_domain` mapped to `contractParameterKey: "domain"`) can be linked to a `ContractCustomParameter` from the form builder UI. Submitting the project form automatically validates/normalizes and syncs the value into all active contracts linked to the project (unlocking signed contract PDF download), and creating a contract later automatically pre-fills mapped values from already-submitted project forms.
- Password/secret field keys are rejected by the form builder (credentials belong in Secret Manager).
- `REPEATABLE_GROUP` supports repeating sections (e.g. pages, products, courses).
- Draft saves allow incomplete answers (`PUT /api/v1/projects/:projectId/forms/:formId/draft`), while submission (`POST /api/v1/projects/:projectId/forms/submit`) validates every required active field and returns structured `fieldErrors`.
- Four default published Persian onboarding templates are seeded via `prisma/seeds/forms.seed.ts`: `general-brand-onboarding`, `ecommerce-onboarding`, `education-onboarding`, and `corporate-onboarding`.

## Endpoints (`/api/v1`)

- **Admin (`forms.manage`):** `GET/POST /admin/forms`, `GET/PATCH /admin/forms/:formId`, `POST /admin/forms/:formId/publish`, `GET /admin/form-submissions`, `POST /admin/form-submissions/:submissionId/review`
- **Project (`project.forms.read` / `project.forms.submit`):** `GET /projects/:projectId/forms/applicable`, `GET /projects/:projectId/forms/submissions`, `PUT /projects/:projectId/forms/:formId/draft`, `POST /projects/:projectId/forms/submit`
