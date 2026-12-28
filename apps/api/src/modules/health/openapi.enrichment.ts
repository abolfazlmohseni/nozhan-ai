const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ISO_DT_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const URL_RE = /^https?:\/\//i;

const SAMPLE_UUID = '11111111-1111-4111-8111-111111111111';
const SAMPLE_UUID_2 = '22222222-2222-4222-8222-222222222222';
const SAMPLE_UUID_3 = '33333333-3333-4333-8333-333333333333';
const SAMPLE_NOW = '2026-12-27T12:00:00.000Z';
const SAMPLE_HASH = 'a3f1e2c4b5d67890123456789abcdef0123456789abcdef0123456789abcdef0';

export function inferOpenApiSchema(value: unknown): Record<string, unknown> {
  if (value === null) {
    return { type: ['string', 'null'] };
  }
  if (Array.isArray(value)) {
    return {
      type: 'array',
      items: value.length > 0 ? inferOpenApiSchema(value[0]) : { type: 'object' },
    };
  }
  if (typeof value === 'string') {
    if (UUID_RE.test(value)) return { type: 'string', format: 'uuid' };
    if (ISO_DT_RE.test(value)) return { type: 'string', format: 'date-time' };
    if (EMAIL_RE.test(value)) return { type: 'string', format: 'email' };
    if (URL_RE.test(value)) return { type: 'string', format: 'uri' };
    return { type: 'string' };
  }
  if (typeof value === 'number') {
    return Number.isInteger(value) ? { type: 'integer' } : { type: 'number' };
  }
  if (typeof value === 'boolean') {
    return { type: 'boolean' };
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>);
    const properties: Record<string, unknown> = {};
    for (const [k, v] of entries) {
      properties[k] = inferOpenApiSchema(v);
    }
    return {
      type: 'object',
      properties,
    };
  }
  return { type: 'string' };
}

// Realistic domain response examples matching exact service return shapes
const SAMPLE_PAGINATION = { page: 1, limit: 20, total: 1, pages: 1 };

const SAMPLE_ROLE = {
  id: SAMPLE_UUID,
  code: 'company-accountant',
  name: 'حسابدار شرکت',
  description: 'دسترسی به فاکتورها و پرداخت‌های شرکت',
  scope: 'COMPANY',
  isProtected: false,
  isActive: true,
  permissions: [{ id: SAMPLE_UUID_2, code: 'company.billing.read', name: 'Read billing', moduleKey: 'billing' }],
  createdAt: SAMPLE_NOW,
  updatedAt: SAMPLE_NOW,
};

const SAMPLE_SERVICE_PLAN = {
  id: SAMPLE_UUID_2,
  serviceId: SAMPLE_UUID,
  categoryId: SAMPLE_UUID_3,
  slug: 'corporate-plan-a',
  name: 'پلن A سایت شرکتی',
  description: 'پکیج کامل طراحی سایت شرکتی با سئو پایه',
  billingType: 'FIXED',
  isRecurring: false,
  billingPeriod: null,
  customIntervalValue: null,
  price: 35000000,
  currency: 'IRR',
  deliveryDays: 30,
  revisions: 2,
  supportDurationMonths: 6,
  monthlyTicketLimit: 10,
  ticketRechargePrice: 5000000,
  ticketRechargePackSize: 5,
  features: ['طراحی اختصاصی', 'دامنه رایگان یک‌ساله'],
  isFeatured: true,
  isPublished: true,
  sortOrder: 1,
  category: { id: SAMPLE_UUID_3, slug: 'corporate-site', title: 'سایت شرکتی', sortOrder: 1 },
  capabilities: [
    { id: SAMPLE_UUID, code: 'core-cms', name: 'مدیریت محتوا', requiresTraining: true, unitPrice: 10000000, currency: 'IRR', deliveryDaysImpact: 7 },
  ],
  paymentMilestones: [
    { id: SAMPLE_UUID, code: 'deposit', title: 'پیش‌پرداخت', percentage: 40, sortOrder: 1 },
    { id: SAMPLE_UUID_2, code: 'final', title: 'تسویه نهایی', percentage: 60, sortOrder: 2 },
  ],
};

const SAMPLE_SERVICE = {
  id: SAMPLE_UUID,
  slug: 'web-design',
  title: 'طراحی وب‌سایت',
  summary: 'طراحی و توسعه وب‌سایت‌های شرکتی و فروشگاهی',
  description: 'توضیحات کامل خدمت طراحی سایت',
  icon: 'globe',
  imageUrl: 'https://cdn.example.ir/services/web.webp',
  features: ['طراحی ریسپانسیو', 'سرعت بالا'],
  sortOrder: 1,
  isFeatured: true,
  isPublished: true,
  categories: [{ id: SAMPLE_UUID_3, slug: 'corporate-site', title: 'سایت شرکتی', sortOrder: 1, isPublished: true }],
  capabilities: [
    { id: SAMPLE_UUID, code: 'free-ir-domain', name: 'دامنه رایگان یک‌ساله', requiresTraining: false, unitPrice: 0, currency: 'IRR', deliveryDaysImpact: 0, isSelectableInCustomBuilder: true, isRequiredInCustomBuilder: false },
  ],
  plans: [SAMPLE_SERVICE_PLAN],
};

const SAMPLE_CUSTOM_PACKAGE = {
  id: SAMPLE_UUID,
  packageNo: 'PKG-20261227-A1B2C3',
  serviceId: SAMPLE_UUID,
  categoryId: SAMPLE_UUID_3,
  companyId: SAMPLE_UUID_2,
  projectId: SAMPLE_UUID_3,
  customerUserId: SAMPLE_UUID,
  origin: 'CUSTOMER_BUILDER',
  status: 'CONTRACT_CREATED',
  title: 'پکیج اختصاصی سایت شرکتی',
  subtotalAmount: 25000000,
  discountAmount: 0,
  requiresOfficialTaxInvoice: true,
  taxRateBps: 1000,
  taxAmount: 2500000,
  totalAmount: 27500000,
  currency: 'IRR',
  estimatedDeliveryDays: 20,
  revisions: 2,
  milestones: [
    { code: 'deposit', title: 'پیش‌پرداخت', percentage: 50, sortOrder: 1 },
    { code: 'final', title: 'تسویه نهایی', percentage: 50, sortOrder: 2 },
  ],
  items: [
    { id: SAMPLE_UUID, capabilityId: SAMPLE_UUID_2, code: 'shop-module', title: 'ماژول فروشگاه', unitPrice: 25000000, quantity: 1, lineTotal: 25000000, requiresTraining: true, deliveryDaysImpact: 20 },
  ],
  contract: { id: SAMPLE_UUID, contractNo: 'CNT-20261227-1001', status: 'AWAITING_SIGNATURE', totalAmount: 27500000 },
  invoice: { id: SAMPLE_UUID_2, invoiceNo: 'INV-20261227-1001', status: 'ISSUED', totalAmount: 27500000, paidAmount: 0 },
  createdAt: SAMPLE_NOW,
};

