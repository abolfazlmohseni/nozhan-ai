import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import {
  AuditSource,
  AuditStatus,
  ClientRequestStatus,
  InternalDeadlineMode,
  ProjectDeliveryStage,
} from '../../generated/prisma/enums.js';
import { toJsonAmount } from '../../common/utils/money.util.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuthorizationService } from '../authorization/authorization.service.js';
import { isSmsEventKey } from '../sms/events/sms-event-registry.js';
import { SmsService } from '../sms/sms.service.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DEADLINE_MODES = ['FIXED_BUFFER_DAYS', 'PERCENTAGE'] as const;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new BadRequestException('INVALID_REQUEST_BODY');
  }
  return value as Record<string, unknown>;
}

export interface DeadlineCalculationSettings {
  internalDeadlineMode: InternalDeadlineMode;
  internalBufferDays: number;
  internalDeadlineRatioPercent: number;
  minInternalDays: number;
}

export interface ComputedProjectDeadlines {
  clientDeliveryDays: number;
  internalDeliveryDays: number;
  bufferDays: number;
  clientDueAt: Date;
  internalDueAt: Date;
}

/**
 * Computes separate client-facing and internal staff/executor deadlines.
 * Example: 30-day client project with FIXED_BUFFER_DAYS=10 => 20 days for the developer/executor.
 * Example: 30-day client project with PERCENTAGE=67 => 20 days for the developer/executor.
 */
export function computeProjectDeadlines(
  clientDeliveryDays: number,
  settings: DeadlineCalculationSettings,
  startedAt: Date = new Date(),
): ComputedProjectDeadlines {
  const safeClientDays = Math.max(1, Math.floor(clientDeliveryDays));
  const minInternal = Math.max(1, Math.min(safeClientDays, settings.minInternalDays));

  let rawInternal: number;
  if (settings.internalDeadlineMode === InternalDeadlineMode.PERCENTAGE) {
    rawInternal = Math.round((safeClientDays * settings.internalDeadlineRatioPercent) / 100);
  } else {
    rawInternal = safeClientDays - settings.internalBufferDays;
  }

  const internalDeliveryDays = Math.max(minInternal, Math.min(safeClientDays, rawInternal));
  const clientDueAt = new Date(startedAt.getTime() + safeClientDays * MS_PER_DAY);
  const internalDueAt = new Date(startedAt.getTime() + internalDeliveryDays * MS_PER_DAY);

  return {
    clientDeliveryDays: safeClientDays,
    internalDeliveryDays,
    bufferDays: safeClientDays - internalDeliveryDays,
    clientDueAt,
    internalDueAt,
  };
}

@Injectable()
export class DeliveryRequestsService {
  constructor(
    private readonly db: PrismaService,
    private readonly authorization: AuthorizationService,
    @Optional() private readonly sms?: SmsService,
  ) {}

  // =========================================================================
  // 1. Admin Delivery Settings (Staff Internal Deadline Buffer + Default SMS Reminder)
  // =========================================================================

  async getDeliverySettings(actorId: string) {
    await this.authorization.requireSystemPermission(actorId, 'projects.delivery.manage');
    return this.getOrCreateSettings();
  }

  async updateDeliverySettings(actorId: string, raw: unknown, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'projects.delivery.manage');
    const body = asRecord(raw);

    const internalDeadlineMode =
      body.internalDeadlineMode === undefined
        ? InternalDeadlineMode.FIXED_BUFFER_DAYS
        : body.internalDeadlineMode;
    if (typeof internalDeadlineMode !== 'string' || !(DEADLINE_MODES as readonly string[]).includes(internalDeadlineMode)) {
      throw new BadRequestException('INVALID_INTERNAL_DEADLINE_MODE');
    }

    const internalBufferDays = body.internalBufferDays === undefined ? 10 : body.internalBufferDays;
    if (!Number.isSafeInteger(internalBufferDays) || (internalBufferDays as number) < 0 || (internalBufferDays as number) > 365) {
      throw new BadRequestException('INVALID_INTERNAL_BUFFER_DAYS');
    }

