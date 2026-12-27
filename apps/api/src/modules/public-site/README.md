# Public Site Module

Serves published public website JSON sections and page-level settings, plus audited admin management endpoints.

## Public Endpoints (`/api/v1`)

- `GET /public/site` — returns all published sections in one payload (`null` for unpublished sections; `services` and `pricing` are generated from `catalog`).
- `GET /public/content/:key` — returns one published section: `site`, `hero`, `services`, `pricing`, `portfolio`, `templates`, `team`, `testimonials`, `faqs`, `process`, or `seo`.
- `GET /public/pages/:pageKey/settings` — returns published JSON settings for a page (`home`, `services`, `pricing`, `contact`, etc.).
- `GET /public/portfolio/:slug` and `GET /public/templates/:slug` — returns a single item from the corresponding published collection.

## Admin Endpoints (`public-content.manage`)

- `GET /admin/public-content`, `GET /admin/public-content/:key`, `PUT /admin/public-content/:key` (`{ "isPublished": true, "data": { ... } }`)
- `GET /admin/page-settings`, `GET /admin/page-settings/:pageKey`, `PUT /admin/page-settings/:pageKey` (`{ "isPublished": true, "settings": { ... } }`)
- All writes are recorded in `AuditLog`.

## Recommended Section Shapes

- `site`: `identity`, `contact`, `businessHours`, `socialLinks`, `menu`, `footerColumns`, `primaryCta`
- `hero`: `title`, `subtitle`, `stats: [{ id, label, value }]`
- `services` / `pricing`: managed via [Catalog](../catalog/README.md)
- `portfolio`: `categories`, `items` (`slug`, `title`, `categoryId`, `summary`, `challenge`, `solution`, `results`, `technologies`, `siteUrl`, `gallery`); API automatically computes `categoryCounts`
- `templates`: `items` (`slug`, `name`, `demoUrl`, `pages`, `compatibility`, `rating`, `installCount`)
- `team`: `items` (`name`, `role`, `image`, `socialLinks`)
- `testimonials`: `items` (`name`, `role`, `text`, `rating`, `image`, optional `portfolioSlug`)
- `faqs`: `categories`, `items` (`categoryId`, `question`, `answer`)
- `process`: `steps` (`order`, `title`, `description`)
- `seo`: default site/page SEO metadata

See also: [Catalog](../catalog/README.md), [CRM](../crm/README.md), [Contracts](../contracts/README.md), [Billing](../billing/README.md).
