<div dir="rtl">

# راهنمای کامل اجرای بک‌اند و اتصال فرانت‌اند (نوژان تک)

این راهنما مخصوص تیم فرانت‌اند آماده شده تا بدون هیچ خطایی بک‌اند را روی سیستم خود بالا بیاورد، بعد از هر آپدیت گیت آن را به‌روزرسانی کند و با تمام قابلیت‌های پیاده‌سازی‌شده و آدرس‌های API آشنا شود.

---

## ۱. راه‌اندازی اولیه و به‌روزرسانی بعد از هر `git pull`

اگر روی سیستم خود PostgreSQL نصب ندارید، ابتدا یک‌بار در **ریشه پروژه** دیتابیس داکر را بالا بیاورید:

</div>

<div dir="ltr">

```bash
docker compose -f infra/local/docker-compose.yml up -d
```

</div>

<div dir="rtl">

سپس هر زمان کدهای جدید روی برنچ `feature/api-authentication` پوش می‌شود، **حتماً** این دستورات را به ترتیب داخل پوشه `apps/api` اجرا کنید:

</div>

<div dir="ltr">

```bash
cd apps/api
git pull origin feature/api-authentication
# بار اول فقط یک‌بار فایل نمونه env را کپی کنید:
# macOS / Linux: cp .env.example .env
# Windows PowerShell: Copy-Item .env.example .env
npm ci
npx prisma migrate deploy
npx prisma generate
npx tsx prisma/seed.ts
npm run start:dev
```

</div>

<div dir="rtl">

> [!TIP]
> اگر قبلاً سرور را اجرا کرده‌اید و خطای نبودن فایل (مثل `Cannot find module` یا خطای فایل‌های قدیمی در `dist/`) گرفتید، یک‌بار پوشه `apps/api/dist` را پاک کنید و دوباره `npm run start:dev` بزنید.

---

## ۲. تنظیم سریع فایل `.env` از روی فایل آماده `apps/api/.env.example`

فایل `.env` واقعی به دلایل امنیتی در گیت قرار نمی‌گیرد؛ اما فایل آماده و بدون خطای **`apps/api/.env.example`** روی گیت موجود است و دقیقاً با `infra/local/docker-compose.yml` هماهنگ شده است. کافی است یک‌بار آن را کپی کنید:

</div>

<div dir="ltr">

```bash
# داخل پوشه apps/api:
# macOS / Linux:
cp .env.example .env

# Windows PowerShell:
Copy-Item .env.example .env
```

</div>

<div dir="rtl">

اگر از PostgreSQL نصب‌شده روی سیستم خودتان (به‌جای Docker) استفاده می‌کنید، فقط خط `DATABASE_URL` را داخل `.env` با نام کاربری، رمز عبور و نام دیتابیس خودتان تغییر دهید. محتوای کامل نمونه در `apps/api/.env.example`:

</div>

<div dir="ltr">

```env
NODE_ENV=development
PORT=3000

DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/noujan_tech_dev?schema=public"

# 64-character hex secret (can be generated via: node scripts/generate-secret.mjs)
OTP_SECRET="0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"
OTP_LENGTH=6
OTP_EXPIRY_SECONDS=120
OTP_MAX_ATTEMPTS=5
OTP_RESEND_SECONDS=60
SESSION_EXPIRY_SECONDS=2592000
TRUSTED_DEVICE_EXPIRY_DAYS=90
STEP_UP_EXPIRY_SECONDS=600

# In development, mock SMS works without real IPPanel credentials
SMS_ENABLED=false
SMS_PROVIDER=mock
SMS_API_KEY=""
SMS_TIMEOUT_MS=10000

# Zibal payment gateway (optional in local dev)
ZIBAL_MERCHANT="zibal"
ZIBAL_CALLBACK_URL="https://example.ir/api/v1/billing/zibal/callback"
ZIBAL_TIMEOUT_MS=10000

# Allow your local Next.js frontend origin
CORS_ORIGINS="http://localhost:3001,http://localhost:3000"
TRUST_PROXY=false
```

</div>

<div dir="rtl">

---

## ۳. آدرس‌های مهم پس از بالا آمدن سرور

</div>

<div dir="ltr">

- **API Base URL:** `http://localhost:3000/api/v1`
- **Swagger UI (Interactive Docs & Try-it-out):** `http://localhost:3000/api/v1/docs`
- **OpenAPI 3.1 JSON (Postman / Codegen):** `http://localhost:3000/api/v1/openapi.json`
- **Health & Database Check:** `http://localhost:3000/api/v1/health`

</div>

<div dir="rtl">

---

## ۴. رفع خطاهای رایج هنگام اجرا (Troubleshooting)

