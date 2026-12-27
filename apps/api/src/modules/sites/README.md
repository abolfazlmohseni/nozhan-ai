# Sites Module

Manages company-owned websites (`Site`) and many-to-many project links (`ProjectSite`) with database-enforced multi-company isolation.

## Isolation & Validation Rules

- Domains are normalized to lowercase ASCII via IDNA (`domainToASCII`) and validated strictly.
- `siteUrl` must use `https://` and match the registered `domainAscii`.
- `project_sites` enforces composite PostgreSQL foreign keys `(projectId, companyId) -> projects(id, companyId)` and `(siteId, companyId) -> sites(id, companyId)`, preventing cross-company site links at both the application and database layers.
- Site creation and project linking are recorded in `AuditLog`.

## Endpoints (`/api/v1`)

| Method | Path | Required Permission | Description |
| --- | --- | --- | --- |
| `GET` | `/companies/:companyId/sites` | `sites.read` | Lists active sites registered for the company |
| `POST` | `/companies/:companyId/sites` | `sites.manage` | Registers a company site (`{ "domain": "example.ir", "environment": "PRODUCTION", "siteUrl": "https://example.ir" }`) |
| `GET` | `/projects/:projectId/site-links` | `project.sites.read` | Lists sites linked to the project |
| `POST` | `/projects/:projectId/site-links` | `project.sites.manage` | Links a same-company site (`{ "siteId": "<uuid>" }`) to the project |
