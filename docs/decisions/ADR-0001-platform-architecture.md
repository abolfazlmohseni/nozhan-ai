<div dir="rtl">

# ADR-0001: معماری پایه و تصمیم‌های فنی پلتفرم نوژان تک (NOUJAN TECH OS)

- **وضعیت:** پیشنهادی / مبنای فاز ۰ و P0 (هم‌تراز با سند پروپوزال نسخه ۱٫۱)
- **تاریخ:** ۲۰۲۵-۱۲-۲۵ (۱۴۰۵-۱۰-۰۴)
- **محدوده:** کل مونوریپو (`apps/api`, `apps/web`, `apps/portal`, `apps/worker`, `packages/*`, `agents/wordpress`)

---

## ۱. زمینه و مسئله
پلتفرم اختصاصی نوژان تک (NOUJAN TECH OS) یک سیستم عملیاتی چندشرکتی و چندپروژه‌ای برای استفاده داخلی آژانس است (نه SaaS عمومی برای فروش به سایر آژانس‌ها). این سامانه باید وب‌سایت عمومی، پورتال مشتریان/پرسنل، CRM، کاتالوگ خدمات، قرارداد و پرداخت، کارخانه خودکار وردپرس، مرکز انتشار افزونه‌ها، درگاه ورود امن یک‌بارمصرف و تیکتینگ یکپارچه با تلگرام و بله را روی یک هسته داده‌ای یکپارچه و مقاوم مدیریت کند.

---

## ۲. تصمیم‌های قطعی معماری (Phase 0 / ADR Decisions)

### ۲.۱ ساختار مونوریپو و تفکیک مرزهای اجرایی
| مسیر | مسئولیت | مرز اعتماد |
| --- | --- | --- |
| `apps/web` | وب‌سایت عمومی (Next.js App Router, TypeScript, RTL, SSR/SSG) | فقط محتوای منتشرشده و API عمومی؛ **بدون دسترسی به Vault/SSH/داده‌های خصوصی** |
| `apps/portal` | پنل مشتری و پرسنل (Next.js App Router, TypeScript, RTL, `Cache-Control: no-store`) | نشست امن و Policy Engine سمت سرور؛ UI صرفاً راهنماست |
| `apps/api` | هسته API و منطق کسب‌وکار (NestJS 12 ESM, TypeScript 6) | تنها مرجع اعمال Policy، تراکنش PostgreSQL و ثبت `AuditLog` / `Outbox` |
| `apps/worker` | پردازش غیرهمزمان (صف‌های مجزا: نصب، پرداخت، پیام، انتشار، اسکن فایل) | شبکه محدود؛ بررسی مجدد مجوز در زمان اجرای Job |
| `packages/contracts` | قراردادهای مشترک DTO / OpenAPI 3.1 و کلاینت تایپ‌شده | قرارداد واحد بین `api`, `web`, `portal`, `worker` |
| `packages/ui` | دیزاین سیستم RTL مشترک برای `web` و `portal` | کامپوننت‌های بدون منطق کسب‌وکار |
| `agents/wordpress` | عامل مدیریت وردپرس روی سایت مشتری | فقط فرمان‌های امضاشده و تعریف‌شده (`nonce`, `timestamp`, `scope`)؛ **ممنوعیت اجرای PHP/Shell دلخواه** |

### ۲.۲ نسخه Runtime و پشته فناوری
- **Node.js:** نسخه LTS مشخص‌شده در `.nvmrc` (`24.23.0`)، ماژول‌بندی کامل **ESM** (`"type": "module"`).
- **Backend Framework:** **NestJS 12** (با Dependency Injection، Guards، Pipes و خروجی استاندارد OpenAPI 3.1).
- **Database:** **PostgreSQL** (با `@prisma/adapter-pg` و Prisma 7 ORM) به‌خاطر قیود ترکیبی (`UNIQUE`/`FK RESTRICT`/`CHECK`), پشتیبانی از `JSONB`, `timestamptz`, `BIGINT` و قابلیت `Row-Level Security (RLS)`.
- **Testing & Linting:** **Vitest 4** + Supertest و **Oxlint (`--type-aware`)** + Prettier.

### ۲.۳ مدل هویت، نشست و دسترسی (Identity, Session & RBAC)
1. **هویت مستقل از شرکت:** هر شخص یک `User` واحد با شماره موبایل نرمال‌شده (`+989XXXXXXXXX`) دارد. ارتباط با هر مشتری/شرکت از طریق `CompanyMember` و در سطح پروژه از طریق `ProjectMember` برقرار می‌شود.
2. **ورود مشتری:** OTP پیامکی هَش‌شده با **HMAC-SHA256**، طول ۶ تا ۸ رقم، TTL پیش‌فرض ۲ دقیقه، حداکثر ۵ تلاش، Cooldown ۶۰ ثانیه و مصرف اتمی درون تراکنش.
3. **ورود پرسنل (تکمیل در P0):** حساب با دعوت مدیر، رمز عبور با **Argon2id** و **MFA اجباری (TOTP / WebAuthn)** + Recovery Codes هَش‌شده.
4. **مدل نشست (Session):**
   - توکن Opaque تصادفی (۲۵۶ بیت) با ذخیره صرفاً **SHA-256 hash** در `user_sessions`.
   - در مرورگر (`apps/portal`): کوکی `HttpOnly`, `Secure`, `SameSite=Lax/Strict` (عدم ذخیره توکن در `localStorage`) و کنترل CSRF/Origin روی Mutationها.
   - ابطال فوری نشست‌ها در زمان خروج، لغو عضویت یا Offboarding کارمند؛ نگهداری `authz_version` برای ابطال کش مجوزها.