const SAMPLE_CONTRACT = {
  id: SAMPLE_UUID,
  contractNo: 'CNT-20261227-1001',
  customerUserId: SAMPLE_UUID_2,
  servicePlanId: SAMPLE_UUID_3,
  projectId: SAMPLE_UUID,
  customerName: 'علی رضایی',
  customerPhone: '09123456789',
  customerEmail: 'ali@example.ir',
  title: 'قرارداد طراحی وب‌سایت شرکتی',
  locale: 'fa',
  bodySnapshot: 'متن نهایی و تغییرناپذیر قرارداد...',
  planSnapshot: { name: 'پلن A', deliveryDays: 30, revisions: 2, features: ['طراحی اختصاصی'] },
  billingProfileSnapshot: { customerType: 'ORGANIZATION', legalFullName: 'شرکت نمونه نوژان', companyNationalId: '14001234567' },
  sellerProfileSnapshot: { profileType: 'ORGANIZATION', sellerName: 'شرکت فناوری نوژان تک', sellerEconomicCode: '411122223333' },
  customParameterValues: { domain: 'example.ir' },
  paymentSchedule: [
    { code: 'deposit', title: 'پیش‌پرداخت', percentage: 50, amount: 17500000 },
    { code: 'final', title: 'تسویه نهایی', percentage: 50, amount: 17500000 },
  ],
  subtotalAmount: 35000000,
  taxRateBps: 1000,
  taxAmount: 3500000,
  totalAmount: 38500000,
  currency: 'IRR',
  status: 'SIGNED',
  signedAt: SAMPLE_NOW,
  signatureName: 'علی رضایی',
  pdfHash: SAMPLE_HASH,
  createdAt: SAMPLE_NOW,
};

const SAMPLE_INVOICE = {
  id: SAMPLE_UUID,
  invoiceNo: 'INV-20261227-1001',
  companyId: SAMPLE_UUID_2,
  projectId: SAMPLE_UUID_3,
  contractId: SAMPLE_UUID,
  locale: 'fa',
  sellerProfileType: 'ORGANIZATION',
  sellerProfileSnapshot: { sellerName: 'شرکت فناوری نوژان تک', sellerEconomicCode: '411122223333' },
  billingProfileSnapshot: { legalFullName: 'شرکت مشتری نمونه', companyNationalId: '14001234567' },
  status: 'ISSUED',
  subtotal: 35000000,
  discount: 0,
  taxAmount: 3500000,
  totalAmount: 38500000,
  paidAmount: 0,
  currency: 'IRR',
  issuedAt: SAMPLE_NOW,
  dueAt: SAMPLE_NOW,
  pdfDownloadPath: `/api/v1/invoices/${SAMPLE_UUID}/pdf`,
  lines: [
    { id: SAMPLE_UUID_2, description: 'طراحی وب‌سایت شرکتی - پلن A', qty: 1, unitPrice: 35000000, discount: 0, taxRateBps: 1000, lineTotal: 38500000, sortOrder: 1 },
  ],
  createdAt: SAMPLE_NOW,
};

const SAMPLE_ASSET = {
  id: SAMPLE_UUID,
  storageKey: 'ticket_attachment/2026/12/11111111.webp',
  category: 'TICKET_ATTACHMENT',
  visibility: 'PRIVATE',
  mediaKind: 'IMAGE',
  originalFileName: 'screenshot.png',
  detectedMimeType: 'image/webp',
  originalSizeBytes: 245000,
  storedSizeBytes: 82000,
  savedBytes: 163000,
  originalSha256: SAMPLE_HASH,
  storedSha256: SAMPLE_HASH,
  optimizationApplied: true,
  width: 1280,
  height: 720,
  companyId: SAMPLE_UUID_2,
  createdAt: SAMPLE_NOW,
};

const SAMPLE_TICKET = {
  id: SAMPLE_UUID,
  ticketNo: 'TKT-20261227-A1B2C3',
  companyId: SAMPLE_UUID_2,
  projectId: SAMPLE_UUID_3,
  departmentId: SAMPLE_UUID,
  createdByUserId: SAMPLE_UUID,
  createdByIp: '5.160.10.25',
  claimedByStaffId: SAMPLE_UUID_2,
  claimedAt: SAMPLE_NOW,
  consumesQuota: true,
  subject: 'عدم اتصال درگاه پرداخت',
  category: 'TECHNICAL',
  priority: 'HIGH',
  status: 'WAITING_FOR_STAFF',
  department: { id: SAMPLE_UUID, code: 'technical-support', name: 'پشتیبانی فنی' },
  messages: [
    { id: SAMPLE_UUID, senderUserId: SAMPLE_UUID, senderIp: '5.160.10.25', isStaffReply: false, isInternal: false, body: 'لطفاً بررسی بفرمایید.', attachmentAssetIds: [], createdAt: SAMPLE_NOW },
  ],
  lastMessageAt: SAMPLE_NOW,
  createdAt: SAMPLE_NOW,
};

const SAMPLE_TASK = {
  id: SAMPLE_UUID,
  companyId: SAMPLE_UUID_2,
  projectId: SAMPLE_UUID_3,
  assigneeStaffId: SAMPLE_UUID,
  sequenceOrder: 1,
  title: 'طراحی صفحه اول وب‌سایت',
  description: 'طراحی کامل هدر، هیرو و بخش خدمات',
  attachmentAssetIds: [],
  notifyClientAfterApproval: true,
  allowClientRevision: true,
  status: 'IN_PROGRESS',
  revisionCount: 0,
  isLocked: false,
  lockReason: null,
  createdAt: SAMPLE_NOW,
};

const SAMPLE_ARTICLE = {
  id: SAMPLE_UUID,
  categoryId: SAMPLE_UUID_2,
  slug: 'seo-guide-2026',
  title: 'راهنمای جامع سئو و بهینه‌سازی سرعت سایت',
  excerpt: 'چطور سرعت سایت و رتبه گوگل را افزایش دهیم',
  body: 'متن کامل مقاله...',
  coverAssetId: SAMPLE_UUID_3,
  status: 'PUBLISHED',
  publishedAt: SAMPLE_NOW,
  readingTimeMinutes: 5,
  viewCount: 120,
  tags: ['seo', 'performance'],
  metaTitle: 'راهنمای جامع سئو',
  metaDescription: 'آموزش گام‌به‌گام سئو فنی',
  createdAt: SAMPLE_NOW,
};