| خطا یا نشانه | علت دقیق | راه‌حل فوری |
| --- | --- | --- |
| خطای نبودن فایل لاگ یا `Cannot find module '.../sms/logs/...'` | برنچ قدیمی بوده یا پوشه `dist/` کش قدیمی دارد. **نکته:** سیستم لاگ جدید هیچ فایل متنی روی دیسک موقع استارت نیاز ندارد و تمام لاگ‌ها مستقیم در جدول `audit_logs` دیتابیس ذخیره می‌شوند. | `git pull origin feature/api-authentication` ⟵ حذف پوشه `apps/api/dist` ⟵ اجرای `npm ci` و `npx prisma generate` |
| خطای `Environment validation failed` | فایل `apps/api/.env` وجود ندارد یا `OTP_SECRET` دقیقاً ۶۴ کاراکتر هگز نیست. | ساخت `.env` مطابق بخش ۲ (یا تولید کلید با `node scripts/generate-secret.mjs`). |
| خطای `EADDRINUSE: address already in use :::3000` | پورت ۳۰۰۰ قبلاً توسط یک ترمینال دیگر یا فرانت اشغال شده است. | ترمینال قبلی را ببندید یا `PORT=3001` در `.env` قرار دهید. |
| خطای `P1001: Can't reach database server` | سرویس PostgreSQL روی سیستم روشن نیست. | سرویس PostgreSQL (یا `infra/local/docker-compose.yml`) را روشن کنید. |
| خطای `relation "..." does not exist` یا خطای ستون در Prisma | مایگریشن‌های جدید روی دیتابیس محلی اعمال نشده‌اند. | اجرای `npx prisma migrate deploy` و `npx prisma generate`. |
| خطای `CORS` در مرورگر فرانت | دامنه فرانت در `CORS_ORIGINS` تنظیم نشده است. | اضافه کردن آدرس فرانت (مثلاً `http://localhost:3001`) به `CORS_ORIGINS` در `.env` و ری‌استارت سرور. |

---

## ۵. نقشه سریع ماژول‌ها و جریان‌های کلیدی برای فرانت‌اند

تمام جزئیات پارامترها، بدنه درخواست و مثال‌های آماده در **Swagger UI** (`http://localhost:3000/api/v1/docs`) قرار دارد. خلاصه جریان‌ها:

1. **ورود، پروفایل و تغییر شماره یک‌مرتبه‌ای (`Identity` & `Audit`):**
   - ورود با موبایل OTP (`POST /auth/otp/request` و `POST /auth/otp/verify`) ⟵ دریافت `accessToken` برای هدر `Authorization: Bearer <token>`.
   - ویرایش نام، نام خانوادگی و ایمیل (`PATCH /auth/me`) با ثبت خودکار مقدار قبل/بعد و IP. تغییر مستقیم `phone` در این مسیر مسدود است.
   - تغییر شماره موبایل: درخواست مشتری (`POST /auth/phone-change/requests`) ⟵ باز کردن مجوز یک‌مرتبه‌ای توسط شرکت (`POST /admin/audit/phone-change-requests/:id/review`) ⟵ تایید OTP روی شماره جدید (`challenge` و `confirm`).
2. **پروفایل حقوقی / KYC و فرم‌ساز داینامیک پروژه (`Companies` & `Forms`):**
   - اطلاعات حقیقی/حقوقی مشتری (`GET/PUT /companies/:companyId/billing-profile`) و تایید KYC ادمین.
   - فرم‌ساز داینامیک بر اساس نوع مشتری و صنف (`POST /admin/forms`) با قابلیت اتصال هر فیلد (مثل دامنه) به پارامتر قرارداد از طریق `contractParameterKey`.
   - پر کردن فرم توسط مشتری (`PUT .../draft` و `POST /projects/:projectId/forms/submit`) ⟵ مقدار فیلدهای متصل‌شده (مثل دامنه) خودکار به قرارداد منتقل می‌شود.
3. **قراردادها، تنظیمات مهر/امضا، مالیات و PDF چندزبانه (`Contracts`):**
   - تنظیمات دو پروفایل فروشنده (حقیقی غیرمالیاتی / حقوقی مالیاتی با مهر و امضا): `GET/PUT /admin/contracts/settings/:profileType`.
   - تنظیمات PDF هر زبان (فونت `.ttf`/`.otf`، حاشیه میلی‌متری، پیشوند شماره قرارداد/فاکتور، جداول و شماره صفحه): `GET/PUT /admin/contracts/locales/:locale`.
   - پارامترهای سفارشی قرارداد (مثل `domain`): `GET/POST /admin/contracts/parameters` و تکمیل توسط مشتری در `PUT /contracts/:contractId/parameters`.
   - دانلود PDF امضاشده (`GET /contracts/:contractId/pdf`): در صورت فعال بودن قفل‌ها، ابتدا پرداخت و تکمیل پارامترهای قفل‌کننده (مثل دامنه) را کنترل می‌کند.
4. **هسته مالی، رندر دوطرفه فاکتور رسمی و روش‌های پرداخت (`Billing`):**
   - فاکتور رسمی، کیف پول فقط-افزودنی، استرداد، هزینه‌ها/سودآوری پروژه و اشتراک‌های دوره‌ای (`/admin/billing/invoices`, `/companies/:id/wallet`, `/admin/billing/subscriptions`).
   - **رندر دوطرفه فاکتور (هم فرانت هم بک‌اند):**
     - **رندر در فرانت:** `GET /invoices/:invoiceId` علاوه بر اقلام و خریدار (`billingProfileSnapshot`)، مشخصات قفل‌شده فروشنده (`sellerProfileSnapshot`)، تنظیمات زبان (`documentLocale`) و `pdfDownloadPath` را برمی‌گرداند تا فرانت صفحه فاکتور زیبا و قابل پرینت بسازد.
     - **دانلود PDF رسمی از سرور:** `GET /invoices/:invoiceId/pdf` فایل PDF رسمی با مهر/امضا (بدون افشای عکس خام مهر)، کش دیسک با چک‌سام SHA-256 (`X-Content-Hash`) و محافظ همزمانی (Single-Flight + محدودیت ۴ رندر همزمان برای جلوگیری از کندی سرور) برمی‌گرداند.
   - روش‌های پرداخت قابل تنظیم (درگاه، کارت‌به‌کارت، واریز به حساب، کیف پول، چک) با تفکیک اشخاص حقیقی و حقوقی: `GET /companies/:companyId/billing/payment-methods` و ثبت فیش در `POST .../offline-payments`.
