import { enrichOpenApiDocument } from './openapi.enrichment.js';

const uuidParam = (name: string, description: string) => ({
  name,
  in: 'path' as const,
  required: true,
  description,
  schema: { type: 'string', format: 'uuid' },
});

const strParam = (name: string, description: string, enumValues?: readonly string[]) => ({
  name,
  in: 'path' as const,
  required: true,
  description,
  schema: enumValues ? { type: 'string', enum: [...enumValues] } : { type: 'string' },
});

const queryParam = (name: string, description: string, schema: Record<string, unknown>, required = false) => ({
  name,
  in: 'query' as const,
  required,
  description,
  schema,
});

const jsonBody = (schema: Record<string, unknown>, example: unknown) => ({
  required: true,
  content: {
    'application/json': {
      schema,
      example,
    },
  },
});

const errorRef = {
  content: {
    'application/json': {
      schema: { $ref: '#/components/schemas/ErrorEnvelope' },
    },
  },
};

const stdResponses = (successCode: '200' | '201' | '202' | '204', description: string, secured = false) => ({
  [successCode]: { description },
  '400': { description: 'Validation error', ...errorRef },
  ...(secured
    ? {
        '401': { description: 'Authentication required or session invalid', ...errorRef },
        '403': { description: 'Insufficient permission for requested scope', ...errorRef },
      }
    : {}),
  '404': { description: 'Resource not found', ...errorRef },
});

const bearer = [{ bearerAuth: [] }];

const PUBLIC_KEYS = [
  'site', 'hero', 'services', 'pricing', 'portfolio', 'templates',
  'team', 'testimonials', 'faqs', 'process', 'seo',
] as const;

const QUOTE_STATUSES = ['NEW', 'CONTACTED', 'IN_PROGRESS', 'QUOTED', 'ACCEPTED', 'REJECTED', 'CLOSED'] as const;