function resolveResponseExample(method: string, path: string): { contentType: string; example?: unknown; isBinary?: boolean } {
  // Binary download / streaming endpoints
  if (path.endsWith('/pdf')) {
    return { contentType: 'application/pdf', isBinary: true };
  }
  if (path.endsWith('/download') || path.endsWith('/video') || path === '/public/media/{assetId}') {
    return { contentType: 'application/octet-stream', isBinary: true };
  }

  // Exact high-priority endpoints
  if (path === '/health') return { contentType: 'application/json', example: { status: 'ok', database: 'up', timestamp: SAMPLE_NOW } };
  if (path === '/openapi.json') return { contentType: 'application/json', example: { openapi: '3.1.0', info: { title: 'Noujan Tech OS Core API', version: '1.0.0' }, paths: {} } };

  // Identity
  if (path === '/auth/otp/request') return { contentType: 'application/json', example: { accepted: true, message: 'OTP_DISPATCHED', expiresInSeconds: 120 } };
  if (path === '/auth/otp/verify') return { contentType: 'application/json', example: { user: { id: SAMPLE_UUID, phone: '09123456789', firstName: 'علی', lastName: 'رضایی', email: 'ali@example.ir', phoneVerifiedAt: SAMPLE_NOW }, accessToken: 'opaque_session_token_example', tokenType: 'Bearer', expiresAt: SAMPLE_NOW } };
  if (path === '/auth/me' && method === 'get') return { contentType: 'application/json', example: { user: { id: SAMPLE_UUID, phone: '09123456789', firstName: 'علی', lastName: 'رضایی', email: 'ali@example.ir' }, activeContext: { companyId: SAMPLE_UUID_2, projectId: SAMPLE_UUID_3 }, memberships: [], permissions: ['company.billing.read'] } };
  if (path === '/auth/me' && method === 'patch') return { contentType: 'application/json', example: { id: SAMPLE_UUID, phone: '09123456789', firstName: 'علی', lastName: 'رضایی', email: 'ali@example.ir', updatedAt: SAMPLE_NOW } };
  if (path === '/auth/permissions') return { contentType: 'application/json', example: { modules: [{ moduleKey: 'billing', permissions: [{ code: 'company.billing.read', name: 'Read billing', scope: 'COMPANY', audience: 'CUSTOMER', isDelegable: true }] }] } };
  if (path === '/auth/context/switch') return { contentType: 'application/json', example: { activeCompanyId: SAMPLE_UUID_2, activeProjectId: SAMPLE_UUID_3 } };
  if (path === '/auth/sessions') return { contentType: 'application/json', example: [{ id: SAMPLE_UUID, ipAddress: '5.160.10.25', userAgent: 'Mozilla/5.0', isCurrent: true, createdAt: SAMPLE_NOW, lastSeenAt: SAMPLE_NOW, expiresAt: SAMPLE_NOW }] };
  if (path.startsWith('/auth/phone-change')) return { contentType: 'application/json', example: { id: SAMPLE_UUID, oldPhone: '09123456789', proposedNewPhone: '09129876543', status: 'APPROVED_UNLOCKED', unlockExpiresAt: SAMPLE_NOW, createdAt: SAMPLE_NOW } };

  // Audit
  if (path === '/admin/audit/logs') return { contentType: 'application/json', example: { items: [{ id: SAMPLE_UUID, actorId: SAMPLE_UUID_2, action: 'contract.signed', resourceType: 'CustomerContract', resourceId: SAMPLE_UUID_3, status: 'SUCCESS', ipAddress: '5.160.10.25', oldValues: null, newValues: { status: 'SIGNED' }, createdAt: SAMPLE_NOW }], pagination: SAMPLE_PAGINATION } };
  if (path === '/admin/audit/stats') return { contentType: 'application/json', example: { totalLogs: 1240, oldestLogAt: SAMPLE_NOW, archiveCount: 3, totalArchivedRecords: 15000 } };
  if (path === '/admin/audit/retention-policy') return { contentType: 'application/json', example: { key: 'default', hotRetentionDays: 90, criticalRetentionDays: 365, archiveBeforePurge: true, maxBatchSize: 5000, captureHttpMutations: true } };
  if (path === '/admin/audit/archives') return { contentType: 'application/json', example: [{ id: SAMPLE_UUID, fromDate: SAMPLE_NOW, toDate: SAMPLE_NOW, recordCount: 5000, compressedSizeBytes: 420000, sha256: SAMPLE_HASH, createdAt: SAMPLE_NOW }] };
  if (path === '/admin/audit/maintenance/archive-and-prune') return { contentType: 'application/json', example: { archivedCount: 500, purgedCount: 500, archiveId: SAMPLE_UUID, dryRun: false } };
  if (path.includes('/phone-change-requests')) return { contentType: 'application/json', example: method === 'get' ? [{ id: SAMPLE_UUID, userId: SAMPLE_UUID_2, oldPhone: '09123456789', proposedNewPhone: '09129876543', reason: 'تعویض سیم‌کارت', status: 'PENDING_APPROVAL', createdAt: SAMPLE_NOW }] : { id: SAMPLE_UUID, status: 'APPROVED_UNLOCKED', unlockExpiresAt: SAMPLE_NOW } };

  // Roles & Authorization
  if (path.includes('/roles') && method === 'get') return { contentType: 'application/json', example: [SAMPLE_ROLE] };
  if (path.includes('/roles') && path.endsWith('/assign')) return { contentType: 'application/json', example: { roleId: SAMPLE_UUID, assigned: true } };
  if (path.includes('/roles') && method === 'delete') return { contentType: 'application/json', example: { id: SAMPLE_UUID, deleted: true } };
  if (path.includes('/roles')) return { contentType: 'application/json', example: SAMPLE_ROLE };
  if (path.startsWith('/admin/access/staff')) return { contentType: 'application/json', example: { staffMemberId: SAMPLE_UUID, role: { id: SAMPLE_UUID_2, code: 'staff-custom', name: 'کارشناس فروش' }, permissions: ['catalog.manage', 'quote-requests.manage'] } };

  // Companies & Billing Profiles
  if (path === '/admin/companies') return { contentType: 'application/json', example: { company: { id: SAMPLE_UUID, name: 'شرکت نمونه نوژان', customerType: 'ORGANIZATION' }, owner: { userId: SAMPLE_UUID_2, phone: '09123456789', phoneVerified: false }, role: { id: SAMPLE_UUID_3, code: 'company-owner', name: 'Company owner' } } };
  if (path.includes('/billing-profile')) return { contentType: 'application/json', example: { id: SAMPLE_UUID, companyId: SAMPLE_UUID_2, version: 1, customerType: 'ORGANIZATION', legalFullName: 'شرکت نمونه نوژان', companyNationalId: '14001234567', registrationNo: '551234', economicCode: '411122223333', postalCode: '1415563111', address: 'تهران، خیابان ولیعصر', kycStatus: 'VERIFIED', createdAt: SAMPLE_NOW } };
  if (path.includes('/members') && method === 'get' && !path.includes('ticket-departments')) return { contentType: 'application/json', example: [{ id: SAMPLE_UUID, isActive: true, user: { id: SAMPLE_UUID_2, phone: '09123456789', firstName: 'علی', lastName: 'رضایی' }, roles: [] }] };
  if (path.includes('/members/access')) return { contentType: 'application/json', example: { userId: SAMPLE_UUID_2, roleId: SAMPLE_UUID_3, permissionCodes: ['company.billing.read'] } };

  // Projects, Delivery & Revisions
  if (path === '/companies/{companyId}/projects' && method === 'get') return { contentType: 'application/json', example: [{ id: SAMPLE_UUID, companyId: SAMPLE_UUID_2, name: 'سایت شرکتی نوژان', code: 'noujan-site', status: 'ACTIVE', createdAt: SAMPLE_NOW }] };
  if (path === '/companies/{companyId}/projects' && method === 'post') return { contentType: 'application/json', example: { id: SAMPLE_UUID, companyId: SAMPLE_UUID_2, name: 'سایت شرکتی نوژان', code: 'noujan-site', status: 'ACTIVE', createdAt: SAMPLE_NOW } };
  if (path === '/projects/{projectId}/delivery') return { contentType: 'application/json', example: { projectId: SAMPLE_UUID, deliveryStage: 'IN_PROGRESS', deliveryRound: 1, clientDeliveryDays: 30, clientDueAt: SAMPLE_NOW, timerPausedAt: null, totalPausedSeconds: 0, revisionsIncluded: 2, revisionsUsed: 0, revisionsRemaining: 2 } };
  if (path === '/admin/delivery/settings') return { contentType: 'application/json', example: { key: 'default', internalDeadlineMode: 'FIXED_BUFFER_DAYS', internalBufferDays: 10, internalDeadlineRatioPercent: 67, minInternalDays: 1, defaultClientReminderEventKey: 'PROJECT_CLIENT_INFO_REMINDER', defaultClientReminderIntervalHours: 24, defaultClientReminderMaxCount: 3 } };
  if (path.includes('/staff-schedule')) return { contentType: 'application/json', example: { projectId: SAMPLE_UUID, clientDeliveryDays: 30, internalDeliveryDays: 20, clientDueAt: SAMPLE_NOW, internalDueAt: SAMPLE_NOW, deliveryStage: 'IN_PROGRESS' } };
  if (path.includes('/client-requests')) return { contentType: 'application/json', example: method === 'get' ? [{ id: SAMPLE_UUID, projectId: SAMPLE_UUID_2, title: 'ارسال لوگو و رنگ سازمانی', status: 'OPEN', pausesDeliveryTimer: true, smsReminderEnabled: true, smsSentCount: 1, createdAt: SAMPLE_NOW }] : { id: SAMPLE_UUID, title: 'ارسال لوگو و رنگ سازمانی', status: 'OPEN', pausesDeliveryTimer: true } };
  if (path.includes('/revisions')) return { contentType: 'application/json', example: method === 'get' ? [{ id: SAMPLE_UUID, projectId: SAMPLE_UUID_2, sequenceNo: 1, title: 'تغییر فونت تیترها', isBillable: false, status: 'REQUESTED', createdAt: SAMPLE_NOW }] : { id: SAMPLE_UUID, sequenceNo: 1, title: 'تغییر فونت تیترها', isBillable: false, status: 'REQUESTED' } };
  if (path === '/projects/{projectId}/accept') return { contentType: 'application/json', example: { projectId: SAMPLE_UUID, accepted: true, clientAcceptedAt: SAMPLE_NOW, deliveryStage: 'ACCEPTED' } };

  // Sites
  if (path.includes('/sites') || path.includes('/site-links')) return { contentType: 'application/json', example: method === 'get' ? [{ id: SAMPLE_UUID, companyId: SAMPLE_UUID_2, domainAscii: 'example.ir', siteUrl: 'https://example.ir', environment: 'PRODUCTION', status: 'ACTIVE' }] : { id: SAMPLE_UUID, domainAscii: 'example.ir', siteUrl: 'https://example.ir', environment: 'PRODUCTION', status: 'PENDING' } };

  // Public Site
  if (path === '/public/site') return { contentType: 'application/json', example: { sections: { site: { brandName: 'نوژان تک' }, hero: { title: 'طراحی وب‌سایت حرفه‌ای' }, services: { data: [SAMPLE_SERVICE], publishedAt: SAMPLE_NOW } } } };
  if (path.includes('/public-content') || path.includes('/public/content') || path.includes('/portfolio/') || path.includes('/templates/')) return { contentType: 'application/json', example: { key: 'hero', payload: { title: 'طراحی وب‌سایت حرفه‌ای' }, isPublished: true, publishedAt: SAMPLE_NOW } };
  if (path.includes('page-settings') || path.includes('/pages/')) return { contentType: 'application/json', example: { pageKey: 'home', settings: { showPricing: true }, isPublished: true, publishedAt: SAMPLE_NOW } };

  // Catalog & Custom Packages
  if (path === '/public/services' || path === '/admin/services') return { contentType: 'application/json', example: method === 'get' ? [SAMPLE_SERVICE] : SAMPLE_SERVICE };
  if (path === '/public/services/{slug}' || path === '/admin/services/{serviceId}') return { contentType: 'application/json', example: method === 'delete' ? { id: SAMPLE_UUID, deleted: true } : SAMPLE_SERVICE };
  if (path === '/public/services/plans/{planId}/price') return { contentType: 'application/json', example: { planId: SAMPLE_UUID_2, name: 'پلن A سایت شرکتی', billingType: 'FIXED', price: 35000000, currency: 'IRR', deliveryDays: 30, paymentMilestones: SAMPLE_SERVICE_PLAN.paymentMilestones } };
  if (path.includes('/categories') && path.includes('/services/')) return { contentType: 'application/json', example: method === 'get' ? [{ id: SAMPLE_UUID_3, serviceId: SAMPLE_UUID, slug: 'corporate-site', title: 'سایت شرکتی', sortOrder: 1, isPublished: true }] : method === 'delete' ? { id: SAMPLE_UUID_3, deleted: true } : { id: SAMPLE_UUID_3, serviceId: SAMPLE_UUID, slug: 'corporate-site', title: 'سایت شرکتی', sortOrder: 1, isPublished: true } };
  if (path.includes('/plans') && path.includes('/services/')) return { contentType: 'application/json', example: method === 'delete' ? { id: SAMPLE_UUID_2, deleted: true } : SAMPLE_SERVICE_PLAN };
  if (path === '/public/services/{serviceId}/builder') return { contentType: 'application/json', example: { service: { id: SAMPLE_UUID, slug: 'web-design', title: 'طراحی وب‌سایت' }, categories: SAMPLE_SERVICE.categories, capabilities: SAMPLE_SERVICE.capabilities } };
  if (path === '/public/services/{serviceId}/custom-package/estimate') return { contentType: 'application/json', example: { service: { id: SAMPLE_UUID, slug: 'web-design', title: 'طراحی وب‌سایت' }, currency: 'IRR', subtotalAmount: 25000000, requiresOfficialTaxInvoice: true, taxRateBps: 1000, taxAmount: 2500000, totalAmount: 27500000, estimatedDeliveryDays: 17, items: SAMPLE_CUSTOM_PACKAGE.items } };
  if (path === '/admin/custom-packages' && method === 'post') return { contentType: 'application/json', example: { customPackage: SAMPLE_CUSTOM_PACKAGE, customerAccount: { userId: SAMPLE_UUID, phone: '09121112233', created: true }, company: { id: SAMPLE_UUID_2, name: 'شرکت نوژان' }, project: { id: SAMPLE_UUID_3, name: 'سایت اختصاصی', code: 'custom-site' }, contract: SAMPLE_CUSTOM_PACKAGE.contract, invoice: SAMPLE_CUSTOM_PACKAGE.invoice, missingVideoWarnings: [] } };
  if (path.includes('/custom-packages') && path.endsWith('/finalize')) return { contentType: 'application/json', example: { customPackage: SAMPLE_CUSTOM_PACKAGE, contract: SAMPLE_CUSTOM_PACKAGE.contract, invoice: SAMPLE_CUSTOM_PACKAGE.invoice, missingVideoWarnings: [] } };
  if (path.includes('/custom-packages')) return { contentType: 'application/json', example: method === 'get' && !path.includes('{packageId}') ? [SAMPLE_CUSTOM_PACKAGE] : SAMPLE_CUSTOM_PACKAGE };

  // CRM
  if (path === '/public/quotes') return { contentType: 'application/json', example: { id: SAMPLE_UUID, status: 'NEW', createdAt: SAMPLE_NOW } };
  if (path.startsWith('/admin/quote-requests')) return { contentType: 'application/json', example: method === 'get' && !path.includes('{id}') ? { items: [{ id: SAMPLE_UUID, name: 'علی رضایی', phone: '09123456789', status: 'NEW', total: 35000000, currency: 'IRR', createdAt: SAMPLE_NOW }], pagination: SAMPLE_PAGINATION } : { id: SAMPLE_UUID, name: 'علی رضایی', phone: '09123456789', status: 'CONTACTED', createdAt: SAMPLE_NOW } };

  // Contracts
  if (path === '/public/contracts/tax-preview') return { contentType: 'application/json', example: { subtotalAmount: 35000000, requiresOfficialTaxInvoice: true, taxRateBps: 1000, taxAmount: 3500000, totalAmount: 38500000, taxTitle: 'مالیات بر ارزش افزوده' } };
  if (path.includes('/contracts/settings')) return { contentType: 'application/json', example: { id: SAMPLE_UUID, profileType: 'ORGANIZATION', sellerName: 'شرکت فناوری نوژان تک', sellerEconomicCode: '411122223333', officialTaxInvoiceEnabled: true, requirePaymentForPdfDownload: true, defaultTaxRateBps: 1000, taxTitle: 'مالیات بر ارزش افزوده' } };
  if (path.includes('/contracts/locales')) return { contentType: 'application/json', example: { id: SAMPLE_UUID, locale: 'fa', name: 'فارسی', direction: 'RTL', fontSizePt: 11, marginTopMm: 20, contractNoPrefix: 'CNT', invoiceNoPrefix: 'INV', showPageNumbers: true, pageNumberFormat: 'صفحه {page} از {total}' } };
  if (path.includes('/contracts/parameters') || path.endsWith('/parameters')) return { contentType: 'application/json', example: method === 'get' ? [{ id: SAMPLE_UUID, key: 'domain', label: 'دامنه سایت', inputType: 'DOMAIN', collectionStage: 'AFTER_PAYMENT', required: true, blocksPdfDownload: true }] : { id: SAMPLE_UUID, key: 'domain', label: 'دامنه سایت', value: 'example.ir' } };
  if (path.includes('/sign/challenge')) return { contentType: 'application/json', example: { challengeId: SAMPLE_UUID, expiresAt: SAMPLE_NOW } };
  if (path.includes('/contracts/plans/') || path.includes('/templates')) return { contentType: 'application/json', example: { id: SAMPLE_UUID, servicePlanId: SAMPLE_UUID_2, version: 1, title: 'قرارداد استاندارد', locale: 'fa', body: 'متن قرارداد...', contentHash: SAMPLE_HASH, publishedAt: SAMPLE_NOW } };
  if (path.includes('/contracts')) return { contentType: 'application/json', example: method === 'get' && (path === '/admin/contracts' || path === '/projects/{projectId}/contracts') ? { items: [SAMPLE_CONTRACT], pagination: SAMPLE_PAGINATION } : SAMPLE_CONTRACT };

  // Billing, Invoices, Wallet, Subscriptions, Payment Methods
  if (path.includes('/milestones')) return { contentType: 'application/json', example: SAMPLE_SERVICE_PLAN.paymentMilestones };
  if (path.includes('/payments/{milestoneCode}/request')) return { contentType: 'application/json', example: { trackId: 123456789, paymentUrl: 'https://gateway.zibal.ir/start/123456789', amount: 17500000, currency: 'IRR', status: 'PENDING' } };
  if (path === '/billing/zibal/callback') return { contentType: 'application/json', example: { verified: true, status: 'PAID', refNumber: 987654321, contractId: SAMPLE_UUID } };
  if (path.includes('/installments')) return { contentType: 'application/json', example: [{ id: SAMPLE_UUID, contractId: SAMPLE_UUID_2, milestoneCode: 'deposit', title: 'پیش‌پرداخت', amount: 17500000, currency: 'IRR', status: 'PAID', paidAt: SAMPLE_NOW }] };
  if (path.includes('/gateways')) return { contentType: 'application/json', example: { provider: 'ZIBAL', enabled: true, callbackUrl: 'https://example.ir/api/v1/billing/zibal/callback' } };
  if (path.includes('/invoices') && method === 'get' && !path.includes('{invoiceId}')) return { contentType: 'application/json', example: path.startsWith('/admin/') ? { items: [SAMPLE_INVOICE], pagination: SAMPLE_PAGINATION } : [SAMPLE_INVOICE] };
  if (path.includes('/invoices')) return { contentType: 'application/json', example: SAMPLE_INVOICE };
  if (path.includes('/wallet')) return { contentType: 'application/json', example: { companyId: SAMPLE_UUID_2, currency: 'IRR', balance: 50000000, entries: [{ id: SAMPLE_UUID, direction: 'CREDIT', amount: 50000000, sourceType: 'WALLET_TOPUP', bookedAt: SAMPLE_NOW }] } };
  if (path.includes('/profitability')) return { contentType: 'application/json', example: { projectId: SAMPLE_UUID, totalInvoiced: 35000000, totalCollected: 35000000, totalExpenses: 12000000, netProfit: 23000000, marginPercent: 65.71, currency: 'IRR' } };
  if (path.includes('/expenses')) return { contentType: 'application/json', example: { id: SAMPLE_UUID, projectId: SAMPLE_UUID_2, category: 'HOSTING', title: 'خرید سرور سالانه', amount: 6000000, currency: 'IRR', bookedAt: SAMPLE_NOW } };
  if (path.includes('/subscriptions')) return { contentType: 'application/json', example: method === 'get' ? [{ id: SAMPLE_UUID, title: 'پکیج سئو دوماهه', billingPeriod: 'BI_MONTHLY', customIntervalValue: null, price: 25000000, currency: 'IRR', status: 'ACTIVE', currentPeriodEnd: SAMPLE_NOW }] : { id: SAMPLE_UUID, title: 'پکیج سئو دوماهه', billingPeriod: 'BI_MONTHLY', customIntervalValue: null, status: 'ACTIVE', price: 25000000, currency: 'IRR' } };
  if (path.includes('/budget-proposals')) {
    const sampleProposal = {
      id: SAMPLE_UUID,
      projectId: SAMPLE_UUID_2,
      companyId: SAMPLE_UUID_3,
      category: 'REPORTAGE',
      title: 'پکیج رپورتاژ آگهی فروردین ۱۴۰۵',
      periodLabel: 'فروردین ۱۴۰۵',
      items: [{ title: 'رپورتاژ زومیت', targetSite: 'Zoomit', qty: 1, unitPrice: 120000000, lineTotal: 120000000 }],
      subtotalAmount: 120000000,
      taxRateBps: 1000,
      taxAmount: 12000000,
      totalAmount: 132000000,
      currency: 'IRR',
      status: 'AWAITING_CLIENT_APPROVAL',
      invoiceId: null,
      publishedUrlsJson: [],
      createdAt: SAMPLE_NOW,
    };
    if (path.endsWith('/approve')) {
      return {
        contentType: 'application/json',
        example: {
          proposal: { ...sampleProposal, status: 'APPROVED_AWAITING_PAYMENT', invoiceId: SAMPLE_UUID_2 },
          invoice: { id: SAMPLE_UUID_2, invoiceNo: 'PRB-20261228-A1B2C3', status: 'ISSUED', totalAmount: '132000000', currency: 'IRR' },
        },
      };
    }
    return { contentType: 'application/json', example: method === 'get' ? [sampleProposal] : sampleProposal };
  }
  if (path.includes('/payment-methods')) return { contentType: 'application/json', example: method === 'get' ? [{ id: SAMPLE_UUID, code: 'card-to-card', title: 'کارت به کارت', type: 'CARD_TO_CARD', isEnabled: true, requiresReceiptUpload: true, details: { cardNumber: '6037-9911-0000-1111' } }] : { id: SAMPLE_UUID, code: 'card-to-card', title: 'کارت به کارت', isEnabled: true } };
  if (path.includes('/offline-payments')) return { contentType: 'application/json', example: method === 'get' ? [{ id: SAMPLE_UUID, amount: 17500000, currency: 'IRR', trackingCode: 'TRK-998877', status: 'PENDING_REVIEW', createdAt: SAMPLE_NOW }] : { id: SAMPLE_UUID, amount: 17500000, status: 'PENDING_REVIEW', trackingCode: 'TRK-998877' } };

  // Forms
  if (path.includes('/forms') || path.includes('/form-submissions')) return { contentType: 'application/json', example: method === 'get' ? [{ id: SAMPLE_UUID, code: 'website-onboarding', version: 1, title: 'فرم اطلاعات پروژه وب‌سایت', isPublished: true, fields: [{ key: 'target_domain', label: 'دامنه سایت', type: 'domain', contractParameterKey: 'domain', required: true }] }] : { id: SAMPLE_UUID, status: 'SUBMITTED', values: { target_domain: 'example.ir' }, updatedAt: SAMPLE_NOW } };

  // Storage
  if (path === '/storage/assets/upload-limits') return { contentType: 'application/json', example: { globalCeilingBytes: 209715200, globalCeilingMb: 200, categories: [{ category: 'TICKET_ATTACHMENT', label: 'پیوست تیکت', maxFileSizeBytes: 10485760, maxFileSizeMb: 10, allowedMimeTypes: ['image/jpeg', 'image/png', 'application/pdf'] }] } };
  if (path.includes('/storage/backends')) return { contentType: 'application/json', example: method === 'get' ? [{ id: SAMPLE_UUID, code: 'local-default', name: 'سرور اصلی', driverType: 'LOCAL_SERVER', isEnabled: true, isDefault: true, priority: 100 }] : path.endsWith('/test') ? { healthy: true, latencyMs: 4, message: 'OK' } : { id: SAMPLE_UUID, code: 'arvan-s3', driverType: 'S3_COMPATIBLE', isEnabled: true } };
  if (path.includes('/storage/routing-rules')) return { contentType: 'application/json', example: method === 'get' ? [{ category: 'TICKET_ATTACHMENT', replicationMode: 'SINGLE', visibility: 'PRIVATE', optimizationMode: 'HIGH_QUALITY', maxFileSizeBytes: 10485760 }] : { category: 'TICKET_ATTACHMENT', replicationMode: 'SINGLE', maxFileSizeBytes: 10485760 } };
  if (path.includes('/storage/assets') || path.includes('/companies/{companyId}/assets')) return { contentType: 'application/json', example: method === 'get' ? { items: [SAMPLE_ASSET], pagination: SAMPLE_PAGINATION } : path.endsWith('/sync') ? { assetId: SAMPLE_UUID, syncedNow: 1, alreadyInSync: false } : method === 'delete' ? { id: SAMPLE_UUID, archived: true } : SAMPLE_ASSET };

  // Academy
  if (path === '/admin/academy/missing-videos') return { contentType: 'application/json', example: { summary: { totalAlerts: 1, criticalCount: 1, warningCount: 0, affectedProjectCount: 1, affectedCustomCapabilitiesCount: 0 }, alerts: [{ severity: 'CRITICAL', issueCode: 'NO_TUTORIAL_LINKED', actionRequired: 'RECORD_UPLOAD_AND_CREATE_TUTORIAL', messageFa: 'برای قابلیت «ماژول فروشگاه» هیچ ویدئویی متصل نشده است.', capability: { id: SAMPLE_UUID, code: 'shop', name: 'ماژول فروشگاه' } }] } };
  if (path === '/projects/{projectId}/academy/access-status') return { contentType: 'application/json', example: { unlocked: true, clientAccepted: true, isSettled: true, remainingContractAmount: 0, remainingInvoiceAmount: 0, lockReasons: [] } };
  if (path.includes('/academy/tutorials')) return { contentType: 'application/json', example: method === 'get' ? [{ id: SAMPLE_UUID, key: 'shop-products', title: 'آموزش ثبت محصول در فروشگاه', contentType: 'VIDEO', durationMinutes: 12, isPublished: true, progressPercent: 50 }] : { id: SAMPLE_UUID, key: 'shop-products', title: 'آموزش ثبت محصول', isPublished: true } };
  if (path.includes('/capabilities')) return { contentType: 'application/json', example: method === 'get' ? [{ id: SAMPLE_UUID, code: 'shop-module', name: 'ماژول فروشگاه', requiresTraining: true, unitPrice: 15000000, currency: 'IRR', deliveryDaysImpact: 10 }] : { id: SAMPLE_UUID, code: 'shop-module', name: 'ماژول فروشگاه', requiresTraining: true, unitPrice: 15000000 } };

  // Notifications
  if (path === '/notifications/push/vapid-public-key') return { contentType: 'application/json', example: { webPushEnabled: true, vapidPublicKey: 'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U', supportedChannels: ['WEB_PUSH', 'FCM', 'APNS'] } };
  if (path === '/notifications/mine') return { contentType: 'application/json', example: { items: [{ id: SAMPLE_UUID, title: 'بخش جدید پروژه آماده بررسی شماست', body: 'طراحی صفحه اول تکمیل شد.', type: 'TASK_READY_FOR_CLIENT_REVIEW', isRead: false, createdAt: SAMPLE_NOW }], unreadCount: 1, pagination: SAMPLE_PAGINATION } };
  if (path.startsWith('/notifications') || path.startsWith('/admin/notifications')) return { contentType: 'application/json', example: { id: SAMPLE_UUID, ok: true } };

  // Workforce
  if (path === '/staff/tasks/mine') return { contentType: 'application/json', example: { staffMemberId: SAMPLE_UUID, hasActiveTask: true, activeTaskId: SAMPLE_UUID, pendingRevisionCount: 0, canStartNewQueuedTask: false, tasks: [SAMPLE_TASK] } };
  if (path.includes('/workspace')) return { contentType: 'application/json', example: { assignment: { role: 'WEB_DESIGNER', canViewProjectInfo: true, canViewFinancialAmounts: false }, project: { id: SAMPLE_UUID, name: 'سایت شرکتی نوژان', deliveryStage: 'IN_PROGRESS', internalDeliveryDays: 20, internalDueAt: SAMPLE_NOW } } };
  if (path.includes('/tasks') || path.includes('/client-tasks')) return { contentType: 'application/json', example: method === 'get' ? [SAMPLE_TASK] : SAMPLE_TASK };
  if (path.includes('/staff')) return { contentType: 'application/json', example: method === 'get' ? [{ id: SAMPLE_UUID, employeeCode: 'EMP-101', specialty: 'طراح سایت', isActive: true, user: { id: SAMPLE_UUID_2, firstName: 'مریم', lastName: 'احمدی', phone: '09123334455' } }] : { id: SAMPLE_UUID, employeeCode: 'EMP-101', specialty: 'طراح سایت', isActive: true } };

  // SMS & Jobs
  if (path.startsWith('/admin/sms/')) return { contentType: 'application/json', example: path.endsWith('/sync') ? { count: 3 } : [{ id: SAMPLE_UUID, eventKey: 'AUTH_LOGIN', isActive: true, createdAt: SAMPLE_NOW }] };
  if (path === '/admin/jobs/status') return { contentType: 'application/json', example: { schedulerEnabled: true, jobs: [{ key: 'client-reminders', intervalMs: 900000, running: false, lastRunAt: SAMPLE_NOW, lastDurationMs: 42, lastError: null }] } };
  if (path === '/admin/jobs/{jobKey}/run') return { contentType: 'application/json', example: { key: 'client-reminders', ok: true, durationMs: 42, result: { checked: 2, sent: 1, failed: 0 } } };

  // Support Ticketing
  if (path.includes('/ticket-departments')) return { contentType: 'application/json', example: { companyId: SAMPLE_UUID_2, userId: SAMPLE_UUID, restrictTicketDepartments: true, departments: [{ id: SAMPLE_UUID_3, code: 'technical-support', name: 'پشتیبانی فنی' }] } };
  if (path.includes('/departments')) return { contentType: 'application/json', example: method === 'get' ? [{ id: SAMPLE_UUID, code: 'technical-support', name: 'پشتیبانی فنی', routingMode: 'DEPARTMENT_POOL', consumesPlanQuota: true, maxAttachmentSizeBytes: 10485760, maxAttachmentsPerMessage: 5 }] : { id: SAMPLE_UUID, code: 'technical-support', name: 'پشتیبانی فنی', consumesPlanQuota: true, maxAttachmentSizeBytes: 10485760 } };
  if (path === '/projects/{projectId}/support/quota') return { contentType: 'application/json', example: { projectId: SAMPLE_UUID, planName: 'پلن A سایت شرکتی', supportDurationMonths: 6, supportStartsAt: SAMPLE_NOW, supportExpiresAt: SAMPLE_NOW, isSupportActive: true, monthlyTicketLimit: 10, isUnlimited: false, usedThisMonth: 2, remainingMonthlyQuota: 8, bonusCreditsRemaining: 0, rechargePackSize: 5, rechargePrice: 5000000, currency: 'IRR' } };
  if (path.includes('/recharge')) return { contentType: 'application/json', example: { recharge: { id: SAMPLE_UUID, ticketsGranted: 5, ticketsUsed: 0, amount: 5000000, currency: 'IRR', status: 'PENDING_PAYMENT' }, invoice: { id: SAMPLE_UUID_2, invoiceNo: 'INV-20261227-1002', status: 'ISSUED', totalAmount: 5000000 } } };
  if (path.includes('/tickets') && path.endsWith('/messages')) return { contentType: 'application/json', example: SAMPLE_TICKET.messages[0] };
  if (path.includes('/tickets')) return { contentType: 'application/json', example: method === 'get' && !path.includes('{ticketId}') ? [SAMPLE_TICKET] : SAMPLE_TICKET };

  // CMS
  if (path.includes('/article-categories')) return { contentType: 'application/json', example: method === 'get' ? [{ id: SAMPLE_UUID, slug: 'web-design', name: 'طراحی سایت', sortOrder: 1, isPublished: true }] : { id: SAMPLE_UUID, slug: 'web-design', name: 'طراحی سایت', isPublished: true } };
  if (path.includes('/articles')) return { contentType: 'application/json', example: method === 'get' && !path.includes('{slug}') ? { items: [SAMPLE_ARTICLE], pagination: SAMPLE_PAGINATION } : method === 'delete' ? { id: SAMPLE_UUID, deleted: true } : SAMPLE_ARTICLE };

  // Comments
  if (path.includes('/comments/settings')) {
    const sampleSettings = { scopeKey: 'GLOBAL', commentsEnabled: true, requireApproval: true, autoApproveVerifiedUsers: false, allowGuestComments: true, allowRatings: true, maxNestingDepth: 5, maxBodyLength: 2000, maxLinksAllowed: 2, editWindowMinutes: 15, blockedWords: [] };
    return { contentType: 'application/json', example: path === '/admin/comments/settings' ? { defaults: sampleSettings, overrides: [sampleSettings] } : sampleSettings };
  }
  if (path === '/admin/comments/stats') return { contentType: 'application/json', example: { total: 42, byStatus: { PENDING: 5, APPROVED: 34, REJECTED: 1, SPAM: 2, HIDDEN: 0 }, reportedCount: 1 } };
  if (path.endsWith('/react')) return { contentType: 'application/json', example: { commentId: SAMPLE_UUID, likesCount: 4, dislikesCount: 0, myReaction: 'LIKE' } };
  if (path.endsWith('/report')) return { contentType: 'application/json', example: { commentId: SAMPLE_UUID, reported: true, reportsCount: 1 } };
  if (path.endsWith('/bulk-moderate')) return { contentType: 'application/json', example: { action: 'APPROVE', affectedCount: 3 } };
  if (path.endsWith('/pin')) return { contentType: 'application/json', example: { id: SAMPLE_UUID, isPinned: true } };
  if (path.includes('/comments')) {
    const sampleComment = {
      id: SAMPLE_UUID,
      targetType: 'PORTFOLIO',
      targetId: 'shop-demo-1',
      parentId: null,
      rootId: SAMPLE_UUID,
      depth: 0,
      author: { userId: null, displayName: 'سارا محمدی', isVerifiedUser: false, isOfficialStaff: false },
      body: 'نمونه کار بسیار حرفه‌ای و سریع بود!',
      rating: 5,
      status: 'APPROVED',
      isPinned: false,
      isOfficialReply: false,
      likesCount: 3,
      dislikesCount: 0,
      myReaction: null,
      canEdit: false,
      canDelete: false,
      editedAt: null,
      createdAt: SAMPLE_NOW,
      replies: [],
    };
    if (path === '/public/comments/{targetType}/{targetId}') {
      return { contentType: 'application/json', example: { items: [sampleComment], pagination: SAMPLE_PAGINATION, stats: { totalApproved: 1, totalRoots: 1, averageRating: 5, ratingCount: 1 }, settings: { commentsEnabled: true, requireApproval: true, allowGuestComments: true, allowRatings: true, maxNestingDepth: 5, maxBodyLength: 2000 } } };
    }
    if (path === '/admin/comments' && method === 'get') {
      return { contentType: 'application/json', example: { items: [{ ...sampleComment, authorIp: '5.22.0.1', reportsCount: 0 }], pagination: SAMPLE_PAGINATION } };
    }
    if (method === 'delete') return { contentType: 'application/json', example: { id: SAMPLE_UUID, deleted: true } };
    return { contentType: 'application/json', example: sampleComment };
  }

  return { contentType: 'application/json', example: { id: SAMPLE_UUID, ok: true, timestamp: SAMPLE_NOW } };
}