5. **سیاست مجوز واحد (Default Deny):**
   - سه اسکوپ `SYSTEM` (ادمین/پرسنل)، `COMPANY` (مشتری/سازمان) و `PROJECT` (پروژه مشخص) + تفکیک `audience` (`ADMIN` / `CUSTOMER`).
   - تفویض دسترسی (Delegation) فقط برای مجوزهای `isDelegable: true` که خود اعطاکننده در همان محدوده دارد.
   - **Step-Up Authentication:** عملیات پرخطر (امضای قرارداد، مشاهده راز، ورود به وردپرس/هاست، تغییر مالکیت، حذف/Restore) نیازمند چالش هدفمند (`StepUpGrant`) محدود به `sessionId + action + resourceType + resourceId`.

### ۲.۴ استراتژی صف، ارتباط غیرهمزمان و سازگاری (Queue / Outbox)
- **موتور صف:** **Redis + BullMQ** با صف‌های ایزوله (`provision`, `payments`, `messaging`, `releases`, `media-scan`).
- **Transactional Outbox:** هر تغییر تجاری که باید رویداد بیرونی ایجاد کند در همان تراکنش PostgreSQL در جدول `outbox_events` ثبت می‌شود و Publisher مستقل آن را با مصرف‌کننده Idempotent ارسال می‌کند.
- **Inbox & Dedupe:** همه وب‌هوک‌ها (درگاه پرداخت، تلگرام، بله، عامل وردپرس) ابتدا با `(provider, external_event_id)` و `payload_digest` ثبت پایدار می‌شوند، سپس پاسخ موفق می‌دهند.
- **Reconcile:** در Timeout سرویس‌های بیرونی (درگاه پرداخت، cPanel/DirectAdmin، پیامک)، نتیجه `UNKNOWN` ثبت می‌شود و پیش از Retry کور، وضعیت واقعی Reconcile می‌شود.

### ۲.۵ ذخیره‌سازی فایل (Storage) و گاوصندوق رمز (Vault / Secrets)
- **Object Storage:** سرویس S3-compatible خصوصی (در توسعه محلی MinIO و در تولید Object Storage خصوصی خارج از webroot).
- **چرخه فایل امن:** آپلود مستقیم به باکت قرنطینه ← بررسی Magic Bytes / MIME / حجم / ZIP Bomb و اسکن بدافزار ← انتقال فایل `clean` به فضای خصوصی ← دانلود فقط پس از بررسی مجوز در هر درخواست با لینک کوتاه‌عمر (بدون رندر خام HTML/SVG).
- **مدیریت رازها (Secrets / Vault):**
  - رمزنگاری **Envelope Encryption (AES-256-GCM)** با Master Key خارج از دیتابیس و پشتیبانی از Key Rotation.
  - کلیدهای نمایندگی سرور، توکن ربات‌ها و رمزهای مشتری هرگز در `settings`، لاگ، خطا یا پاسخ API ثبت نمی‌شوند.
  - عملیات Reveal فقط با `POST`، مجوز دقیق، Step-Up MFA، ثبت دلیل، هدر `Cache-Control: no-store` و ثبت اجباری در `AuditLog`.

### ۲.۶ قواعد بنیادین داده و مالی
- **شناسه‌ها:** `UUID` برای تمام رکوردها (عدم استفاده از ID به‌عنوان مجوز؛ شماره انسانی جدا برای قرارداد/فاکتور/تیکت).
- **زمان:** `timestamptz(3)` در UTC؛ نمایش شمسی (`Asia/Tehran`) فقط در لایه UI/گزارش.
- **مبالغ مالی:** `BIGINT` به واحد **ریال** (تومان فقط نمایشی). *(اقدام فوری در شروع P0: ارتقای ستون‌های `Int` فعلی در `ServicePlan.price`, `CustomerContract.totalAmount`, `CustomerContractPayment.amount` و `PublicQuoteRequest` به `BigInt`)*
- **حذف:** حذف منطقی/بایگانی (`deletedAt` / `archived`)؛ ممنوعیت حذف فیزیکی و `ON DELETE CASCADE` برای رکوردهای مالی، قراردادی و ممیزی.

---

## ۳. پیامدها و اقدامات پیرو این ADR
1. پیش از توسعه فرانت (`apps/web`, `apps/portal`)، قرارداد `/api/v1` و خروجی OpenAPI 3.1 در `apps/api` فعال و در `packages/contracts` منتشر می‌شود.
2. پیش از شروع فاز ۲ (کارخانه وردپرس) و فاز ۴ (ربات‌ها)، نتایج آزمایش واقعی (PoC) نمایندگی سرور و تلگرام/بله باید در `docs/poc/poc-plan-and-results.md` ثبت و تصویب شوند.
3. هیچ ماژولی بدون عبور از دروازه‌های امنیتی و تست‌های پذیرش P0 به محیط Production منتشر نمی‌شود.

</div>
