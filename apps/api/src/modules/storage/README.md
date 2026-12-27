# Storage & Media Upload Module

Custom multi-backend upload, deduplication, legal-safe optimization, and category-based replication engine designed to be managed dynamically from the Admin GUI.

## Key Capabilities

1. **Dynamic Storage Backends (`storage_backends`):**
   - `LOCAL_SERVER`: Main application server local filesystem (path-traversal safe, outside webroot).
   - `S3_COMPATIBLE`: Cloud object storage (ArvanCloud, MinIO, Cloudflare R2, Liara, ParsPack, AWS S3).
   - `DOWNLOAD_HOST_HTTP`: Dedicated download host over HTTP/WebDAV (`NONE`, `BEARER`, `BASIC`, or custom header auth).
   - `DOWNLOAD_HOST_FTP`: Dedicated download host over FTP / FTPS.
   - `DOWNLOAD_HOST_SFTP`: Dedicated download host over SFTP / SSH (password or private key).
   - Backend credentials are encrypted at rest with **AES-256-GCM** and never returned by API responses.
2. **Category-Based Multi-Target Routing (`storage_routing_rules`):**
   - Each `AssetCategory` (`KYC_IDENTITY`, `CONTRACT_DOCUMENT`, `FINANCIAL_RECEIPT`, `ARTICLE_MEDIA`, `PUBLIC_SITE_MEDIA`, `TRAINING_MEDIA`, `PROJECT_ONBOARDING`, `TICKET_ATTACHMENT`, `SOFTWARE_ARTIFACT`, `GENERAL`) can independently route to:
     - `SINGLE`: Primary backend only.
     - `MULTI_SELECTED`: Simultaneously replicate to a selected subset of backends (e.g. Download Host + ArvanCloud S3).
     - `ALL_ACTIVE`: Simultaneously replicate to every enabled storage backend.
3. **Duplicate Image & Video Rejection:**
   - Checks cryptographic **SHA-256** of both raw incoming bytes (`originalSha256`) and optimized bytes (`storedSha256`), blocking duplicate images and videos with `409 DUPLICATE_MEDIA_FILE` (tenant-scoped for private assets, global for public assets).
4. **Legal-Safe Smart Compression:**
   - **Legal/Financial Categories (`KYC_IDENTITY`, `CONTRACT_DOCUMENT`, `FINANCIAL_RECEIPT`, `SOFTWARE_ARTIFACT`):** Locked to `legalImmutable: true` — lossy compression and `PUBLIC` visibility are strictly prohibited so legal evidence bytes remain untouched.
   - **Media Categories (`ARTICLE_MEDIA`, `PUBLIC_SITE_MEDIA`, `TRAINING_MEDIA`, `PROJECT_ONBOARDING`, `TICKET_ATTACHMENT`):** Uses `sharp` to strip EXIF/GPS metadata, cap oversized dimensions (`<= 2560px` without enlargement), and encode high-quality WebP (`quality: 84`) only when the output is strictly smaller than the original. For video, uses `ffmpeg` (`libx264 CRF 23 + faststart`) when installed on the host and safely falls back to original bytes otherwise.
5. **Security & High Availability:**
   - Magic-byte inspection validates real binary headers (rejects spoofed extensions/MIME types).
   - Downloads automatically fail over across healthy `SYNCED` replicas and verify `storedSha256` before streaming.

## Endpoints (`/api/v1`)

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` / `POST` | `/admin/storage/backends` | `storage.manage` | List or add storage backends |
| `PATCH` / `DELETE` | `/admin/storage/backends/:backendId` | `storage.manage` | Update, disable, rotate credentials, or delete backend |
| `POST` | `/admin/storage/backends/:backendId/test` | `storage.manage` | Live connectivity & latency test |
| `GET` | `/admin/storage/routing-rules` | `storage.manage` | List category routing rules |
| `PUT` | `/admin/storage/routing-rules/:category` | `storage.manage` | Update category routing, replication mode, compression, and deduplication policy |
| `GET` | `/admin/storage/assets` | `storage.manage` / `storage.upload` | List assets with compression savings summary |
| `POST` | `/admin/storage/assets/upload` | `storage.upload` / `storage.manage` | Multipart upload for admin categories |
| `POST` | `/admin/storage/assets/:assetId/sync` | `storage.manage` | Replicate existing asset to new or failed backends |
| `DELETE` | `/admin/storage/assets/:assetId` | `storage.manage` | Archive non-legal asset (optionally purge replicas) |
| `POST` | `/storage/assets/upload` | `company.assets.upload` or staff | Multipart upload for company/project/admin files |
| `GET` | `/storage/assets/:assetId/download` | Authorized user | Verified download with replica failover |
| `GET` | `/companies/:companyId/assets` | `company.assets.read` or `storage.manage` | List company assets |
| `GET` | `/public/media/:assetId` | Public | Serve `PUBLIC` assets with replica failover |