5. **سیستم آپلود اختصاصی چندمقصده و محدودیت حجم قابل تنظیم (`Storage`):**
   - آپلود `multipart/form-data` در `POST /storage/assets/upload` با بررسی Magic Bytes، رد خودکار عکس/فیلم تکراری، بهینه‌سازی هوشمند (بدون تغییر فایل‌های حقوقی) و تکثیر روی سرور اصلی / هاست دانلود / فضای ابری S3 (`/admin/storage/backends` و `/admin/storage/routing-rules`).
   - **تنظیم و دریافت محدودیت حداکثر حجم آپلود:** ادمین می‌تواند برای هر دسته‌بندی فایل (از جمله `TICKET_ATTACHMENT`، `KYC_IDENTITY`، `TRAINING_MEDIA` و...) سقف حجم (`maxFileSizeBytes`) را در `PUT /admin/storage/routing-rules/:category` تغییر دهد (سقف کل سرور هم با `STORAGE_MAX_UPLOAD_MB` در `.env` قابل تنظیم است). فرانت قبل از انتخاب فایل، `GET /storage/assets/upload-limits` را صدا می‌زند تا سقف حجم مجاز هر دسته را به کاربر نمایش دهد.
6. **آکادمی و دسترسی آموزش بر اساس امکانات پلن/پروژه (`Academy`):**
   - داشبورد هشدار ویدئوهای ضبط‌نشده برای مدیر: `GET /admin/academy/missing-videos`.
   - دسترسی مشتری به آموزش‌ها (`GET /projects/:projectId/academy/tutorials`) فقط پس از **تایید تحویل پروژه (`POST /projects/:projectId/accept`)** و **تسویه ۱۰۰٪ مالی** باز می‌شود.
7. **تحویل پروژه، اصلاحیه‌های قراردادی، توقف تایمر و ددلاین مجری (`Delivery`):**
   - بررسی سهمیه اصلاحیه و ثبت اصلاحیه (`GET /projects/:projectId/delivery` و `POST .../revisions`).
   - درخواست اطلاعات از مشتری با توقف تایمر (`WAITING_FOR_CLIENT`) و پیامک یادآوری پترنی (`/admin/projects/:projectId/client-requests`).
   - تنظیم فاصله ددلاین داخلی مجری (مثلاً ۲۰ روز به جای ۳۰ روز): `GET/PUT /admin/delivery/settings` و `GET /admin/projects/:projectId/delivery/staff-schedule`.
8. **داشبورد لاگ‌های سراسری، آرشیو سرد و قفل آی‌پی ایران (`Audit` & `Security`):**
   - جستجو و فیلتر لاگ کل فعالیت‌های کاربران و ادمین‌ها: `GET /admin/audit/logs`، آمار دیتابیس: `GET /admin/audit/stats` و آرشیو فشرده `.ndjson.gz` برای سبک نگه داشتن دیتابیس: `POST /admin/audit/maintenance/archive-and-prune`.
   - **قفل آی‌پی ایران برای عملیات حساس (`IRAN_IP_REQUIRED`):** عملیات امضای قرارداد (`sign`, `sign/challenge`, `sign/confirm`)، فسخ قرارداد، شروع پرداخت زیبال، پرداخت از کیف پول، ثبت فیش بانکی، تغییر شماره موبایل، ثبت پروفایل حقوقی/KYC و تایید نهایی تحویل پروژه فقط با **آی‌پی ایران** مجاز هستند (در محیط توسعه `localhost` آزاد است). اگر کاربر با VPN اقدام کند، سرور کد `403` با `code: "IRAN_IP_REQUIRED"` برمی‌گرداند و فرانت باید پیام «لطفاً فیلترشکن خود را خاموش کنید» را نمایش دهد. (تلاش‌های مسدودشده خودکار در `audit_logs` ثبت می‌شوند.)

---

## ۶. راهنمای دقیق فرانت‌اند: خدمات، دسته‌بندی اختیاری پلن‌ها، امکانات قیمت‌گذاری‌شده، پکیج‌ساز اختصاصی و صدور اکانت/فاکتور ادمین

این بخش دقیقاً توضیح می‌دهد تیم فرانت‌اند چطور باید صفحات **مدیریت خدمات و امکانات**، **تعریف پلن با فازبندی پرداخت**، **پکیج‌ساز اختصاصی مشتری** و **پنل صدور پکیج اختصاصی برای پلن‌های سفارشی (نیازمند تماس)** را پیاده‌سازی کند.