const RAW_OPENAPI_DOCUMENT = {
  openapi: '3.1.0',
  info: {
    title: 'Noujan Tech OS Core API',
    version: '1.0.0',
    description:
      'Core HTTP API contract (Phase 1 / P0) for Noujan Tech OS. All monetary amounts are in IRR (Rial) stored as BIGINT.',
  },
  servers: [{ url: '/api/v1', description: 'API v1' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        description: 'Opaque session access token issued by POST /auth/otp/verify',
      },
    },
    schemas: {
      ErrorEnvelope: {
        type: 'object',
        required: ['code', 'message', 'fieldErrors', 'requestId'],
        properties: {
          code: { type: 'string', example: 'VALIDATION_FAILED' },
          message: { type: 'string', example: 'Validation failed (uuid is expected)' },
          fieldErrors: {
            type: 'array',
            items: {
              type: 'object',
              required: ['field', 'code'],
              properties: {
                field: { type: 'string' },
                code: { type: 'string' },
              },
            },
          },
          requestId: { type: 'string', format: 'uuid' },
        },
      },
      RoleAccessRequest: {
        type: 'object',
        required: ['phone', 'code', 'name', 'permissionCodes'],
        properties: {
          phone: { type: 'string', example: '09123456789' },
          code: { type: 'string', pattern: '^[a-z][a-z0-9-]{1,79}$', example: 'project-manager' },
          name: { type: 'string', maxLength: 100, example: 'Project Manager' },
          permissionCodes: {
            type: 'array',
            items: { type: 'string' },
            example: ['projects.read'],
          },
        },
      },
    },
  },
  paths: {
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'Liveness & PostgreSQL readiness check',
        responses: {
          '200': { description: 'Service and database healthy' },
          '503': { description: 'Database unavailable', ...errorRef },
        },
      },
    },
    '/openapi.json': {
      get: {
        tags: ['Health'],
        summary: 'OpenAPI 3.1 contract document',
        responses: { '200': { description: 'OpenAPI 3.1 JSON specification' } },
      },
    },

    // Identity & Sessions
    '/auth/otp/request': {
      post: {
        tags: ['Identity'],
        summary: 'Request login OTP',
        requestBody: jsonBody(
          { type: 'object', required: ['phone'], properties: { phone: { type: 'string' } } },
          { phone: '09123456789' },
        ),
        responses: {
          ...stdResponses('202', 'Generic OTP request accepted'),
          '429': { description: 'OTP resend cooldown or IP rate limit exceeded', ...errorRef },
        },
      },
    },
    '/auth/otp/verify': {
      post: {
        tags: ['Identity'],
        summary: 'Verify login OTP and issue session token',
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['phone', 'code'],
            properties: { phone: { type: 'string' }, code: { type: 'string' } },
          },
          { phone: '09123456789', code: '123456' },
        ),
        responses: stdResponses('200', 'Authenticated user + Bearer accessToken'),
      },
    },
    '/auth/me': {
      get: {
        tags: ['Identity'],
        security: bearer,
        summary: 'Current user profile, memberships and effective permissions',
        responses: stdResponses('200', 'Authenticated user profile and permissions', true),
      },
      patch: {
        tags: ['Identity'],
        security: bearer,
        summary: 'Update own profile (firstName, lastName, email) with full old/new diff + IP audit log (direct phone changes are blocked)',
        requestBody: jsonBody(
          {
            type: 'object',
            properties: {
              firstName: { type: ['string', 'null'], maxLength: 100 },
              lastName: { type: ['string', 'null'], maxLength: 100 },
              email: { type: ['string', 'null'], format: 'email' },
            },
          },
          { firstName: 'علی', lastName: 'رضایی', email: 'ali@example.ir' },
        ),
        responses: stdResponses('200', 'Profile updated and audited', true),
      },
    },
    '/auth/phone-change/status': {
      get: {
        tags: ['Identity'],
        security: bearer,
        summary: 'Check whether the company has unlocked a one-time phone number change window for the current user',
        responses: stdResponses('200', 'Phone change request status', true),
      },
    },
    '/auth/phone-change/requests': {
      post: {
        tags: ['Identity'],
        security: bearer,
        summary: 'Request company approval to unlock a one-time phone number change',
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['reason'],
            properties: {
              reason: { type: 'string', minLength: 5, maxLength: 1000 },
              proposedNewPhone: { type: 'string', example: '09120000001' },
            },
          },
          { reason: 'شماره موبایل قبلی واگذار شده و نیاز به تغییر یک‌مرتبه‌ای دارم.', proposedNewPhone: '09120000001' },
        ),
        responses: stdResponses('201', 'Phone change request submitted', true),
      },
    },
    '/auth/phone-change/challenge': {
      post: {
        tags: ['Identity'],
        security: bearer,
        summary: 'Send OTP to the new phone number (only allowed while a company-approved one-time unlock window is active)',
        requestBody: jsonBody(
          { type: 'object', required: ['newPhone'], properties: { newPhone: { type: 'string', example: '09120000001' } } },
          { newPhone: '09120000001' },
        ),
        responses: stdResponses('202', 'OTP sent to new phone', true),
      },
    },
    '/auth/phone-change/confirm': {
      post: {
        tags: ['Identity'],
        security: bearer,
        summary: 'Verify OTP and atomically complete the one-time phone number change (consumes unlock window, revokes other sessions, logs old/new phone + IP)',
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['challengeId', 'code'],
            properties: { challengeId: { type: 'string', format: 'uuid' }, code: { type: 'string', example: '123456' } },
          },
          { challengeId: '123e4567-e89b-42d3-a456-426614174000', code: '123456' },
        ),
        responses: stdResponses('200', 'Phone number changed', true),
      },
    },
    '/auth/permissions': {
      get: {
        tags: ['Identity'],
        security: bearer,
        summary: 'Permission catalog grouped by moduleKey for UI menus and delegation',
        responses: stdResponses('200', 'Permission catalog', true),
      },
    },
    '/auth/context/switch': {
      post: {
        tags: ['Identity'],
        security: bearer,
        summary: 'Switch active company/project context',
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['companyId', 'projectId'],
            properties: {
              companyId: { type: ['string', 'null'], format: 'uuid' },
              projectId: { type: ['string', 'null'], format: 'uuid' },
            },
          },
          { companyId: '123e4567-e89b-42d3-a456-426614174000', projectId: null },
        ),
        responses: stdResponses('200', 'Active context updated', true),
      },
    },
    '/auth/sessions': {
      get: {
        tags: ['Identity'],
        security: bearer,
        summary: 'List active sessions for current user',
        responses: stdResponses('200', 'Active sessions list', true),
      },
    },
    '/auth/sessions/{sessionId}/revoke': {
      post: {
        tags: ['Identity'],
        security: bearer,
        summary: 'Revoke one of own sessions',
        parameters: [uuidParam('sessionId', 'Target session UUID')],
        requestBody: {
          required: false,
          content: {
            'application/json': {
              schema: { type: 'object', properties: { reason: { type: 'string', maxLength: 150 } } },
              example: { reason: 'LOST_DEVICE' },
            },
          },
        },
        responses: stdResponses('200', 'Session revoked', true),
      },
    },
    '/auth/logout': {
      post: {
        tags: ['Identity'],
        security: bearer,
        summary: 'Revoke current session',
        responses: stdResponses('204', 'Logged out', true),
      },
    },

    // Authorization (Admin Staff)
    '/admin/audit/logs': {
      get: {
        tags: ['Audit'],
        security: bearer,
        summary: 'Search and filter system-wide user & admin activity logs by actor, action, resource, IP, status, date range, and text (requires audit.read)',
        parameters: [
          queryParam('actorId', 'Filter by user UUID', { type: 'string', format: 'uuid' }),
          queryParam('action', 'Filter by action substring (e.g. user.profile.updated)', { type: 'string' }),
          queryParam('resourceType', 'Filter by resource type (e.g. User, CustomerContract, Invoice)', { type: 'string' }),
          queryParam('resourceId', 'Filter by resource ID', { type: 'string' }),
          queryParam('ipAddress', 'Filter by exact client IP', { type: 'string' }),
          queryParam('status', 'Filter by audit status', { type: 'string', enum: ['SUCCESS', 'FAILURE', 'DENIED'] }),
          queryParam('from', 'Start ISO timestamp', { type: 'string', format: 'date-time' }),
          queryParam('to', 'End ISO timestamp', { type: 'string', format: 'date-time' }),
          queryParam('q', 'Free-text search', { type: 'string' }),
          queryParam('page', 'Page number (>= 1)', { type: 'integer', default: 1 }),
          queryParam('limit', 'Page size (1..100)', { type: 'integer', default: 30 }),
        ],
        responses: stdResponses('200', 'Paginated audit logs with actor details', true),
      },
    },
    '/admin/audit/stats': {
      get: {
        tags: ['Audit'],
        security: bearer,
        summary: 'Read hot audit table row count, eligible prune count, and cold archive storage stats (requires audit.read)',
        responses: stdResponses('200', 'Audit database health & archive stats', true),
      },
    },
    '/admin/audit/retention-policy': {
      get: {
        tags: ['Audit'],
        security: bearer,
        summary: 'Read hot/critical audit log retention policy (requires audit.read)',
        responses: stdResponses('200', 'Audit retention policy', true),
      },
      put: {
        tags: ['Audit'],
        security: bearer,
        summary: 'Configure hot/critical retention days, batch size, and gzip archive-before-purge policy (requires audit.manage)',
        requestBody: jsonBody(
          {
            type: 'object',
            properties: {
              hotRetentionDays: { type: 'integer', minimum: 7, maximum: 3650, default: 90 },
              criticalRetentionDays: { type: 'integer', minimum: 30, maximum: 3650, default: 365 },
              archiveBeforePurge: { type: 'boolean', default: true },
              maxBatchSize: { type: 'integer', minimum: 100, maximum: 50000, default: 5000 },
              captureHttpMutations: { type: 'boolean', default: true },
            },
          },
          { hotRetentionDays: 90, criticalRetentionDays: 365, archiveBeforePurge: true, maxBatchSize: 5000 },
        ),
        responses: stdResponses('200', 'Audit retention policy updated', true),
      },
    },
    '/admin/audit/archives': {
      get: {
        tags: ['Audit'],
        security: bearer,
        summary: 'List cold gzipped NDJSON audit archives with SHA-256 checksums (requires audit.read)',
        responses: stdResponses('200', 'Cold audit archives list', true),
      },
    },
    '/admin/audit/archives/{archiveId}/download': {
      get: {
        tags: ['Audit'],
        security: bearer,
        summary: 'Download a SHA-256-verified .ndjson.gz cold audit log archive (requires audit.read)',
        parameters: [uuidParam('archiveId', 'Audit log archive UUID')],
        responses: { '200': { description: 'Gzipped NDJSON audit archive stream' }, '404': { description: 'Archive not found', ...errorRef } },
      },
    },
    '/admin/audit/maintenance/archive-and-prune': {
      post: {
        tags: ['Audit'],
        security: bearer,
        summary: 'Archive aged hot audit logs into compressed .ndjson.gz and prune them from PostgreSQL to prevent DB bloat (supports dryRun; requires audit.manage)',
        requestBody: jsonBody(
          { type: 'object', properties: { dryRun: { type: 'boolean', default: false } } },
          { dryRun: true },
        ),
        responses: stdResponses('200', 'Archive and prune summary', true),
      },
    },
    '/admin/audit/phone-change-requests': {
      get: {
        tags: ['Audit'],
        security: bearer,
        summary: 'List customer phone number change requests (requires audit.manage)',
        parameters: [
          queryParam('status', 'Filter by request status', { type: 'string', enum: ['PENDING_APPROVAL', 'APPROVED_UNLOCKED', 'COMPLETED', 'REJECTED', 'EXPIRED', 'CANCELLED'] }),
        ],
        responses: stdResponses('200', 'Phone change requests', true),
      },
    },
    '/admin/audit/phone-change-requests/{requestId}/review': {
      post: {
        tags: ['Audit'],
        security: bearer,
        summary: 'Approve (unlock one-time time-limited change window) or reject a customer phone change request (requires audit.manage)',
        parameters: [uuidParam('requestId', 'Phone change request UUID')],
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['decision'],
            properties: {
              decision: { type: 'string', enum: ['APPROVE_UNLOCK', 'REJECT'] },
              unlockHours: { type: 'integer', minimum: 1, maximum: 168, default: 24 },
              note: { type: 'string', maxLength: 1000 },
            },
          },
          { decision: 'APPROVE_UNLOCK', unlockHours: 24, note: 'هویت کارفرما تلفنی تایید شد؛ مجوز تغییر یک‌مرتبه‌ای باز شد.' },
        ),
        responses: stdResponses('200', 'Phone change request reviewed', true),
      },
    },
    '/admin/access/staff/{userId}': {
      get: {
        tags: ['Authorization'],
        security: bearer,
        summary: 'Inspect staff system access (requires admin.roles.manage)',
        parameters: [uuidParam('userId', 'Staff user UUID')],
        responses: stdResponses('200', 'Staff roles and permissions', true),
      },
      put: {
        tags: ['Authorization'],
        security: bearer,
        summary: 'Replace staff system permissions (requires admin.roles.manage)',
        parameters: [uuidParam('userId', 'Staff user UUID')],
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['name', 'permissionCodes'],
            properties: {
              name: { type: 'string', maxLength: 100 },
              permissionCodes: { type: 'array', items: { type: 'string' } },
            },
          },
          { name: 'Content & Sales Staff', permissionCodes: ['public-content.manage', 'quote-requests.manage'] },
        ),
        responses: stdResponses('200', 'Staff permissions updated', true),
      },
    },

    // Companies
    '/admin/companies': {
      post: {
        tags: ['Companies'],
        security: bearer,
        summary: 'Create company with owner membership (requires companies.manage)',
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['name', 'ownerPhone'],
            properties: {
              name: { type: 'string', maxLength: 200 },
              ownerPhone: { type: 'string' },
              customerType: { type: 'string', enum: ['INDIVIDUAL', 'ORGANIZATION'], default: 'INDIVIDUAL' },
              industry: { type: 'string', example: 'ecommerce' },
            },
          },
          { name: 'Example Co', ownerPhone: '09123456789', customerType: 'ORGANIZATION', industry: 'ecommerce' },
        ),
        responses: stdResponses('201', 'Company created with owner role', true),
      },
    },
    '/admin/companies/{companyId}/billing-profile/kyc': {
      patch: {
        tags: ['Companies'],
        security: bearer,
        summary: 'Verify or reject company billing profile KYC (requires companies.manage)',
        parameters: [uuidParam('companyId', 'Company UUID')],
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['kycStatus'],
            properties: {
              kycStatus: { type: 'string', enum: ['VERIFIED', 'REJECTED'] },
              note: { type: 'string', maxLength: 500 },
            },
          },
          { kycStatus: 'VERIFIED', note: 'Official gazette verified' },
        ),
        responses: stdResponses('200', 'KYC review recorded', true),
      },
    },
    '/companies/{companyId}/billing-profile': {
      get: {
        tags: ['Companies'],
        security: bearer,
        summary: 'Get current versioned legal/billing profile & history (requires company.billing_profile.read)',
        parameters: [uuidParam('companyId', 'Company UUID')],
        responses: stdResponses('200', 'Company billing profile', true),
      },
      put: {
        tags: ['Companies'],
        security: bearer,
        summary: 'Create a new versioned legal/billing profile for INDIVIDUAL or ORGANIZATION (requires company.billing_profile.manage)',
        parameters: [uuidParam('companyId', 'Company UUID')],
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['customerType', 'legalFullName'],
            properties: {
              customerType: { type: 'string', enum: ['INDIVIDUAL', 'ORGANIZATION'] },
              industry: { type: 'string', example: 'education' },
              legalFullName: { type: 'string', maxLength: 200 },
              nationalId: { type: 'string', description: '10-digit Iranian national ID (required for INDIVIDUAL)' },
              companyNationalId: { type: 'string', description: '11-digit organization national ID (required for ORGANIZATION)' },
              registrationNo: { type: 'string' },
              economicCode: { type: 'string' },
              postalCode: { type: 'string' },
              address: { type: 'string' },
              representativeName: { type: 'string', description: 'Required for ORGANIZATION' },
              representativeRole: { type: 'string' },
              representativePhone: { type: 'string' },
            },
          },
          {
            customerType: 'ORGANIZATION',
            industry: 'education',
            legalFullName: 'Noujan Education Institute',
            companyNationalId: '14001234567',
            registrationNo: '543210',
            economicCode: '411122223333',
            postalCode: '1991712345',
            address: 'Tehran, Valiasr St.',
            representativeName: 'Reza Mohseni',
            representativeRole: 'CEO',
            representativePhone: '09123456789',
          },
        ),
        responses: stdResponses('200', 'Versioned billing profile saved', true),
      },
    },
    '/companies/{companyId}/members': {
      get: {
        tags: ['Companies'],
        security: bearer,
        summary: 'List active company members (requires company.members.read)',
        parameters: [uuidParam('companyId', 'Company UUID')],
        responses: stdResponses('200', 'Company members', true),
      },
    },
    '/companies/{companyId}/members/access': {
      put: {
        tags: ['Companies'],
        security: bearer,
        summary: 'Grant or update company member access (requires company.members.manage)',
        parameters: [uuidParam('companyId', 'Company UUID')],
        requestBody: jsonBody(
          { $ref: '#/components/schemas/RoleAccessRequest' },
          { phone: '09120001122', code: 'finance-viewer', name: 'Finance Viewer', permissionCodes: ['company.billing.read'] },
        ),
        responses: stdResponses('200', 'Company member access granted', true),
      },
    },
    '/companies/{companyId}/members/{userId}': {
      delete: {
        tags: ['Companies'],
        security: bearer,
        summary: 'Remove company member & revoke scoped context (requires company.members.manage)',
        parameters: [
          uuidParam('companyId', 'Company UUID'),
          uuidParam('userId', 'Member user UUID'),
        ],
        responses: stdResponses('200', 'Company member removed', true),
      },
    },
    '/companies/{companyId}/members/{userId}/roles/{roleId}': {
      delete: {
        tags: ['Companies'],
        security: bearer,
        summary: 'Revoke a specific company role (requires company.members.manage)',
        parameters: [
          uuidParam('companyId', 'Company UUID'),
          uuidParam('userId', 'Member user UUID'),
          uuidParam('roleId', 'Company role UUID'),
        ],
        responses: stdResponses('200', 'Company role revoked', true),
      },
    },

    // Projects
    '/companies/{companyId}/projects': {
      get: {
        tags: ['Projects'],
        security: bearer,
        summary: 'List active company projects (requires projects.read)',
        parameters: [uuidParam('companyId', 'Company UUID')],
        responses: stdResponses('200', 'Company projects', true),
      },
      post: {
        tags: ['Projects'],
        security: bearer,
        summary: 'Create company project (requires projects.manage)',
        parameters: [uuidParam('companyId', 'Company UUID')],
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['name', 'code'],
            properties: {
              name: { type: 'string', maxLength: 150 },
              code: { type: 'string', pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$' },
              industry: { type: 'string', example: 'ecommerce', description: 'Optional project guild/industry override (e.g. ecommerce, education, corporate)' },
            },
          },
          { name: 'Online Academy', code: 'online-academy', industry: 'education' },
        ),
        responses: stdResponses('201', 'Project created', true),
      },
    },
    '/projects/{projectId}/members': {
      get: {
        tags: ['Projects'],
        security: bearer,
        summary: 'List active project members (requires project.members.manage)',
        parameters: [uuidParam('projectId', 'Project UUID')],
        responses: stdResponses('200', 'Project members', true),
      },
    },
    '/projects/{projectId}/members/access': {
      put: {
        tags: ['Projects'],
        security: bearer,
        summary: 'Grant or update project member access (requires project.members.manage)',
        parameters: [uuidParam('projectId', 'Project UUID')],
        requestBody: jsonBody(
          { $ref: '#/components/schemas/RoleAccessRequest' },
          { phone: '09120001122', code: 'site-editor', name: 'Site Editor', permissionCodes: ['project.read', 'project.sites.read'] },
        ),
        responses: stdResponses('200', 'Project member access granted', true),
      },
    },
    '/projects/{projectId}/members/{userId}': {
      delete: {
        tags: ['Projects'],
        security: bearer,
        summary: 'Remove project member (requires project.members.manage)',
        parameters: [
          uuidParam('projectId', 'Project UUID'),
          uuidParam('userId', 'Member user UUID'),
        ],
        responses: stdResponses('200', 'Project member removed', true),
      },
    },
    '/projects/{projectId}/members/{userId}/roles/{roleId}': {
      delete: {
        tags: ['Projects'],
        security: bearer,
        summary: 'Revoke a specific project role (requires project.members.manage)',
        parameters: [
          uuidParam('projectId', 'Project UUID'),
          uuidParam('userId', 'Member user UUID'),
          uuidParam('roleId', 'Project role UUID'),
        ],
        responses: stdResponses('200', 'Project role revoked', true),
      },
    },

    // Sites
    '/companies/{companyId}/sites': {
      get: {
        tags: ['Sites'],
        security: bearer,
        summary: 'List company sites (requires sites.read)',
        parameters: [uuidParam('companyId', 'Company UUID')],
        responses: stdResponses('200', 'Registered company sites', true),
      },
      post: {
        tags: ['Sites'],
        security: bearer,
        summary: 'Register a company site (requires sites.manage)',
        parameters: [uuidParam('companyId', 'Company UUID')],
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['domain'],
            properties: {
              domain: { type: 'string', example: 'example.ir' },
              siteUrl: { type: 'string', format: 'uri', example: 'https://example.ir' },
              environment: { type: 'string', enum: ['PRODUCTION', 'STAGING'], default: 'PRODUCTION' },
            },
          },
          { domain: 'example.ir', siteUrl: 'https://example.ir', environment: 'PRODUCTION' },
        ),
        responses: stdResponses('201', 'Site registered', true),
      },
    },
    '/projects/{projectId}/site-links': {
      get: {
        tags: ['Sites'],
        security: bearer,
        summary: 'List sites linked to project (requires project.sites.read)',
        parameters: [uuidParam('projectId', 'Project UUID')],
        responses: stdResponses('200', 'Linked project sites', true),
      },
      post: {
        tags: ['Sites'],
        security: bearer,
        summary: 'Link same-company site to project (requires project.sites.manage)',
        parameters: [uuidParam('projectId', 'Project UUID')],
        requestBody: jsonBody(
          { type: 'object', required: ['siteId'], properties: { siteId: { type: 'string', format: 'uuid' } } },
          { siteId: '123e4567-e89b-42d3-a456-426614174000' },
        ),
        responses: stdResponses('201', 'Site linked to project', true),
      },
    },

    // Public Site & Admin Content
    '/public/site': {
      get: {
        tags: ['Public Site'],
        summary: 'Get all published public sections in one payload',
        responses: stdResponses('200', 'Published sections map'),
      },
    },
    '/public/content/{key}': {
      get: {
        tags: ['Public Site'],
        summary: 'Get one published content section',
        parameters: [strParam('key', 'Content section key', PUBLIC_KEYS)],
        responses: stdResponses('200', 'Published section payload'),
      },
    },
    '/public/pages/{pageKey}/settings': {
      get: {
        tags: ['Public Site'],
        summary: 'Get published page settings',
        parameters: [strParam('pageKey', 'Page slug (e.g. home, services, pricing, contact)')],
        responses: stdResponses('200', 'Published page settings'),
      },
    },
    '/public/portfolio/{slug}': {
      get: {
        tags: ['Public Site'],
        summary: 'Get one published portfolio entry by slug',
        parameters: [strParam('slug', 'Portfolio item slug')],
        responses: stdResponses('200', 'Portfolio item'),
      },
    },
    '/public/templates/{slug}': {
      get: {
        tags: ['Public Site'],
        summary: 'Get one published template entry by slug',
        parameters: [strParam('slug', 'Template item slug')],
        responses: stdResponses('200', 'Template item'),
      },
    },
    '/admin/public-content': {
      get: {
        tags: ['Public Site'],
        security: bearer,
        summary: 'List all saved content sections including drafts (requires public-content.manage)',
        responses: stdResponses('200', 'Saved content sections', true),
      },
    },
    '/admin/public-content/{key}': {
      get: {
        tags: ['Public Site'],
        security: bearer,
        summary: 'Read one saved content section (requires public-content.manage)',
        parameters: [strParam('key', 'Content section key', PUBLIC_KEYS)],
        responses: stdResponses('200', 'Saved section', true),
      },
      put: {
        tags: ['Public Site'],
        security: bearer,
        summary: 'Save/publish a content section (requires public-content.manage)',
        parameters: [strParam('key', 'Content section key', PUBLIC_KEYS)],
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['isPublished', 'data'],
            properties: { isPublished: { type: 'boolean' }, data: { type: ['object', 'array'] } },
          },
          { isPublished: true, data: { title: 'Noujan Tech', subtitle: 'Agency OS' } },
        ),
        responses: stdResponses('200', 'Content saved', true),
      },
    },
    '/admin/page-settings': {
      get: {
        tags: ['Public Site'],
        security: bearer,
        summary: 'List all page settings (requires public-content.manage)',
        responses: stdResponses('200', 'Page settings list', true),
      },
    },
    '/admin/page-settings/{pageKey}': {
      get: {
        tags: ['Public Site'],
        security: bearer,
        summary: 'Read settings for a pageKey (requires public-content.manage)',
        parameters: [strParam('pageKey', 'Page slug (e.g. home, pricing)')],
        responses: stdResponses('200', 'Page settings', true),
      },
      put: {
        tags: ['Public Site'],
        security: bearer,
        summary: 'Save/publish page settings (requires public-content.manage)',
        parameters: [strParam('pageKey', 'Page slug (e.g. home, pricing)')],
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['isPublished', 'settings'],
            properties: { isPublished: { type: 'boolean' }, settings: { type: 'object' } },
          },
          { isPublished: true, settings: { showHeroStats: true } },
        ),
        responses: stdResponses('200', 'Page settings saved', true),
      },
    },

    // Catalog
    '/public/services': {
      get: {
        tags: ['Catalog'],
        summary: 'List published services and their published plans',
        responses: stdResponses('200', 'Published services'),
      },
    },
    '/public/services/{slug}': {
      get: {
        tags: ['Catalog'],
        summary: 'Get one published service by slug',
        parameters: [strParam('slug', 'Service URL slug')],
        responses: stdResponses('200', 'Published service'),
      },
    },
    '/public/services/plans/{planId}/price': {
      get: {
        tags: ['Catalog'],
        summary: 'Get published plan price (IRR)',
        parameters: [uuidParam('planId', 'Service plan UUID')],
        responses: stdResponses('200', 'Published plan pricing'),
      },
    },
    '/admin/services': {
      get: {
        tags: ['Catalog'],
        security: bearer,
        summary: 'List all services and plans including drafts (requires catalog.manage)',
        responses: stdResponses('200', 'Admin service catalog', true),
      },
      post: {
        tags: ['Catalog'],
        security: bearer,
        summary: 'Create a service (requires catalog.manage)',
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['slug', 'title', 'summary', 'description'],
            properties: {
              slug: { type: 'string' },
              title: { type: 'string' },
              summary: { type: 'string' },
              description: { type: 'string' },
              features: { type: 'array', items: { type: 'string' } },
              sortOrder: { type: 'integer' },
              isFeatured: { type: 'boolean' },
              isPublished: { type: 'boolean' },
            },
          },
          {
            slug: 'corporate-website',
            title: 'Corporate Website',
            summary: 'Custom WordPress & Next.js corporate sites',
            description: 'Full design, SEO foundation, and managed hosting.',
            features: ['Responsive UI', 'Technical SEO'],
            isPublished: true,
          },
        ),
        responses: stdResponses('201', 'Service created', true),
      },
    },
    '/admin/services/{serviceId}': {
      get: {
        tags: ['Catalog'],
        security: bearer,
        summary: 'Get service and plans (requires catalog.manage)',
        parameters: [uuidParam('serviceId', 'Service UUID')],
        responses: stdResponses('200', 'Service details', true),
      },
      patch: {
        tags: ['Catalog'],
        security: bearer,
        summary: 'Update service fields (requires catalog.manage)',
        parameters: [uuidParam('serviceId', 'Service UUID')],
        requestBody: jsonBody(
          { type: 'object', properties: { title: { type: 'string' }, isPublished: { type: 'boolean' } } },
          { isPublished: true },
        ),
        responses: stdResponses('200', 'Service updated', true),
      },
      delete: {
        tags: ['Catalog'],
        security: bearer,
        summary: 'Soft-delete service and its plans (requires catalog.manage)',
        parameters: [uuidParam('serviceId', 'Service UUID')],
        responses: stdResponses('200', 'Service soft-deleted', true),
      },
    },
    '/admin/services/{serviceId}/plans': {
      post: {
        tags: ['Catalog'],
        security: bearer,
        summary: 'Create a plan under a service (requires catalog.manage)',
        parameters: [uuidParam('serviceId', 'Service UUID')],
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['slug', 'name', 'price'],
            properties: {
              slug: { type: 'string' },
              name: { type: 'string' },
              billingType: { type: 'string', enum: ['FIXED', 'FROM', 'CUSTOM'] },
              price: { type: ['integer', 'null'], description: 'Amount in IRR (Rial)' },
              currency: { type: 'string', default: 'IRR' },
              deliveryDays: { type: ['integer', 'null'] },
              revisions: { type: ['integer', 'null'] },
              isPublished: { type: 'boolean' },
            },
          },
          { slug: 'starter', name: 'Starter Plan', billingType: 'FIXED', price: 250000000, currency: 'IRR', deliveryDays: 20, revisions: 2, isPublished: true },
        ),
        responses: stdResponses('201', 'Service plan created', true),
      },
    },
    '/admin/services/{serviceId}/plans/{planId}': {
      patch: {
        tags: ['Catalog'],
        security: bearer,
        summary: 'Update plan fields (requires catalog.manage)',
        parameters: [
          uuidParam('serviceId', 'Service UUID'),
          uuidParam('planId', 'Service plan UUID'),
        ],
        requestBody: jsonBody(
          { type: 'object', properties: { name: { type: 'string' }, price: { type: ['integer', 'null'] }, isPublished: { type: 'boolean' } } },
          { price: 300000000, isPublished: true },
        ),
        responses: stdResponses('200', 'Service plan updated', true),
      },
      delete: {
        tags: ['Catalog'],
        security: bearer,
        summary: 'Soft-delete a service plan (requires catalog.manage)',
        parameters: [
          uuidParam('serviceId', 'Service UUID'),
          uuidParam('planId', 'Service plan UUID'),
        ],
        responses: stdResponses('200', 'Service plan soft-deleted', true),
      },
    },

    // CRM
    '/public/quotes': {
      post: {
        tags: ['CRM'],
        summary: 'Submit consultation, custom quote, or fixed-plan request (rate-limited: 5 req/min)',
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['name', 'phone'],
            properties: {
              name: { type: 'string' },
              phone: { type: 'string' },
              email: { type: 'string', format: 'email' },
              requestType: { type: 'string', enum: ['CONSULTATION', 'PLAN', 'CUSTOM'] },
              planId: { type: 'string', format: 'uuid' },
              configuration: { type: 'object' },
            },
          },
          { name: 'Ali Rezaei', phone: '09123456789', email: 'ali@example.com', requestType: 'CONSULTATION', configuration: { topic: 'Store website' } },
        ),
        responses: {
          ...stdResponses('201', 'Quote request recorded'),
          '429': { description: 'Rate limit exceeded', ...errorRef },
        },
      },
    },
    '/admin/quote-requests': {
      get: {
        tags: ['CRM'],
        security: bearer,
        summary: 'List quote requests with pagination & filters (requires quote-requests.manage)',
        parameters: [
          queryParam('page', 'Page number (>= 1)', { type: 'integer', default: 1 }),
          queryParam('limit', 'Page size (1..100)', { type: 'integer', default: 20 }),
          queryParam('status', 'Filter by status', { type: 'string', enum: [...QUOTE_STATUSES] }),
          queryParam('q', 'Search by name, phone, or email', { type: 'string' }),
        ],
        responses: stdResponses('200', 'Paginated quote requests', true),
      },
    },
    '/admin/quote-requests/{id}': {
      get: {
        tags: ['CRM'],
        security: bearer,
        summary: 'Get quote request details (requires quote-requests.manage)',
        parameters: [uuidParam('id', 'Quote request UUID')],
        responses: stdResponses('200', 'Quote request details', true),
      },
    },
    '/admin/quote-requests/{id}/status': {
      patch: {
        tags: ['CRM'],
        security: bearer,
        summary: 'Update quote request status (requires quote-requests.manage)',
        parameters: [uuidParam('id', 'Quote request UUID')],
        requestBody: jsonBody(
          { type: 'object', required: ['status'], properties: { status: { type: 'string', enum: [...QUOTE_STATUSES] } } },
          { status: 'CONTACTED' },
        ),
        responses: stdResponses('200', 'Quote request status updated', true),
      },
    },

    // Contracts
    '/public/contracts/plans/{planId}/template': {
      get: {
        tags: ['Contracts'],
        summary: 'Get currently published contract template for a plan',
        parameters: [uuidParam('planId', 'Service plan UUID')],
        responses: stdResponses('200', 'Published contract template'),
      },
    },
    '/public/contracts/tax-preview': {
      get: {
        tags: ['Contracts'],
        summary: 'Preview applicable VAT rate and seller profile type for INDIVIDUAL or ORGANIZATION contracts',
        parameters: [
          queryParam('customerType', 'Customer legal type', { type: 'string', enum: ['INDIVIDUAL', 'ORGANIZATION'] }),
          queryParam('requiresOfficialTaxInvoice', 'Whether customer requests an official tax invoice with VAT', { type: 'boolean' }),
        ],
        responses: stdResponses('200', 'Contract VAT & seller profile preview'),
      },
    },
    '/admin/contracts/settings': {
      get: {
        tags: ['Contracts'],
        security: bearer,
        summary: 'Read INDIVIDUAL and ORGANIZATION contract seller settings, signature/stamp/logo assets, and VAT rates (requires contracts.manage)',
        responses: stdResponses('200', 'Contract seller & tax settings profiles', true),
      },
    },
    '/admin/contracts/settings/{profileType}': {
      put: {
        tags: ['Contracts'],
        security: bearer,
        summary: 'Configure seller identity, uploaded signature/stamp/logo image assets, and VAT rate for INDIVIDUAL or ORGANIZATION contracts (requires contracts.manage)',
        parameters: [strParam('profileType', 'Contract seller profile type', ['INDIVIDUAL', 'ORGANIZATION'])],
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['sellerName'],
            properties: {
              sellerName: { type: 'string', maxLength: 200 },
              sellerNationalId: { type: ['string', 'null'] },
              sellerRegistrationNo: { type: ['string', 'null'] },
              sellerEconomicCode: { type: ['string', 'null'] },
              sellerPhone: { type: ['string', 'null'] },
              sellerEmail: { type: ['string', 'null'] },
              sellerPostalCode: { type: ['string', 'null'] },
              sellerAddress: { type: ['string', 'null'] },
              signatoryName: { type: ['string', 'null'] },
              signatoryTitle: { type: ['string', 'null'] },
              signatureAssetId: { type: ['string', 'null'], format: 'uuid', description: 'Uploaded image asset ID from StorageModule' },
              stampAssetId: { type: ['string', 'null'], format: 'uuid', description: 'Uploaded company stamp image asset ID from StorageModule' },
              logoAssetId: { type: ['string', 'null'], format: 'uuid', description: 'Uploaded letterhead logo image asset ID from StorageModule' },
              officialTaxInvoiceEnabled: { type: 'boolean' },
              defaultTaxRateBps: { type: 'integer', minimum: 0, maximum: 10000, description: 'VAT in basis points (1000 = 10%)' },
              taxTitle: { type: 'string' },
              defaultFooterNote: { type: ['string', 'null'] },
              isActive: { type: 'boolean', default: true },
            },
          },
          {
            sellerName: 'شرکت فناوری اطلاعات نوژان تک',
            sellerNationalId: '14009988776',
            sellerRegistrationNo: '589120',
            sellerEconomicCode: '411655443322',
            signatoryName: 'رضا محسنی',
            signatoryTitle: 'مدیرعامل',
            signatureAssetId: '123e4567-e89b-42d3-a456-426614174000',
            stampAssetId: '223e4567-e89b-42d3-a456-426614174000',
            officialTaxInvoiceEnabled: true,
            defaultTaxRateBps: 1000,
            taxTitle: 'مالیات بر ارزش افزوده (۱۰٪)',
          },
        ),
        responses: stdResponses('200', 'Contract settings profile saved', true),
      },
    },
    '/admin/contracts/plans/{planId}/templates': {
      get: {
        tags: ['Contracts'],
        security: bearer,
        summary: 'List template versions for a plan (requires contracts.manage)',
        parameters: [uuidParam('planId', 'Service plan UUID')],
        responses: stdResponses('200', 'Template versions', true),
      },
      post: {
        tags: ['Contracts'],
        security: bearer,
        summary: 'Create draft contract template version (requires contracts.manage)',
        parameters: [uuidParam('planId', 'Service plan UUID')],
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['title', 'body'],
            properties: {
              title: { type: 'string', maxLength: 200 },
              body: { type: 'string' },
              placeholders: { type: 'array', items: { type: 'string' } },
            },
          },
          {
            title: 'Standard Web Design Agreement',
            body: 'Client {{customerName}} agrees to plan {{planName}} for {{price}} {{currency}}.',
            placeholders: ['customerName', 'planName', 'price', 'currency'],
          },
        ),
        responses: stdResponses('201', 'Draft template created', true),
      },
    },
    '/admin/contracts/plans/{planId}/templates/{versionId}': {
      patch: {
        tags: ['Contracts'],
        security: bearer,
        summary: 'Edit draft template version (requires contracts.manage)',
        parameters: [
          uuidParam('planId', 'Service plan UUID'),
          uuidParam('versionId', 'Template version UUID'),
        ],
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['title', 'body'],
            properties: { title: { type: 'string' }, body: { type: 'string' }, placeholders: { type: 'array', items: { type: 'string' } } },
          },
          { title: 'Updated Agreement', body: 'Updated terms for {{customerName}}.', placeholders: ['customerName'] },
        ),
        responses: stdResponses('200', 'Draft updated', true),
      },
    },
    '/admin/contracts/plans/{planId}/templates/{versionId}/publish': {
      post: {
        tags: ['Contracts'],
        security: bearer,
        summary: 'Publish immutable contract template version (requires contracts.manage)',
        parameters: [
          uuidParam('planId', 'Service plan UUID'),
          uuidParam('versionId', 'Template version UUID'),
        ],
        responses: stdResponses('200', 'Template version published', true),
      },
    },
    '/contracts': {
      post: {
        tags: ['Contracts'],
        security: bearer,
        summary: 'Create immutable customer contract snapshot',
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['servicePlanId', 'name'],
            properties: {
              servicePlanId: { type: 'string', format: 'uuid' },
              projectId: { type: 'string', format: 'uuid' },
              addendumOfId: { type: 'string', format: 'uuid' },
              name: { type: 'string' },
              email: { type: 'string', format: 'email' },
            },
          },
          { servicePlanId: '123e4567-e89b-42d3-a456-426614174000', name: 'Ali Rezaei', email: 'ali@example.com' },
        ),
        responses: stdResponses('201', 'Customer contract created', true),
      },
    },
    '/admin/contracts/locales': {
      get: {
        tags: ['Contracts'],
        security: bearer,
        summary: 'List multi-language PDF layout, font, margin, numbering prefix, and table settings (requires contracts.manage)',
        responses: stdResponses('200', 'Document locale PDF configurations', true),
      },
    },
    '/admin/contracts/locales/{locale}': {
      put: {
        tags: ['Contracts'],
        security: bearer,
        summary: 'Create or update a language/locale PDF preset with custom TTF/OTF fonts, mm margins, RTL/LTR direction, contract/invoice numbering prefixes, page numbers, and table toggles (requires contracts.manage)',
        parameters: [strParam('locale', 'Locale code (e.g. fa, en, ar, tr)')],
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['name'],
            properties: {
              name: { type: 'string', example: 'فارسی (ایران)' },
              direction: { type: 'string', enum: ['RTL', 'LTR'], default: 'RTL' },
              isDefault: { type: 'boolean' },
              regularFontAssetId: { type: ['string', 'null'], format: 'uuid', description: 'Uploaded TTF/OTF font asset ID' },
              boldFontAssetId: { type: ['string', 'null'], format: 'uuid' },
              fontSizePt: { type: 'integer', minimum: 8, maximum: 20, default: 11 },
              headingFontSizePt: { type: 'integer', minimum: 10, maximum: 30, default: 15 },
              lineHeight: { type: 'number', minimum: 1.0, maximum: 2.5, default: 1.6 },
              pageSize: { type: 'string', enum: ['A4', 'A5', 'LETTER'], default: 'A4' },
              marginTopMm: { type: 'integer', minimum: 5, maximum: 60, default: 20 },
              marginRightMm: { type: 'integer', minimum: 5, maximum: 60, default: 18 },
              marginBottomMm: { type: 'integer', minimum: 5, maximum: 60, default: 22 },
              marginLeftMm: { type: 'integer', minimum: 5, maximum: 60, default: 18 },
              contractNoPrefix: { type: 'string', example: 'NJT-FA' },
              invoiceNoPrefix: { type: 'string', example: 'INV-FA' },
              numberSeparator: { type: 'string', default: '-' },
              includeDateInNumber: { type: 'boolean', default: true },
              showPageNumbers: { type: 'boolean', default: true },
              pageNumberFormat: { type: 'string', example: 'صفحه {page} از {total}' },
              showFeaturesTable: { type: 'boolean', default: true },
              showPaymentScheduleTable: { type: 'boolean', default: true },
              showSignatureStampBox: { type: 'boolean', default: true },
              primaryColorHex: { type: 'string', example: '#0F172A' },
              accentColorHex: { type: 'string', example: '#0D9488' },
              labels: { type: 'object' },
            },
          },
          {
            name: 'فارسی (ایران)',
            direction: 'RTL',
            isDefault: true,
            fontSizePt: 11,
            pageSize: 'A4',
            marginTopMm: 20,
            marginRightMm: 18,
            marginBottomMm: 22,
            marginLeftMm: 18,
            contractNoPrefix: 'NJT-FA',
            invoiceNoPrefix: 'FAC-FA',
            showPageNumbers: true,
            pageNumberFormat: 'صفحه {page} از {total}',
            showFeaturesTable: true,
            showPaymentScheduleTable: true,
            showSignatureStampBox: true,
          },
        ),
        responses: stdResponses('200', 'Document locale settings saved', true),
      },
      delete: {
        tags: ['Contracts'],
        security: bearer,
        summary: 'Disable a non-default document locale (requires contracts.manage)',
        parameters: [strParam('locale', 'Locale code')],
        responses: stdResponses('200', 'Document locale disabled', true),
      },
    },
    '/admin/contracts/parameters': {
      get: {
        tags: ['Contracts'],
        security: bearer,
        summary: 'List dynamic custom contract parameters (e.g. domain collected after payment; requires contracts.manage)',
        responses: stdResponses('200', 'Custom contract parameters', true),
      },
      post: {
        tags: ['Contracts'],
        security: bearer,
        summary: 'Create a custom contract parameter usable as {{key}} in templates with optional AFTER_PAYMENT collection & PDF download gate (requires contracts.manage)',
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['key', 'label'],
            properties: {
              key: { type: 'string', example: 'domain' },
              label: { type: 'string', example: 'نام دامنه سایت' },
              description: { type: 'string' },
              inputType: { type: 'string', enum: ['TEXT', 'DOMAIN', 'URL', 'NUMBER', 'DATE', 'SELECT'], default: 'TEXT' },
              options: { type: 'array', items: { type: 'string' } },
              collectionStage: { type: 'string', enum: ['BEFORE_SIGN', 'AFTER_PAYMENT'], default: 'BEFORE_SIGN' },
              required: { type: 'boolean', default: true },
              blocksPdfDownload: { type: 'boolean', default: false },
              sortOrder: { type: 'integer', default: 0 },
            },
          },
          {
            key: 'domain',
            label: 'نام دامنه سایت',
            inputType: 'DOMAIN',
            collectionStage: 'AFTER_PAYMENT',
            required: true,
            blocksPdfDownload: true,
          },
        ),
        responses: stdResponses('201', 'Custom contract parameter created', true),
      },
    },
    '/admin/contracts/parameters/{parameterId}': {
      patch: {
        tags: ['Contracts'],
        security: bearer,
        summary: 'Update a custom contract parameter (requires contracts.manage)',
        parameters: [uuidParam('parameterId', 'Custom contract parameter UUID')],
        requestBody: jsonBody(
          { type: 'object', properties: { label: { type: 'string' }, collectionStage: { type: 'string' }, blocksPdfDownload: { type: 'boolean' }, isActive: { type: 'boolean' } } },
          { blocksPdfDownload: true },
        ),
        responses: stdResponses('200', 'Custom contract parameter updated', true),
      },
      delete: {
        tags: ['Contracts'],
        security: bearer,
        summary: 'Disable a custom contract parameter (requires contracts.manage)',
        parameters: [uuidParam('parameterId', 'Custom contract parameter UUID')],
        responses: stdResponses('200', 'Custom contract parameter disabled', true),
      },
    },
    '/contracts/{contractId}': {
      get: {
        tags: ['Contracts'],
        security: bearer,
        summary: 'Read customer contract and its payments',
        parameters: [uuidParam('contractId', 'Customer contract UUID')],
        responses: stdResponses('200', 'Customer contract', true),
      },
    },
    '/contracts/{contractId}/parameters': {
      put: {
        tags: ['Contracts'],
        security: bearer,
        summary: 'Submit or update dynamic custom contract parameters (e.g. domain after payment) to unlock signed PDF download',
        parameters: [uuidParam('contractId', 'Customer contract UUID')],
        requestBody: jsonBody(
          { type: 'object', required: ['values'], properties: { values: { type: 'object' } } },
          { values: { domain: 'noujantech.ir' } },
        ),
        responses: stdResponses('200', 'Contract custom parameters saved', true),
      },
    },
    '/contracts/{contractId}/pdf': {
      get: {
        tags: ['Contracts'],
        security: bearer,
        summary: 'Download immutable signed contract PDF (verifies SHA-256 integrity on every request)',
        parameters: [uuidParam('contractId', 'Customer contract UUID')],
        responses: {
          '200': {
            description: 'Signed contract PDF binary stream (with X-Content-Hash header)',
            content: { 'application/pdf': { schema: { type: 'string', format: 'binary' } } },
          },
          '401': { description: 'Authentication required', ...errorRef },
          '403': { description: 'Forbidden', ...errorRef },
          '404': { description: 'Contract or PDF not found', ...errorRef },
          '409': { description: 'Contract not signed or PDF integrity mismatch', ...errorRef },
        },
      },
    },
    '/admin/contracts': {
      get: {
        tags: ['Contracts'],
        security: bearer,
        summary: 'List and filter all customer contracts (requires contracts.manage)',
        parameters: [
          queryParam('page', 'Page number (>= 1)', { type: 'integer', default: 1 }),
          queryParam('limit', 'Page size (1..100)', { type: 'integer', default: 20 }),
          queryParam('status', 'Filter by contract status', { type: 'string', enum: ['AWAITING_SIGNATURE', 'SIGNED', 'TERMINATED'] }),
          queryParam('projectId', 'Filter by project UUID', { type: 'string', format: 'uuid' }),
          queryParam('q', 'Search by contractNo, customerName, phone, or email', { type: 'string' }),
        ],
        responses: stdResponses('200', 'Paginated customer contracts', true),
      },
    },
    '/admin/contracts/{contractId}': {
      get: {
        tags: ['Contracts'],
        security: bearer,
        summary: 'Read customer contract details as admin (requires contracts.manage)',
        parameters: [uuidParam('contractId', 'Customer contract UUID')],
        responses: stdResponses('200', 'Customer contract with payments & PDF hash', true),
      },
    },
    '/admin/contracts/{contractId}/terminate': {
      post: {
        tags: ['Contracts'],
        security: bearer,
        summary: 'Terminate a contract while preserving immutable snapshot & PDF (requires contracts.manage)',
        parameters: [uuidParam('contractId', 'Customer contract UUID')],
        requestBody: jsonBody(
          { type: 'object', required: ['reason'], properties: { reason: { type: 'string', minLength: 3, maxLength: 1000 } } },
          { reason: 'Mutual cancellation requested by customer' },
        ),
        responses: {
          ...stdResponses('200', 'Contract terminated', true),
          '409': { description: 'Contract already terminated', ...errorRef },
        },
      },
    },
    '/contracts/{contractId}/sign': {
      post: {
        tags: ['Contracts'],
        security: bearer,
        summary: 'Sign customer contract directly',
        parameters: [uuidParam('contractId', 'Customer contract UUID')],
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['accept', 'name'],
            properties: { accept: { type: 'boolean', const: true }, name: { type: 'string' } },
          },
          { accept: true, name: 'Ali Rezaei' },
        ),
        responses: stdResponses('200', 'Contract signed', true),
      },
    },
    '/contracts/{contractId}/sign/challenge': {
      post: {
        tags: ['Contracts'],
        security: bearer,
        summary: 'Issue purpose-bound Step-Up OTP challenge for contract signing',
        parameters: [uuidParam('contractId', 'Customer contract UUID')],
        responses: stdResponses('202', 'Step-Up OTP challenge issued', true),
      },
    },
    '/contracts/{contractId}/sign/confirm': {
      post: {
        tags: ['Contracts'],
        security: bearer,
        summary: 'Verify Step-Up OTP and sign contract atomically',
        parameters: [uuidParam('contractId', 'Customer contract UUID')],
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['challengeId', 'code', 'accept', 'name'],
            properties: {
              challengeId: { type: 'string', format: 'uuid' },
              code: { type: 'string' },
              accept: { type: 'boolean', const: true },
              name: { type: 'string' },
            },
          },
          { challengeId: '223e4567-e89b-42d3-a456-426614174000', code: '123456', accept: true, name: 'Ali Rezaei' },
        ),
        responses: stdResponses('200', 'Contract signed via Step-Up OTP', true),
      },
    },
    '/projects/{projectId}/contracts': {
      get: {
        tags: ['Contracts'],
        security: bearer,
        summary: 'List contracts linked to a project (requires project.contracts.read)',
        parameters: [uuidParam('projectId', 'Project UUID')],
        responses: stdResponses('200', 'Project contracts', true),
      },
    },

    // Billing
    '/public/billing/plans/{planId}/milestones': {
      get: {
        tags: ['Billing'],
        summary: 'Get active payment milestones for a published plan',
        parameters: [uuidParam('planId', 'Service plan UUID')],
        responses: stdResponses('200', 'Payment milestones'),
      },
    },
    '/admin/billing/plans/{planId}/milestones': {
      get: {
        tags: ['Billing'],
        security: bearer,
        summary: 'Read plan payment milestones (requires billing.manage)',
        parameters: [uuidParam('planId', 'Service plan UUID')],
        responses: stdResponses('200', 'Plan milestones', true),
      },
      put: {
        tags: ['Billing'],
        security: bearer,
        summary: 'Replace plan payment milestones (sum must equal 100%, requires billing.manage)',
        parameters: [uuidParam('planId', 'Service plan UUID')],
        requestBody: jsonBody(
          {
            type: 'array',
            minItems: 1,
            maxItems: 20,
            items: {
              type: 'object',
              required: ['code', 'title', 'percentage'],
              properties: {
                code: { type: 'string' },
                title: { type: 'string' },
                description: { type: ['string', 'null'] },
                percentage: { type: 'integer', minimum: 1, maximum: 100 },
                sortOrder: { type: 'integer' },
              },
            },
          },
          [
            { code: 'deposit', title: 'Initial Deposit', percentage: 50, sortOrder: 0 },
            { code: 'delivery', title: 'Final Delivery', percentage: 50, sortOrder: 1 },
          ],
        ),
        responses: stdResponses('200', 'Milestones replaced', true),
      },
    },
    '/admin/billing/gateways': {
      get: {
        tags: ['Billing'],
        security: bearer,
        summary: 'Read configured payment gateway status without secrets (requires billing.manage)',
        responses: stdResponses('200', 'Configured payment gateways', true),
      },
    },
    '/contracts/{contractId}/payments/{milestoneCode}/request': {
      post: {
        tags: ['Billing'],
        security: bearer,
        summary: 'Initiate or resume Zibal installment payment',
        parameters: [
          uuidParam('contractId', 'Signed customer contract UUID'),
          strParam('milestoneCode', 'Milestone code from contract paymentSchedule (e.g. deposit)'),
        ],
        responses: stdResponses('200', 'Zibal payment URL and trackId', true),
      },
    },
    '/billing/zibal/callback': {
      get: {
        tags: ['Billing'],
        summary: 'Zibal payment redirect callback & server-side verification',
        parameters: [
          queryParam('trackId', 'Zibal trackId', { type: 'integer' }, true),
          queryParam('success', 'Zibal status flag ("1" = paid)', { type: 'string' }),
          queryParam('orderId', 'Payment UUID', { type: 'string', format: 'uuid' }, true),
        ],
        responses: stdResponses('200', 'Verification result'),
      },
    },
    '/projects/{projectId}/billing/installments': {
      get: {
        tags: ['Billing'],
        security: bearer,
        summary: 'List payment installments for project contracts (requires project.billing.read)',
        parameters: [uuidParam('projectId', 'Project UUID')],
        responses: stdResponses('200', 'Project payment installments', true),
      },
    },
    '/admin/billing/invoices': {
      post: {
        tags: ['Billing'],
        security: bearer,
        summary: 'Create official invoice with exact BigInt Rial totals and company billing profile snapshot (requires billing.manage)',
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['companyId', 'lines'],
            properties: {
              companyId: { type: 'string', format: 'uuid' },
              projectId: { type: ['string', 'null'], format: 'uuid' },
              contractId: { type: ['string', 'null'], format: 'uuid' },
              currency: { type: 'string', default: 'IRR' },
              dueAt: { type: ['string', 'null'], format: 'date-time' },
              issueNow: { type: 'boolean', default: false },
              lines: {
                type: 'array',
                minItems: 1,
                maxItems: 100,
                items: {
                  type: 'object',
                  required: ['description', 'qty', 'unitPrice'],
                  properties: {
                    description: { type: 'string', maxLength: 300 },
                    qty: { type: 'integer', minimum: 1 },
                    unitPrice: { type: 'integer', minimum: 0, description: 'Unit price in IRR (Rial)' },
                    discount: { type: 'integer', minimum: 0, default: 0 },
                    taxRateBps: { type: 'integer', minimum: 0, maximum: 10000, default: 0, description: 'Tax rate in basis points (1000 = 10%)' },
                  },
                },
              },
            },
          },
          {
            companyId: '123e4567-e89b-42d3-a456-426614174000',
            issueNow: true,
            dueAt: '2026-12-31T23:59:59.000Z',
            lines: [
              { description: 'Managed Cloud Hosting (Annual)', qty: 1, unitPrice: 120000000, discount: 10000000, taxRateBps: 1000 },
            ],
          },
        ),
        responses: stdResponses('201', 'Invoice created', true),
      },
      get: {
        tags: ['Billing'],
        security: bearer,
        summary: 'List invoices across companies with pagination and filters (requires billing.manage)',
        parameters: [
          queryParam('companyId', 'Filter by company UUID', { type: 'string', format: 'uuid' }),
          queryParam('projectId', 'Filter by project UUID', { type: 'string', format: 'uuid' }),
          queryParam('status', 'Filter by invoice status', { type: 'string', enum: ['DRAFT', 'ISSUED', 'PARTIAL', 'PAID', 'VOID', 'OVERDUE'] }),
          queryParam('page', 'Page number (>= 1)', { type: 'integer', default: 1 }),
          queryParam('limit', 'Page size (1..100)', { type: 'integer', default: 20 }),
        ],
        responses: stdResponses('200', 'Paginated invoices', true),
      },
    },
    '/admin/billing/invoices/{invoiceId}/issue': {
      post: {
        tags: ['Billing'],
        security: bearer,
        summary: 'Issue a DRAFT invoice and snapshot current company billing profile (requires billing.manage)',
        parameters: [uuidParam('invoiceId', 'Invoice UUID')],
        responses: stdResponses('200', 'Invoice issued', true),
      },
    },
    '/admin/billing/invoices/{invoiceId}/record-payment': {
      post: {
        tags: ['Billing'],
        security: bearer,
        summary: 'Record an idempotent manual/offline payment against an invoice (requires billing.manage)',
        parameters: [uuidParam('invoiceId', 'Invoice UUID')],
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['amount', 'idempotencyKey'],
            properties: {
              amount: { type: 'integer', minimum: 1, description: 'Payment amount in IRR (Rial)' },
              idempotencyKey: { type: 'string', minLength: 4, maxLength: 200 },
              receiptAssetRef: { type: ['string', 'null'], maxLength: 500 },
              taxRegistryId: { type: ['string', 'null'], maxLength: 100 },
              notes: { type: ['string', 'null'], maxLength: 1000 },
            },
          },
          { amount: 121000000, idempotencyKey: 'bank-receipt-2026-0001', receiptAssetRef: 'receipts/2026/0001.pdf', taxRegistryId: 'TAX-9910023' },
        ),
        responses: stdResponses('200', 'Manual payment recorded', true),
      },
    },
    '/admin/billing/invoices/{invoiceId}/void': {
      post: {
        tags: ['Billing'],
        security: bearer,
        summary: 'Void an unpaid invoice without physical deletion (rejects paid/partial invoices; requires billing.manage)',
        parameters: [uuidParam('invoiceId', 'Invoice UUID')],
        requestBody: jsonBody(
          { type: 'object', required: ['reason'], properties: { reason: { type: 'string', minLength: 3, maxLength: 1000 } } },
          { reason: 'Duplicate invoice issued by mistake' },
        ),
        responses: {
          ...stdResponses('200', 'Invoice voided', true),
          '409': { description: 'Paid or partially paid invoice cannot be voided (use refund)', ...errorRef },
        },
      },
    },
    '/admin/billing/invoices/{invoiceId}/refunds': {
      post: {
        tags: ['Billing'],
        security: bearer,
        summary: 'Book a controlled compensating refund from an invoice back to the company wallet ledger (requires billing.manage)',
        parameters: [uuidParam('invoiceId', 'Invoice UUID')],
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['amount', 'idempotencyKey', 'reason'],
            properties: {
              amount: { type: 'integer', minimum: 1 },
              idempotencyKey: { type: 'string', minLength: 4, maxLength: 200 },
              reason: { type: 'string', minLength: 3, maxLength: 1000 },
            },
          },
          { amount: 50000000, idempotencyKey: 'refund-2026-0001', reason: 'Scope reduction agreed in addendum' },
        ),
        responses: stdResponses('200', 'Refund booked to company wallet ledger', true),
      },
    },
    '/companies/{companyId}/invoices': {
      get: {
        tags: ['Billing'],
        security: bearer,
        summary: 'List non-draft invoices for a company (requires company.billing.read or billing.manage)',
        parameters: [uuidParam('companyId', 'Company UUID')],
        responses: stdResponses('200', 'Company invoices', true),
      },
    },
    '/invoices/{invoiceId}': {
      get: {
        tags: ['Billing'],
        security: bearer,
        summary: 'Read invoice details, line items, and linked ledger entries',
        parameters: [uuidParam('invoiceId', 'Invoice UUID')],
        responses: stdResponses('200', 'Invoice details', true),
      },
    },
    '/companies/{companyId}/wallet': {
      get: {
        tags: ['Billing'],
        security: bearer,
        summary: 'Read company wallet balance rebuilt from append-only ledger entries (requires company.billing.read or billing.manage)',
        parameters: [uuidParam('companyId', 'Company UUID')],
        responses: stdResponses('200', 'Wallet balance and recent ledger entries', true),
      },
    },
    '/companies/{companyId}/wallet/payments': {
      post: {
        tags: ['Billing'],
        security: bearer,
        summary: 'Pay an issued company invoice from wallet with PostgreSQL FOR UPDATE lock and idempotency (requires company.wallet.pay or billing.manage)',
        parameters: [uuidParam('companyId', 'Company UUID')],
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['invoiceId', 'amount', 'idempotencyKey'],
            properties: {
              invoiceId: { type: 'string', format: 'uuid' },
              amount: { type: 'integer', minimum: 1 },
              idempotencyKey: { type: 'string', minLength: 4, maxLength: 200 },
            },
          },
          { invoiceId: '123e4567-e89b-42d3-a456-426614174000', amount: 121000000, idempotencyKey: 'wallet-pay-inv-001' },
        ),
        responses: {
          ...stdResponses('200', 'Wallet payment booked', true),
          '409': { description: 'Insufficient wallet balance or invoice not payable', ...errorRef },
        },
      },
    },
    '/admin/billing/companies/{companyId}/wallet/topups': {
      post: {
        tags: ['Billing'],
        security: bearer,
        summary: 'Credit a company wallet via append-only ledger entry (requires billing.manage)',
        parameters: [uuidParam('companyId', 'Company UUID')],
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['amount', 'idempotencyKey'],
            properties: {
              amount: { type: 'integer', minimum: 1 },
              idempotencyKey: { type: 'string', minLength: 4, maxLength: 200 },
              sourceId: { type: 'string', maxLength: 150 },
              notes: { type: 'string', maxLength: 1000 },
            },
          },
          { amount: 250000000, idempotencyKey: 'topup-wire-2026-001', sourceId: 'WIRE-778899', notes: 'Bank wire verified by finance' },
        ),
        responses: stdResponses('201', 'Wallet top-up booked', true),
      },
    },
    '/admin/billing/projects/{projectId}/expenses': {
      post: {
        tags: ['Billing'],
        security: bearer,
        summary: 'Record a direct project expense by category (requires billing.manage)',
        parameters: [uuidParam('projectId', 'Project UUID')],
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['category', 'title', 'amount'],
            properties: {
              category: { type: 'string', enum: ['STAFF', 'HOSTING', 'TEMPLATE', 'LICENSE', 'COMMISSION', 'OTHER'] },
              title: { type: 'string', maxLength: 200 },
              amount: { type: 'integer', minimum: 1 },
              receiptRef: { type: ['string', 'null'], maxLength: 500 },
              notes: { type: ['string', 'null'], maxLength: 1000 },
            },
          },
          { category: 'HOSTING', title: 'Dedicated NVMe Node (1 Year)', amount: 45000000, receiptRef: 'vendor-inv-4421' },
        ),
        responses: stdResponses('201', 'Project expense recorded', true),
      },
    },
    '/admin/billing/projects/{projectId}/profitability': {
      get: {
        tags: ['Billing'],
        security: bearer,
        summary: 'Compute project financial profitability separating cash flow, receivables, direct expenses, and net profit (requires billing.manage)',
        parameters: [uuidParam('projectId', 'Project UUID')],
        responses: stdResponses('200', 'Project profitability report', true),
      },
    },
    '/admin/billing/subscriptions': {
      post: {
        tags: ['Billing'],
        security: bearer,
        summary: 'Create a recurring service subscription (requires billing.manage)',
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['companyId', 'title', 'billingPeriod', 'price'],
            properties: {
              companyId: { type: 'string', format: 'uuid' },
              projectId: { type: ['string', 'null'], format: 'uuid' },
              siteId: { type: ['string', 'null'], format: 'uuid' },
              servicePlanId: { type: ['string', 'null'], format: 'uuid' },
              title: { type: 'string', maxLength: 200 },
              billingPeriod: { type: 'string', enum: ['WEEKLY', 'MONTHLY', 'BI_MONTHLY', 'QUARTERLY', 'SEMI_ANNUAL', 'ANNUAL', 'CUSTOM_DAYS', 'CUSTOM_MONTHS'] },
              customIntervalValue: { type: ['integer', 'null'], minimum: 1, maximum: 365, description: 'Required when billingPeriod is CUSTOM_DAYS (1..365) or CUSTOM_MONTHS (1..60)' },
              price: { type: 'integer', minimum: 0 },
              currency: { type: 'string', default: 'IRR' },
              graceDays: { type: 'integer', minimum: 0, maximum: 90, default: 7 },
              autoSuspendExempt: { type: 'boolean', default: false },
              startsAt: { type: 'string', format: 'date-time' },
            },
          },
          {
            companyId: '123e4567-e89b-42d3-a456-426614174000',
            title: 'Managed WordPress Hosting & Support',
            billingPeriod: 'ANNUAL',
            price: 120000000,
            graceDays: 7,
            autoSuspendExempt: false,
          },
        ),
        responses: stdResponses('201', 'Service subscription created', true),
      },
    },
    '/admin/billing/subscriptions/{subscriptionId}/renew': {
      post: {
        tags: ['Billing'],
        security: bearer,
        summary: 'Generate an idempotent renewal invoice for a billing period (unique per subscriptionId + billingPeriodKey; requires billing.manage)',
        parameters: [uuidParam('subscriptionId', 'Service subscription UUID')],
        requestBody: jsonBody(
          {
            type: 'object',
            properties: {
              billingPeriodKey: { type: 'string', example: '2027-01-01' },
              taxRateBps: { type: 'integer', minimum: 0, maximum: 10000, default: 0 },
            },
          },
          { billingPeriodKey: '2027-01-01', taxRateBps: 1000 },
        ),
        responses: stdResponses('200', 'Renewal invoice created or returned idempotently', true),
      },
    },
    '/admin/billing/subscriptions/{subscriptionId}/suspend': {
      post: {
        tags: ['Billing'],
        security: bearer,
        summary: 'Suspend a subscription with overdue invoice & autoSuspendExempt checks without deleting sites/hosting (requires billing.manage)',
        parameters: [uuidParam('subscriptionId', 'Service subscription UUID')],
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['reason'],
            properties: {
              reason: { type: 'string', minLength: 3, maxLength: 1000 },
              forceOverride: { type: 'boolean', default: false },
            },
          },
          { reason: 'Renewal invoice overdue past grace period' },
        ),
        responses: {
          ...stdResponses('200', 'Subscription suspended', true),
          '409': { description: 'Exempt from auto-suspend or no overdue unpaid invoice', ...errorRef },
        },
      },
    },
    '/admin/billing/subscriptions/{subscriptionId}/unsuspend': {
      post: {
        tags: ['Billing'],
        security: bearer,
        summary: 'Idempotently unsuspend a subscription back to ACTIVE (requires billing.manage)',
        parameters: [uuidParam('subscriptionId', 'Service subscription UUID')],
        responses: stdResponses('200', 'Subscription active', true),
      },
    },
    '/companies/{companyId}/subscriptions': {
      get: {
        tags: ['Billing'],
        security: bearer,
        summary: 'List recurring subscriptions for a company (requires company.billing.read or billing.manage)',
        parameters: [uuidParam('companyId', 'Company UUID')],
        responses: stdResponses('200', 'Company subscriptions', true),
      },
    },
    '/admin/projects/{projectId}/budget-proposals': {
      get: {
        tags: ['Billing'],
        security: bearer,
        summary: 'List extra-budget proposals (e.g. SEO reportage, backlinks, ad campaigns) for a project',
        parameters: [
          uuidParam('projectId', 'Project UUID'),
          queryParam('status', 'Optional status filter', { type: 'string', enum: ['DRAFT', 'AWAITING_CLIENT_APPROVAL', 'APPROVED_AWAITING_PAYMENT', 'PAID_IN_PROGRESS', 'COMPLETED', 'REJECTED', 'CANCELLED'] }),
        ],
        responses: stdResponses('200', 'Project budget proposals', true),
      },
      post: {
        tags: ['Billing'],
        security: bearer,
        summary: 'Create and optionally send an extra-budget proposal (e.g. SEO reportage package) outside contract/subscription',
        parameters: [uuidParam('projectId', 'Project UUID')],
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['category', 'title', 'items'],
            properties: {
              category: { type: 'string', enum: ['REPORTAGE', 'BACKLINK', 'AD_CAMPAIGN', 'PLUGIN_OR_THEME', 'CONTENT_PRODUCTION', 'CUSTOM_ADDON'] },
              title: { type: 'string', maxLength: 250 },
              description: { type: ['string', 'null'], maxLength: 5000 },
              periodLabel: { type: ['string', 'null'], maxLength: 80, example: 'فروردین ۱۴۰۵' },
              items: {
                type: 'array',
                minItems: 1,
                maxItems: 100,
                items: {
                  type: 'object',
                  required: ['title', 'qty', 'unitPrice'],
                  properties: {
                    title: { type: 'string' },
                    mediaName: { type: ['string', 'null'] },
                    targetUrl: { type: ['string', 'null'] },
                    qty: { type: 'integer', minimum: 1 },
                    unitPrice: { type: 'integer', minimum: 0 },
                    note: { type: ['string', 'null'] },
                  },
                },
              },
              taxRateBps: { type: 'integer', minimum: 0, maximum: 10000, default: 0 },
              currency: { type: 'string', default: 'IRR' },
              sendImmediately: { type: 'boolean', default: true },
              expiresAt: { type: ['string', 'null'], format: 'date-time' },
            },
          },
          {
            category: 'REPORTAGE',
            title: 'پکیج رپورتاژ آگهی فروردین ۱۴۰۵',
            description: 'خرید ۳ رپورتاژ خبری با لینک فالو برای تقویت صفحه خدمات طراحی سایت',
            periodLabel: 'فروردین ۱۴۰۵',
            taxRateBps: 1000,
            sendImmediately: true,
            items: [
              { title: 'رپورتاژ زومیت', mediaName: 'Zoomit', targetUrl: 'https://client.ir/web-design', qty: 1, unitPrice: 120000000 },
              { title: 'رپورتاژ دیجیاتو', mediaName: 'Digiato', targetUrl: 'https://client.ir/seo', qty: 2, unitPrice: 80000000 },
            ],
          },
        ),
        responses: stdResponses('201', 'Budget proposal created', true),
      },
    },
    '/admin/budget-proposals/{proposalId}/mark-paid': {
      post: {
        tags: ['Billing'],
        security: bearer,
        summary: 'Sync paid invoice status and move extra-budget proposal to PAID_IN_PROGRESS',
        parameters: [uuidParam('proposalId', 'Budget proposal UUID')],
        responses: stdResponses('200', 'Proposal moved to PAID_IN_PROGRESS', true),
      },
    },
    '/admin/budget-proposals/{proposalId}/complete': {
      post: {
        tags: ['Billing'],
        security: bearer,
        summary: 'Submit final execution report with published URLs/attachments and notify customer',
        parameters: [uuidParam('proposalId', 'Budget proposal UUID')],
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['executionReportText'],
            properties: {
              executionReportText: { type: 'string', minLength: 5, maxLength: 10000 },
              publishedUrls: {
                type: 'array',
                items: {
                  type: 'object',
                  required: ['url'],
                  properties: {
                    title: { type: 'string' },
                    url: { type: 'string', format: 'uri' },
                    publishedAt: { type: ['string', 'null'] },
                  },
                },
              },
              reportAttachmentAssetIds: { type: 'array', items: { type: 'string', format: 'uuid' } },
            },
          },
          {
            executionReportText: 'تمامی رپورتاژها با انکرتکست‌های تاییدشده منتشر و ایندکس شدند.',
            publishedUrls: [
              { title: 'رپورتاژ زومیت', url: 'https://www.zoomit.ir/advertorial/sample-1' },
            ],
          },
        ),
        responses: stdResponses('200', 'Proposal completed with execution report', true),
      },
    },
    '/projects/{projectId}/budget-proposals': {
      get: {
        tags: ['Billing'],
        security: bearer,
        summary: 'List extra-budget proposals sent to customer for a project (requires project.billing.read)',
        parameters: [uuidParam('projectId', 'Project UUID')],
        responses: stdResponses('200', 'Customer project budget proposals', true),
      },
    },
    '/projects/{projectId}/budget-proposals/{proposalId}/approve': {
      post: {
        tags: ['Billing'],
        security: bearer,
        summary: 'Customer approves extra-budget proposal (Iran IP required) and system auto-issues a separate official invoice',
        parameters: [
          uuidParam('projectId', 'Project UUID'),
          uuidParam('proposalId', 'Budget proposal UUID'),
        ],
        requestBody: jsonBody(
          {
            type: 'object',
            properties: {
              note: { type: ['string', 'null'], maxLength: 2000 },
            },
          },
          { note: 'مورد تایید است، لطفاً اجرا شود.' },
        ),
        responses: stdResponses('200', 'Proposal approved and separate invoice issued', true),
      },
    },
    '/projects/{projectId}/budget-proposals/{proposalId}/reject': {
      post: {
        tags: ['Billing'],
        security: bearer,
        summary: 'Customer rejects an extra-budget proposal with optional reason',
        parameters: [
          uuidParam('projectId', 'Project UUID'),
          uuidParam('proposalId', 'Budget proposal UUID'),
        ],
        requestBody: jsonBody(
          {
            type: 'object',
            properties: {
              note: { type: ['string', 'null'], maxLength: 2000 },
            },
          },
          { note: 'این ماه بودجه رپورتاژ نداریم.' },
        ),
        responses: stdResponses('200', 'Proposal rejected', true),
      },
    },

    // Dynamic Forms (Form Builder & Project Onboarding)
    '/admin/forms': {
      get: {
        tags: ['Forms'],
        security: bearer,
        summary: 'List dynamic form definitions with optional customerType/industry filters (requires forms.manage)',
        parameters: [
          queryParam('code', 'Filter by form code', { type: 'string' }),
          queryParam('customerType', 'Filter by customer type', { type: 'string', enum: ['INDIVIDUAL', 'ORGANIZATION'] }),
          queryParam('industry', 'Filter by industry/guild slug (e.g. ecommerce, education)', { type: 'string' }),
          queryParam('isPublished', 'Filter by publication status', { type: 'boolean' }),
        ],
        responses: stdResponses('200', 'Form definitions', true),
      },
      post: {
        tags: ['Forms'],
        security: bearer,
        summary: 'Create a draft version of a dynamic form targeted by customerTypes & industries (requires forms.manage)',
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['code', 'title', 'fields'],
            properties: {
              code: { type: 'string', example: 'education-onboarding' },
              title: { type: 'string' },
              description: { type: 'string' },
              customerTypes: { type: 'array', items: { type: 'string', enum: ['INDIVIDUAL', 'ORGANIZATION'] } },
              industries: { type: 'array', items: { type: 'string' }, example: ['education'] },
              serviceId: { type: ['string', 'null'], format: 'uuid' },
              fields: { type: 'array', items: { type: 'object' } },
            },
          },
          {
            code: 'education-onboarding',
            title: 'Education Website Onboarding Form',
            description: 'Required information for LMS / Academy projects',
            customerTypes: ['INDIVIDUAL', 'ORGANIZATION'],
            industries: ['education'],
            fields: [
              { key: 'brand_colors', label: 'Brand Colors', type: 'TEXT', section: 'visual_identity', required: true },
              { key: 'video_host', label: 'Video Protection / Host', type: 'SELECT', section: 'education', required: true, options: [{ value: 'spotplayer', label: 'SpotPlayer' }, { value: 'arvan', label: 'ArvanCloud' }] },
              { key: 'org_license_asset', label: 'Institute License', type: 'ASSET', section: 'legal', required: true, customerTypes: ['ORGANIZATION'] },
            ],
          },
        ),
        responses: stdResponses('201', 'Draft form version created', true),
      },
    },
    '/admin/forms/{formId}': {
      get: {
        tags: ['Forms'],
        security: bearer,
        summary: 'Read a form definition (requires forms.manage)',
        parameters: [uuidParam('formId', 'Form definition UUID')],
        responses: stdResponses('200', 'Form definition', true),
      },
      patch: {
        tags: ['Forms'],
        security: bearer,
        summary: 'Edit an unpublished draft form definition (requires forms.manage)',
        parameters: [uuidParam('formId', 'Form definition UUID')],
        requestBody: jsonBody(
          { type: 'object', required: ['title', 'fields'], properties: { title: { type: 'string' }, customerTypes: { type: 'array' }, industries: { type: 'array' }, fields: { type: 'array' } } },
          { title: 'Updated Onboarding Form', customerTypes: [], industries: ['education'], fields: [{ key: 'brand_colors', label: 'Brand Colors', type: 'TEXT', required: true }] },
        ),
        responses: stdResponses('200', 'Draft form updated', true),
      },
    },
    '/admin/forms/{formId}/publish': {
      post: {
        tags: ['Forms'],
        security: bearer,
        summary: 'Publish an immutable form definition version (requires forms.manage)',
        parameters: [uuidParam('formId', 'Form definition UUID')],
        responses: stdResponses('200', 'Form definition published', true),
      },
    },
    '/admin/form-submissions': {
      get: {
        tags: ['Forms'],
        security: bearer,
        summary: 'List project form submissions across projects (requires forms.manage)',
        parameters: [
          queryParam('status', 'Filter by submission status', { type: 'string', enum: ['DRAFT', 'SUBMITTED', 'NEEDS_FIX', 'ACCEPTED'] }),
          queryParam('projectId', 'Filter by project UUID', { type: 'string', format: 'uuid' }),
        ],
        responses: stdResponses('200', 'Project form submissions', true),
      },
    },
    '/admin/form-submissions/{submissionId}/review': {
      post: {
        tags: ['Forms'],
        security: bearer,
        summary: 'Review a submitted project form (ACCEPTED or NEEDS_FIX, requires forms.manage)',
        parameters: [uuidParam('submissionId', 'Form submission UUID')],
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['decision'],
            properties: {
              decision: { type: 'string', enum: ['ACCEPTED', 'NEEDS_FIX'] },
              note: { type: 'string', maxLength: 1000 },
            },
          },
          { decision: 'ACCEPTED', note: 'All branding and course details verified' },
        ),
        responses: stdResponses('200', 'Submission reviewed', true),
      },
    },
    '/projects/{projectId}/forms/applicable': {
      get: {
        tags: ['Forms'],
        security: bearer,
        summary: 'List published forms & effective fields matching the project customerType and industry (requires project.forms.read)',
        parameters: [uuidParam('projectId', 'Project UUID')],
        responses: stdResponses('200', 'Applicable forms and existing submission states', true),
      },
    },
    '/projects/{projectId}/forms/submissions': {
      get: {
        tags: ['Forms'],
        security: bearer,
        summary: 'List form submissions for a project (requires project.forms.read)',
        parameters: [uuidParam('projectId', 'Project UUID')],
        responses: stdResponses('200', 'Project form submissions', true),
      },
    },
    '/projects/{projectId}/forms/{formId}/draft': {
      put: {
        tags: ['Forms'],
        security: bearer,
        summary: 'Save an incomplete draft for an applicable project form (requires project.forms.submit)',
        parameters: [
          uuidParam('projectId', 'Project UUID'),
          uuidParam('formId', 'Published form definition UUID'),
        ],
        requestBody: jsonBody(
          { type: 'object', required: ['values'], properties: { values: { type: 'object' } } },
          { values: { brand_colors: '#0f172a, #0d9488' } },
        ),
        responses: stdResponses('200', 'Draft saved', true),
      },
    },
    '/projects/{projectId}/forms/submit': {
      post: {
        tags: ['Forms'],
        security: bearer,
        summary: 'Validate all conditional/required fields and submit project onboarding form (requires project.forms.submit)',
        parameters: [uuidParam('projectId', 'Project UUID')],
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['formDefinitionId', 'values'],
            properties: {
              formDefinitionId: { type: 'string', format: 'uuid' },
              values: { type: 'object' },
            },
          },
          {
            formDefinitionId: '123e4567-e89b-42d3-a456-426614174000',
            values: { brand_colors: '#0f172a, #0d9488', video_host: 'spotplayer' },
          },
        ),
        responses: stdResponses('201', 'Project onboarding form submitted', true),
      },
    },

    // Custom Multi-Backend Storage & Upload Engine
    '/admin/storage/backends': {
      get: {
        tags: ['Storage'],
        security: bearer,
        summary: 'List all configured storage backends (Local Server, S3 Cloud, HTTP/FTP/SFTP Download Hosts) without exposing credentials (requires storage.manage)',
        responses: stdResponses('200', 'Storage backends list', true),
      },
      post: {
        tags: ['Storage'],
        security: bearer,
        summary: 'Add a new storage backend (Local, S3/ArvanCloud/MinIO/R2, HTTP/FTP/SFTP Download Host; requires storage.manage)',
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['code', 'name', 'driverType', 'config'],
            properties: {
              code: { type: 'string', example: 'arvan-s3-main' },
              name: { type: 'string', example: 'ArvanCloud S3 Object Storage' },
              driverType: { type: 'string', enum: ['LOCAL_SERVER', 'S3_COMPATIBLE', 'DOWNLOAD_HOST_HTTP', 'DOWNLOAD_HOST_FTP', 'DOWNLOAD_HOST_SFTP'] },
              isEnabled: { type: 'boolean', default: true },
              isDefault: { type: 'boolean', default: false },
              priority: { type: 'integer', minimum: 0, maximum: 10000, default: 100 },
              config: { type: 'object' },
              credentials: { type: 'object', description: 'Encrypted at rest with AES-256-GCM and never returned' },
            },
          },
          {
            code: 'arvan-s3-main',
            name: 'ArvanCloud Object Storage',
            driverType: 'S3_COMPATIBLE',
            isEnabled: true,
            priority: 10,
            config: {
              endpoint: 'https://s3.ir-thr-at1.arvanstorage.ir',
              region: 'ir-thr-at1',
              bucket: 'noujan-media',
              forcePathStyle: true,
              publicBaseUrl: 'https://cdn.noujantech.ir',
            },
            credentials: { accessKeyId: 'AKIA...', secretAccessKey: 'SECRET...' },
          },
        ),
        responses: stdResponses('201', 'Storage backend created', true),
      },
    },
    '/admin/storage/backends/{backendId}': {
      patch: {
        tags: ['Storage'],
        security: bearer,
        summary: 'Update backend settings, priority, enable/disable toggle, or rotate credentials (requires storage.manage)',
        parameters: [uuidParam('backendId', 'Storage backend UUID')],
        requestBody: jsonBody(
          {
            type: 'object',
            properties: {
              name: { type: 'string' },
              isEnabled: { type: 'boolean' },
              isDefault: { type: 'boolean' },
              priority: { type: 'integer' },
              config: { type: 'object' },
              credentials: { type: ['object', 'null'] },
            },
          },
          { isEnabled: true, priority: 20 },
        ),
        responses: stdResponses('200', 'Storage backend updated', true),
      },
      delete: {
        tags: ['Storage'],
        security: bearer,
        summary: 'Remove a storage backend if no active synced replicas or primary routing rules depend on it (requires storage.manage)',
        parameters: [uuidParam('backendId', 'Storage backend UUID')],
        responses: stdResponses('200', 'Storage backend removed', true),
      },
    },
    '/admin/storage/backends/{backendId}/test': {
      post: {
        tags: ['Storage'],
        security: bearer,
        summary: 'Test live connectivity & latency of a storage backend (requires storage.manage)',
        parameters: [uuidParam('backendId', 'Storage backend UUID')],
        responses: stdResponses('200', 'Backend health check result', true),
      },
    },
    '/admin/storage/routing-rules': {
      get: {
        tags: ['Storage'],
        security: bearer,
        summary: 'List category routing rules controlling where each asset type is uploaded, replicated, compressed, and deduplicated (requires storage.manage)',
        responses: stdResponses('200', 'Category routing rules', true),
      },
    },
    '/admin/storage/routing-rules/{category}': {
      put: {
        tags: ['Storage'],
        security: bearer,
        summary: 'Configure routing, replication mode (SINGLE, MULTI_SELECTED, ALL_ACTIVE), compression, and duplicate rejection for a category (requires storage.manage)',
        parameters: [
          strParam('category', 'Asset category', [
            'KYC_IDENTITY',
            'CONTRACT_DOCUMENT',
            'FINANCIAL_RECEIPT',
            'ARTICLE_MEDIA',
            'PUBLIC_SITE_MEDIA',
            'TRAINING_MEDIA',
            'PROJECT_ONBOARDING',
            'TICKET_ATTACHMENT',
            'SOFTWARE_ARTIFACT',
            'GENERAL',
          ]),
        ],
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['replicationMode'],
            properties: {
              label: { type: 'string' },
              replicationMode: { type: 'string', enum: ['SINGLE', 'MULTI_SELECTED', 'ALL_ACTIVE'] },
              primaryBackendId: { type: ['string', 'null'], format: 'uuid' },
              targetBackendIds: { type: 'array', items: { type: 'string', format: 'uuid' } },
              visibility: { type: 'string', enum: ['PRIVATE', 'PUBLIC'] },
              optimizationMode: { type: 'string', enum: ['NONE', 'LOSSLESS', 'HIGH_QUALITY'] },
              rejectDuplicateImages: { type: 'boolean', default: true },
              rejectDuplicateVideos: { type: 'boolean', default: true },
              rejectDuplicateDocuments: { type: 'boolean', default: false },
              maxFileSizeBytes: { type: 'integer' },
              allowedMimeTypes: { type: 'array', items: { type: 'string' } },
            },
          },
          {
            replicationMode: 'MULTI_SELECTED',
            primaryBackendId: '123e4567-e89b-42d3-a456-426614174000',
            targetBackendIds: ['123e4567-e89b-42d3-a456-426614174000', '223e4567-e89b-42d3-a456-426614174000'],
            visibility: 'PUBLIC',
            optimizationMode: 'HIGH_QUALITY',
            rejectDuplicateImages: true,
            rejectDuplicateVideos: true,
          },
        ),
        responses: stdResponses('200', 'Routing rule saved', true),
      },
    },
    '/admin/storage/assets': {
      get: {
        tags: ['Storage'],
        security: bearer,
        summary: 'List uploaded media assets with storage savings summary and replica states (requires storage.manage or storage.upload)',
        parameters: [
          queryParam('category', 'Filter by asset category', { type: 'string' }),
          queryParam('mediaKind', 'Filter by media kind', { type: 'string', enum: ['IMAGE', 'VIDEO', 'DOCUMENT', 'AUDIO', 'ARCHIVE', 'OTHER'] }),
          queryParam('companyId', 'Filter by company UUID', { type: 'string', format: 'uuid' }),
          queryParam('page', 'Page number (>= 1)', { type: 'integer', default: 1 }),
          queryParam('limit', 'Page size (1..100)', { type: 'integer', default: 20 }),
        ],
        responses: stdResponses('200', 'Paginated media assets and compression savings', true),
      },
    },
    '/admin/storage/assets/upload': {
      post: {
        tags: ['Storage'],
        security: bearer,
        summary: 'Upload file (multipart/form-data) with magic-byte check, duplicate image/video rejection, legal-safe optimization, and multi-backend replication',
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['file'],
                properties: {
                  file: { type: 'string', format: 'binary' },
                  category: { type: 'string', default: 'GENERAL' },
                  companyId: { type: 'string', format: 'uuid' },
                  projectId: { type: 'string', format: 'uuid' },
                  legalHold: { type: 'boolean' },
                },
              },
            },
          },
        },
        responses: {
          ...stdResponses('201', 'File uploaded, optimized, and replicated', true),
          '409': { description: 'Duplicate image/video rejected (DUPLICATE_MEDIA_FILE)', ...errorRef },
        },
      },
    },
    '/admin/storage/assets/{assetId}/sync': {
      post: {
        tags: ['Storage'],
        security: bearer,
        summary: 'Replicate an existing asset to newly added or previously failed backends (requires storage.manage)',
        parameters: [uuidParam('assetId', 'Media asset UUID')],
        requestBody: jsonBody(
          { type: 'object', properties: { targetBackendIds: { type: 'array', items: { type: 'string', format: 'uuid' } } } },
          {},
        ),
        responses: stdResponses('200', 'Asset replicas synchronized', true),
      },
    },
    '/admin/storage/assets/{assetId}': {
      delete: {
        tags: ['Storage'],
        security: bearer,
        summary: 'Archive a non-legal media asset and optionally purge replicas (blocks legal/held assets; requires storage.manage)',
        parameters: [uuidParam('assetId', 'Media asset UUID')],
        responses: stdResponses('200', 'Asset archived', true),
      },
    },
    '/storage/assets/upload': {
      post: {
        tags: ['Storage'],
        security: bearer,
        summary: 'Customer or staff multipart file upload (enforces category permissions, deduplication, legal immutability, and routing rules)',
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['file', 'category'],
                properties: {
                  file: { type: 'string', format: 'binary' },
                  category: { type: 'string', example: 'KYC_IDENTITY' },
                  companyId: { type: 'string', format: 'uuid' },
                  projectId: { type: 'string', format: 'uuid' },
                },
              },
            },
          },
        },
        responses: stdResponses('201', 'File uploaded and replicated', true),
      },
    },
    '/storage/assets/{assetId}/download': {
      get: {
        tags: ['Storage'],
        security: bearer,
        summary: 'Download authorized asset with automatic replica failover and SHA-256 verification',
        parameters: [uuidParam('assetId', 'Media asset UUID')],
        responses: {
          '200': { description: 'Verified asset binary stream' },
          '401': { description: 'Authentication required', ...errorRef },
          '403': { description: 'Forbidden', ...errorRef },
          '404': { description: 'Asset not found', ...errorRef },
        },
      },
    },
    '/companies/{companyId}/assets': {
      get: {
        tags: ['Storage'],
        security: bearer,
        summary: 'List uploaded media assets for a company (requires company.assets.read or storage.manage)',
        parameters: [
          uuidParam('companyId', 'Company UUID'),
          queryParam('category', 'Filter by asset category', { type: 'string' }),
          queryParam('mediaKind', 'Filter by media kind', { type: 'string' }),
        ],
        responses: stdResponses('200', 'Company assets', true),
      },
    },
    '/public/media/{assetId}': {
      get: {
        tags: ['Storage'],
        summary: 'Serve a PUBLIC media asset with replica failover and SHA-256 integrity verification (private assets return 404)',
        parameters: [uuidParam('assetId', 'Public media asset UUID')],
        responses: {
          '200': { description: 'Public media stream' },
          '404': { description: 'Asset not found or not public', ...errorRef },
        },
      },
    },

    // Configurable Payment Methods & Offline Payments
    '/admin/billing/payment-methods': {
      get: {
        tags: ['Billing'],
        security: bearer,
        summary: 'List all configurable payment methods (gateway, card-to-card, bank transfer, wallet, cheque; requires billing.manage)',
        responses: stdResponses('200', 'Configured payment methods', true),
      },
      post: {
        tags: ['Billing'],
        security: bearer,
        summary: 'Create a configurable payment method with optional INDIVIDUAL/ORGANIZATION and min/max amount restrictions (requires billing.manage)',
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['code', 'title', 'type'],
            properties: {
              code: { type: 'string', example: 'org-satna-mellat' },
              title: { type: 'string' },
              type: { type: 'string', enum: ['ONLINE_GATEWAY', 'CARD_TO_CARD', 'BANK_TRANSFER', 'WALLET', 'CHEQUE'] },
              isEnabled: { type: 'boolean', default: true },
              sortOrder: { type: 'integer', default: 0 },
              allowedCustomerTypes: { type: 'array', items: { type: 'string', enum: ['INDIVIDUAL', 'ORGANIZATION'] } },
              minAmount: { type: ['integer', 'null'] },
              maxAmount: { type: ['integer', 'null'] },
              requiresReceiptUpload: { type: 'boolean' },
              requiresManualApproval: { type: 'boolean' },
              details: { type: 'object' },
            },
          },
          {
            code: 'org-satna-mellat',
            title: 'واریز به حساب رسمی سازمان (بانک ملت)',
            type: 'BANK_TRANSFER',
            allowedCustomerTypes: ['ORGANIZATION'],
            minAmount: 50000000,
            requiresReceiptUpload: true,
            details: { bankName: 'ملت', iban: 'IR120120000000001234567890', accountHolderName: 'شرکت نوژان تک' },
          },
        ),
        responses: stdResponses('201', 'Payment method created', true),
      },
    },
    '/admin/billing/payment-methods/{methodId}': {
      patch: {
        tags: ['Billing'],
        security: bearer,
        summary: 'Update payment method settings, card/IBAN details, or customer-type rules (requires billing.manage)',
        parameters: [uuidParam('methodId', 'Payment method UUID')],
        requestBody: jsonBody(
          { type: 'object', properties: { title: { type: 'string' }, isEnabled: { type: 'boolean' }, allowedCustomerTypes: { type: 'array' }, details: { type: 'object' } } },
          { isEnabled: true, allowedCustomerTypes: ['ORGANIZATION'] },
        ),
        responses: stdResponses('200', 'Payment method updated', true),
      },
      delete: {
        tags: ['Billing'],
        security: bearer,
        summary: 'Disable and soft-delete a payment method (requires billing.manage)',
        parameters: [uuidParam('methodId', 'Payment method UUID')],
        responses: stdResponses('200', 'Payment method deleted', true),
      },
    },
    '/admin/billing/offline-payments': {
      get: {
        tags: ['Billing'],
        security: bearer,
        summary: 'List offline payment submissions (card-to-card, bank transfer, cheque) for finance review (requires billing.manage)',
        parameters: [
          queryParam('status', 'Filter by review status', { type: 'string', enum: ['PENDING_REVIEW', 'APPROVED', 'REJECTED'] }),
          queryParam('companyId', 'Filter by company UUID', { type: 'string', format: 'uuid' }),
        ],
        responses: stdResponses('200', 'Offline payment requests', true),
      },
    },
    '/admin/billing/offline-payments/{requestId}/review': {
      post: {
        tags: ['Billing'],
        security: bearer,
        summary: 'Approve or reject an offline payment receipt (approval atomically settles the linked invoice or contract installment; requires billing.manage)',
        parameters: [uuidParam('requestId', 'Offline payment request UUID')],
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['decision'],
            properties: {
              decision: { type: 'string', enum: ['APPROVED', 'REJECTED'] },
              note: { type: 'string', maxLength: 1000 },
            },
          },
          { decision: 'APPROVED', note: 'Bank transfer verified on company statement' },
        ),
        responses: stdResponses('200', 'Offline payment reviewed', true),
      },
    },
    '/companies/{companyId}/billing/payment-methods': {
      get: {
        tags: ['Billing'],
        security: bearer,
        summary: 'List payment methods allowed for this company based on INDIVIDUAL/ORGANIZATION customer type and optional amount',
        parameters: [
          uuidParam('companyId', 'Company UUID'),
          queryParam('amount', 'Optional amount in IRR to filter min/max eligible methods', { type: 'integer' }),
        ],
        responses: stdResponses('200', 'Eligible payment methods for company', true),
      },
    },
    '/companies/{companyId}/billing/offline-payments': {
      get: {
        tags: ['Billing'],
        security: bearer,
        summary: 'List offline payment submissions for a company',
        parameters: [uuidParam('companyId', 'Company UUID')],
        responses: stdResponses('200', 'Company offline payment submissions', true),
      },
      post: {
        tags: ['Billing'],
        security: bearer,
        summary: 'Submit a card-to-card, bank transfer, or cheque payment with uploaded FINANCIAL_RECEIPT asset (requires company.billing.pay)',
        parameters: [uuidParam('companyId', 'Company UUID')],
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['paymentMethodId', 'amount', 'trackingCode', 'idempotencyKey'],
            properties: {
              paymentMethodId: { type: 'string', format: 'uuid' },
              invoiceId: { type: 'string', format: 'uuid' },
              contractPaymentId: { type: 'string', format: 'uuid' },
              amount: { type: 'integer', minimum: 1 },
              trackingCode: { type: 'string' },
              payerName: { type: 'string' },
              paidAt: { type: 'string', format: 'date-time' },
              receiptAssetId: { type: 'string', format: 'uuid' },
              idempotencyKey: { type: 'string' },
            },
          },
          {
            paymentMethodId: '123e4567-e89b-42d3-a456-426614174000',
            invoiceId: '223e4567-e89b-42d3-a456-426614174000',
            amount: 120000000,
            trackingCode: 'SATNA-99112233',
            payerName: 'شرکت نمونه پارس',
            receiptAssetId: '323e4567-e89b-42d3-a456-426614174000',
            idempotencyKey: 'offline-pay-inv-001',
          },
        ),
        responses: stdResponses('201', 'Offline payment submitted for review', true),
      },
    },

    // Plan Capabilities, Custom Project Features & Entitlement-Based Academy
    '/admin/academy/capabilities': {
      get: {
        tags: ['Academy'],
        security: bearer,
        summary: 'List feature capabilities used for plans, custom projects, and tutorials (requires academy.manage)',
        parameters: [
          queryParam('moduleGroup', 'Filter by module group (e.g. ecommerce, education, custom)', { type: 'string' }),
          queryParam('isCustom', 'Filter by custom capabilities', { type: 'boolean' }),
        ],
        responses: stdResponses('200', 'Feature capabilities catalog', true),
      },
      post: {
        tags: ['Academy'],
        security: bearer,
        summary: 'Create a feature capability (requires academy.manage)',
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['code', 'name'],
            properties: {
              code: { type: 'string', example: 'woocommerce.products' },
              name: { type: 'string', example: 'مدیریت محصولات و موجودی ووکامرس' },
              description: { type: 'string' },
              moduleGroup: { type: 'string', example: 'ecommerce' },
              isCustom: { type: 'boolean', default: false },
            },
          },
          { code: 'woocommerce.products', name: 'مدیریت محصولات و موجودی ووکامرس', moduleGroup: 'ecommerce' },
        ),
        responses: stdResponses('201', 'Feature capability created', true),
      },
    },
    '/admin/academy/plans/{planId}/capabilities': {
      get: {
        tags: ['Academy'],
        security: bearer,
        summary: 'List capabilities attached to a service plan (requires academy.manage)',
        parameters: [uuidParam('planId', 'Service plan UUID')],
        responses: stdResponses('200', 'Service plan capabilities', true),
      },
      put: {
        tags: ['Academy'],
        security: bearer,
        summary: 'Replace capabilities attached to a service plan (requires academy.manage)',
        parameters: [uuidParam('planId', 'Service plan UUID')],
        requestBody: jsonBody(
          { type: 'object', required: ['capabilityIds'], properties: { capabilityIds: { type: 'array', items: { type: 'string', format: 'uuid' } } } },
          { capabilityIds: ['123e4567-e89b-42d3-a456-426614174000'] },
        ),
        responses: stdResponses('200', 'Service plan capabilities replaced', true),
      },
    },
    '/admin/academy/projects/{projectId}/capabilities': {
      get: {
        tags: ['Academy'],
        security: bearer,
        summary: 'List effective capabilities for a project (union of signed plan capabilities + custom project capabilities; requires academy.manage)',
        parameters: [uuidParam('projectId', 'Project UUID')],
        responses: stdResponses('200', 'Project capabilities', true),
      },
      post: {
        tags: ['Academy'],
        security: bearer,
        summary: 'Grant standard or inline custom capabilities to a project and immediately warn if any lacks a training video (requires academy.manage)',
        parameters: [uuidParam('projectId', 'Project UUID')],
        requestBody: jsonBody(
          {
            type: 'object',
            properties: {
              capabilityIds: { type: 'array', items: { type: 'string', format: 'uuid' } },
              customCapabilities: {
                type: 'array',
                items: {
                  type: 'object',
                  required: ['code', 'name'],
                  properties: { code: { type: 'string' }, name: { type: 'string' }, description: { type: 'string' }, notes: { type: 'string' } },
                },
              },
            },
          },
          {
            customCapabilities: [
              { code: 'custom.erp-inventory-sync', name: 'همگام‌سازی اختصاصی انبار با ERP', notes: 'ویژگی سفارشی پروژه' },
            ],
          },
        ),
        responses: stdResponses('201', 'Project capabilities granted with missing-video warnings', true),
      },
    },
    '/admin/academy/projects/{projectId}/capabilities/sync-plan': {
      post: {
        tags: ['Academy'],
        security: bearer,
        summary: 'Sync capabilities from signed contracts service plans onto the project (requires academy.manage)',
        parameters: [uuidParam('projectId', 'Project UUID')],
        responses: stdResponses('200', 'Plan capabilities synced to project', true),
      },
    },
    '/admin/academy/tutorials': {
      get: {
        tags: ['Academy'],
        security: bearer,
        summary: 'List all tutorials with linked capabilities and training video assets (requires academy.manage)',
        responses: stdResponses('200', 'Admin tutorials list', true),
      },
      post: {
        tags: ['Academy'],
        security: bearer,
        summary: 'Create a tutorial linked to capabilities and a TRAINING_MEDIA video asset (requires academy.manage)',
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['key', 'title', 'capabilityIds'],
            properties: {
              key: { type: 'string', example: 'woocommerce-products-guide' },
              title: { type: 'string' },
              summary: { type: 'string' },
              contentType: { type: 'string', enum: ['VIDEO', 'ARTICLE', 'PDF', 'AUDIO'], default: 'VIDEO' },
              videoAssetId: { type: ['string', 'null'], format: 'uuid' },
              externalVideoUrl: { type: ['string', 'null'], format: 'uri' },
              matchMode: { type: 'string', enum: ['ANY', 'ALL'], default: 'ANY' },
              capabilityIds: { type: 'array', items: { type: 'string', format: 'uuid' } },
              durationMinutes: { type: 'integer' },
              isPublished: { type: 'boolean', default: false },
            },
          },
          {
            key: 'woocommerce-products-guide',
            title: 'آموزش مدیریت محصولات و موجودی فروشگاه',
            contentType: 'VIDEO',
            videoAssetId: '123e4567-e89b-42d3-a456-426614174000',
            capabilityIds: ['223e4567-e89b-42d3-a456-426614174000'],
            durationMinutes: 18,
            isPublished: true,
          },
        ),
        responses: stdResponses('201', 'Tutorial created', true),
      },
    },
    '/admin/academy/tutorials/{tutorialId}': {
      patch: {
        tags: ['Academy'],
        security: bearer,
        summary: 'Attach training video, update capabilities, or publish a tutorial (requires academy.manage)',
        parameters: [uuidParam('tutorialId', 'Tutorial UUID')],
        requestBody: jsonBody(
          { type: 'object', properties: { videoAssetId: { type: ['string', 'null'], format: 'uuid' }, isPublished: { type: 'boolean' }, capabilityIds: { type: 'array' } } },
          { videoAssetId: '123e4567-e89b-42d3-a456-426614174000', isPublished: true },
        ),
        responses: stdResponses('200', 'Tutorial updated', true),
      },
    },
    '/admin/academy/missing-videos': {
      get: {
        tags: ['Academy'],
        security: bearer,
        summary: 'Admin dashboard alert feed listing every plan and custom project capability missing a published training video (requires academy.manage)',
        responses: stdResponses('200', 'Missing training video alerts', true),
      },
    },
    '/projects/{projectId}/accept': {
      post: {
        tags: ['Projects'],
        security: bearer,
        summary: 'Submit official client acceptance sign-off for a completed project (blocked while a revision request is open; required along with full settlement to unlock Academy)',
        parameters: [uuidParam('projectId', 'Project UUID')],
        requestBody: jsonBody(
          { type: 'object', required: ['confirm'], properties: { confirm: { type: 'boolean', const: true }, note: { type: 'string', maxLength: 1000 } } },
          { confirm: true, note: 'پروژه بررسی و تحویل نهایی تایید شد.' },
        ),
        responses: stdResponses('200', 'Project client acceptance recorded', true),
      },
    },
    '/projects/{projectId}/delivery': {
      get: {
        tags: ['Projects'],
        security: bearer,
        summary: 'Read project delivery stage, contractual revision quota (from signed contracts + granted allowance), and revision history',
        parameters: [uuidParam('projectId', 'Project UUID')],
        responses: stdResponses('200', 'Project delivery status and revision quota', true),
      },
    },
    '/projects/{projectId}/revisions': {
      post: {
        tags: ['Projects'],
        security: bearer,
        summary: 'Submit a contractual revision request after project delivery (or paid extra revision with acceptExtraCharge=true when quota is exhausted)',
        parameters: [uuidParam('projectId', 'Project UUID')],
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['title', 'items'],
            properties: {
              title: { type: 'string', minLength: 3, maxLength: 200 },
              description: { type: 'string' },
              items: {
                type: 'array',
                minItems: 1,
                maxItems: 50,
                items: {
                  type: 'object',
                  required: ['title'],
                  properties: {
                    title: { type: 'string' },
                    description: { type: 'string' },
                    pageUrl: { type: 'string', format: 'uri' },
                  },
                },
              },
              attachmentAssetIds: { type: 'array', items: { type: 'string', format: 'uuid' } },
              acceptExtraCharge: { type: 'boolean', default: false },
            },
          },
          {
            title: 'اصلاحیه مرحله اول صفحه اصلی و سبد خرید',
            items: [
              { title: 'تغییر رنگ دکمه خرید در موبایل', pageUrl: 'https://example.ir/cart' },
              { title: 'جابجایی بنر پیشنهاد ویژه بالای صفحه اصلی', pageUrl: 'https://example.ir' },
            ],
          },
        ),
        responses: {
          ...stdResponses('201', 'Revision request created', true),
          '409': { description: 'Not in DELIVERED_FOR_REVIEW stage, revision already open, or contractual revision quota exhausted', ...errorRef },
        },
      },
    },
    '/projects/{projectId}/revisions/{revisionId}/cancel': {
      post: {
        tags: ['Projects'],
        security: bearer,
        summary: 'Cancel an unstarted revision request (restores free quota and voids any unpaid extra-revision invoice)',
        parameters: [
          uuidParam('projectId', 'Project UUID'),
          uuidParam('revisionId', 'Revision request UUID'),
        ],
        responses: stdResponses('200', 'Revision request cancelled', true),
      },
    },
    '/admin/delivery/settings': {
      get: {
        tags: ['Projects'],
        security: bearer,
        summary: 'Read internal staff deadline buffer settings (e.g. 30-day client project => 20-day staff deadline) and default SMS reminder pattern (requires projects.delivery.manage)',
        responses: stdResponses('200', 'Delivery settings', true),
      },
      put: {
        tags: ['Projects'],
        security: bearer,
        summary: 'Update internal staff deadline mode (FIXED_BUFFER_DAYS or PERCENTAGE) and default pattern SMS reminder settings (requires projects.delivery.manage)',
        requestBody: jsonBody(
          {
            type: 'object',
            properties: {
              internalDeadlineMode: { type: 'string', enum: ['FIXED_BUFFER_DAYS', 'PERCENTAGE'] },
              internalBufferDays: { type: 'integer', minimum: 0, maximum: 365 },
              internalDeadlineRatioPercent: { type: 'integer', minimum: 10, maximum: 100 },
              minInternalDays: { type: 'integer', minimum: 1, maximum: 365 },
              defaultClientReminderEventKey: { type: ['string', 'null'], example: 'PROJECT_CLIENT_INFO_REMINDER' },
              defaultClientReminderIntervalHours: { type: 'integer', minimum: 1, maximum: 720 },
              defaultClientReminderMaxCount: { type: 'integer', minimum: 1, maximum: 20 },
            },
          },
          {
            internalDeadlineMode: 'FIXED_BUFFER_DAYS',
            internalBufferDays: 10,
            minInternalDays: 1,
            defaultClientReminderEventKey: 'PROJECT_CLIENT_INFO_REMINDER',
            defaultClientReminderIntervalHours: 24,
            defaultClientReminderMaxCount: 3,
          },
        ),
        responses: stdResponses('200', 'Delivery settings saved', true),
      },
    },
    '/admin/projects/{projectId}/delivery/staff-schedule': {
      get: {
        tags: ['Projects'],
        security: bearer,
        summary: 'Read internal staff execution deadline (shorter than client deadline per delivery settings) and paused timer state',
        parameters: [uuidParam('projectId', 'Project UUID')],
        responses: stdResponses('200', 'Staff delivery schedule', true),
      },
    },
    '/projects/{projectId}/client-requests': {
      get: {
        tags: ['Projects'],
        security: bearer,
        summary: 'List client information requests for a project',
        parameters: [uuidParam('projectId', 'Project UUID')],
        responses: stdResponses('200', 'Project client requests', true),
      },
    },
    '/projects/{projectId}/client-requests/{clientRequestId}/respond': {
      post: {
        tags: ['Projects'],
        security: bearer,
        summary: 'Submit customer response and attachments to a client information request',
        parameters: [
          uuidParam('projectId', 'Project UUID'),
          uuidParam('clientRequestId', 'Client request UUID'),
        ],
        requestBody: jsonBody(
          {
            type: 'object',
            properties: {
              responseText: { type: 'string' },
              responseValues: { type: 'object' },
              attachmentAssetIds: { type: 'array', items: { type: 'string', format: 'uuid' } },
            },
          },
          { responseText: 'فایل لوگو و مشخصات دامنه ارسال شد.', responseValues: { domain: 'example.ir' } },
        ),
        responses: stdResponses('200', 'Client response recorded', true),
      },
    },
    '/admin/projects/{projectId}/client-requests': {
      post: {
        tags: ['Projects'],
        security: bearer,
        summary: 'Create a client info request that pauses the project delivery timer (WAITING_FOR_CLIENT) and optionally configures pattern SMS reminders (requires projects.delivery.manage)',
        parameters: [uuidParam('projectId', 'Project UUID')],
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['title'],
            properties: {
              title: { type: 'string' },
              description: { type: 'string' },
              requiredItems: { type: 'array', items: { type: 'object' } },
              pausesDeliveryTimer: { type: 'boolean', default: true },
              smsReminderEnabled: { type: 'boolean', default: false },
              smsEventKey: { type: 'string', example: 'PROJECT_CLIENT_INFO_REMINDER' },
              smsReminderIntervalHours: { type: 'integer', default: 24 },
              smsMaxReminders: { type: 'integer', default: 3 },
            },
          },
          {
            title: 'ارسال دسترسی دامنه و لوگوی باکیفیت',
            pausesDeliveryTimer: true,
            smsReminderEnabled: true,
            smsEventKey: 'PROJECT_CLIENT_INFO_REMINDER',
            smsReminderIntervalHours: 24,
            smsMaxReminders: 3,
          },
        ),
        responses: stdResponses('201', 'Client request created and timer paused', true),
      },
    },
    '/admin/projects/{projectId}/client-requests/{clientRequestId}/resolve': {
      post: {
        tags: ['Projects'],
        security: bearer,
        summary: 'Resolve a client request and automatically resume the delivery timer (extending client & internal due dates by paused time; requires projects.delivery.manage)',
        parameters: [
          uuidParam('projectId', 'Project UUID'),
          uuidParam('clientRequestId', 'Client request UUID'),
        ],
        requestBody: jsonBody(
          { type: 'object', properties: { note: { type: 'string' } } },
          { note: 'مدارک دریافت و تایید شد، تایمر اجرا مجدداً فعال شد.' },
        ),
        responses: stdResponses('200', 'Client request resolved and timer resumed', true),
      },
    },
    '/admin/projects/{projectId}/client-requests/{clientRequestId}/cancel': {
      post: {
        tags: ['Projects'],
        security: bearer,
        summary: 'Cancel a client request and resume delivery timer if no other pausing requests remain (requires projects.delivery.manage)',
        parameters: [
          uuidParam('projectId', 'Project UUID'),
          uuidParam('clientRequestId', 'Client request UUID'),
        ],
        responses: stdResponses('200', 'Client request cancelled', true),
      },
    },
    '/admin/projects/{projectId}/client-requests/{clientRequestId}/remind': {
      post: {
        tags: ['Projects'],
        security: bearer,
        summary: 'Dispatch a pattern-based SMS reminder for an open client request (respects smsMaxReminders cap; requires projects.delivery.manage)',
        parameters: [
          uuidParam('projectId', 'Project UUID'),
          uuidParam('clientRequestId', 'Client request UUID'),
        ],
        responses: stdResponses('200', 'Pattern SMS reminder dispatched', true),
      },
    },
    '/admin/projects/{projectId}/delivery/start': {
      post: {
        tags: ['Projects'],
        security: bearer,
        summary: 'Transition project from ONBOARDING to IN_PROGRESS (requires projects.delivery.manage)',
        parameters: [uuidParam('projectId', 'Project UUID')],
        responses: stdResponses('200', 'Project delivery started', true),
      },
    },
    '/admin/projects/{projectId}/delivery/submit-for-review': {
      post: {
        tags: ['Projects'],
        security: bearer,
        summary: 'Deliver project to client for review (DELIVERED_FOR_REVIEW; unlocks client acceptance or revision request; requires projects.delivery.manage)',
        parameters: [uuidParam('projectId', 'Project UUID')],
        requestBody: jsonBody(
          { type: 'object', properties: { note: { type: 'string', maxLength: 1000 } } },
          { note: 'نسخه اولیه روی دامنه استیجینگ آماده بررسی کارفرماست.' },
        ),
        responses: stdResponses('200', 'Project submitted for client review', true),
      },
    },
    '/admin/projects/{projectId}/revisions/allowance': {
      put: {
        tags: ['Projects'],
        security: bearer,
        summary: 'Grant additional contractual/goodwill revision rounds to a project (requires projects.delivery.manage)',
        parameters: [uuidParam('projectId', 'Project UUID')],
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['additionalRevisions', 'reason'],
            properties: {
              additionalRevisions: { type: 'integer', minimum: 1, maximum: 20 },
              reason: { type: 'string', minLength: 3, maxLength: 1000 },
            },
          },
          { additionalRevisions: 2, reason: 'طبق توافق پروژه اختصاصی' },
        ),
        responses: stdResponses('200', 'Additional revision allowance granted', true),
      },
    },
    '/admin/project-revisions': {
      get: {
        tags: ['Projects'],
        security: bearer,
        summary: 'List project revision requests across projects (requires projects.delivery.manage)',
        parameters: [
          queryParam('status', 'Filter by revision status', { type: 'string', enum: ['REQUESTED', 'PENDING_QUOTE', 'AWAITING_PAYMENT', 'IN_PROGRESS', 'DELIVERED', 'REJECTED', 'CANCELLED'] }),
          queryParam('projectId', 'Filter by project UUID', { type: 'string', format: 'uuid' }),
          queryParam('companyId', 'Filter by company UUID', { type: 'string', format: 'uuid' }),
        ],
        responses: stdResponses('200', 'Revision requests list', true),
      },
    },
    '/admin/project-revisions/{revisionId}/quote': {
      post: {
        tags: ['Projects'],
        security: bearer,
        summary: 'Quote a billable extra revision and issue an official invoice (moves status to AWAITING_PAYMENT; requires projects.delivery.manage)',
        parameters: [uuidParam('revisionId', 'Revision request UUID')],
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['amount'],
            properties: {
              amount: { type: 'integer', minimum: 1, description: 'Extra revision fee in IRR (Rial)' },
              taxRateBps: { type: 'integer', minimum: 0, maximum: 10000, default: 0 },
              dueAt: { type: 'string', format: 'date-time' },
            },
          },
          { amount: 25000000, taxRateBps: 1000 },
        ),
        responses: stdResponses('200', 'Extra revision quoted and invoiced', true),
      },
    },
    '/admin/project-revisions/{revisionId}/start': {
      post: {
        tags: ['Projects'],
        security: bearer,
        summary: 'Start executing a revision request (requires PAID invoice for billable extra revisions; moves project to REVISION_IN_PROGRESS)',
        parameters: [uuidParam('revisionId', 'Revision request UUID')],
        responses: stdResponses('200', 'Revision work started', true),
      },
    },
    '/admin/project-revisions/{revisionId}/deliver': {
      post: {
        tags: ['Projects'],
        security: bearer,
        summary: 'Deliver completed revision and return project to DELIVERED_FOR_REVIEW (increments deliveryRound)',
        parameters: [uuidParam('revisionId', 'Revision request UUID')],
        requestBody: jsonBody(
          { type: 'object', properties: { staffNote: { type: 'string', maxLength: 2000 } } },
          { staffNote: 'تمام موارد اصلاحیه انجام و روی سایت منتشر شد.' },
        ),
        responses: stdResponses('200', 'Revision delivered', true),
      },
    },
    '/admin/project-revisions/{revisionId}/reject': {
      post: {
        tags: ['Projects'],
        security: bearer,
        summary: 'Reject an unstarted revision request with reason (does not consume free quota; voids unpaid invoice if any)',
        parameters: [uuidParam('revisionId', 'Revision request UUID')],
        requestBody: jsonBody(
          { type: 'object', required: ['reason'], properties: { reason: { type: 'string', minLength: 3, maxLength: 1000 } } },
          { reason: 'خارج از محدوده قرارداد — نیازمند ثبت الحاقیه توسعه جدید' },
        ),
        responses: stdResponses('200', 'Revision rejected', true),
      },
    },
    '/projects/{projectId}/academy/access-status': {
      get: {
        tags: ['Academy'],
        security: bearer,
        summary: 'Check whether Academy tutorials are unlocked for this project (clientAccepted + 100% financial settlement)',
        parameters: [uuidParam('projectId', 'Project UUID')],
        responses: stdResponses('200', 'Academy unlock status and remaining settlement checklist', true),
      },
    },
    '/projects/{projectId}/academy/tutorials': {
      get: {
        tags: ['Academy'],
        security: bearer,
        summary: 'List entitled published tutorials matching project capabilities (returns 403 until client acceptance AND full settlement are complete)',
        parameters: [uuidParam('projectId', 'Project UUID')],
        responses: {
          ...stdResponses('200', 'Entitled project tutorials', true),
          '403': { description: 'Locked pending client acceptance or full settlement', ...errorRef },
        },
      },
    },
    '/projects/{projectId}/academy/tutorials/{tutorialId}/progress': {
      put: {
        tags: ['Academy'],
        security: bearer,
        summary: 'Record user learning progress (0..100%) for an entitled tutorial',
        parameters: [
          uuidParam('projectId', 'Project UUID'),
          uuidParam('tutorialId', 'Tutorial UUID'),
        ],
        requestBody: jsonBody(
          { type: 'object', required: ['progressPercent'], properties: { progressPercent: { type: 'integer', minimum: 0, maximum: 100 } } },
          { progressPercent: 100 },
        ),
        responses: stdResponses('200', 'Tutorial progress saved', true),
      },
    },
    '/projects/{projectId}/academy/tutorials/{tutorialId}/video': {
      get: {
        tags: ['Academy'],
        security: bearer,
        summary: 'Stream protected training video after verifying membership, client acceptance, full settlement, and capability entitlement',
        parameters: [
          uuidParam('projectId', 'Project UUID'),
          uuidParam('tutorialId', 'Tutorial UUID'),
        ],
        responses: {
          '200': { description: 'Verified training video binary stream' },
          '401': { description: 'Authentication required', ...errorRef },
          '403': { description: 'Locked or tutorial not entitled for project', ...errorRef },
          '404': { description: 'Tutorial or video not found', ...errorRef },
        },
      },
    },
    '/invoices/{invoiceId}/pdf': {
      get: {
        tags: ['Billing'],
        security: bearer,
        summary: 'Download verified official invoice PDF (disk-cached with SHA-256 integrity check, single-flight + concurrency-limited to prevent server stalls)',
        parameters: [uuidParam('invoiceId', 'Invoice UUID')],
        responses: {
          '200': { description: 'Official invoice PDF binary stream with X-Content-Hash header' },
          '401': { description: 'Authentication required', ...errorRef },
          '403': { description: 'Insufficient billing permission', ...errorRef },
          '404': { description: 'Invoice not found', ...errorRef },
          '503': { description: 'PDF render queue busy; retry shortly', ...errorRef },
        },
      },
    },
    '/admin/academy/capabilities/{capabilityId}': {
      patch: {
        tags: ['Academy'],
        security: bearer,
        summary: 'Update feature capability (serviceId, requiresTraining, unitPrice, deliveryDaysImpact, builder flags)',
        parameters: [uuidParam('capabilityId', 'FeatureCapability UUID')],
        requestBody: jsonBody(
          {
            type: 'object',
            properties: {
              name: { type: 'string' },
              serviceId: { type: 'string', format: 'uuid', nullable: true },
              requiresTraining: { type: 'boolean' },
              unitPrice: { type: 'integer', minimum: 0 },
              deliveryDaysImpact: { type: 'integer', minimum: 0 },
              isSelectableInCustomBuilder: { type: 'boolean' },
              isRequiredInCustomBuilder: { type: 'boolean' },
              sortOrder: { type: 'integer' },
              isActive: { type: 'boolean' },
            },
          },
          { requiresTraining: false, unitPrice: 0 },
        ),
        responses: stdResponses('200', 'Capability updated', true),
      },
    },
    '/admin/services/{serviceId}/categories': {
      get: {
        tags: ['Catalog'],
        security: bearer,
        summary: 'List optional plan categories under a service (e.g. Corporate Website, E-Commerce)',
        parameters: [uuidParam('serviceId', 'Service UUID')],
        responses: stdResponses('200', 'Service categories list', true),
      },
      post: {
        tags: ['Catalog'],
        security: bearer,
        summary: 'Create an optional plan category under a service',
        parameters: [uuidParam('serviceId', 'Service UUID')],
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['slug', 'title'],
            properties: {
              slug: { type: 'string' },
              title: { type: 'string' },
              description: { type: 'string', nullable: true },
              sortOrder: { type: 'integer' },
              isPublished: { type: 'boolean' },
            },
          },
          { slug: 'corporate-site', title: 'سایت شرکتی', sortOrder: 1, isPublished: true },
        ),
        responses: stdResponses('201', 'Service category created', true),
      },
    },
    '/admin/services/{serviceId}/categories/{categoryId}': {
      patch: {
        tags: ['Catalog'],
        security: bearer,
        summary: 'Update a service category',
        parameters: [uuidParam('serviceId', 'Service UUID'), uuidParam('categoryId', 'ServiceCategory UUID')],
        requestBody: jsonBody({ type: 'object' }, { title: 'سایت شرکتی حرفه‌ای', sortOrder: 2 }),
        responses: stdResponses('200', 'Service category updated', true),
      },
      delete: {
        tags: ['Catalog'],
        security: bearer,
        summary: 'Soft-delete a service category (detaches plans cleanly)',
        parameters: [uuidParam('serviceId', 'Service UUID'), uuidParam('categoryId', 'ServiceCategory UUID')],
        responses: stdResponses('200', 'Service category deleted', true),
      },
    },
    '/admin/services/{serviceId}/capabilities': {
      get: {
        tags: ['Catalog'],
        security: bearer,
        summary: 'List full priced capability catalog for a service (including requiresTraining flag)',
        parameters: [uuidParam('serviceId', 'Service UUID')],
        responses: stdResponses('200', 'Service capabilities list', true),
      },
      post: {
        tags: ['Catalog'],
        security: bearer,
        summary: 'Create a priced capability under a service (set requiresTraining=false for perks like free domain or 6-month support)',
        parameters: [uuidParam('serviceId', 'Service UUID')],
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['code', 'name'],
            properties: {
              code: { type: 'string' },
              name: { type: 'string' },
              description: { type: 'string', nullable: true },
              requiresTraining: { type: 'boolean', default: true },
              unitPrice: { type: 'integer', minimum: 0, default: 0 },
              deliveryDaysImpact: { type: 'integer', minimum: 0, default: 0 },
              isSelectableInCustomBuilder: { type: 'boolean', default: true },
              isRequiredInCustomBuilder: { type: 'boolean', default: false },
              sortOrder: { type: 'integer', default: 0 },
            },
          },
          {
            code: 'free-ir-domain',
            name: 'دامنه رایگان یک‌ساله',
            requiresTraining: false,
            unitPrice: 0,
            deliveryDaysImpact: 0,
            isSelectableInCustomBuilder: true,
          },
        ),
        responses: stdResponses('201', 'Service capability created', true),
      },
    },
    '/admin/services/{serviceId}/capabilities/{capabilityId}': {
      patch: {
        tags: ['Catalog'],
        security: bearer,
        summary: 'Update a service capability (price, requiresTraining, builder flags)',
        parameters: [uuidParam('serviceId', 'Service UUID'), uuidParam('capabilityId', 'FeatureCapability UUID')],
        requestBody: jsonBody({ type: 'object' }, { unitPrice: 12000000, requiresTraining: true }),
        responses: stdResponses('200', 'Service capability updated', true),
      },
      delete: {
        tags: ['Catalog'],
        security: bearer,
        summary: 'Deactivate a service capability',
        parameters: [uuidParam('serviceId', 'Service UUID'), uuidParam('capabilityId', 'FeatureCapability UUID')],
        responses: stdResponses('200', 'Service capability deactivated', true),
      },
    },
    '/public/services/{serviceId}/builder': {
      get: {
        tags: ['Catalog'],
        summary: 'Get interactive custom package builder metadata (categories + selectable priced capabilities with requiresTraining flag)',
        parameters: [uuidParam('serviceId', 'Service UUID')],
        responses: stdResponses('200', 'Service custom builder metadata'),
      },
    },
    '/public/services/{serviceId}/custom-package/estimate': {
      post: {
        tags: ['Catalog'],
        summary: 'Calculate real-time custom package price, VAT preview, delivery days, and itemized breakdown from selected capabilities',
        parameters: [uuidParam('serviceId', 'Service UUID')],
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['capabilityIds'],
            properties: {
              categoryId: { type: 'string', format: 'uuid', nullable: true },
              capabilityIds: { type: 'array', items: { type: 'string', format: 'uuid' } },
              customerType: { type: 'string', enum: ['INDIVIDUAL', 'ORGANIZATION'] },
              requiresOfficialTaxInvoice: { type: 'boolean' },
            },
          },
          {
            capabilityIds: ['22222222-2222-4222-8222-222222222222'],
            customerType: 'INDIVIDUAL',
          },
        ),
        responses: stdResponses('200', 'Server-calculated custom package price estimate'),
      },
    },
    '/custom-packages': {
      post: {
        tags: ['Catalog'],
        security: bearer,
        summary: 'Submit a customer-built custom package for admin milestone/contract/invoice setup',
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['serviceId', 'capabilityIds'],
            properties: {
              serviceId: { type: 'string', format: 'uuid' },
              categoryId: { type: 'string', format: 'uuid', nullable: true },
              companyId: { type: 'string', format: 'uuid', nullable: true },
              projectId: { type: 'string', format: 'uuid', nullable: true },
              title: { type: 'string' },
              notes: { type: 'string' },
              capabilityIds: { type: 'array', items: { type: 'string', format: 'uuid' } },
              requiresOfficialTaxInvoice: { type: 'boolean' },
            },
          },
          {
            serviceId: '11111111-1111-4111-8111-111111111111',
            title: 'پکیج اختصاصی سایت شرکتی ما',
            capabilityIds: ['22222222-2222-4222-8222-222222222222'],
          },
        ),
        responses: stdResponses('201', 'Custom package created with server-verified pricing', true),
      },
    },
    '/custom-packages/mine': {
      get: {
        tags: ['Catalog'],
        security: bearer,
        summary: 'List custom packages belonging to the logged-in customer (both self-built and admin-provisioned)',
        responses: stdResponses('200', 'Customer custom packages list', true),
      },
    },
    '/custom-packages/{packageId}': {
      get: {
        tags: ['Catalog'],
        security: bearer,
        summary: 'Get details of a custom package including items, milestones, contract, and invoice links',
        parameters: [uuidParam('packageId', 'CustomPackage UUID')],
        responses: stdResponses('200', 'Custom package details', true),
      },
    },
    '/admin/custom-packages': {
      get: {
        tags: ['Catalog'],
        security: bearer,
        summary: 'List and filter all custom packages (customer-built and admin-assisted)',
        parameters: [
          queryParam('status', 'Filter by CustomPackageStatus', { type: 'string' }),
          queryParam('origin', 'Filter by origin (CUSTOMER_BUILDER | ADMIN_ASSISTED)', { type: 'string' }),
          queryParam('serviceId', 'Filter by service UUID', { type: 'string', format: 'uuid' }),
        ],
        responses: stdResponses('200', 'Admin custom packages list', true),
      },
      post: {
        tags: ['Catalog'],
        security: bearer,
        summary: 'Admin-assisted provisioning for custom/contact-us deals: auto-creates customer account + company + project + capabilities + payment milestones + contract + official invoice',
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['serviceId', 'title'],
            properties: {
              serviceId: { type: 'string', format: 'uuid' },
              categoryId: { type: 'string', format: 'uuid', nullable: true },
              title: { type: 'string' },
              customerPhone: { type: 'string', example: '09121112233' },
              customerName: { type: 'string' },
              customerEmail: { type: 'string' },
              companyName: { type: 'string' },
              customerType: { type: 'string', enum: ['INDIVIDUAL', 'ORGANIZATION'] },
              capabilityIds: { type: 'array', items: { type: 'string', format: 'uuid' } },
              customCapabilities: { type: 'array', items: { type: 'object' } },
              discountAmount: { type: 'integer', minimum: 0 },
              deliveryDays: { type: 'integer', minimum: 1 },
              revisions: { type: 'integer', minimum: 0 },
              milestones: { type: 'array', items: { type: 'object' } },
              finalizeContract: { type: 'boolean', default: true },
              createInvoice: { type: 'boolean', default: false },
            },
          },
          {
            serviceId: '11111111-1111-4111-8111-111111111111',
            title: 'پکیج اختصاصی فروشگاه شرکت نوژان',
            customerPhone: '09121112233',
            customerName: 'علی رضایی',
            companyName: 'شرکت نوژان',
            capabilityIds: ['22222222-2222-4222-8222-222222222222'],
            milestones: [
              { code: 'deposit', title: 'پیش‌پرداخت', percentage: 40 },
              { code: 'design', title: 'تایید طراحی', percentage: 30 },
              { code: 'final', title: 'تسویه نهایی', percentage: 30 },
            ],
            finalizeContract: true,
            createInvoice: true,
          },
        ),
        responses: stdResponses('201', 'Customer workspace, custom package, contract, and invoice provisioned', true),
      },
    },
    '/admin/custom-packages/{packageId}/configure': {
      patch: {
        tags: ['Catalog'],
        security: bearer,
        summary: 'Configure a customer-submitted custom package (adjust capabilities, prices, discount, delivery days, and 100% payment milestones)',
        parameters: [uuidParam('packageId', 'CustomPackage UUID')],
        requestBody: jsonBody(
          { type: 'object' },
          {
            discountAmount: 2000000,
            deliveryDays: 25,
            revisions: 2,
            milestones: [
              { code: 'deposit', title: 'پیش‌پرداخت', percentage: 50 },
              { code: 'final', title: 'تسویه نهایی', percentage: 50 },
            ],
          },
        ),
        responses: stdResponses('200', 'Custom package configured', true),
      },
    },
    '/admin/custom-packages/{packageId}/finalize': {
      post: {
        tags: ['Catalog'],
        security: bearer,
        summary: 'Finalize a configured custom package into a customer contract, payment installments, synced project capabilities, and optional official invoice',
        parameters: [uuidParam('packageId', 'CustomPackage UUID')],
        requestBody: jsonBody(
          {
            type: 'object',
            properties: {
              createInvoice: { type: 'boolean' },
              issueInvoice: { type: 'boolean' },
              contractTitle: { type: 'string' },
              contractBody: { type: 'string' },
              locale: { type: 'string' },
            },
          },
          { createInvoice: true, issueInvoice: true, locale: 'fa' },
        ),
        responses: stdResponses('200', 'Custom package finalized into contract and invoice', true),
      },
    },
    '/notifications/push/vapid-public-key': {
      get: {
        tags: ['Notifications'],
        summary: 'Get Web Push VAPID public key and supported push channels (WEB_PUSH, FCM, APNS)',
        responses: stdResponses('200', 'Push configuration'),
      },
    },
    '/notifications/push/subscribe': {
      post: {
        tags: ['Notifications'],
        security: bearer,
        summary: 'Subscribe current user browser/device to Web Push / FCM / APNS notifications',
        requestBody: jsonBody(
          { type: 'object', required: ['endpoint'], properties: { channel: { type: 'string' }, endpoint: { type: 'string' }, keys: { type: 'object' }, deviceLabel: { type: 'string' } } },
          { channel: 'WEB_PUSH', endpoint: 'https://fcm.googleapis.com/fcm/send/example', keys: { p256dh: 'base64...', auth: 'base64...' }, deviceLabel: 'Chrome Windows' },
        ),
        responses: stdResponses('201', 'Push subscription saved', true),
      },
    },
    '/notifications/push/unsubscribe': {
      delete: {
        tags: ['Notifications'],
        security: bearer,
        summary: 'Unsubscribe a push endpoint for the current user',
        requestBody: jsonBody({ type: 'object', required: ['endpoint'], properties: { endpoint: { type: 'string' } } }, { endpoint: 'https://fcm.googleapis.com/fcm/send/example' }),
        responses: stdResponses('200', 'Unsubscribed', true),
      },
    },
    '/notifications/mine': {
      get: {
        tags: ['Notifications'],
        security: bearer,
        summary: 'List current user in-app notifications with unreadCount',
        responses: stdResponses('200', 'Notifications feed', true),
      },
    },
    '/notifications/{notificationId}/read': {
      post: {
        tags: ['Notifications'],
        security: bearer,
        summary: 'Mark one notification as read',
        parameters: [uuidParam('notificationId', 'Notification UUID')],
        responses: stdResponses('200', 'Marked read', true),
      },
    },
    '/notifications/read-all': {
      post: {
        tags: ['Notifications'],
        security: bearer,
        summary: 'Mark all notifications for current user as read',
        responses: stdResponses('200', 'All notifications marked read', true),
      },
    },
    '/admin/notifications/send': {
      post: {
        tags: ['Notifications'],
        security: bearer,
        summary: 'Send a targeted in-app + push notification to a user',
        requestBody: jsonBody({ type: 'object', required: ['userId', 'title', 'body'] }, { userId: '11111111-1111-4111-8111-111111111111', title: 'اطلاعیه', body: 'پیام تست' }),
        responses: stdResponses('201', 'Notification sent', true),
      },
    },
    '/admin/staff': {
      get: {
        tags: ['Workforce'],
        security: bearer,
        summary: 'List staff directory with specialty, supervisor hierarchy, roles, and active assignment counts',
        responses: stdResponses('200', 'Staff directory', true),
      },
      post: {
        tags: ['Workforce'],
        security: bearer,
        summary: 'Onboard/create a new internal staff member by phone and optionally assign reusable SYSTEM roles',
        requestBody: jsonBody(
          { type: 'object', required: ['phone'], properties: { phone: { type: 'string' }, firstName: { type: 'string' }, lastName: { type: 'string' }, employeeCode: { type: 'string' }, specialty: { type: 'string' }, roleIds: { type: 'array', items: { type: 'string', format: 'uuid' } } } },
          { phone: '09123334455', firstName: 'مریم', lastName: 'احمدی', specialty: 'حسابدار ارشد' },
        ),
        responses: stdResponses('201', 'Staff member created', true),
      },
    },
    '/admin/roles': {
      get: { tags: ['Authorization'], security: bearer, summary: 'List reusable admin SYSTEM roles and their permissions', responses: stdResponses('200', 'Admin roles list', true) },
      post: {
        tags: ['Authorization'],
        security: bearer,
        summary: 'Create a reusable admin SYSTEM role with custom permissionCodes',
        requestBody: jsonBody({ type: 'object', required: ['code', 'name', 'permissionCodes'] }, { code: 'finance-manager', name: 'مدیر مالی', permissionCodes: ['billing.manage'] }),
        responses: stdResponses('201', 'Admin role created', true),
      },
    },
    '/admin/roles/{roleId}': {
      patch: {
        tags: ['Authorization'],
        security: bearer,
        summary: 'Update a reusable admin role name or permissions (immediately applies to all assigned staff)',
        parameters: [uuidParam('roleId', 'Role UUID')],
        requestBody: jsonBody({ type: 'object' }, { name: 'مدیر مالی ارشد', permissionCodes: ['billing.manage', 'contracts.manage'] }),
        responses: stdResponses('200', 'Admin role updated', true),
      },
      delete: {
        tags: ['Authorization'],
        security: bearer,
        summary: 'Soft-delete a non-protected admin role',
        parameters: [uuidParam('roleId', 'Role UUID')],
        responses: stdResponses('200', 'Admin role deleted', true),
      },
    },
    '/admin/roles/{roleId}/assign': {
      post: {
        tags: ['Authorization'],
        security: bearer,
        summary: 'Assign a reusable admin role to a staff member',
        parameters: [uuidParam('roleId', 'Role UUID')],
        requestBody: jsonBody({ type: 'object', required: ['staffMemberId'] }, { staffMemberId: '11111111-1111-4111-8111-111111111111' }),
        responses: stdResponses('201', 'Role assigned to staff', true),
      },
    },
    '/admin/roles/{roleId}/assign/{staffMemberId}': {
      delete: {
        tags: ['Authorization'],
        security: bearer,
        summary: 'Revoke a reusable admin role from a staff member',
        parameters: [uuidParam('roleId', 'Role UUID'), uuidParam('staffMemberId', 'StaffMember UUID')],
        responses: stdResponses('200', 'Role revoked from staff', true),
      },
    },
    '/companies/{companyId}/roles': {
      get: {
        tags: ['Companies'],
        security: bearer,
        summary: 'List reusable COMPANY roles created by the customer',
        parameters: [uuidParam('companyId', 'Company UUID')],
        responses: stdResponses('200', 'Company roles list', true),
      },
      post: {
        tags: ['Companies'],
        security: bearer,
        summary: 'Create a reusable COMPANY role with custom delegable customer permissions (e.g. Company Accountant)',
        parameters: [uuidParam('companyId', 'Company UUID')],
        requestBody: jsonBody({ type: 'object', required: ['code', 'name', 'permissionCodes'] }, { code: 'company-accountant', name: 'حسابدار شرکت', permissionCodes: ['company.billing.read', 'company.wallet.pay'] }),
        responses: stdResponses('201', 'Company role created', true),
      },
    },
    '/companies/{companyId}/roles/{roleId}': {
      patch: {
        tags: ['Companies'],
        security: bearer,
        summary: 'Update a reusable COMPANY role (add/remove permissions dynamically)',
        parameters: [uuidParam('companyId', 'Company UUID'), uuidParam('roleId', 'Role UUID')],
        requestBody: jsonBody({ type: 'object' }, { permissionCodes: ['company.billing.read'] }),
        responses: stdResponses('200', 'Company role updated', true),
      },
      delete: {
        tags: ['Companies'],
        security: bearer,
        summary: 'Delete a non-protected COMPANY role',
        parameters: [uuidParam('companyId', 'Company UUID'), uuidParam('roleId', 'Role UUID')],
        responses: stdResponses('200', 'Company role deleted', true),
      },
    },
    '/companies/{companyId}/roles/{roleId}/assign': {
      post: {
        tags: ['Companies'],
        security: bearer,
        summary: 'Assign a reusable COMPANY role to a company member by phone or userId',
        parameters: [uuidParam('companyId', 'Company UUID'), uuidParam('roleId', 'Role UUID')],
        requestBody: jsonBody({ type: 'object' }, { phone: '09124445566' }),
        responses: stdResponses('201', 'Company role assigned', true),
      },
    },
    '/admin/companies/{companyId}/staff': {
      get: {
        tags: ['Workforce'],
        security: bearer,
        summary: 'List internal staff assigned specifically to this customer company',
        parameters: [uuidParam('companyId', 'Company UUID')],
        responses: stdResponses('200', 'Company staff assignments', true),
      },
      put: {
        tags: ['Workforce'],
        security: bearer,
        summary: 'Assign an internal staff member (e.g. Accountant) to ONE specific customer company with granular financial/contract flags',
        parameters: [uuidParam('companyId', 'Company UUID')],
        requestBody: jsonBody({ type: 'object', required: ['staffMemberId', 'role'] }, { staffMemberId: '11111111-1111-4111-8111-111111111111', role: 'ACCOUNTANT', canViewFinancialAmounts: true, canManageInvoicesAndPayments: true }),
        responses: stdResponses('200', 'Staff assigned to company', true),
      },
    },
    '/admin/companies/{companyId}/staff/{staffMemberId}': {
      delete: {
        tags: ['Workforce'],
        security: bearer,
        summary: 'Remove an internal staff member assignment from a customer company',
        parameters: [uuidParam('companyId', 'Company UUID'), uuidParam('staffMemberId', 'StaffMember UUID')],
        responses: stdResponses('200', 'Staff removed from company', true),
      },
    },
    '/staff/companies/{companyId}/workspace': {
      get: {
        tags: ['Workforce'],
        security: bearer,
        summary: 'Get strictly permission-filtered company workspace for an assigned internal staff member',
        parameters: [uuidParam('companyId', 'Company UUID')],
        responses: stdResponses('200', 'Filtered staff company workspace', true),
      },
    },
    '/admin/staff/{staffMemberId}': {
      patch: {
        tags: ['Workforce'],
        security: bearer,
        summary: 'Update staff specialty and supervisor hierarchy',
        parameters: [uuidParam('staffMemberId', 'StaffMember UUID')],
        requestBody: jsonBody({ type: 'object' }, { specialty: 'طراح رابط کاربری' }),
        responses: stdResponses('200', 'Staff updated', true),
      },
    },
    '/admin/projects/{projectId}/staff': {
      get: {
        tags: ['Workforce'],
        security: bearer,
        summary: 'List staff assigned to a project with their visibility flags',
        parameters: [uuidParam('projectId', 'Project UUID')],
        responses: stdResponses('200', 'Project staff assignments', true),
      },
      put: {
        tags: ['Workforce'],
        security: bearer,
        summary: 'Assign a staff member (WEB_DESIGNER, DEVELOPER, ACCOUNTANT, SALES, PROJECT_MANAGER) with granular financial/project visibility flags',
        parameters: [uuidParam('projectId', 'Project UUID')],
        requestBody: jsonBody(
          { type: 'object', required: ['staffMemberId', 'role'] },
          { staffMemberId: '11111111-1111-4111-8111-111111111111', role: 'ACCOUNTANT', canViewFinancialAmounts: true, canManageInvoicesAndPayments: true },
        ),
        responses: stdResponses('200', 'Staff assigned to project', true),
      },
    },
    '/admin/projects/{projectId}/tasks': {
      get: {
        tags: ['Workforce'],
        security: bearer,
        summary: 'List ordered project tasks for manager/supervisor',
        parameters: [uuidParam('projectId', 'Project UUID')],
        responses: stdResponses('200', 'Project tasks list', true),
      },
      post: {
        tags: ['Workforce'],
        security: bearer,
        summary: 'Create an ordered task for a staff member with notifyClientAfterApproval flag',
        parameters: [uuidParam('projectId', 'Project UUID')],
        requestBody: jsonBody(
          { type: 'object', required: ['assigneeStaffId', 'title'] },
          { assigneeStaffId: '11111111-1111-4111-8111-111111111111', sequenceOrder: 1, title: 'طراحی صفحه اول', description: 'طراحی کامل هدر و هیرو', notifyClientAfterApproval: true },
        ),
        responses: stdResponses('201', 'Task created', true),
      },
    },
    '/admin/tasks/{taskId}/review': {
      post: {
        tags: ['Workforce'],
        security: bearer,
        summary: 'Manager approves or rejects a submitted task (notifies customer ONLY if notifyClientAfterApproval is true)',
        parameters: [uuidParam('taskId', 'ProjectTask UUID')],
        requestBody: jsonBody({ type: 'object', required: ['decision'] }, { decision: 'APPROVE', note: 'عالی بود' }),
        responses: stdResponses('200', 'Task reviewed', true),
      },
    },
    '/staff/projects/{projectId}/workspace': {
      get: {
        tags: ['Workforce'],
        security: bearer,
        summary: 'Get strictly role-filtered project workspace for logged-in staff (hides amounts from tech & sales)',
        parameters: [uuidParam('projectId', 'Project UUID')],
        responses: stdResponses('200', 'Filtered staff project workspace', true),
      },
    },
    '/staff/tasks/mine': {
      get: {
        tags: ['Workforce'],
        security: bearer,
        summary: 'Get employee sequential task queue (masks description/attachments of locked QUEUED tasks while an active task or revision exists)',
        responses: stdResponses('200', 'Employee task queue', true),
      },
    },
    '/staff/tasks/{taskId}/start': {
      post: {
        tags: ['Workforce'],
        security: bearer,
        summary: 'Start a task (enforces single IN_PROGRESS task, revision priority lock, and strict sequence order)',
        parameters: [uuidParam('taskId', 'ProjectTask UUID')],
        responses: stdResponses('200', 'Task started', true),
      },
    },
    '/staff/tasks/{taskId}/submit': {
      post: {
        tags: ['Workforce'],
        security: bearer,
        summary: 'Submit completion report for the active IN_PROGRESS task to move it to manager review',
        parameters: [uuidParam('taskId', 'ProjectTask UUID')],
        requestBody: jsonBody({ type: 'object', required: ['note'] }, { note: 'طراحی صفحه اول تکمیل و آپلود شد' }),
        responses: stdResponses('200', 'Task submitted for manager review', true),
      },
    },
    '/projects/{projectId}/client-tasks': {
      get: {
        tags: ['Workforce'],
        security: bearer,
        summary: 'List client-visible deliverables (ONLY tasks where notifyClientAfterApproval=true and manager approved)',
        parameters: [uuidParam('projectId', 'Project UUID')],
        responses: stdResponses('200', 'Client-visible deliverables', true),
      },
    },
    '/projects/{projectId}/client-tasks/{taskId}/approve': {
      post: {
        tags: ['Workforce'],
        security: bearer,
        summary: 'Customer approves a delivered task',
        parameters: [uuidParam('projectId', 'Project UUID'), uuidParam('taskId', 'ProjectTask UUID')],
        responses: stdResponses('200', 'Task approved by client', true),
      },
    },
    '/projects/{projectId}/client-tasks/{taskId}/request-revision': {
      post: {
        tags: ['Workforce'],
        security: bearer,
        summary: 'Customer requests revision on a delivered task (locks employee from taking new queued tasks until fixed)',
        parameters: [uuidParam('projectId', 'Project UUID'), uuidParam('taskId', 'ProjectTask UUID')],
        requestBody: jsonBody({ type: 'object', required: ['note'] }, { note: 'رنگ دکمه اصلی به سبز تغییر کند' }),
        responses: stdResponses('200', 'Client revision requested', true),
      },
    },
    '/admin/sms/senders': {
      get: { tags: ['SMS'], security: bearer, summary: 'List SMS sender numbers', responses: stdResponses('200', 'Senders list', true) },
    },
    '/admin/sms/senders/sync': {
      post: { tags: ['SMS'], security: bearer, summary: 'Sync SMS senders from IPPanel/provider', responses: stdResponses('200', 'Senders synced', true) },
    },
    '/admin/sms/patterns': {
      get: { tags: ['SMS'], security: bearer, summary: 'List SMS patterns and variables', responses: stdResponses('200', 'Patterns list', true) },
    },
    '/admin/sms/patterns/sync': {
      post: { tags: ['SMS'], security: bearer, summary: 'Sync SMS patterns from IPPanel/provider', responses: stdResponses('200', 'Patterns synced', true) },
    },
    '/admin/sms/events/registry': {
      get: { tags: ['SMS'], security: bearer, summary: 'List system SMS event keys registry', responses: stdResponses('200', 'SMS event registry', true) },
    },
    '/admin/sms/events/bindings': {
      get: { tags: ['SMS'], security: bearer, summary: 'List active SMS event-to-pattern bindings', responses: stdResponses('200', 'Event bindings', true) },
      put: {
        tags: ['SMS'],
        security: bearer,
        summary: 'Bind a system event key to an SMS sender + approved pattern',
        requestBody: jsonBody({ type: 'object', required: ['eventKey', 'senderId', 'patternId', 'variableMapping'] }, { eventKey: 'PROJECT_CLIENT_INFO_REMINDER', senderId: '11111111-1111-4111-8111-111111111111', patternId: '22222222-2222-4222-8222-222222222222', variableMapping: { code: 'projectName' }, isActive: true }),
        responses: stdResponses('200', 'Event binding saved', true),
      },
    },
    '/admin/sms/logs': {
      get: { tags: ['SMS'], security: bearer, summary: 'List recent SMS delivery logs', responses: stdResponses('200', 'SMS logs', true) },
    },
    '/admin/jobs/status': {
      get: { tags: ['Jobs'], security: bearer, summary: 'Inspect background scheduler status and last run results', responses: stdResponses('200', 'Scheduler status', true) },
    },
    '/admin/jobs/{jobKey}/run': {
      post: {
        tags: ['Jobs'],
        security: bearer,
        summary: 'Manually trigger a scheduled maintenance job (client-reminders | subscription-overdue | audit-archive)',
        parameters: [strParam('jobKey', 'Job key', ['client-reminders', 'subscription-overdue', 'audit-archive'])],
        responses: stdResponses('200', 'Job executed', true),
      },
    },
    '/storage/assets/upload-limits': {
      get: {
        tags: ['Storage'],
        security: bearer,
        summary: 'Get configured max upload file size limits and allowed MIME types per category (including TICKET_ATTACHMENT) + global uploader ceiling',
        responses: stdResponses('200', 'Upload size limits by category', true),
      },
    },
    '/companies/{companyId}/support/departments': {
      get: {
        tags: ['Support'],
        security: bearer,
        summary: 'List ticket departments the logged-in customer member is permitted to access (with effective maxAttachmentSizeBytes & maxAttachmentsPerMessage)',
        parameters: [uuidParam('companyId', 'Company UUID')],
        responses: stdResponses('200', 'Permitted ticket departments for member', true),
      },
    },
    '/companies/{companyId}/members/{userId}/ticket-departments': {
      get: {
        tags: ['Support'],
        security: bearer,
        summary: 'Inspect which ticket departments a company member is allowed to access',
        parameters: [uuidParam('companyId', 'Company UUID'), uuidParam('userId', 'User UUID')],
        responses: stdResponses('200', 'Member department access settings', true),
      },
      put: {
        tags: ['Support'],
        security: bearer,
        summary: 'Grant/restrict a company member to specific ticket departments (e.g. only Billing or only Technical Support)',
        parameters: [uuidParam('companyId', 'Company UUID'), uuidParam('userId', 'User UUID')],
        requestBody: jsonBody(
          { type: 'object', properties: { restrictTicketDepartments: { type: 'boolean' }, departmentIds: { type: 'array', items: { type: 'string', format: 'uuid' } } } },
          { restrictTicketDepartments: true, departmentIds: ['11111111-1111-4111-8111-111111111111'] },
        ),
        responses: stdResponses('200', 'Member department access updated', true),
      },
    },
    '/support/departments': {
      get: { tags: ['Support'], security: bearer, summary: 'List active customer-visible ticket departments (e.g. Sales, Technical Support)', responses: stdResponses('200', 'Departments list', true) },
    },
    '/admin/support/departments': {
      get: { tags: ['Support'], security: bearer, summary: 'List all ticket departments with routing modes, managers, and allowed roles/staff', responses: stdResponses('200', 'Admin departments list', true) },
      post: {
        tags: ['Support'],
        security: bearer,
        summary: 'Create a ticket department (DEPARTMENT_POOL | PROJECT_ASSIGNED_ONLY | ROLE_RESTRICTED, managerStaffId, consumesPlanQuota)',
        requestBody: jsonBody(
          { type: 'object', required: ['code', 'name'] },
          { code: 'technical-support', name: 'پشتیبانی فنی', routingMode: 'DEPARTMENT_POOL', consumesPlanQuota: true, allowedRoleIds: [] },
        ),
        responses: stdResponses('201', 'Department created', true),
      },
    },
    '/admin/support/departments/{departmentId}': {
      patch: {
        tags: ['Support'],
        security: bearer,
        summary: 'Update ticket department settings (routingMode, managerStaffId, allowedRoleIds, allowedStaffIds, consumesPlanQuota)',
        parameters: [uuidParam('departmentId', 'TicketDepartment UUID')],
        requestBody: jsonBody({ type: 'object' }, { consumesPlanQuota: false }),
        responses: stdResponses('200', 'Department updated', true),
      },
    },
    '/admin/support/recharges/{rechargeId}/credit': {
      post: {
        tags: ['Support'],
        security: bearer,
        summary: 'Credit a paid ticket quota recharge pack to the project',
        parameters: [uuidParam('rechargeId', 'TicketQuotaRecharge UUID')],
        responses: stdResponses('200', 'Recharge credited', true),
      },
    },
    '/projects/{projectId}/support/quota': {
      get: {
        tags: ['Support'],
        security: bearer,
        summary: 'Get project support duration window, monthly ticket limit (or unlimited), remaining quota, bonus credits, and recharge pricing',
        parameters: [uuidParam('projectId', 'Project UUID')],
        responses: stdResponses('200', 'Project support quota', true),
      },
    },
    '/projects/{projectId}/support/recharge': {
      post: {
        tags: ['Support'],
        security: bearer,
        summary: 'Purchase extra ticket recharge pack(s) for a project and generate an official invoice using the plan recharge price',
        parameters: [uuidParam('projectId', 'Project UUID')],
        requestBody: jsonBody({ type: 'object', properties: { packs: { type: 'integer', minimum: 1, maximum: 20 } } }, { packs: 1 }),
        responses: stdResponses('201', 'Recharge invoice created', true),
      },
    },
    '/admin/tickets/{ticketId}/claim': {
      post: {
        tags: ['Support'],
        security: bearer,
        summary: 'Atomically claim an unassigned ticket (first agent wins; locks visibility from peers while keeping System Admin, Department Manager, and Supervisor access)',
        parameters: [uuidParam('ticketId', 'Ticket UUID')],
        responses: stdResponses('200', 'Ticket claimed exclusively', true),
      },
    },
    '/admin/tickets/{ticketId}/transfer': {
      post: {
        tags: ['Support'],
        security: bearer,
        summary: 'Transfer a ticket to another staff member (immediately revokes previous agent visibility; only new agent, System Admin, Dept Manager, and Supervisor can view)',
        parameters: [uuidParam('ticketId', 'Ticket UUID')],
        requestBody: jsonBody({ type: 'object', required: ['targetStaffId'] }, { targetStaffId: '11111111-1111-4111-8111-111111111111', reason: 'ارجاع به کارشناس سرور' }),
        responses: stdResponses('200', 'Ticket transferred', true),
      },
    },
    '/companies/{companyId}/tickets': {
      post: {
        tags: ['Support'],
        security: bearer,
        summary: 'Open a new support ticket for a company/project',
        parameters: [uuidParam('companyId', 'Company UUID')],
        requestBody: jsonBody({ type: 'object', required: ['subject', 'message'] }, { subject: 'سوال درباره اتصال درگاه', message: 'لطفاً راهنمایی کنید', category: 'TECHNICAL', priority: 'MEDIUM' }),
        responses: stdResponses('201', 'Ticket created', true),
      },
      get: {
        tags: ['Support'],
        security: bearer,
        summary: 'List company support tickets',
        parameters: [uuidParam('companyId', 'Company UUID')],
        responses: stdResponses('200', 'Company tickets', true),
      },
    },
    '/tickets/{ticketId}': {
      get: {
        tags: ['Support'],
        security: bearer,
        summary: 'Read a support ticket and its messages (hides internal staff notes from customers)',
        parameters: [uuidParam('ticketId', 'Ticket UUID')],
        responses: stdResponses('200', 'Ticket details', true),
      },
    },
    '/tickets/{ticketId}/messages': {
      post: {
        tags: ['Support'],
        security: bearer,
        summary: 'Post a customer reply to a ticket',
        parameters: [uuidParam('ticketId', 'Ticket UUID')],
        requestBody: jsonBody({ type: 'object', required: ['message'] }, { message: 'اطلاعات ارسال شد' }),
        responses: stdResponses('201', 'Reply posted', true),
      },
    },
    '/tickets/{ticketId}/close': {
      post: {
        tags: ['Support'],
        security: bearer,
        summary: 'Close a support ticket',
        parameters: [uuidParam('ticketId', 'Ticket UUID')],
        responses: stdResponses('200', 'Ticket closed', true),
      },
    },
    '/admin/tickets': {
      get: { tags: ['Support'], security: bearer, summary: 'List and filter all support tickets for staff/admin', responses: stdResponses('200', 'All tickets', true) },
    },
    '/admin/tickets/{ticketId}': {
      patch: {
        tags: ['Support'],
        security: bearer,
        summary: 'Assign staff, change priority or status of a ticket',
        parameters: [uuidParam('ticketId', 'Ticket UUID')],
        requestBody: jsonBody({ type: 'object' }, { status: 'RESOLVED', priority: 'HIGH' }),
        responses: stdResponses('200', 'Ticket updated', true),
      },
    },
    '/admin/tickets/{ticketId}/messages': {
      post: {
        tags: ['Support'],
        security: bearer,
        summary: 'Post a staff reply (or internal note with isInternal=true) to a ticket',
        parameters: [uuidParam('ticketId', 'Ticket UUID')],
        requestBody: jsonBody({ type: 'object', required: ['message'] }, { message: 'بررسی شد و برطرف گردید', isInternal: false }),
        responses: stdResponses('201', 'Staff reply posted', true),
      },
    },
    '/public/article-categories': {
      get: { tags: ['CMS'], summary: 'List published blog/article categories', responses: stdResponses('200', 'Article categories') },
    },
    '/public/articles': {
      get: { tags: ['CMS'], summary: 'List published articles with pagination and search', responses: stdResponses('200', 'Published articles') },
    },
    '/public/articles/{slug}': {
      get: { tags: ['CMS'], summary: 'Read a published article by slug (with SEO metadata)', parameters: [strParam('slug', 'Article slug')], responses: stdResponses('200', 'Article details') },
    },
    '/admin/article-categories': {
      get: { tags: ['CMS'], security: bearer, summary: 'List all article categories', responses: stdResponses('200', 'Admin article categories', true) },
      post: { tags: ['CMS'], security: bearer, summary: 'Create an article category', requestBody: jsonBody({ type: 'object', required: ['slug', 'name'] }, { slug: 'web-design', name: 'طراحی سایت' }), responses: stdResponses('201', 'Category created', true) },
    },
    '/admin/articles': {
      get: { tags: ['CMS'], security: bearer, summary: 'List all articles (draft/published/archived)', responses: stdResponses('200', 'Admin articles', true) },
      post: { tags: ['CMS'], security: bearer, summary: 'Create a blog article with full SEO fields', requestBody: jsonBody({ type: 'object', required: ['slug', 'title', 'body'] }, { slug: 'seo-guide', title: 'راهنمای سئو ۱۴۰۵', body: 'متن مقاله...', status: 'DRAFT' }), responses: stdResponses('201', 'Article created', true) },
    },
    '/admin/articles/{articleId}': {
      patch: { tags: ['CMS'], security: bearer, summary: 'Update an article', parameters: [uuidParam('articleId', 'Article UUID')], requestBody: jsonBody({ type: 'object' }, { title: 'عنوان جدید' }), responses: stdResponses('200', 'Article updated', true) },
      delete: { tags: ['CMS'], security: bearer, summary: 'Soft-delete an article', parameters: [uuidParam('articleId', 'Article UUID')], responses: stdResponses('200', 'Article deleted', true) },
    },
    '/admin/articles/{articleId}/publish': {
      post: { tags: ['CMS'], security: bearer, summary: 'Publish a draft article', parameters: [uuidParam('articleId', 'Article UUID')], responses: stdResponses('200', 'Article published', true) },
    },

    // Polymorphic Multi-Level Comments Module (Articles, Services, Portfolio, Tutorials, Custom)
    '/public/comments/settings/{targetType}': {
      get: {
        tags: ['Comments'],
        summary: 'Read effective public comment settings for a target type (ARTICLE, SERVICE, PORTFOLIO, TUTORIAL, CUSTOM)',
        parameters: [strParam('targetType', 'Comment target type (ARTICLE | SERVICE | PORTFOLIO | TUTORIAL | CUSTOM)')],
        responses: stdResponses('200', 'Effective public comment settings'),
      },
    },
    '/public/comments/{targetType}/{targetId}': {
      get: {
        tags: ['Comments'],
        summary: 'List approved comments as a nested multi-level tree with rating summary and optional user reactions',
        parameters: [
          strParam('targetType', 'Target type (ARTICLE | SERVICE | PORTFOLIO | TUTORIAL | CUSTOM)'),
          strParam('targetId', 'Target UUID or slug/key'),
          queryParam('page', 'Root comment page number', { type: 'integer', default: 1 }),
          queryParam('limit', 'Root comments per page (max 50)', { type: 'integer', default: 20 }),
          queryParam('sort', 'Sort order (newest | oldest | popular)', { type: 'string', enum: ['newest', 'oldest', 'popular'] }),
        ],
        responses: stdResponses('200', 'Nested comments tree with stats'),
      },
    },
    '/public/comments': {
      post: {
        tags: ['Comments'],
        summary: 'Post a new root comment or multi-level reply (supports guests or authenticated users, optional 1-5 rating, anti-spam & moderation)',
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['targetType', 'targetId', 'body'],
            properties: {
              targetType: { type: 'string', enum: ['ARTICLE', 'SERVICE', 'PORTFOLIO', 'TUTORIAL', 'CUSTOM'] },
              targetId: { type: 'string', maxLength: 160 },
              parentId: { type: ['string', 'null'], format: 'uuid' },
              guestName: { type: ['string', 'null'], maxLength: 120 },
              guestEmail: { type: ['string', 'null'], format: 'email' },
              body: { type: 'string', minLength: 2, maxLength: 10000 },
              rating: { type: ['integer', 'null'], minimum: 1, maximum: 5 },
            },
          },
          {
            targetType: 'PORTFOLIO',
            targetId: 'shop-demo-1',
            guestName: 'سارا محمدی',
            guestEmail: 'sara@example.ir',
            body: 'نمونه کار بسیار حرفه‌ای و سریع بود!',
            rating: 5,
          },
        ),
        responses: stdResponses('201', 'Comment submitted'),
      },
    },
    '/public/comments/{commentId}/react': {
      post: {
        tags: ['Comments'],
        summary: 'Toggle or switch LIKE / DISLIKE reaction on an approved comment',
        parameters: [uuidParam('commentId', 'Comment UUID')],
        requestBody: jsonBody(
          { type: 'object', required: ['type'], properties: { type: { type: 'string', enum: ['LIKE', 'DISLIKE'] } } },
          { type: 'LIKE' },
        ),
        responses: stdResponses('200', 'Updated reaction counts'),
      },
    },
    '/public/comments/{commentId}/report': {
      post: {
        tags: ['Comments'],
        summary: 'Report an approved comment as spam or abusive',
        parameters: [uuidParam('commentId', 'Comment UUID')],
        requestBody: jsonBody(
          { type: 'object', required: ['reason'], properties: { reason: { type: 'string', minLength: 3, maxLength: 500 } } },
          { reason: 'محتوای تبلیغاتی و اسپم' },
        ),
        responses: stdResponses('200', 'Comment reported'),
      },
    },
    '/comments/{commentId}': {
      patch: {
        tags: ['Comments'],
        security: bearer,
        summary: 'Edit own comment within the configured edit window',
        parameters: [uuidParam('commentId', 'Comment UUID')],
        requestBody: jsonBody(
          { type: 'object', required: ['body'], properties: { body: { type: 'string', minLength: 2, maxLength: 10000 } } },
          { body: 'متن ویرایش‌شده دیدگاه' },
        ),
        responses: stdResponses('200', 'Comment updated', true),
      },
      delete: {
        tags: ['Comments'],
        security: bearer,
        summary: 'Soft-delete own comment',
        parameters: [uuidParam('commentId', 'Comment UUID')],
        responses: stdResponses('200', 'Comment deleted', true),
      },
    },
    '/admin/comments/settings': {
      get: {
        tags: ['Comments'],
        security: bearer,
        summary: 'List default and per-scope (GLOBAL, ARTICLE, SERVICE, PORTFOLIO, TUTORIAL, CUSTOM) comment settings',
        responses: stdResponses('200', 'Comment settings', true),
      },
    },
    '/admin/comments/settings/{scopeKey}': {
      put: {
        tags: ['Comments'],
        security: bearer,
        summary: 'Configure comment moderation, guest access, ratings, nesting depth, and anti-spam rules for GLOBAL or a specific targetType',
        parameters: [strParam('scopeKey', 'GLOBAL | ARTICLE | SERVICE | PORTFOLIO | TUTORIAL | CUSTOM')],
        requestBody: jsonBody(
          {
            type: 'object',
            properties: {
              commentsEnabled: { type: 'boolean' },
              requireApproval: { type: 'boolean' },
              autoApproveVerifiedUsers: { type: 'boolean' },
              allowGuestComments: { type: 'boolean' },
              allowRatings: { type: 'boolean' },
              maxNestingDepth: { type: 'integer', minimum: 1, maximum: 10 },
              maxBodyLength: { type: 'integer', minimum: 50, maximum: 10000 },
              maxLinksAllowed: { type: 'integer', minimum: 0, maximum: 20 },
              editWindowMinutes: { type: 'integer', minimum: 0, maximum: 1440 },
              blockedWords: { type: 'array', items: { type: 'string' } },
            },
          },
          {
            commentsEnabled: true,
            requireApproval: true,
            autoApproveVerifiedUsers: true,
            allowGuestComments: true,
            allowRatings: true,
            maxNestingDepth: 5,
            maxLinksAllowed: 1,
            blockedWords: ['کلمه-ممنوعه'],
          },
        ),
        responses: stdResponses('200', 'Comment settings saved', true),
      },
    },
    '/admin/comments/stats': {
      get: {
        tags: ['Comments'],
        security: bearer,
        summary: 'Get moderation dashboard statistics (counts by status & reported count)',
        responses: stdResponses('200', 'Comment moderation stats', true),
      },
    },
    '/admin/comments': {
      get: {
        tags: ['Comments'],
        security: bearer,
        summary: 'List and filter comments moderation queue (status, targetType, targetId, reportedOnly, search)',
        parameters: [
          queryParam('status', 'Filter by status', { type: 'string', enum: ['PENDING', 'APPROVED', 'REJECTED', 'SPAM', 'HIDDEN'] }),
          queryParam('targetType', 'Filter by target type', { type: 'string', enum: ['ARTICLE', 'SERVICE', 'PORTFOLIO', 'TUTORIAL', 'CUSTOM'] }),
          queryParam('targetId', 'Filter by target ID/slug', { type: 'string' }),
          queryParam('reportedOnly', 'Only show reported comments', { type: 'boolean' }),
          queryParam('q', 'Search body, guest name/email, or IP', { type: 'string' }),
          queryParam('page', 'Page number', { type: 'integer', default: 1 }),
          queryParam('limit', 'Items per page', { type: 'integer', default: 20 }),
        ],
        responses: stdResponses('200', 'Admin comment queue', true),
      },
    },
    '/admin/comments/bulk-moderate': {
      post: {
        tags: ['Comments'],
        security: bearer,
        summary: 'Bulk approve, reject, mark spam, hide, or soft-delete multiple comments',
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['commentIds', 'action'],
            properties: {
              commentIds: { type: 'array', minItems: 1, maxItems: 200, items: { type: 'string', format: 'uuid' } },
              action: { type: 'string', enum: ['APPROVE', 'REJECT', 'SPAM', 'HIDE', 'DELETE'] },
            },
          },
          { commentIds: ['11111111-1111-4111-8111-111111111111'], action: 'APPROVE' },
        ),
        responses: stdResponses('200', 'Bulk moderation completed', true),
      },
    },
    '/admin/comments/{commentId}/moderate': {
      patch: {
        tags: ['Comments'],
        security: bearer,
        summary: 'Moderate a comment (approve, reject, spam, hide) with optional note and pin flag',
        parameters: [uuidParam('commentId', 'Comment UUID')],
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['status'],
            properties: {
              status: { type: 'string', enum: ['PENDING', 'APPROVED', 'REJECTED', 'SPAM', 'HIDDEN'] },
              moderationNote: { type: ['string', 'null'], maxLength: 500 },
              isPinned: { type: 'boolean' },
            },
          },
          { status: 'APPROVED', moderationNote: 'تایید شد', isPinned: false },
        ),
        responses: stdResponses('200', 'Comment moderated', true),
      },
    },
    '/admin/comments/{commentId}/reply': {
      post: {
        tags: ['Comments'],
        security: bearer,
        summary: 'Post an official staff/admin reply (auto-approved, sends notification to parent author)',
        parameters: [uuidParam('commentId', 'Parent comment UUID')],
        requestBody: jsonBody(
          {
            type: 'object',
            required: ['body'],
            properties: {
              body: { type: 'string', minLength: 2, maxLength: 10000 },
              approveParent: { type: 'boolean', default: false },
            },
          },
          { body: 'ممنون از نظر ارزشمند شما!', approveParent: true },
        ),
        responses: stdResponses('201', 'Official reply posted', true),
      },
    },
    '/admin/comments/{commentId}/pin': {
      patch: {
        tags: ['Comments'],
        security: bearer,
        summary: 'Pin or unpin a comment to the top of its target thread',
        parameters: [uuidParam('commentId', 'Comment UUID')],
        requestBody: jsonBody(
          { type: 'object', required: ['isPinned'], properties: { isPinned: { type: 'boolean' } } },
          { isPinned: true },
        ),
        responses: stdResponses('200', 'Comment pin state updated', true),
      },
    },
    '/admin/comments/{commentId}': {
      delete: {
        tags: ['Comments'],
        security: bearer,
        summary: 'Soft-delete a comment as admin',
        parameters: [uuidParam('commentId', 'Comment UUID')],
        responses: stdResponses('200', 'Comment deleted', true),
      },
    },
  },
};

export const OPENAPI_DOCUMENT = enrichOpenApiDocument(RAW_OPENAPI_DOCUMENT);