    const internalDeadlineRatioPercent = body.internalDeadlineRatioPercent === undefined ? 67 : body.internalDeadlineRatioPercent;
    if (!Number.isSafeInteger(internalDeadlineRatioPercent) || (internalDeadlineRatioPercent as number) < 10 || (internalDeadlineRatioPercent as number) > 100) {
      throw new BadRequestException('INVALID_INTERNAL_DEADLINE_RATIO_PERCENT');
    }

    const minInternalDays = body.minInternalDays === undefined ? 1 : body.minInternalDays;
    if (!Number.isSafeInteger(minInternalDays) || (minInternalDays as number) < 1 || (minInternalDays as number) > 365) {
      throw new BadRequestException('INVALID_MIN_INTERNAL_DAYS');
    }

    let defaultClientReminderEventKey: string | null = 'PROJECT_CLIENT_INFO_REMINDER';
    if (body.defaultClientReminderEventKey !== undefined) {
      if (body.defaultClientReminderEventKey === null || body.defaultClientReminderEventKey === '') {
        defaultClientReminderEventKey = null;
      } else if (typeof body.defaultClientReminderEventKey !== 'string' || !isSmsEventKey(body.defaultClientReminderEventKey.trim())) {
        throw new BadRequestException('INVALID_SMS_EVENT_KEY');
      } else {
        defaultClientReminderEventKey = body.defaultClientReminderEventKey.trim();
      }
    }

    const defaultClientReminderIntervalHours =
      body.defaultClientReminderIntervalHours === undefined ? 24 : body.defaultClientReminderIntervalHours;
    if (
      !Number.isSafeInteger(defaultClientReminderIntervalHours) ||
      (defaultClientReminderIntervalHours as number) < 1 ||
      (defaultClientReminderIntervalHours as number) > 720
    ) {
      throw new BadRequestException('INVALID_REMINDER_INTERVAL_HOURS');
    }

    const defaultClientReminderMaxCount =
      body.defaultClientReminderMaxCount === undefined ? 3 : body.defaultClientReminderMaxCount;
    if (
      !Number.isSafeInteger(defaultClientReminderMaxCount) ||
      (defaultClientReminderMaxCount as number) < 1 ||
      (defaultClientReminderMaxCount as number) > 20
    ) {
      throw new BadRequestException('INVALID_REMINDER_MAX_COUNT');
    }