### الف) لیست کامل امکانات هر خدمت + فیلد نیاز به آموزش (`requiresTraining`) و قیمت‌گذاری
- برای هر خدمت (`Service`) می‌توانید لیست کامل امکانات آن را در `/admin/services/:serviceId/capabilities` تعریف و مدیریت کنید.
- **قانون مهم آموزش:** هر امکان فیلد `requiresTraining` (پیش‌فرض `true`) دارد:
  - برای امکاناتی مثل «مدیریت محصولات فروشگاه» یا «پنل سئو»، مقدار `requiresTraining: true` بگذارید تا آموزش ویدئویی به آن وصل شود و اگر ویدئو نداشت در داشبورد هشدار مدیر (`GET /admin/academy/missing-videos`) نمایش داده شود.
  - برای امکاناتی مثل **«دامنه رایگان یک‌ساله»** یا **«پشتیبانی ۶ ماهه»** که آموزش ندارند، مقدار `requiresTraining: false` بگذارید تا **هیچ‌وقت** هشدار نبود ویدئو تولید نکنند.
- هر امکان فیلدهای `unitPrice` (قیمت به ریال)، `deliveryDaysImpact` (تاثیر روی مدت تحویل به روز)، `isSelectableInCustomBuilder` (قابل انتخاب بودن در پکیج‌ساز مشتری) و `isRequiredInCustomBuilder` (الزامی بودن در پکیج اختصاصی) دارد.

### ب) دسته‌بندی اختیاری پلن‌ها (`ServiceCategory`)
- در پنل ادمین هر خدمت، بخش «دسته‌بندی‌ها» (`/admin/services/:serviceId/categories`) **اختیاری** است:
  - مثال دارای دسته‌بندی: خدمت «طراحی سایت» ⟵ دسته‌های «سایت شرکتی»، «سایت فروشگاهی» ⟵ پلن A داخل دسته سایت شرکتی (`categoryId` پر است).
  - مثال بدون دسته‌بندی: خدمت «مدیریت اینستاگرام» ⟵ بدون دسته ⟵ «پلن پایه مدیریت پیج» مستقیم زیر خدمت (`categoryId: null`).
- در صفحه عمومی نمایش پلن‌ها (`GET /public/services/:slug`)، اگر آرایه `categories` خالی نبود، تب یا فیلتر دسته‌بندی نشان دهید؛ و اگر خالی بود پلن‌ها را مستقیم زیر خدمت نمایش دهید.

### ج) تعریف پلن به همراه امکانات و فازبندی پرداخت (در یک فرم واحد)
- هنگام ساخت (`POST /admin/services/:serviceId/plans`) یا ویرایش (`PATCH /admin/services/:serviceId/plans/:planId`) هر پلن، فرانت می‌تواند همه موارد زیر را در یک درخواست بفرستد:
  - `categoryId` (اختیاری یا `null`)
  - `capabilityIds`: آرایه UUID امکانات انتخاب‌شده از لیست امکانات همان خدمت
  - `milestones`: آرایه فازهای پرداخت که **جمع `percentage` آن‌ها باید دقیقاً ۱۰۰ باشد** (در غیر این صورت بک‌اند خطای `PAYMENT_MILESTONES_MUST_SUM_TO_100` می‌دهد).

</div>

<div dir="ltr">

```json
{
  "categoryId": "UUID-OF-CORPORATE-CATEGORY-OR-NULL",
  "slug": "corporate-plan-a",
  "name": "پلن A سایت شرکتی",
  "billingType": "FIXED",
  "price": 35000000,
  "deliveryDays": 30,
  "revisions": 2,
  "isPublished": true,
  "capabilityIds": ["CAP-UUID-1", "CAP-UUID-2"],
  "milestones": [
    { "code": "deposit", "title": "پیش‌پرداخت شروع پروژه", "percentage": 40, "sortOrder": 1 },
    { "code": "design", "title": "تایید طراحی", "percentage": 30, "sortOrder": 2 },
    { "code": "final", "title": "تحویل و تسویه نهایی", "percentage": 30, "sortOrder": 3 }
  ]
}
```

</div>

<div dir="rtl">

### د) جریان پکیج‌ساز اختصاصی توسط مشتری (Custom Package Builder)
1. **بارگذاری صفحه پکیج‌ساز:** فرانت `GET /public/services/:serviceId/builder` را صدا می‌زند و لیست دسته‌بندی‌ها و امکانات قابل انتخاب (همراه قیمت هر امکان و `isRequiredInCustomBuilder`) را به صورت چک‌باکس نمایش می‌دهد.
2. **محاسبه زنده قیمت:** هر بار که مشتری تیک یک قابلیت را می‌زند یا برمی‌دارد، فرانت `POST /public/services/:serviceId/custom-package/estimate` را با `capabilityIds` (و در صورت نیاز `customerType` برای پیش‌نمایش مالیات) صدا می‌زند. سرور قیمت دقیق، مالیات، جمع کل، روزهای تحویل و آیتم‌های الزامی اضافه‌شده را برمی‌گرداند.
3. **ثبت پکیج اختصاصی توسط مشتری:** پس از لاگین مشتری، دکمه «ثبت پکیج اختصاصی» `POST /custom-packages` را صدا می‌زند (وضعیت `PENDING_ADMIN_SETUP`).
4. **تنظیم فازبندی پرداخت، قرارداد و فاکتور توسط تیم ما (ادمین):**
   - ادمین لیست درخواست‌ها را در `GET /admin/custom-packages` می‌بیند.
   - با `PATCH /admin/custom-packages/:packageId/configure` می‌تواند امکانات، قیمت‌ها، تخفیف، روزهای تحویل و **فازبندی پرداخت ۱۰۰٪ (`milestones`)** را تنظیم کند.
   - با `POST /admin/custom-packages/:packageId/finalize` قرارداد، اقساط فازبندی‌شده، اتصال امکانات به پروژه و (در صورت `createInvoice: true`) فاکتور رسمی به صورت خودکار ساخته می‌شود.

