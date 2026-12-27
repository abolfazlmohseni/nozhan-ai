<div dir="rtl">

# مدل داده (ERD)، قیود چندشرکتی PostgreSQL و ماتریس حذف

این سند مرجع فنی دیتابیس برای **فاز ۰ و گام‌های P0/P1** است و اسکیما فعلی (`apps/api/prisma/schema.prisma`) را با الزامات معماری پروپوزال (فصل ۱۰، صفحات ۸۸ تا ۹۵) هم‌تراز می‌کند.

---

## ۱. نمودار ERD سطح دامنه (هسته فعلی + توسعه P0/P1)

</div>

<div dir="ltr">

```mermaid
erDiagram
    User ||--o{ CompanyMember : "has memberships"
    Company ||--o{ CompanyMember : "has members"
    User ||--o| StaffMember : "optional staff profile"

    Company ||--o{ Project : "owns"
    CompanyMember ||--o{ ProjectMember : "scoped to same company"
    Project ||--o{ ProjectMember : "has project members"

    Company ||--o{ Role : "company roles"
    Project ||--o{ Role : "project roles"
    Role ||--o{ RolePermission : "same scope FK"
    Permission ||--o{ RolePermission : "same scope FK"

    StaffMember ||--o{ StaffRoleAssignment : "SYSTEM scope"
    CompanyMember ||--o{ CompanyRoleAssignment : "COMPANY + companyId FK"
    ProjectMember ||--o{ ProjectRoleAssignment : "PROJECT + projectId + companyId FK"

    User ||--o{ UserSession : "active sessions"
    UserSession ||--o{ StepUpGrant : "session + userId FK"
    OtpChallenge ||--o{ StepUpGrant : "binding FK (action/resource)"
    SecurityToken ||--o{ StepUpGrant : "userId FK"

    Service ||--o{ ServicePlan : "has plans"
    ServicePlan ||--o{ ServicePlanContractVersion : "immutable versions"
    ServicePlan ||--o{ ServicePlanPaymentMilestone : "sum = 100%"
    ServicePlan ||--o{ CustomerContract : "snapshot"
    Project ||--o{ CustomerContract : "optional project scope"
    CustomerContract ||--o{ CustomerContractPayment : "installments"

    Company ||--o{ Site : "P0/P1 target"
    Project ||--o{ ProjectSite : "same companyId FK"
    Site ||--o{ ProjectSite : "same companyId FK"
```

</div>

<div dir="rtl">

---

## ۲. قیود چندشرکتی در PostgreSQL (Composite Foreign Keys & Isolation)

برای جلوگیری از نشت داده میان مشتریان حتی در صورت خطای لایه اپلیکیشن، قیود مرکب زیر الزامی‌اند:

| موجودیت | قید PostgreSQL | کنترل الزامی | وضعیت فعلی در `schema.prisma` |
| --- | --- | --- | --- |
| `company_members` | `UNIQUE(user_id, company_id)` و `UNIQUE(id, company_id)` | عضویت چندشرکتی مجاز؛ مرجع FK ترکیبی برای فرزندان | ✅ پیاده‌سازی شده |
| `projects` | `UNIQUE(id, company_id)` و `UNIQUE(company_id, code)` | مالکیت ثابت پروژه؛ مرجع FK ترکیبی برای اعضای پروژه و سایت | ✅ پیاده‌سازی شده |
| `project_members` | `FK(user_id, company_id) -> company_members` و `FK(project_id, company_id) -> projects` | عدم عضویت فرد در پروژه شرکتی که عضوش نیست | ✅ پیاده‌سازی شده |
| `company_role_assignments` | `FK(role_id, company_id, scope) -> roles` | عدم انتساب نقش شرکت A به عضو شرکت B | ✅ پیاده‌سازی شده |
| `project_role_assignments` | `FK(role_id, project_id, scope) -> roles` و `FK(project_member_id, project_id, company_id)` | تطابق کامل عضو، پروژه، شرکت و اسکوپ `PROJECT` | ✅ پیاده‌سازی شده |
| `role_permissions` | `FK(role_id, scope)` و `FK(permission_id, scope)` | منع انتساب مجوز `SYSTEM` به نقش `COMPANY`/`PROJECT` | ✅ پیاده‌سازی شده |
| `step_up_grants` | `FK(otp_challenge_id, session_id, user_id, action, resource_type, resource_id)` | قفل شدن OTP به همان نشست، عملیات و منبع هدف | ✅ پیاده‌سازی شده |
| `customer_contracts` | `FK(service_plan_id, contract_version_id) -> service_plan_contract_versions` | تطابق نسخه قالب قرارداد با همان پلن انتخابی | ✅ پیاده‌سازی شده |
| `customer_contracts` (پروژه‌ای) | افزودن `company_id` + `FK(project_id, company_id) -> projects` | تضمین هم‌شرکتی قرارداد و پروژه | ⬜ برنامه P0 |
| `sites` / `project_sites` | `UNIQUE(company_id, id)` و `FK(company_id, project_id)` + `FK(company_id, site_id)` | منع اتصال سایت مشتری A به پروژه مشتری B | ⬜ برنامه P0/P1 |
| `technical_access_grants` | FK ترکیبی عضویت، پروژه/سایت و شرکت | منع صدور مجوز فنی خارج از شرکت | ⬜ برنامه P0/P1 |
| `tickets` / `attachments` | FK ترکیبی `(company_id, ticket_id)` | منع دانلود پیوست بین مشتریان | ⬜ برنامه P1 |
| **Row-Level Security (RLS)** | `SET LOCAL app.company_id` درون تراکنش + نقش اپ بدون `BYPASSRLS` | دفاع لایه دوم دیتابیس (Default Deny) | ⬜ برنامه P0 |