    return this.db.$transaction(async tx => {
      const saved = await tx.deliverySettings.upsert({
        where: { key: 'default' },
        create: {
          key: 'default',
          internalDeadlineMode: internalDeadlineMode as InternalDeadlineMode,
          internalBufferDays: internalBufferDays as number,
          internalDeadlineRatioPercent: internalDeadlineRatioPercent as number,
          minInternalDays: minInternalDays as number,
          defaultClientReminderEventKey,
          defaultClientReminderIntervalHours: defaultClientReminderIntervalHours as number,
          defaultClientReminderMaxCount: defaultClientReminderMaxCount as number,
          updatedById: actorId,
        },
        update: {
          internalDeadlineMode: internalDeadlineMode as InternalDeadlineMode,
          internalBufferDays: internalBufferDays as number,
          internalDeadlineRatioPercent: internalDeadlineRatioPercent as number,
          minInternalDays: minInternalDays as number,
          defaultClientReminderEventKey,
          defaultClientReminderIntervalHours: defaultClientReminderIntervalHours as number,
          defaultClientReminderMaxCount: defaultClientReminderMaxCount as number,
          updatedById: actorId,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'delivery.settings.updated',
          resourceType: 'DeliverySettings',
          resourceId: saved.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: {
            internalDeadlineMode: saved.internalDeadlineMode,
            internalBufferDays: saved.internalBufferDays,
            internalDeadlineRatioPercent: saved.internalDeadlineRatioPercent,
            minInternalDays: saved.minInternalDays,
            defaultClientReminderEventKey: saved.defaultClientReminderEventKey,
          },
        },
      });

      return saved;
    });
  }

  /**
   * Returns the internal execution schedule for staff/developers (shorter internal deadline, e.g. 20 days instead of 30)
   * and live paused timer state. Managers with projects.delivery.manage also see the client deadline & buffer.
   */
  async getStaffDeliverySchedule(actorId: string, projectId: string) {
    let isManager = false;
    try {
      await this.authorization.requireSystemPermission(actorId, 'projects.delivery.manage');
      isManager = true;
    } catch {
      const staff = await this.db.staffMember.findFirst({
        where: { userId: actorId, isActive: true, deletedAt: null },
        select: { id: true },
      });
      if (!staff) {
        await this.authorization.requireSystemPermission(actorId, 'projects.delivery.manage');
      }
    }

    const project = await this.db.project.findFirst({
      where: { id: projectId, deletedAt: null },
      select: {
        id: true,
        code: true,
        name: true,
        deliveryStage: true,
        workStartedAt: true,
        clientDeliveryDays: true,
        internalDeliveryDays: true,
        clientDueAt: true,
        internalDueAt: true,
        timerPausedAt: true,
        totalPausedSeconds: true,
      },
    });
    if (!project) throw new NotFoundException('PROJECT_NOT_FOUND');

    const now = new Date();
    const isTimerPaused = project.timerPausedAt !== null;
    const currentPauseSeconds = isTimerPaused && project.timerPausedAt
      ? Math.max(0, Math.floor((now.getTime() - project.timerPausedAt.getTime()) / 1000))
      : 0;
    const effectiveInternalDueAt = project.internalDueAt
      ? new Date(project.internalDueAt.getTime() + currentPauseSeconds * 1000)
      : null;
    const remainingInternalDays = effectiveInternalDueAt
      ? Math.ceil((effectiveInternalDueAt.getTime() - now.getTime()) / MS_PER_DAY)
      : null;

    return {
      projectId: project.id,
      projectCode: project.code,
      projectName: project.name,
      deliveryStage: project.deliveryStage,
      workStartedAt: project.workStartedAt,
      internalDeliveryDays: project.internalDeliveryDays,
      internalDueAt: effectiveInternalDueAt,
      remainingInternalDays,
      isTimerPaused,
      timerPausedAt: project.timerPausedAt,
      totalPausedSeconds: toJsonAmount(project.totalPausedSeconds + BigInt(currentPauseSeconds)),
      ...(isManager
        ? {
            clientDeliveryDays: project.clientDeliveryDays,
            clientDueAt: project.clientDueAt
              ? new Date(project.clientDueAt.getTime() + currentPauseSeconds * 1000)
              : null,
            bufferDays:
              project.clientDeliveryDays !== null && project.internalDeliveryDays !== null
                ? project.clientDeliveryDays - project.internalDeliveryDays
                : null,
          }
        : {}),
    };
  }

  // =========================================================================
  // 2. Client Information Requests (Pause Timer -> WAITING_FOR_CLIENT -> Resume + Pattern SMS)
  // =========================================================================

  async createClientRequest(actorId: string, projectId: string, raw: unknown, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'projects.delivery.manage');
    const body = asRecord(raw);

    if (typeof body.title !== 'string' || body.title.trim().length < 3 || body.title.length > 200) {
      throw new BadRequestException('INVALID_CLIENT_REQUEST_TITLE');
    }
    const title = body.title.trim();
    const description = typeof body.description === 'string' && body.description.trim() ? body.description.trim().slice(0, 5000) : null;
    const pausesDeliveryTimer = body.pausesDeliveryTimer === undefined ? true : body.pausesDeliveryTimer === true;

    const requiredItems = this.validateRequiredItems(body.requiredItems);
    const settings = await this.getOrCreateSettings();

    const smsReminderEnabled = body.smsReminderEnabled === true;
    const rawEventKey =
      body.smsEventKey === undefined || body.smsEventKey === null || body.smsEventKey === ''
        ? settings.defaultClientReminderEventKey
        : body.smsEventKey;
    let smsEventKey: string | null = null;
    if (smsReminderEnabled) {
      if (typeof rawEventKey !== 'string' || !isSmsEventKey(rawEventKey.trim())) {
        throw new BadRequestException('INVALID_SMS_EVENT_KEY');
      }
      smsEventKey = rawEventKey.trim();
    } else if (typeof rawEventKey === 'string' && rawEventKey.trim()) {
      if (!isSmsEventKey(rawEventKey.trim())) throw new BadRequestException('INVALID_SMS_EVENT_KEY');
      smsEventKey = rawEventKey.trim();
    }

    const smsReminderIntervalHours =
      body.smsReminderIntervalHours === undefined
        ? settings.defaultClientReminderIntervalHours
        : body.smsReminderIntervalHours;
    if (
      !Number.isSafeInteger(smsReminderIntervalHours) ||
      (smsReminderIntervalHours as number) < 1 ||
      (smsReminderIntervalHours as number) > 720
    ) {
      throw new BadRequestException('INVALID_REMINDER_INTERVAL_HOURS');
    }

    const smsMaxReminders =
      body.smsMaxReminders === undefined ? settings.defaultClientReminderMaxCount : body.smsMaxReminders;
    if (!Number.isSafeInteger(smsMaxReminders) || (smsMaxReminders as number) < 1 || (smsMaxReminders as number) > 20) {
      throw new BadRequestException('INVALID_REMINDER_MAX_COUNT');
    }

    const now = new Date();
    const nextSmsReminderAt = smsReminderEnabled
      ? new Date(now.getTime() + (smsReminderIntervalHours as number) * 60 * 60 * 1000)
      : null;

    return this.db.$transaction(async tx => {
      await tx.$queryRaw`SELECT "id" FROM "projects" WHERE "id" = ${projectId}::uuid FOR UPDATE`;
      const project = await tx.project.findFirst({
        where: { id: projectId, deletedAt: null },
        select: { id: true, companyId: true, deliveryStage: true, timerPausedAt: true, clientAcceptedAt: true },
      });
      if (!project) throw new NotFoundException('PROJECT_NOT_FOUND');
      if (project.clientAcceptedAt || project.deliveryStage === ProjectDeliveryStage.ACCEPTED) {
        throw new ConflictException('PROJECT_ALREADY_ACCEPTED');
      }

      const created = await tx.projectClientRequest.create({
        data: {
          companyId: project.companyId,
          projectId,
          title,
          description,
          requiredItems: requiredItems as Prisma.InputJsonValue,
          pausesDeliveryTimer,
          status: ClientRequestStatus.OPEN,
          pausedAt: pausesDeliveryTimer ? now : null,
          smsReminderEnabled,
          smsEventKey,
          smsReminderIntervalHours: smsReminderIntervalHours as number,
          smsMaxReminders: smsMaxReminders as number,
          nextSmsReminderAt,
          createdById: actorId,
        },
      });

      if (pausesDeliveryTimer && project.timerPausedAt === null) {
        await tx.project.update({
          where: { id: projectId },
          data: {
            stageBeforeWait:
              project.deliveryStage === ProjectDeliveryStage.WAITING_FOR_CLIENT
                ? ProjectDeliveryStage.IN_PROGRESS
                : project.deliveryStage,
            deliveryStage: ProjectDeliveryStage.WAITING_FOR_CLIENT,
            timerPausedAt: now,
          },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'project.client_request.created',
          resourceType: 'ProjectClientRequest',
          resourceId: created.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: {
            projectId,
            title,
            pausesDeliveryTimer,
            smsReminderEnabled,
            smsEventKey,
          },
        },
      });

      await tx.outboxEvent.create({
        data: {
          aggregateType: 'ProjectClientRequest',
          aggregateId: created.id,
          eventType: 'project.client_request.created',
          dedupeKey: `project.client_request.created:${created.id}`,
          payload: {
            clientRequestId: created.id,
            projectId,
            companyId: project.companyId,
            pausesDeliveryTimer,
            smsReminderEnabled,
            smsEventKey,
          },
        },
      });

      return this.serializeClientRequest(created);
    });
  }

  async listClientRequests(actorId: string, projectId: string) {
    const project = await this.db.project.findFirst({
      where: { id: projectId, deletedAt: null },
      select: { id: true, companyId: true },
    });
    if (!project) throw new NotFoundException('PROJECT_NOT_FOUND');

    let authorized = false;
    for (const check of [
      () => this.authorization.requireProjectPermission(actorId, projectId, 'project.read'),
      () => this.authorization.requireCompanyPermission(actorId, project.companyId, 'projects.read'),
      () => this.authorization.requireSystemPermission(actorId, 'projects.delivery.manage'),
    ]) {
      try {
        await check();
        authorized = true;
        break;
      } catch {
        // try next
      }
    }
    if (!authorized) {
      await this.authorization.requireSystemPermission(actorId, 'projects.delivery.manage');
    }

    const items = await this.db.projectClientRequest.findMany({
      where: { projectId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    return items.map(item => this.serializeClientRequest(item));
  }

  async respondToClientRequest(actorId: string, projectId: string, clientRequestId: string, raw: unknown, requestId?: string) {
    const project = await this.db.project.findFirst({
      where: { id: projectId, deletedAt: null },
      select: { id: true, companyId: true },
    });
    if (!project) throw new NotFoundException('PROJECT_NOT_FOUND');

    let authorized = false;
    for (const check of [
      () => this.authorization.requireProjectPermission(actorId, projectId, 'project.read'),
      () => this.authorization.requireCompanyPermission(actorId, project.companyId, 'projects.read'),
      () => this.authorization.requireSystemPermission(actorId, 'projects.delivery.manage'),
    ]) {
      try {
        await check();
        authorized = true;
        break;
      } catch {
        // try next
      }
    }
    if (!authorized) {
      await this.authorization.requireProjectPermission(actorId, projectId, 'project.read');
    }

    const body = asRecord(raw);
    const responseText =
      typeof body.responseText === 'string' && body.responseText.trim()
        ? body.responseText.trim().slice(0, 5000)
        : null;
    const responseValues =
      body.responseValues && typeof body.responseValues === 'object' && !Array.isArray(body.responseValues)
        ? (body.responseValues as Record<string, unknown>)
        : null;
    const attachmentAssetIds = this.validateAttachmentIds(body.attachmentAssetIds);

    if (!responseText && !responseValues && attachmentAssetIds.length === 0) {
      throw new BadRequestException('CLIENT_RESPONSE_CONTENT_REQUIRED');
    }

    const now = new Date();
    return this.db.$transaction(async tx => {
      const current = await tx.projectClientRequest.findFirst({
        where: { id: clientRequestId, projectId },
      });
      if (!current) throw new NotFoundException('CLIENT_REQUEST_NOT_FOUND');
      if (current.status !== ClientRequestStatus.OPEN && current.status !== ClientRequestStatus.CUSTOMER_RESPONDED) {
        throw new ConflictException('CLIENT_REQUEST_ALREADY_CLOSED');
      }

      if (attachmentAssetIds.length > 0) {
        const assets = await tx.mediaAsset.findMany({
          where: { id: { in: attachmentAssetIds }, companyId: project.companyId, deletedAt: null },
          select: { id: true },
        });
        if (assets.length !== attachmentAssetIds.length) throw new NotFoundException('ATTACHMENT_ASSET_NOT_FOUND');
      }

      const updated = await tx.projectClientRequest.update({
        where: { id: clientRequestId },
        data: {
          status: ClientRequestStatus.CUSTOMER_RESPONDED,
          customerResponseText: responseText,
          customerResponseValues: responseValues ? (responseValues as Prisma.InputJsonValue) : undefined,
          customerAttachmentAssetIds: attachmentAssetIds,
          respondedAt: now,
          respondedById: actorId,
          nextSmsReminderAt: null,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'project.client_request.responded',
          resourceType: 'ProjectClientRequest',
          resourceId: clientRequestId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { projectId, respondedAt: now.toISOString(), attachmentCount: attachmentAssetIds.length },
        },
      });

      return this.serializeClientRequest(updated);
    });
  }

  async closeClientRequest(
    actorId: string,
    projectId: string,
    clientRequestId: string,
    targetStatus: typeof ClientRequestStatus.RESOLVED | typeof ClientRequestStatus.CANCELLED,
    raw: unknown = {},
    requestId?: string,
  ) {
    await this.authorization.requireSystemPermission(actorId, 'projects.delivery.manage');
    const body = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
    const resolutionNote =
      typeof body.note === 'string' && body.note.trim() ? body.note.trim().slice(0, 1000) : null;
    const now = new Date();

    return this.db.$transaction(async tx => {
      await tx.$queryRaw`SELECT "id" FROM "projects" WHERE "id" = ${projectId}::uuid FOR UPDATE`;

      const current = await tx.projectClientRequest.findFirst({
        where: { id: clientRequestId, projectId },
      });
      if (!current) throw new NotFoundException('CLIENT_REQUEST_NOT_FOUND');
      if (current.status === ClientRequestStatus.RESOLVED || current.status === ClientRequestStatus.CANCELLED) {
        throw new ConflictException('CLIENT_REQUEST_ALREADY_CLOSED');
      }

      const requestPausedSeconds =
        current.pausesDeliveryTimer && current.pausedAt
          ? BigInt(Math.max(0, Math.floor((now.getTime() - current.pausedAt.getTime()) / 1000)))
          : 0n;

      const updatedRequest = await tx.projectClientRequest.update({
        where: { id: clientRequestId },
        data: {
          status: targetStatus,
          resumedAt: current.pausesDeliveryTimer ? now : null,
          pausedSeconds: requestPausedSeconds,
          resolvedById: actorId,
          resolvedAt: now,
          resolutionNote,
          nextSmsReminderAt: null,
        },
      });

      let timerResumed = false;
      let extendedBySeconds = 0n;

      if (current.pausesDeliveryTimer) {
        const remainingPausingRequests = await tx.projectClientRequest.count({
          where: {
            projectId,
            id: { not: clientRequestId },
            pausesDeliveryTimer: true,
            status: { in: [ClientRequestStatus.OPEN, ClientRequestStatus.CUSTOMER_RESPONDED] },
          },
        });

        if (remainingPausingRequests === 0) {
          const project = await tx.project.findUnique({
            where: { id: projectId },
            select: {
              timerPausedAt: true,
              totalPausedSeconds: true,
              clientDueAt: true,
              internalDueAt: true,
              stageBeforeWait: true,
              deliveryStage: true,
            },
          });

          if (project && project.timerPausedAt) {
            extendedBySeconds = BigInt(Math.max(0, Math.floor((now.getTime() - project.timerPausedAt.getTime()) / 1000)));
            const deltaMs = Number(extendedBySeconds) * 1000;
            const restoredStage = project.stageBeforeWait ?? ProjectDeliveryStage.IN_PROGRESS;

            await tx.project.update({
              where: { id: projectId },
              data: {
                deliveryStage: restoredStage,
                stageBeforeWait: null,
                timerPausedAt: null,
                totalPausedSeconds: project.totalPausedSeconds + extendedBySeconds,
                ...(project.clientDueAt ? { clientDueAt: new Date(project.clientDueAt.getTime() + deltaMs) } : {}),
                ...(project.internalDueAt ? { internalDueAt: new Date(project.internalDueAt.getTime() + deltaMs) } : {}),
              },
            });
            timerResumed = true;
          }
        }
      }

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: targetStatus === ClientRequestStatus.RESOLVED ? 'project.client_request.resolved' : 'project.client_request.cancelled',
          resourceType: 'ProjectClientRequest',
          resourceId: clientRequestId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: {
            projectId,
            targetStatus,
            timerResumed,
            extendedBySeconds: toJsonAmount(extendedBySeconds),
            resolutionNote,
          },
        },
      });

      return {
        request: this.serializeClientRequest(updatedRequest),
        timerResumed,
        extendedBySeconds: toJsonAmount(extendedBySeconds),
      };
    });
  }

  async sendClientRequestSmsReminder(actorId: string, projectId: string, clientRequestId: string, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'projects.delivery.manage');
    const reqRecord = await this.db.projectClientRequest.findFirst({
      where: { id: clientRequestId, projectId },
      include: {
        project: {
          select: {
            name: true,
            company: {
              select: {
                name: true,
                members: {
                  where: { isActive: true },
                  orderBy: { createdAt: 'asc' },
                  take: 1,
                  select: { user: { select: { phone: true, firstName: true, lastName: true } } },
                },
              },
            },
          },
        },
      },
    });
    if (!reqRecord) throw new NotFoundException('CLIENT_REQUEST_NOT_FOUND');
    if (reqRecord.status !== ClientRequestStatus.OPEN) {
      throw new ConflictException('CLIENT_REQUEST_NOT_OPEN_FOR_REMINDER');
    }
    if (!reqRecord.smsReminderEnabled || !reqRecord.smsEventKey || !isSmsEventKey(reqRecord.smsEventKey)) {
      throw new BadRequestException('SMS_REMINDER_NOT_CONFIGURED');
    }
    if (reqRecord.smsSentCount >= reqRecord.smsMaxReminders) {
      throw new ConflictException('SMS_REMINDER_MAX_COUNT_REACHED');
    }

    const recipientUser = reqRecord.project.company.members[0]?.user;
    if (!recipientUser?.phone) {
      throw new ConflictException('COMPANY_RECIPIENT_PHONE_NOT_FOUND');
    }

    const customerName =
      [recipientUser.firstName, recipientUser.lastName].filter(Boolean).join(' ').trim() ||
      reqRecord.project.company.name;

    let smsResult: { logId: string; status: string; providerMessageId: string | null; errorCode: string | null };
    if (this.sms) {
      try {
        smsResult = await this.sms.sendEvent({
          eventKey: reqRecord.smsEventKey,
          recipient: recipientUser.phone,
          values: {
            customerName,
            projectName: reqRecord.project.name,
            requestTitle: reqRecord.title,
          },
          requestId,
        });
      } catch (error) {
        const errCode = error instanceof Error ? error.message : 'SMS_SEND_FAILED';
        throw new ConflictException(`SMS_REMINDER_DISPATCH_FAILED:${errCode}`);
      }
    } else {
      throw new ConflictException('SMS_SERVICE_UNAVAILABLE');
    }

    const now = new Date();
    const nextCount = reqRecord.smsSentCount + 1;
    const nextAt =
      nextCount < reqRecord.smsMaxReminders
        ? new Date(now.getTime() + reqRecord.smsReminderIntervalHours * 60 * 60 * 1000)
        : null;

    await this.db.projectClientRequest.update({
      where: { id: clientRequestId },
      data: {
        smsSentCount: nextCount,
        lastSmsSentAt: now,
        nextSmsReminderAt: nextAt,
      },
    });

    await this.db.auditLog.create({
      data: {
        actorId,
        requestId: requestId ?? null,
        action: 'project.client_request.sms_reminder_sent',
        resourceType: 'ProjectClientRequest',
        resourceId: clientRequestId,
        source: AuditSource.API,
        status: AuditStatus.SUCCESS,
        newValues: { eventKey: reqRecord.smsEventKey, smsSentCount: nextCount, smsStatus: smsResult.status },
      },
    });

    return {
      clientRequestId,
      eventKey: reqRecord.smsEventKey,
      smsSentCount: nextCount,
      smsMaxReminders: reqRecord.smsMaxReminders,
      nextSmsReminderAt: nextAt,
      smsResult,
    };
  }

  async getOrCreateSettings() {
    const existing = await this.db.deliverySettings.findUnique({ where: { key: 'default' } });
    if (existing) return existing;
    return this.db.deliverySettings.create({
      data: {
        key: 'default',
        internalDeadlineMode: InternalDeadlineMode.FIXED_BUFFER_DAYS,
        internalBufferDays: 10,
        internalDeadlineRatioPercent: 67,
        minInternalDays: 1,
        defaultClientReminderEventKey: 'PROJECT_CLIENT_INFO_REMINDER',
        defaultClientReminderIntervalHours: 24,
        defaultClientReminderMaxCount: 3,
      },
    });
  }

  private validateRequiredItems(raw: unknown): Array<{ title: string; type: string; required: boolean }> {
    if (raw === undefined || raw === null) return [];
    if (!Array.isArray(raw) || raw.length > 30) throw new BadRequestException('INVALID_REQUIRED_ITEMS');
    return raw.map(item => {
      const rec = asRecord(item);
      if (typeof rec.title !== 'string' || !rec.title.trim() || rec.title.length > 200) {
        throw new BadRequestException('INVALID_REQUIRED_ITEM_TITLE');
      }
      const type = typeof rec.type === 'string' && ['TEXT', 'FILE', 'DOMAIN', 'ACCESS'].includes(rec.type) ? rec.type : 'TEXT';
      return { title: rec.title.trim(), type, required: rec.required !== false };
    });
  }

  private validateAttachmentIds(raw: unknown): string[] {
    if (raw === undefined || raw === null) return [];
    if (!Array.isArray(raw) || raw.length > 20 || !raw.every(id => typeof id === 'string' && UUID_RE.test(id))) {
      throw new BadRequestException('INVALID_ATTACHMENT_ASSET_IDS');
    }
    return [...new Set(raw as string[])];
  }

  private serializeClientRequest<T extends { pausedSeconds: bigint }>(item: T) {
    return {
      ...item,
      pausedSeconds: toJsonAmount(item.pausedSeconds),
    };
  }
}