### هـ) جریان پلن سفارشی / نیازمند تماس (ساخت اکانت، پکیج، قرارداد و فاکتور توسط ادمین)
وقتی مشتری برای یک پلن سفارشی تماس می‌گیرد و هنوز حتی در سامانه ثبت‌نام نکرده است، ادمین در یک فرم واحد `POST /admin/custom-packages` را صدا می‌زند:
- اگر `customerPhone` را بدهید و مشتری اکانت نداشته باشد، **بک‌اند خودکار اکانت مشتری، شرکت و پروژه را می‌سازد** (`customerAccount.created: true`).
- ادمین امکانات استاندارد (`capabilityIds` با امکان تغییر قیمت در `capabilityPriceOverrides`) و یا امکانات کاملاً جدید (`customCapabilities`)، فازبندی پرداخت (`milestones` با جمع ۱۰۰٪)، `finalizeContract: true` و `createInvoice: true` را ارسال می‌کند.
- پاسخ شامل `customerAccount`، `company`، `project`، `contract`، `invoice` و `missingVideoWarnings` (فقط برای امکاناتی که `requiresTraining: true` دارند) است.
- **تجربه مشتری پس از ثبت توسط ادمین:** مشتری فقط با همان شماره موبایل از طریق OTP وارد پنل می‌شود ⟵ در `GET /custom-packages/mine` پکیج و امکانات خود را می‌بیند ⟵ قرارداد آماده امضا را در `GET /contracts/:contractId` مشاهده و امضا می‌کند (`POST /contracts/:contractId/sign/challenge` و `/confirm`) ⟵ اقساط فازبندی‌شده یا فاکتور رسمی را پرداخت می‌کند!

---

## ۷. راهنمای فرانت‌اند: مدیریت تیم و وظایف صف‌محور (`Workforce`)، پوش نوتیفیکیشن، پنل پیامک، Cron، تیکتینگ و وبلاگ

### الف) مدیریت نقش‌های سفارشی (سمت ما و سمت مشتری) + تیم و وظایف صف‌محور (`RBAC` & `Workforce`)
0. **ساخت و ویرایش نقش‌های قابل استفاده مجدد (`Reusable Roles`):**
   - **سمت شرکت ما (ادمین):** `GET/POST/PATCH/DELETE /admin/roles` و تخصیص/لغو نقش به کارمند در `POST/DELETE /admin/roles/:roleId/assign(/:staffMemberId)`. همچنین تعریف کارمند جدید از پنل در `POST /admin/staff`.
   - **سمت مشتری (شرکت):** `GET/POST/PATCH/DELETE /companies/:companyId/roles` و تخصیص نقش به کارمند شرکت با شماره موبایل در `POST /companies/:companyId/roles/:roleId/assign` (همچنین دسترسی تک‌پروژه در `PUT /projects/:projectId/members/access`).
   - **واگذاری کارمند خودمان به سطح «یک شرکت خاص»:** مثلاً حسابدار تیم ما فقط به مالی شرکت X دسترسی داشته باشد ⟵ `GET/PUT/DELETE /admin/companies/:companyId/staff` و پنل کارمند در `GET /staff/companies/:companyId/workspace`.
1. **افزودن کارمند به پروژه با نقش و سطح دسترسی دقیق (`PUT /admin/projects/:projectId/staff`):**
   - نقش‌های آماده: `WEB_DESIGNER`، `DEVELOPER`، `ACCOUNTANT`، `SALES`، `PROJECT_MANAGER`، `CONTENT_EDITOR`، `QA`.
   - **قانون دسترسی مالی:**
     - **تیم فنی (`WEB_DESIGNER` / `DEVELOPER`):** به صورت پیش‌فرض هیچ دسترسی به مبالغ و فاکتور ندارد (`canViewFinancialAmounts: false`).
     - **فروش (`SALES`):** اطلاعات مشتری و روند پرداخت (`financialSummary`: تعداد اقساط پرداخت‌شده و درصد پیشرفت) را می‌بیند ولی **مبالغ و جزئیات پرداخت را نمی‌بیند** (`canViewFinancialAmounts: false`).
     - **حسابدار (`ACCOUNTANT`):** دسترسی کامل به مبالغ، فاکتورها و پرداخت‌ها دارد (`canViewFinancialAmounts: true`, `canManageInvoicesAndPayments: true`).
   - فرانت برای پنل کارمند `GET /staff/projects/:projectId/workspace` را صدا می‌زند؛ بک‌اند خودش فیلدهای غیرمجاز را حذف می‌کند.
