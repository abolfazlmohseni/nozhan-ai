import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { AuditSource, AuditStatus, FormSubmissionStatus } from '../../generated/prisma/enums.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuthorizationService } from '../authorization/authorization.service.js';
import {
  extractContractParameterMappings,
  filterFieldsForContext,
  matchesTargeting,
  validateCustomerTypesFilter,
  validateFormFields,
  validateIndustriesFilter,
  validateSubmissionValues,
  type CustomerTypeValue,
  type FormFieldSchema,
} from './forms.schema.js';
import { normalizeAndValidateCustomParamValue } from '../contracts/contract-settings.service.js';

const CODE_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new BadRequestException('INVALID_REQUEST_BODY');
  return value as Record<string, unknown>;
}

@Injectable()
export class FormsService {
  constructor(
    private readonly db: PrismaService,
    private readonly authorization: AuthorizationService,
  ) {}

  async listAdminForms(
    actorId: string,
    query: { code?: string; customerType?: string; industry?: string; isPublished?: string },
  ) {
    await this.authorization.requireSystemPermission(actorId, 'forms.manage');
    const isPublished = query.isPublished === undefined ? undefined : query.isPublished === 'true' ? true : query.isPublished === 'false' ? false : undefined;
    if (query.isPublished !== undefined && isPublished === undefined) {
      throw new BadRequestException('INVALID_IS_PUBLISHED_FILTER');
    }
    if (query.customerType !== undefined && query.customerType !== 'INDIVIDUAL' && query.customerType !== 'ORGANIZATION') {
      throw new BadRequestException('INVALID_CUSTOMER_TYPE');
    }

    const forms = await this.db.formDefinition.findMany({
      where: {
        isActive: true,
        ...(query.code ? { code: query.code } : {}),
        ...(isPublished !== undefined ? { isPublished } : {}),
      },
      orderBy: [{ code: 'asc' }, { version: 'desc' }],
    });

    return forms.filter(form => {
      if (query.customerType) {
        const types = Array.isArray(form.customerTypes) ? form.customerTypes : [];
        if (types.length > 0 && !types.includes(query.customerType)) return false;
      }
      if (query.industry) {
        const industries = Array.isArray(form.industries) ? form.industries : [];
        if (industries.length > 0 && !industries.includes(query.industry)) return false;
      }
      return true;
    });
  }

  async getAdminForm(actorId: string, formId: string) {
    await this.authorization.requireSystemPermission(actorId, 'forms.manage');
    const form = await this.db.formDefinition.findUnique({ where: { id: formId } });
    if (!form) throw new NotFoundException('FORM_DEFINITION_NOT_FOUND');
    return form;
  }

  async createAdminForm(actorId: string, raw: unknown, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'forms.manage');
    const body = asRecord(raw);
    if (typeof body.code !== 'string' || body.code.length > 100 || !CODE_RE.test(body.code.trim())) {
      throw new BadRequestException('INVALID_FORM_CODE');
    }
    const code = body.code.trim();
    const data = this.parseDefinitionPayload(body);

    if (data.serviceId) {
      const service = await this.db.service.findFirst({ where: { id: data.serviceId, deletedAt: null }, select: { id: true } });
      if (!service) throw new NotFoundException('SERVICE_NOT_FOUND');
    }

    const latest = await this.db.formDefinition.findFirst({
      where: { code },
      orderBy: { version: 'desc' },
      select: { version: true },
    });

