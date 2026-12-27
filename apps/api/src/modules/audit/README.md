# Audit Log Engine & Controlled Phone Change Module

Provides system-wide activity logging (with timestamp, IP, User-Agent, old/new diffs, and secret redaction), filterable log exploration, gzipped cold archiving to prevent PostgreSQL bloat, and a company-controlled one-time customer phone number change workflow.

## Capabilities

1. **Automatic Global HTTP Mutation Logging (`AuditHttpInterceptor`):**
   - Captures every `POST`, `PUT`, `PATCH`, and `DELETE` request across the entire API with `actorId`, `sessionId`, `requestId`, `ipAddress`, `userAgent`, HTTP status, duration, and sanitized request payload (passwords, OTPs, tokens, and credentials are always `[REDACTED]`).
   - Combined with domain-level `AuditLog` entries (e.g. `PATCH /api/v1/auth/me` logs exact `oldValues` & `newValues` when a user changes their name/email, along with their IP and timestamp).
2. **Preventing Database Bloat (`AuditRetentionPolicy` + `AuditLogArchive`):**
   - Configurable hot DB retention (`hotRetentionDays`, default `90` days) and extended retention for critical legal/financial/security events (`criticalRetentionDays`, default `365` days).
   - `POST /admin/audit/maintenance/archive-and-prune` (supports `dryRun: true`) batches aged logs, compresses them into SHA-256-verified `.ndjson.gz` cold archives (~90–95% smaller), and deletes only the archived IDs from hot PostgreSQL `audit_logs`.
3. **Controlled One-Time Customer Phone Number Change (`PhoneChangeRequest`):**
   - Direct phone edits via `PATCH /auth/me` are strictly blocked (`403 PHONE_CHANGE_REQUIRES_APPROVED_REQUEST`).
   - Customer submits a request (`POST /auth/phone-change/requests`) -> Company reviews and unlocks a **one-time** time-limited window (`POST /admin/audit/phone-change-requests/:requestId/review` with `APPROVE_UNLOCK`) -> Customer verifies the new phone via SMS OTP (`POST /auth/phone-change/challenge` + `POST /auth/phone-change/confirm`) -> Request is atomically marked `COMPLETED` (cannot be reused), other sessions are revoked, and `user.phone.changed` is logged with old/new numbers and IP.

## Endpoints (`/api/v1`)

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `PATCH` | `/auth/me` | Bearer | Update `firstName`, `lastName`, `email` with old/new diff + IP audit log (blocks `phone`) |
| `GET` / `POST` | `/auth/phone-change/{status,requests,challenge,confirm}` | Bearer | Request company unlock and perform one-time OTP-verified phone change |
| `GET` | `/admin/audit/logs` | `audit.read` | Search & filter logs by `actorId`, `action`, `resourceType`, `resourceId`, `ipAddress`, `status`, `from`, `to`, `q` |
| `GET` | `/admin/audit/stats` | `audit.read` | Live DB row counts, oldest/newest timestamps, eligible prune counts, and archive size metrics |
| `GET` / `PUT` | `/admin/audit/retention-policy` | `audit.read` / `audit.manage` | Configure hot/critical retention days, batch size, and archive-before-purge |
| `GET` | `/admin/audit/archives` & `/:archiveId/download` | `audit.read` | List and download SHA-256-verified `.ndjson.gz` cold log archives |
| `POST` | `/admin/audit/maintenance/archive-and-prune` | `audit.manage` | Archive old logs to gzip and prune hot DB (supports `dryRun: true`) |
| `GET` / `POST` | `/admin/audit/phone-change-requests` & `/:requestId/review` | `audit.manage` | Review and unlock one-time customer phone changes |