2. **تعریف وظایف ترتیبی (`POST /admin/projects/:projectId/tasks`):**
   - مدیر یا سرپرست (`canManageTasks: true`) وظایف را با `sequenceOrder` تعریف می‌کند و برای هر وظیفه مشخص می‌کند `notifyClientAfterApproval` برابر `true` باشد (مثلاً «طراحی صفحه اول» که بعد از تایید مدیر به مشتری نشان داده شود) یا `false` (مثلاً «ساخت سکشن درباره ما» که داخلی است و به مشتری اطلاع داده نمی‌شود).
3. **قوانین سخت‌گیرانه صف کارمند (`GET /staff/tasks/mine`, `POST /staff/tasks/:taskId/start`, `POST /staff/tasks/:taskId/submit`):**
   - هر کارمند در لحظه **فقط یک کار `IN_PROGRESS`** می‌تواند داشته باشد.
   - تا وقتی کار فعال دارد، توضیحات (`description`) و پیوست‌های کارهای بعدی (`QUEUED`) از سمت بک‌اند `null` و قفل (`isLocked: true`) برمی‌گردند تا کارمند فقط روی کار فعلی تمرکز کند.
   - اگر مشتری روی یک کار قبلی اصلاحیه بدهد (`CLIENT_REVISION_REQUESTED`) یا مدیر رد کند (`MANAGER_CHANGES_REQUESTED`)، کارمند **نمی‌تواند کار جدید `QUEUED` شروع کند** (`409 REVISION_TASK_MUST_BE_COMPLETED_FIRST`)؛ ابتدا کار فعلی‌اش را گزارش و ثبت می‌کند (`submit`)، سپس باید اصلاحیه را انجام دهد و ثبت کند، و بعد از اتمام اصلاحیه‌ها اجازه شروع کار بعدی را دارد.
4. **تایید مدیر و تایید/اصلاحیه مشتری:**
   - تایید یا رد مدیر: `POST /admin/tasks/:taskId/review` با `{ "decision": "APPROVE" | "REJECT", "note": "..." }`.
   - لیست کارهای قابل نمایش برای مشتری: `GET /projects/:projectId/client-tasks` (فقط کارهایی که `notifyClientAfterApproval: true` دارند).
   - تایید یا ثبت اصلاحیه مشتری: `POST /projects/:projectId/client-tasks/:taskId/approve` و `POST .../request-revision`.

### ب) پوش نوتیفیکیشن (Web Push / FCM) و زنگوله اعلانات (`Notifications`)
- دریافت کلید عمومی VAPID برای `PushManager.subscribe()` در مرورگر: `GET /notifications/push/vapid-public-key`
- ثبت اشتراک پوش مرورگر/موبایل پس از لاگین: `POST /notifications/push/subscribe` (با `endpoint`, `keys: { p256dh, auth }`, `deviceLabel`)
- لغو اشتراک هنگام خروج: `DELETE /notifications/push/unsubscribe`
- لیست اعلانات و تعداد خوانده‌نشده برای زنگوله هدر: `GET /notifications/mine` (`unreadCount`)
- خواندن اعلان: `POST /notifications/:notificationId/read` و `POST /notifications/read-all`

### ج) پنل مدیریت پیامک (`SMS Admin`) و زمان‌بند خودکار (`Jobs`)
- سینک و لیست خطوط و پترن‌های IPPanel: `GET/POST /admin/sms/senders(/sync)` و `/admin/sms/patterns(/sync)`
- اتصال رویدادهای سیستم به پترن‌ها (مثل `PROJECT_CLIENT_INFO_REMINDER`): `GET /admin/sms/events/registry` و `GET/PUT /admin/sms/events/bindings` و لاگ‌ها در `GET /admin/sms/logs`.
- مشاهده وضعیت و اجرای دستی کارهای زمان‌بندی‌شده (`client-reminders` هر ۱۵ دقیقه، `subscription-overdue` هر ۱ ساعت، `audit-archive` روزانه): `GET /admin/jobs/status` و `POST /admin/jobs/:jobKey/run`.

### د) تیکتینگ پیشرفته دپارتمان‌محور، قفل انحصاری، انتقال، سهمیه پلن و IP (`Support`) و وبلاگ (`CMS`)
- **تنظیمات بخش‌های تیکت (دپارتمان‌ها) و دسترسی کاربران شرکت مشتری:**
  - لیست بخش‌های مجاز برای عضو فعلی شرکت (همراه با سقف حجم پیوست): `GET /companies/:companyId/support/departments` (و لیست کل بخش‌ها در `GET /support/departments`).
  - **تعیین دسترسی کاربران مشتری به دپارتمان‌های خاص:** مالک شرکت مشتری با `GET/PUT /companies/:companyId/members/:userId/ticket-departments` مشخص می‌کند هر کارمند شرکتش فقط به کدام دپارتمان‌ها (مثلاً فقط مالی یا فقط پشتیبانی فنی) دسترسی داشته باشد (`restrictTicketDepartments: true` + `departmentIds`).
  - **ارسال فایل در تیکت با محدودیت حجم قابل تنظیم:** ابتدا فایل را با `category: "TICKET_ATTACHMENT"` در `POST /storage/assets/upload` آپلود کنید و `assetId` آن را در `attachmentAssetIds` تیکت یا پیام ارسال کنید. سرور هم مالکیت فایل (ضد IDOR) و هم سقف حجم (`maxAttachmentSizeBytes` روی دپارتمان یا `StorageRoutingRule`) و حداکثر تعداد فایل در هر پیام (`maxAttachmentsPerMessage`) را کنترل می‌کند.
  - مدیریت بخش‌ها توسط ادمین: `GET/POST/PATCH /admin/support/departments` با تنظیم `routingMode` (`DEPARTMENT_POOL`، `PROJECT_ASSIGNED_ONLY`، `ROLE_RESTRICTED`)، مدیر بخش (`managerStaffId`)، نقش‌ها/کارمندان مجاز، مصرف سهمیه (`consumesPlanQuota`)، `maxAttachmentSizeBytes` و `maxAttachmentsPerMessage`.
