# Projects Module

Manages company-owned projects (`Project`) and project-scoped membership/roles (`ProjectMember`, `ProjectRoleAssignment`).

## Rules

- Every project belongs to exactly one company (`UNIQUE(id, companyId)`).
- A project member must also be an active member of the parent company (enforced by composite PostgreSQL foreign keys).
- Project-level permissions apply only within that project and can only be delegated by actors who hold the same permission in that project.
- Permission definitions live in `projects.permissions.ts` and are exposed via `GET /api/v1/auth/permissions` grouped by `moduleKey`, `audience`, and `scope`.

## Endpoints (`/api/v1`)

- `GET /companies/:companyId/projects` (`projects.read`)
- `POST /companies/:companyId/projects` (`projects.manage`) — Supports optional `industry` slug (used for dynamic onboarding form targeting)
- `POST /projects/:projectId/accept` (`project.acceptance.submit` or `projects.manage`) — Records official client acceptance sign-off (blocked while any revision is open; transitions `deliveryStage` to `ACCEPTED`)
- `GET /projects/:projectId/delivery`, `POST /projects/:projectId/revisions`, `POST /projects/:projectId/revisions/:revisionId/cancel` (`project.revisions.request`) — Inspect delivery stage & contractual revision quota, submit/cancel revision rounds (see `src/modules/delivery/README.md`)
- `GET /projects/:projectId/members` (`project.members.manage`)
- `PUT /projects/:projectId/members/access` (`project.members.manage`)
- `DELETE /projects/:projectId/members/:userId` (`project.members.manage`)
- `DELETE /projects/:projectId/members/:userId/roles/:roleId` (`project.members.manage`)