    try {
      return await this.db.$transaction(async tx => {
        const created = await tx.formDefinition.create({
          data: {
            code,
            version: (latest?.version ?? 0) + 1,
            title: data.title,
            description: data.description,
            customerTypes: data.customerTypes as Prisma.InputJsonValue,
            industries: data.industries as Prisma.InputJsonValue,
            serviceId: data.serviceId,
            fields: data.fields as unknown as Prisma.InputJsonValue,
            createdById: actorId,
          },
        });
        await tx.auditLog.create({
          data: {
            actorId,
            requestId: requestId ?? null,
            action: 'form_definition.created',
            resourceType: 'FormDefinition',
            resourceId: created.id,
            source: AuditSource.API,
            status: AuditStatus.SUCCESS,
            newValues: { code: created.code, version: created.version, customerTypes: data.customerTypes, industries: data.industries },
          },
        });
        return created;
      });
    } catch (error) {
      if (this.isUniqueViolation(error)) throw new ConflictException('FORM_VERSION_CONFLICT_RETRY');
      throw error;
    }
  }

  async updateAdminForm(actorId: string, formId: string, raw: unknown, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'forms.manage');
    const body = asRecord(raw);
    const data = this.parseDefinitionPayload(body);

    if (data.serviceId) {
      const service = await this.db.service.findFirst({ where: { id: data.serviceId, deletedAt: null }, select: { id: true } });
      if (!service) throw new NotFoundException('SERVICE_NOT_FOUND');
    }

    return this.db.$transaction(async tx => {
      const updated = await tx.formDefinition.updateMany({
        where: { id: formId, isPublished: false, isActive: true },
        data: {
          title: data.title,
          description: data.description,
          customerTypes: data.customerTypes as Prisma.InputJsonValue,
          industries: data.industries as Prisma.InputJsonValue,
          serviceId: data.serviceId,
          fields: data.fields as unknown as Prisma.InputJsonValue,
        },
      });
      if (!updated.count) throw new NotFoundException('EDITABLE_FORM_DEFINITION_NOT_FOUND');
      const saved = await tx.formDefinition.findUniqueOrThrow({ where: { id: formId } });
      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'form_definition.updated',
          resourceType: 'FormDefinition',
          resourceId: formId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { code: saved.code, version: saved.version, customerTypes: data.customerTypes, industries: data.industries },
        },
      });
      return saved;
    });
  }

  async publishAdminForm(actorId: string, formId: string, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'forms.manage');
    return this.db.$transaction(async tx => {
      const form = await tx.formDefinition.findUnique({ where: { id: formId } });
      if (!form || !form.isActive) throw new NotFoundException('FORM_DEFINITION_NOT_FOUND');
      if (form.isPublished) return form;

      const published = await tx.formDefinition.update({
        where: { id: formId },
        data: { isPublished: true, publishedAt: new Date() },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'form_definition.published',
          resourceType: 'FormDefinition',
          resourceId: formId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { code: published.code, version: published.version, publishedAt: published.publishedAt?.toISOString() },
        },
      });

      return published;
    });
  }

  async listApplicableProjectForms(actorId: string, projectId: string) {
    await this.authorization.requireProjectPermission(actorId, projectId, 'project.forms.read');
    const project = await this.loadProjectContext(projectId);

    const publishedForms = await this.db.formDefinition.findMany({
      where: { isPublished: true, isActive: true },
      orderBy: [{ code: 'asc' }, { version: 'desc' }],
    });

    // Latest published version per form code
    const latestByCode = new Map<string, (typeof publishedForms)[number]>();
    for (const form of publishedForms) {
      if (!latestByCode.has(form.code)) latestByCode.set(form.code, form);
    }

    const matching = [...latestByCode.values()].filter(form =>
      matchesTargeting(form.customerTypes, form.industries, project.context),
    );

    const submissions = await this.db.projectFormSubmission.findMany({
      where: { projectId, formDefinitionId: { in: matching.map(m => m.id) } },
      select: { id: true, formDefinitionId: true, status: true, values: true, submittedAt: true, reviewNote: true, updatedAt: true },
    });
    const subByFormId = new Map(submissions.map(s => [s.formDefinitionId, s]));

    return {
      project: {
        id: project.id,
        companyId: project.companyId,
        customerType: project.context.customerType,
        industry: project.context.industry,
      },
      forms: matching.map(form => {
        const fields = Array.isArray(form.fields) ? (form.fields as unknown as FormFieldSchema[]) : [];
        return {
          id: form.id,
          code: form.code,
          version: form.version,
          title: form.title,
          description: form.description,
          customerTypes: form.customerTypes,
          industries: form.industries,
          serviceId: form.serviceId,
          fields: filterFieldsForContext(fields, project.context),
          submission: subByFormId.get(form.id) ?? null,
        };
      }),
    };
  }

  async listProjectSubmissions(actorId: string, projectId: string) {
    await this.authorization.requireProjectPermission(actorId, projectId, 'project.forms.read');
    return this.db.projectFormSubmission.findMany({
      where: { projectId },
      orderBy: [{ updatedAt: 'desc' }],
      include: {
        formDefinition: { select: { id: true, code: true, version: true, title: true } },
      },
    });
  }

  async saveProjectFormDraft(actorId: string, projectId: string, formId: string, raw: unknown, requestId?: string) {
    await this.authorization.requireProjectPermission(actorId, projectId, 'project.forms.submit');
    const body = asRecord(raw);
    const project = await this.loadProjectContext(projectId);
    const form = await this.loadApplicableForm(formId, project.context);

    const fields = Array.isArray(form.fields) ? (form.fields as unknown as FormFieldSchema[]) : [];
    const cleanedValues = validateSubmissionValues(fields, body.values ?? {}, 'DRAFT', project.context);

    return this.db.$transaction(async tx => {
      const existing = await tx.projectFormSubmission.findUnique({
        where: { projectId_formDefinitionId: { projectId, formDefinitionId: form.id } },
        select: { id: true, status: true },
      });
      if (existing && (existing.status === FormSubmissionStatus.SUBMITTED || existing.status === FormSubmissionStatus.ACCEPTED)) {
        throw new ConflictException('FORM_SUBMISSION_LOCKED');
      }

      const saved = await tx.projectFormSubmission.upsert({
        where: { projectId_formDefinitionId: { projectId, formDefinitionId: form.id } },
        create: {
          projectId,
          companyId: project.companyId,
          formDefinitionId: form.id,
          status: FormSubmissionStatus.DRAFT,
          values: cleanedValues as Prisma.InputJsonValue,
        },
        update: {
          status: FormSubmissionStatus.DRAFT,
          values: cleanedValues as Prisma.InputJsonValue,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'project.form.draft_saved',
          resourceType: 'ProjectFormSubmission',
          resourceId: saved.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { projectId, formDefinitionId: form.id, status: saved.status },
        },
      });

      return saved;
    });
  }

  async submitProjectForm(actorId: string, projectId: string, raw: unknown, requestId?: string) {
    await this.authorization.requireProjectPermission(actorId, projectId, 'project.forms.submit');
    const body = asRecord(raw);
    if (typeof body.formDefinitionId !== 'string' || !UUID_RE.test(body.formDefinitionId)) {
      throw new BadRequestException('INVALID_FORM_DEFINITION_ID');
    }
    const formId = body.formDefinitionId;
    const project = await this.loadProjectContext(projectId);
    const form = await this.loadApplicableForm(formId, project.context);

    const fields = Array.isArray(form.fields) ? (form.fields as unknown as FormFieldSchema[]) : [];
    const cleanedValues = validateSubmissionValues(fields, body.values ?? {}, 'SUBMIT', project.context);
    const submittedAt = new Date();

    return this.db.$transaction(async tx => {
      const existing = await tx.projectFormSubmission.findUnique({
        where: { projectId_formDefinitionId: { projectId, formDefinitionId: form.id } },
        select: { id: true, status: true },
      });
      if (existing && existing.status === FormSubmissionStatus.ACCEPTED) {
        throw new ConflictException('FORM_SUBMISSION_ALREADY_ACCEPTED');
      }

      const saved = await tx.projectFormSubmission.upsert({
        where: { projectId_formDefinitionId: { projectId, formDefinitionId: form.id } },
        create: {
          projectId,
          companyId: project.companyId,
          formDefinitionId: form.id,
          status: FormSubmissionStatus.SUBMITTED,
          values: cleanedValues as Prisma.InputJsonValue,
          submittedById: actorId,
          submittedAt,
        },
        update: {
          status: FormSubmissionStatus.SUBMITTED,
          values: cleanedValues as Prisma.InputJsonValue,
          submittedById: actorId,
          submittedAt,
          reviewNote: null,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'project.form.submitted',
          resourceType: 'ProjectFormSubmission',
          resourceId: saved.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { projectId, formCode: form.code, formVersion: form.version, submittedAt: submittedAt.toISOString() },
        },
      });

      await tx.outboxEvent.upsert({
        where: { dedupeKey: `project.form.submitted:${saved.id}:${submittedAt.getTime()}` },
        create: {
          aggregateType: 'ProjectFormSubmission',
          aggregateId: saved.id,
          eventType: 'project.form.submitted',
          dedupeKey: `project.form.submitted:${saved.id}:${submittedAt.getTime()}`,
          payload: {
            submissionId: saved.id,
            projectId,
            companyId: project.companyId,
            formDefinitionId: form.id,
            formCode: form.code,
            submittedById: actorId,
            submittedAt: submittedAt.toISOString(),
          },
        },
        update: {},
      });

      const mappedRaw = extractContractParameterMappings(fields, cleanedValues);
      const mappedKeys = Object.keys(mappedRaw);
      const syncedContractParameters: Record<string, string> = {};
      let syncedContractCount = 0;

      if (mappedKeys.length > 0 && tx.contractCustomParameter && tx.customerContract) {
        const paramDefs = await tx.contractCustomParameter.findMany({
          where: { key: { in: mappedKeys }, isActive: true },
        });
        for (const def of paramDefs) {
          const val = mappedRaw[def.key];
          if (val !== undefined && val !== null && val !== '') {
            syncedContractParameters[def.key] = normalizeAndValidateCustomParamValue(def, val);
          }
        }

        const syncedEntries = Object.entries(syncedContractParameters);
        if (syncedEntries.length > 0) {
          const projectContracts = await tx.customerContract.findMany({
            where: { projectId, status: { not: 'TERMINATED' } },
            select: { id: true, bodySnapshot: true, customParameterValues: true },
          });

          for (const contract of projectContracts) {
            const existingVals: Record<string, string> =
              contract.customParameterValues &&
              typeof contract.customParameterValues === 'object' &&
              !Array.isArray(contract.customParameterValues)
                ? Object.fromEntries(
                    Object.entries(contract.customParameterValues as Record<string, unknown>)
                      .filter(([, v]) => typeof v === 'string')
                      .map(([k, v]) => [k, v as string]),
                  )
                : {};

            let nextBody = contract.bodySnapshot;
            for (const [k, v] of syncedEntries) {
              existingVals[k] = v;
              nextBody = nextBody.split(`{{pending:${k}}}`).join(v);
            }

            await tx.customerContract.update({
              where: { id: contract.id },
              data: {
                customParameterValues: existingVals as Prisma.InputJsonValue,
                bodySnapshot: nextBody,
              },
            });

            await tx.auditLog.create({
              data: {
                actorId,
                requestId: requestId ?? null,
                action: 'contract.custom_parameters.synced_from_form',
                resourceType: 'CustomerContract',
                resourceId: contract.id,
                source: AuditSource.API,
                status: AuditStatus.SUCCESS,
                newValues: {
                  projectId,
                  submissionId: saved.id,
                  formCode: form.code,
                  syncedContractParameters,
                },
              },
            });
            syncedContractCount++;
          }
        }
      }

      return {
        ...saved,
        syncedContractParameters,
        syncedContractCount,
      };
    });
  }

  async listAdminSubmissions(actorId: string, query: { status?: string; projectId?: string }) {
    await this.authorization.requireSystemPermission(actorId, 'forms.manage');
    if (query.status !== undefined && !['DRAFT', 'SUBMITTED', 'NEEDS_FIX', 'ACCEPTED'].includes(query.status)) {
      throw new BadRequestException('INVALID_FORM_SUBMISSION_STATUS');
    }
    if (query.projectId !== undefined && !UUID_RE.test(query.projectId)) {
      throw new BadRequestException('INVALID_PROJECT_ID');
    }

    return this.db.projectFormSubmission.findMany({
      where: {
        ...(query.status ? { status: query.status as FormSubmissionStatus } : {}),
        ...(query.projectId ? { projectId: query.projectId } : {}),
      },
      orderBy: [{ submittedAt: 'desc' }, { updatedAt: 'desc' }],
      take: 100,
      include: {
        formDefinition: { select: { id: true, code: true, version: true, title: true } },
        project: { select: { id: true, name: true, code: true, industry: true, companyId: true } },
      },
    });
  }

  async reviewAdminSubmission(actorId: string, submissionId: string, raw: unknown, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'forms.manage');
    const body = asRecord(raw);
    const decision = body.decision;
    if (decision !== FormSubmissionStatus.ACCEPTED && decision !== FormSubmissionStatus.NEEDS_FIX) {
      throw new BadRequestException('INVALID_FORM_REVIEW_DECISION');
    }
    let note: string | null = null;
    if (body.note !== undefined && body.note !== null && body.note !== '') {
      if (typeof body.note !== 'string' || body.note.length > 1000) throw new BadRequestException('INVALID_REVIEW_NOTE');
      note = body.note.trim();
    }
    if (decision === FormSubmissionStatus.NEEDS_FIX && !note) {
      throw new BadRequestException('REVIEW_NOTE_REQUIRED_FOR_NEEDS_FIX');
    }

    const reviewedAt = new Date();
    return this.db.$transaction(async tx => {
      const current = await tx.projectFormSubmission.findUnique({
        where: { id: submissionId },
        select: { id: true, status: true, projectId: true, companyId: true },
      });
      if (!current) throw new NotFoundException('FORM_SUBMISSION_NOT_FOUND');
      if (current.status !== FormSubmissionStatus.SUBMITTED) {
        throw new ConflictException('ONLY_SUBMITTED_FORM_CAN_BE_REVIEWED');
      }

      const updated = await tx.projectFormSubmission.update({
        where: { id: submissionId },
        data: {
          status: decision,
          reviewerId: actorId,
          reviewedAt,
          reviewNote: note,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'project.form.reviewed',
          resourceType: 'ProjectFormSubmission',
          resourceId: submissionId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          oldValues: { status: current.status },
          newValues: { status: decision, note },
        },
      });

      await tx.outboxEvent.upsert({
        where: { dedupeKey: `project.form.reviewed:${submissionId}:${reviewedAt.getTime()}` },
        create: {
          aggregateType: 'ProjectFormSubmission',
          aggregateId: submissionId,
          eventType: 'project.form.reviewed',
          dedupeKey: `project.form.reviewed:${submissionId}:${reviewedAt.getTime()}`,
          payload: {
            submissionId,
            projectId: current.projectId,
            companyId: current.companyId,
            decision,
            note,
            reviewedById: actorId,
            reviewedAt: reviewedAt.toISOString(),
          },
        },
        update: {},
      });

      return updated;
    });
  }

  private parseDefinitionPayload(body: Record<string, unknown>) {
    if (typeof body.title !== 'string' || !body.title.trim() || body.title.length > 200) {
      throw new BadRequestException('INVALID_FORM_TITLE');
    }
    let description: string | null = null;
    if (body.description !== undefined && body.description !== null && body.description !== '') {
      if (typeof body.description !== 'string' || body.description.length > 1000) {
        throw new BadRequestException('INVALID_FORM_DESCRIPTION');
      }
      description = body.description.trim();
    }
    let serviceId: string | null = null;
    if (body.serviceId !== undefined && body.serviceId !== null && body.serviceId !== '') {
      if (typeof body.serviceId !== 'string' || !UUID_RE.test(body.serviceId)) {
        throw new BadRequestException('INVALID_SERVICE_ID');
      }
      serviceId = body.serviceId;
    }

    const customerTypes = validateCustomerTypesFilter(body.customerTypes);
    const industries = validateIndustriesFilter(body.industries);
    const fields = validateFormFields(body.fields);

    return {
      title: body.title.trim(),
      description,
      customerTypes,
      industries,
      serviceId,
      fields,
    };
  }

  private async loadProjectContext(projectId: string) {
    const project = await this.db.project.findFirst({
      where: { id: projectId, status: 'ACTIVE', deletedAt: null, company: { isActive: true, deletedAt: null } },
      select: {
        id: true,
        companyId: true,
        industry: true,
        company: { select: { customerType: true, industry: true } },
      },
    });
    if (!project) throw new NotFoundException('PROJECT_NOT_FOUND');
    return {
      id: project.id,
      companyId: project.companyId,
      context: {
        customerType: project.company.customerType as CustomerTypeValue,
        industry: project.industry ?? project.company.industry ?? null,
      },
    };
  }

  private async loadApplicableForm(
    formId: string,
    context: { customerType: CustomerTypeValue; industry: string | null },
  ) {
    const form = await this.db.formDefinition.findFirst({
      where: { id: formId, isPublished: true, isActive: true },
    });
    if (!form) throw new NotFoundException('PUBLISHED_FORM_DEFINITION_NOT_FOUND');
    if (!matchesTargeting(form.customerTypes, form.industries, context)) {
      throw new BadRequestException('FORM_NOT_APPLICABLE_TO_PROJECT');
    }
    return form;
  }

  private isUniqueViolation(error: unknown): boolean {
    return typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002';
  }
}