- **قفل انحصاری پس از قبول تیکت و انتقال محرمانه:**
  - قبول تیکت توسط اولین کارشناس: `POST /admin/tickets/:ticketId/claim` (اتمیک). به محض قبول، تیکت و سوابقش برای سایر کارشناسان قفل می‌شود و **فقط کارشناس مسئول فعلی، مدیر کل، مدیر بخش و بالادستی مستقیم او** می‌توانند تیکت را ببینند.
  - انتقال تیکت به شخص دیگر: `POST /admin/tickets/:ticketId/transfer` (با `targetStaffId` و `reason`) ⟵ به محض انتقال، دسترسی کارشناس قبلی قطع می‌شود و فقط در صورت برگشت مجدد تیکت به خودش می‌تواند دوباره آن را ببیند.
- **محدودیت مدت پشتیبانی و سهمیه تیکت ماهانه پلن + شارژ مجدد:**
  - هنگام تعریف/ویرایش پلن (`POST/PATCH /admin/services/:serviceId/plans`): تنظیم `supportDurationMonths` (مثلاً ۶ ماه)، `monthlyTicketLimit` (مثلاً ۱۰ تیکت ماهانه یا `null` برای نامحدود)، `ticketRechargePrice` (هزینه شارژ بسته) و `ticketRechargePackSize` (تعداد تیکت هر بسته).
  - مشاهده وضعیت سهمیه و تاریخ انقضای پشتیبانی در پنل مشتری: `GET /projects/:projectId/support/quota`.
  - خرید بسته شارژ تیکت (صدور فاکتور رسمی): `POST /projects/:projectId/support/recharge` و فعال‌سازی پس از پرداخت در `POST /admin/support/recharges/:rechargeId/credit`.
- **ثبت لاگ کامل و نمایش IP کاربر زیر تیکت:**
  - فیلد `createdByIp` روی تیکت و `senderIp` روی هر پیام تیکت برمی‌گردد تا فرانت زیر هر تیکت/پیام IP ارسال‌کننده را نمایش دهد و تمام عملیات تیکت در `audit_logs` ثبت می‌شوند.
- **تیکتینگ مشتری و ادمین:** `POST/GET /companies/:companyId/tickets`، `GET /tickets/:ticketId`، `POST /tickets/:ticketId/messages`، `POST /tickets/:ticketId/close` و پنل کارشناس `GET /admin/tickets`، `PATCH /admin/tickets/:ticketId`، `POST /admin/tickets/:ticketId/messages` (پشتیبانی از یادداشت داخلی مخفی با `isInternal: true`).
- **وبلاگ و مقالات:** عمومی `GET /public/article-categories`، `GET /public/articles`، `GET /public/articles/:slug` و مدیریت ادمین `/admin/article-categories` و `/admin/articles` + `POST /admin/articles/:articleId/publish`.

### ه) خدمات دوره‌ای منعطف (سئو ماهانه/دوماهه/سفارشی) و پروپوزال هزینه‌های خارج از قرارداد (رپورتاژ آگهی)
- **دوره‌های پرداخت منعطف روی پلن‌ها و اشتراک‌ها:**
  - هنگام تعریف/ویرایش پلن (`POST/PATCH /admin/services/:serviceId/plans`) می‌توان `isRecurring: true`، `billingPeriod` و در صورت نیاز `customIntervalValue` ثبت کرد.
  - مقادیر پشتیبانی‌شده `billingPeriod`: `WEEKLY` (هفتگی)، `MONTHLY` (ماهانه)، `BI_MONTHLY` (هر ۲ ماه)، `QUARTERLY` (فصلی/۳ ماهه)، `SEMI_ANNUAL` (۶ ماهه)، `ANNUAL` (سالانه)، `CUSTOM_DAYS` (هر N روز، ۱ تا ۳۶۵) و `CUSTOM_MONTHS` (هر N ماه، ۱ تا ۶۰).
  - هنگام ساخت اشتراک (`POST /admin/billing/subscriptions`) و تمدید خودکار/دستی (`POST /admin/billing/subscriptions/:subscriptionId/renew`) نیز همین دوره‌ها و `customIntervalValue` محاسبه می‌شوند.
