<div dir="rtl">

# قرارداد API نسخه ۱ (`/api/v1`) و نقشه هم‌ترازی با کد فعلی

این سند قرارداد ارتباطی واحد بین `apps/api`، `apps/web`، `apps/portal`، `apps/worker` و `agents/wordpress` را بر اساس فصل ۱۱ پروپوزال (صفحات ۹۷ تا ۱۰۶) مستند و با مسیرهای پیاده‌سازی‌شده فعلی در `apps/api` تطبیق می‌دهد.

---

## ۱. استانداردهای سراسری API (الزام P0)

1. **پیشوند و مستندسازی:** تمام مسیرهای جدید و نسخه پایدار تحت پیشوند `/api/v1` با مشخصات **OpenAPI 3.1** و DTOهای تایپ‌شده ارائه می‌شوند و کلاینت تایپ‌شده در `packages/contracts` از آن تولید می‌شود.
2. **ساختار یکپارچه خطا (Error Envelope):**

</div>

<div dir="ltr">

```json
{
  "code": "VALIDATION_FAILED",
  "message": "پیام قابل فهم بدون افشای جزئیات فنی یا Stack Trace",
  "fieldErrors": [{ "field": "phone", "code": "INVALID_FORMAT" }],
  "requestId": "req_01J..."
}
```

</div>

<div dir="rtl">
3. **صفحه‌بندی و فیلتر (Lists):**
   - استفاده از **Cursor Pagination** (یا `limit` سقف‌دار تا ۱۰۰) همراه با `sort`/`filter` مبتنی بر Allowlist.
   - اعمال شرط دسترسی (`companyId` / `projectId` / `userId`) **پیش از** Pagination درون خود Query.
4. **ایمنی Mutationها:**
   - هدر `Idempotency-Key` برای عملیات مالی، ساخت قرارداد، صدور کد دسترسی، ساخت سایت و انتشار نسخه.
   - هدر `If-Match` / فیلد `version` برای کنترل هم‌زمانی (Optimistic Locking) در ویرایش پروژه و تنظیمات.
   - پاسخ `202 Accepted` همراه `jobId` برای عملیات طولانی (Provisioning، بکاپ، اسکن فایل، انتشار گروهی).
5. **هدرهای امنیتی (پیاده‌سازی‌شده در `apps/api/src/main.ts`):**
   - `X-Content-Type-Options: nosniff`، `X-Frame-Options: DENY`، `Referrer-Policy: no-referrer`
   - `Cache-Control: no-store` برای تمام مسیرهای غیرعمومی (همه مسیرها به‌جز `/public/*`)

---

## ۲. نگاشت مسیرهای فعلی `apps/api` به قرارداد هدف `/api/v1`

### ۲.۱ هویت، نشست و مجوزها (Identity & Authorization)

| عملیات | مسیر فعلی در `apps/api` | مسیر هدف `/api/v1` (پروپوزال) | وضعیت |
| --- | --- | --- | --- |
| درخواست OTP | `POST /auth/otp/request` | `POST /api/v1/auth/otp/request` | ✅ پیاده‌سازی شده (نیاز به `/api/v1` + `challenge_id`) |
| تأیید OTP | `POST /auth/otp/verify` | `POST /api/v1/auth/otp/verify` | ✅ پیاده‌سازی شده |
| پروفایل و مجوزهای مؤثر | `GET /auth/me` | `GET /api/v1/auth/me` | ✅ پیاده‌سازی شده |
| کاتالوگ مجوزها | `GET /auth/permissions` | `GET /api/v1/auth/permissions` | ✅ پیاده‌سازی شده |
| تغییر زمینه شرکت/پروژه | `POST /auth/context/switch` | `POST /api/v1/auth/context/switch` | ✅ پیاده‌سازی شده |
| خروج نشست فعلی | `POST /auth/logout` | `POST /api/v1/auth/logout` | ✅ پیاده‌سازی شده |
| ورود پرسنل (ایمیل/رمز + MFA) | — | `POST /api/v1/auth/staff/login` و `/mfa/verify` | ⬜ برنامه P0 |
| مدیریت و ابطال نشست‌ها | — | `GET /api/v1/auth/sessions` و `POST /auth/sessions/:id/revoke` | ⬜ برنامه P0 |
| مدیریت دسترسی کارمند | `GET/PUT /admin/access/staff/:userId` | `GET/PUT /api/v1/admin/access/staff/:userId` | ✅ پیاده‌سازی شده |

### ۲.۲ شرکت‌ها، عضویت‌ها و پروژه‌ها (Companies / Customers & Projects)

