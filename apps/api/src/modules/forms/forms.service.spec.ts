import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_ONBOARDING_FORMS } from './default-forms.catalog.js';
import {
  filterFieldsForContext,
  validateFormFields,
  validateSubmissionValues,
  type FormFieldSchema,
} from './forms.schema.js';
import { FormsService } from './forms.service.js';

describe('Dynamic Form Builder schema & targeting engine', () => {
  it('blocks secret/password field keys and circular dependsOn graphs', () => {
    expect(() =>
      validateFormFields([
        { key: 'cpanel_password', label: 'Host Password', type: 'TEXT', required: true },
      ]),
    ).toThrow('SECRETS_NOT_ALLOWED_IN_FORM_FIELDS');

    expect(() =>
      validateFormFields([
        { key: 'field_a', label: 'A', type: 'TEXT', required: false, dependsOn: { fieldKey: 'field_b', operator: 'filled' } },
        { key: 'field_b', label: 'B', type: 'TEXT', required: false, dependsOn: { fieldKey: 'field_a', operator: 'filled' } },
      ]),
    ).toThrow('FORM_CIRCULAR_DEPENDENCY');
  });

  it('filters form fields dynamically by customerType (INDIVIDUAL/ORGANIZATION) and industry (ecommerce/education)', () => {
    const fields = validateFormFields([
      { key: 'brand_name', label: 'Brand Name', type: 'TEXT', required: true },
      { key: 'org_letter', label: 'Official Letter', type: 'ASSET', required: true, customerTypes: ['ORGANIZATION'] },
      { key: 'shipping_method', label: 'Shipping Method', type: 'SELECT', required: true, industries: ['ecommerce'], options: [{ value: 'post', label: 'Post' }, { value: 'courier', label: 'Courier' }] },
      { key: 'lms_video_host', label: 'Video Host', type: 'SELECT', required: true, industries: ['education'], options: [{ value: 'spotplayer', label: 'SpotPlayer' }, { value: 'arvan', label: 'ArvanCloud' }] },
    ]);

    const eduIndividual = filterFieldsForContext(fields, { customerType: 'INDIVIDUAL', industry: 'education' });
    expect(eduIndividual.map(f => f.key)).toEqual(['brand_name', 'lms_video_host']);

    const ecomOrg = filterFieldsForContext(fields, { customerType: 'ORGANIZATION', industry: 'ecommerce' });
    expect(ecomOrg.map(f => f.key)).toEqual(['brand_name', 'org_letter', 'shipping_method']);
  });

  it('allows incomplete DRAFT saves but enforces conditional required fields and repeatable groups on SUBMIT', () => {
    const fields: FormFieldSchema[] = validateFormFields([
      { key: 'has_accounting', label: 'Has Accounting Software?', type: 'BOOLEAN', required: true },
      {
        key: 'accounting_vendor',
        label: 'Accounting Vendor',
        type: 'SELECT',
        required: true,
        dependsOn: { fieldKey: 'has_accounting', operator: 'equals', value: true },
        options: [{ value: 'moein', label: 'Moein' }, { value: 'sepidar', label: 'Sepidar' }],
      },
      {
        key: 'sample_courses',
        label: 'Sample Courses',
        type: 'REPEATABLE_GROUP',
        required: true,
        industries: ['education'],
        subFields: [
          { key: 'course_title', label: 'Course Title', type: 'TEXT', required: true },
          { key: 'sessions_count', label: 'Sessions', type: 'NUMBER', required: true, validation: { min: 1 } },
        ],
      },
    ]);

    // Incomplete draft passes
    const draft = validateSubmissionValues(
      fields,
      { has_accounting: true },
      'DRAFT',
      { customerType: 'INDIVIDUAL', industry: 'education' },
    );
    expect(draft).toEqual({ has_accounting: true });

    // Submit without conditional accounting_vendor and required sample_courses fails with fieldErrors
    try {
      validateSubmissionValues(
        fields,
        { has_accounting: true },
        'SUBMIT',
        { customerType: 'INDIVIDUAL', industry: 'education' },
      );
      expect.unreachable('should have thrown');
    } catch (err) {
      expect(err).toBeInstanceOf(BadRequestException);
      const response = (err as BadRequestException).getResponse() as { fieldErrors: Array<{ field: string; code: string }> };
      expect(response.fieldErrors).toEqual(expect.arrayContaining([
        { field: 'accounting_vendor', code: 'REQUIRED' },
        { field: 'sample_courses', code: 'REQUIRED' },
      ]));
    }

    // Complete valid submission passes
    const submitted = validateSubmissionValues(
      fields,
      {
        has_accounting: true,
        accounting_vendor: 'moein',
        sample_courses: [{ course_title: 'Node.js Mastery', sessions_count: 12 }],
      },
      'SUBMIT',
      { customerType: 'INDIVIDUAL', industry: 'education' },
    );
    expect(submitted.accounting_vendor).toBe('moein');
  });

  it('resolves only published applicable forms matching project customerType & industry', async () => {
    const db = {
      project: {
        findFirst: vi.fn().mockResolvedValue({
          id: 'proj-1',
          companyId: 'comp-1',
          industry: 'education',
          company: { customerType: 'ORGANIZATION', industry: 'corporate' },
        }),
      },
      formDefinition: {
        findMany: vi.fn().mockResolvedValue([
          { id: 'f-edu-v2', code: 'education-onboarding', version: 2, title: 'Education v2', description: null, customerTypes: [], industries: ['education'], serviceId: null, fields: [{ key: 'lms_mode', label: 'LMS', type: 'TEXT', required: true, sortOrder: 0 }] },
          { id: 'f-edu-v1', code: 'education-onboarding', version: 1, title: 'Education v1', description: null, customerTypes: [], industries: ['education'], serviceId: null, fields: [] },
          { id: 'f-ecom', code: 'ecommerce-onboarding', version: 1, title: 'Ecommerce', description: null, customerTypes: [], industries: ['ecommerce'], serviceId: null, fields: [] },
          { id: 'f-org', code: 'org-compliance', version: 1, title: 'Org Compliance', description: null, customerTypes: ['ORGANIZATION'], industries: [], serviceId: null, fields: [] },
          { id: 'f-ind', code: 'ind-only', version: 1, title: 'Individual Only', description: null, customerTypes: ['INDIVIDUAL'], industries: [], serviceId: null, fields: [] },
        ]),
      },
      projectFormSubmission: {
        findMany: vi.fn().mockResolvedValue([]),
      },
    };
    const authorization = { requireProjectPermission: vi.fn().mockResolvedValue(undefined) };

    const service = new FormsService(db as never, authorization as never);
    const result = await service.listApplicableProjectForms('user-1', 'proj-1');

    expect(result.project).toEqual({ id: 'proj-1', companyId: 'comp-1', customerType: 'ORGANIZATION', industry: 'education' });
    expect(result.forms.map(f => f.id)).toEqual(['f-edu-v2', 'f-org']);
  });

  it('validates all built-in default onboarding forms (general, ecommerce, education, corporate)', () => {
    expect(DEFAULT_ONBOARDING_FORMS.map(f => f.code)).toEqual([
      'general-brand-onboarding',
      'ecommerce-onboarding',
      'education-onboarding',
      'corporate-onboarding',
    ]);
    for (const def of DEFAULT_ONBOARDING_FORMS) {
      const validated = validateFormFields(def.fields);
      expect(validated.length).toBeGreaterThan(0);
    }
    const generalForm = DEFAULT_ONBOARDING_FORMS.find(f => f.code === 'general-brand-onboarding');
    expect(generalForm?.fields.find(f => f.key === 'target_domain')?.contractParameterKey).toBe('domain');
  });

  it('syncs form fields mapped with contractParameterKey (e.g. target_domain -> domain) into project contracts on submit', async () => {
    const formId = '11111111-1111-4111-8111-111111111111';
    const projectId = '22222222-2222-4222-8222-222222222222';
    const contractId = '33333333-3333-4333-8333-333333333333';

    const tx = {
      projectFormSubmission: {
        findUnique: vi.fn().mockResolvedValue(null),
        upsert: vi.fn().mockResolvedValue({ id: 'sub-1', status: 'SUBMITTED' }),
      },
      auditLog: { create: vi.fn().mockResolvedValue({}) },
      outboxEvent: { upsert: vi.fn().mockResolvedValue({}) },
      contractCustomParameter: {
        findMany: vi.fn().mockResolvedValue([{ key: 'domain', inputType: 'DOMAIN', options: null }]),
      },
      customerContract: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: contractId,
            bodySnapshot: 'Website domain is {{pending:domain}}.',
            customParameterValues: {},
          },
        ]),
        update: vi.fn().mockResolvedValue({}),
      },
    };

    const db = {
      project: {
        findFirst: vi.fn().mockResolvedValue({
          id: projectId,
          companyId: 'comp-1',
          industry: 'ecommerce',
          company: { customerType: 'INDIVIDUAL', industry: 'ecommerce' },
        }),
      },
      formDefinition: {
        findFirst: vi.fn().mockResolvedValue({
          id: formId,
          code: 'general-brand-onboarding',
          version: 1,
          isPublished: true,
          isActive: true,
          customerTypes: [],
          industries: [],
          fields: [
            { key: 'target_domain', label: 'Domain', type: 'TEXT', required: true, contractParameterKey: 'domain', sortOrder: 1 },
          ],
        }),
      },
      $transaction: vi.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    };

    const authorization = { requireProjectPermission: vi.fn().mockResolvedValue(undefined) };
    const service = new FormsService(db as never, authorization as never);

    const res = await service.submitProjectForm('user-1', projectId, {
      formDefinitionId: formId,
      values: { target_domain: 'https://www.NoujanShop.ir/store' },
    });

    expect(res.syncedContractParameters).toEqual({ domain: 'noujanshop.ir' });
    expect(res.syncedContractCount).toBe(1);
    expect(tx.customerContract.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: contractId },
        data: {
          customParameterValues: { domain: 'noujanshop.ir' },
          bodySnapshot: 'Website domain is noujanshop.ir.',
        },
      }),
    );
  });
});