- **پروپوزال بودجه اضافه (خارج از قرارداد و اشتراک ماهانه — مثل رپورتاژ آگهی سئو، بک‌لینک، کمپین تبلیغاتی):**
  1. ارسال پروپوزال و لیست رسانه‌ها/آیتم‌ها توسط تیم سئو/ادمین: `POST /admin/projects/:projectId/budget-proposals` (`category`: `REPORTAGE` | `BACKLINK` | `AD_CAMPAIGN` | `PLUGIN_OR_THEME` | `CONTENT_PRODUCTION` | `CUSTOM_ADDON` + آرایه `items` + `taxRateBps` + `sendImmediately: true`) ⟵ اعلان درون‌برنامه‌ای و پوش نوتیفیکیشن برای مشتری ارسال می‌شود.
  2. مشاهده لیست پروپوزال‌ها توسط مشتری: `GET /projects/:projectId/budget-proposals`.
  3. تایید یا رد توسط مشتری:
     - تایید (نیازمند IP ایران): `POST /projects/:projectId/budget-proposals/:proposalId/approve` ⟵ به‌صورت خودکار یک **فاکتور رسمی مجزا** (`ISSUED`) صادر و به پروپوزال متصل می‌شود و وضعیت به `APPROVED_AWAITING_PAYMENT` می‌رود.
     - رد با دلیل: `POST /projects/:projectId/budget-proposals/:proposalId/reject`.
  4. پس از پرداخت فاکتور (آنلاین، کیف پول یا کارت‌به‌کارت تاییدشده): `POST /admin/budget-proposals/:proposalId/mark-paid` وضعیت را به `PAID_IN_PROGRESS` می‌برد.
  5. ثبت گزارش نهایی اجرا (لینک‌های منتشرشده رپورتاژ + فایل‌های پیوست گزارش) و بستن پروپوزال: `POST /admin/budget-proposals/:proposalId/complete` ⟵ وضعیت `COMPLETED` و ارسال اعلان/پوش به مشتری.

### و) ماژول مستقل کامنت چندسطحه و چندمقصده (`Comments` — برای وبلاگ، نمونه‌کارها، خدمات و آموزش‌ها)
- **پشتیبانی از هر موجودیت با `targetType` + `targetId`:** مقادیر `ARTICLE` (مقالات وبلاگ)، `SERVICE` (خدمات)، `PORTFOLIO` (نمونه‌کارها)، `TUTORIAL` (آموزش‌ها) و `CUSTOM`.
- **دریافت تنظیمات عمومی و درخت چندسطحه کامنت‌ها:**
  - تنظیمات فعال یک بخش: `GET /public/comments/settings/:targetType`
  - درخت چندسطحه کامنت‌های تاییدشده + آمار امتیاز (۱ تا ۵ ستاره) و لایک کاربر فعلی: `GET /public/comments/:targetType/:targetId?page=1&limit=20&sort=newest|oldest|popular`
- **ثبت کامنت یا پاسخ در چند سطح (مهمان یا کاربر لاگین‌شده):**
  - `POST /public/comments` (با `targetType`، `targetId`، `body`، اختیاری `parentId`، اختیاری `rating: 1..5` روی کامنت ریشه، و برای مهمان `guestName` + `guestEmail`). اگر هدر `Authorization: Bearer` ارسال شود، خودکار به حساب کاربر متصل می‌شود و در صورت کارمند بودن برچسب `isOfficialReply: true` می‌گیرد.
- **لایک/دیسلایک، گزارش تخلف و ویرایش/حذف توسط خود کاربر:**
  - `POST /public/comments/:commentId/react` (`{ "type": "LIKE" | "DISLIKE" }`)
  - `POST /public/comments/:commentId/report` (`{ "reason": "..." }`)
  - `PATCH /comments/:commentId` (در بازه مجاز `editWindowMinutes`) و `DELETE /comments/:commentId`
- **پنل مدیریت کامنت‌ها و تنظیمات تایید/ضداسپم (دسترسی `public-content.manage`):**
  - تنظیمات سراسری (`GLOBAL`) یا اختصاصی برای هر `targetType` (مثل فعال/غیرفعال، نیاز به تایید `requireApproval`، تایید خودکار کاربران تاییدشده `autoApproveVerifiedUsers`، اجازه مهمان، فعال بودن ستاره/امتیاز `allowRatings`، حداکثر عمق پاسخ `maxNestingDepth`، حداکثر تعداد لینک و لیست `blockedWords`): `GET /admin/comments/settings` و `PUT /admin/comments/settings/:scopeKey`
  - صف بررسی و آمار داشبورد: `GET /admin/comments` (فیلتر `status`، `targetType`، `targetId`، `reportedOnly`، `q`) و `GET /admin/comments/stats`
  - تایید/رد/اسپم/مخفی تکی و گروهی: `PATCH /admin/comments/:commentId/moderate` و `POST /admin/comments/bulk-moderate`
  - پاسخ رسمی ادمین (تایید خودکار + اعلان به نویسنده کامنت والد)، پین کردن و حذف: `POST /admin/comments/:commentId/reply`، `PATCH /admin/comments/:commentId/pin`، `DELETE /admin/comments/:commentId`

---

## ۸. تست سریع سلامت کل پروژه

</div>

<div dir="ltr">

```bash
cd apps/api
npm run lint
npm test
npm run test:e2e
npm run build
```

</div>