| عملیات | مسیر فعلی در `apps/api` | مسیر هدف `/api/v1` | وضعیت |
| --- | --- | --- | --- |
| ایجاد شرکت و مالک | `POST /admin/companies` | `POST /api/v1/admin/companies` | ✅ پیاده‌سازی شده |
| مدیریت اعضای شرکت | `GET/PUT/DELETE /companies/:companyId/members...` | `/api/v1/companies/:companyId/members...` + دعوت کوتاه‌عمر `/invitations` | 🟡 عضویت مستقیم فعال؛ دعوت یک‌بارمصرف در P0 |
| پروژه‌های شرکت | `GET/POST /companies/:companyId/projects` | `GET/POST /api/v1/companies/:companyId/projects` + `PATCH /projects/:id` | 🟡 ایجاد/فهرست فعال؛ ویرایش با Optimistic Lock در P0 |
| اعضای پروژه | `GET/PUT/DELETE /projects/:projectId/members...` | `/api/v1/projects/:projectId/members...` | ✅ پیاده‌سازی شده |
| اتصال سایت به پروژه | — | `POST /api/v1/projects/:id/site-links` | ⬜ برنامه P0/P1 |
| ارسال فرم نیازسنجی پروژه | — | `POST /api/v1/projects/:id/forms/submit` | ⬜ برنامه P1 |

### ۲.۳ سایت عمومی، کاتالوگ و CRM

| عملیات | مسیر فعلی در `apps/api` | وضعیت |
| --- | --- | --- |
| سایت عمومی، محتوا و تنظیمات صفحه | `GET /public/site`, `/public/content/:key`, `/public/pages/:pageKey/settings`, `/public/portfolio/:slug`, `/public/templates/:slug` | ✅ پیاده‌سازی شده |
| مدیریت محتوا و تنظیمات صفحه | `GET/PUT /admin/public-content...`, `/admin/page-settings...` | ✅ پیاده‌سازی شده |
| کاتالوگ خدمات و پلن‌ها | `GET /public/services...`, CRUD تحت `/admin/services...` | ✅ پیاده‌سازی شده |
| ثبت و مدیریت درخواست مشاوره/قیمت | `POST /public/quotes`, `GET/PATCH /admin/quote-requests...` | ✅ پیاده‌سازی شده (افزودن Rate Limit روی `POST /public/quotes` در P0) |

### ۲.۴ قرارداد و مالی (Contracts & Billing)

| عملیات | مسیر فعلی در `apps/api` | مسیر هدف `/api/v1` | وضعیت |
| --- | --- | --- | --- |
| قالب نسخه‌دار قرارداد | `GET/POST/PATCH/POST(publish) /admin/contracts/plans/:planId/templates...` و `GET /public/contracts/plans/:planId/template` | هم‌راستا تحت `/api/v1` | ✅ پیاده‌سازی شده |
| ایجاد، مشاهده و فهرست قرارداد مشتری | `POST/GET /contracts...`, `GET /projects/:projectId/contracts` | هم‌راستا + الحاقیه (`addendum_of`) | ✅ هسته فعال |
| امضای قرارداد | `POST /contracts/:contractId/sign` | افزودن چالش OTP هدفمند (`/sign/challenge` ← `/sign/confirm`) + PDF خصوصی | 🟡 امضای پایه فعال؛ Step-Up OTP در P0 |
| برنامه اقساط و پرداخت زیبال | `GET/PUT .../milestones`, `POST /contracts/:contractId/payments/:milestoneCode/request`, `GET /billing/zibal/callback`, `GET /projects/:projectId/billing/installments` | هم‌راستا + `Invoice`, `Ledger/Wallet`, `Refund`, `Subscription` و ریدایرکت کالبک به فرانت | 🟡 اقساط و زیبال فعال؛ فاکتور و دفتر مالی در P0/P1 |

### ۲.۵ درگاه ورود امن، زیرساخت، وردپرس و پشتیبانی (فازهای P0 پایانی تا P1)
- **درگاه ورود امن (P0 گام ۲):** `POST /api/v1/access/grants`، `/access/requests`، `/access/requests/:id/verify`، `/issue`، `POST /api/v1/access/exchange`، `POST /api/v1/access/sessions/:id/revoke`.
- **ممیزی و کنترل اضطراری (P0/P1):** `GET /api/v1/audit/events`، `POST /api/v1/audit/exports`، `POST /api/v1/security/containment`.
- **زیرساخت و کارخانه وردپرس (P1):** `/servers`, `/sites/preflight`, `/provision-jobs`, `/hosting/:id/suspend|unsuspend`.
- **وردپرس، انتشار و آکادمی (P1):** `/agents/enroll`, `/agents/:id/heartbeat`, `/releases`, `/updates/check`, `/me/sites/:id/learning`.
- **پشتیبانی و فایل (P1):** `/webhooks/messengers/:provider`, `/tickets`, `/uploads/intents`, `/uploads/:id/finalize`, `/attachments/:id/download`.

</div>