---

## ۳. قواعد مدل داده و شکاف‌های فوری برای Migration بعدی P0

| موضوع | استاندارد سند (ص ۸۹) | وضعیت فعلی در `apps/api` | اقدام لازم |
| --- | --- | --- | --- |
| **شناسه** | `UUID` + شماره انسانی جدا (قرارداد/فاکتور/تیکت) | `UUID` پیاده شده؛ شماره انسانی یکتا (`contract_no`, `invoice_no`) هنوز اضافه نشده | افزودن sequence/شماره انسانی در P0 |
| **زمان** | `timestamptz(3)` در UTC | ✅ رعایت شده در کل اسکیما | حفظ استاندارد در تمام جداول جدید |
| **مبلغ مالی** | **`BIGINT` ریال** (تومان فقط نمایش) | ⚠️ فعلاً `Int` در `ServicePlan.price`، `PublicQuoteRequest`، `CustomerContract.totalAmount` و `CustomerContractPayment.amount` | **Migration فوری P0 به `BigInt`** (جلوگیری از سرریز بالای ۲.۱ میلیارد ریال) |
| **نسخه‌بندی / قفل رقابتی** | `version` (Optimistic Lock) + Snapshot قرارداد | Snapshot قرارداد پیاده شده؛ ستون `version` برای قفل رقابتی روی `Project` و تنظیمات هنوز نیست | افزودن `version Int @default(1)` + `If-Match` |
| **ابطال کش مجوز** | ستون `authz_version` (bigint) روی عضویت/کاربر | هنوز اضافه نشده | افزودن در P0 همزمان با Redis |
| **مقاومت Audit** | نقش DB فقط `INSERT` برای نویسنده Audit + `integrity_hash` | جدول `audit_logs` وجود دارد؛ محدودیت نقش DB و هش زنجیره‌ای هنوز تنظیم نشده | پیاده‌سازی در گام ۲ از P0 |
| **ارتباط غیرهمزمان** | جداول `outbox_events` و `inbox_events` | هنوز اضافه نشده | افزودن در P0 همراه BullMQ |

---

## ۴. ماتریس سیاست حذف و نگهداری داده (ص ۹۳–۹۴)

| کلاس داده | قابل حذف فیزیکی؟ | سیاست اجرا در دیتابیس و API |
| --- | :---: | --- |
| فیلد اختیاری پیش‌نویس (تا قبل از مصرف/انتشار) | بله | ویرایش/حذف مجاز با ثبت `AuditLog` |
| مشتری (`Company`)، پروژه (`Project`)، سایت (`Site`)، سرور | **خیر (بایگانی)** | `deletedAt` + `isActive = false`؛ `ON DELETE RESTRICT` |
| فاکتور، پرداخت (`CustomerContractPayment`) و دفتر کیف پول (`LedgerEntry`) | **خیر** | `Void` / سند اصلاحی / استرداد؛ دفتر `append-only` |
| قرارداد امضاشده (`CustomerContract`) و شواهد امضا | **خیر** | قفل پس از امضا؛ تغییر فقط از طریق الحاقیه (`addendum_of`) یا فسخ |
| نسخه نرم‌افزار منتشرشده (`Release` / `Artifact`) | **خیر** | فقط `withdraw` و انتشار نسخه جدید؛ hash ثابت |
| مجوزها، Grantها و نشست‌ها (`UserSession`) | **ابطال (Revoke)** | ثبت `revokedAt` و `revokedReason`؛ حفظ سابقه |
| پیوست‌ها و داده‌های شخصی (PII) | **طبق سیاست نگهداری** | پاک‌سازی فقط از طریق Lifecycle Job مصوب پس از `retention_until` و نبود `legal_hold` |

</div>