export function enrichOpenApiDocument<T extends { paths: Record<string, Record<string, Record<string, unknown>>> }>(doc: T): T {
  const cloned = structuredClone(doc);

  for (const [pathKey, methods] of Object.entries(cloned.paths)) {
    for (const [methodKey, op] of Object.entries(methods)) {
      const m = methodKey.toLowerCase();

      // 1) Enrich any requestBody that has an example but empty/generic schema.properties
      const reqBody = op.requestBody as { content?: Record<string, { schema?: Record<string, unknown>; example?: unknown }> } | undefined;
      const jsonReq = reqBody?.content?.['application/json'];
      if (jsonReq && jsonReq.example !== undefined) {
        const schema = jsonReq.schema;
        const hasProps = schema && typeof schema.properties === 'object' && schema.properties !== null && Object.keys(schema.properties as Record<string, unknown>).length > 0;
        if (!hasProps) {
          jsonReq.schema = inferOpenApiSchema(jsonReq.example);
        }
      }

      // 2) Enrich 200 / 201 / 202 responses with real typed JSON schema + realistic example (or binary schema)
      const responses = op.responses as Record<string, Record<string, unknown>> | undefined;
      if (!responses) continue;

      for (const code of ['200', '201', '202']) {
        const resObj = responses[code];
        if (!resObj || resObj.content) continue;

        const resolved = resolveResponseExample(m, pathKey);
        if (resolved.isBinary) {
          resObj.content = {
            [resolved.contentType]: {
              schema: { type: 'string', format: 'binary' },
            },
          };
        } else {
          resObj.content = {
            'application/json': {
              schema: inferOpenApiSchema(resolved.example),
              example: resolved.example,
            },
          };
        }
      }
    }
  }

  return cloned;
}
