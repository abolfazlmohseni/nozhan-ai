import { BadRequestException, ConflictException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import {
  ClientRequestStatus,
  InternalDeadlineMode,
  ProjectDeliveryStage,
} from '../../generated/prisma/enums.js';
import {
  computeProjectDeadlines,
  DeliveryRequestsService,
} from './delivery-requests.service.js';

const ACTOR_ID = '11111111-1111-4111-8111-111111111111';
const COMPANY_ID = '22222222-2222-4222-8222-222222222222';
const PROJECT_ID = '33333333-3333-4333-8333-333333333333';
const CLIENT_REQ_ID = '44444444-4444-4444-8444-444444444444';

function createAuthzMock() {
  return {
    requireSystemPermission: vi.fn().mockResolvedValue(undefined),
    requireCompanyPermission: vi.fn().mockResolvedValue(undefined),
    requireProjectPermission: vi.fn().mockResolvedValue(undefined),
  };
}

describe('Delivery Timer Pause, Pattern SMS Reminders & Staff Deadline Buffer', () => {
  it('computes shorter internal staff deadlines for both FIXED_BUFFER_DAYS and PERCENTAGE modes', () => {
    const start = new Date('2026-01-01T00:00:00.000Z');

    const fixed = computeProjectDeadlines(
      30,
      {
        internalDeadlineMode: InternalDeadlineMode.FIXED_BUFFER_DAYS,
        internalBufferDays: 10,
        internalDeadlineRatioPercent: 67,
        minInternalDays: 1,
      },
      start,
    );
    expect(fixed.clientDeliveryDays).toBe(30);
    expect(fixed.internalDeliveryDays).toBe(20);
    expect(fixed.bufferDays).toBe(10);

    const pct = computeProjectDeadlines(
      30,
      {
        internalDeadlineMode: InternalDeadlineMode.PERCENTAGE,
        internalBufferDays: 10,
        internalDeadlineRatioPercent: 67,
        minInternalDays: 1,
      },
      start,
    );
    expect(pct.internalDeliveryDays).toBe(20);

    const shortProject = computeProjectDeadlines(
      5,
      {
        internalDeadlineMode: InternalDeadlineMode.FIXED_BUFFER_DAYS,
        internalBufferDays: 10,
        internalDeadlineRatioPercent: 67,
        minInternalDays: 2,
      },
      start,
    );
    expect(shortProject.internalDeliveryDays).toBe(2);
  });

  it('pauses delivery timer (WAITING_FOR_CLIENT) when creating a client request and extends deadlines when resolved', async () => {
    const pausedAt = new Date(Date.now() - 3600 * 1000); // paused 1 hour ago
    const baseClientDue = new Date('2026-02-01T00:00:00.000Z');
    const baseInternalDue = new Date('2026-01-22T00:00:00.000Z');

    const txCreate = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: PROJECT_ID }]),
      project: {
        findFirst: vi.fn().mockResolvedValue({
          id: PROJECT_ID,
          companyId: COMPANY_ID,
          deliveryStage: ProjectDeliveryStage.IN_PROGRESS,
          timerPausedAt: null,
          clientAcceptedAt: null,
        }),
        update: vi.fn().mockResolvedValue({}),
      },
      projectClientRequest: {
        create: vi.fn().mockResolvedValue({
          id: CLIENT_REQ_ID,
          projectId: PROJECT_ID,
          title: 'Need Domain DNS Access',
          pausesDeliveryTimer: true,
          status: ClientRequestStatus.OPEN,
          pausedSeconds: 0n,
          smsReminderEnabled: true,
          smsEventKey: 'PROJECT_CLIENT_INFO_REMINDER',
        }),
      },
      auditLog: { create: vi.fn().mockResolvedValue({}) },
      outboxEvent: { create: vi.fn().mockResolvedValue({}) },
    };

    const dbCreate = {
      deliverySettings: {
        findUnique: vi.fn().mockResolvedValue({
          key: 'default',
          defaultClientReminderEventKey: 'PROJECT_CLIENT_INFO_REMINDER',
          defaultClientReminderIntervalHours: 24,
          defaultClientReminderMaxCount: 3,
        }),
      },
      $transaction: vi.fn((fn: (t: typeof txCreate) => unknown) => fn(txCreate)),
    };

    const createService = new DeliveryRequestsService(dbCreate as never, createAuthzMock() as never);
    const created = await createService.createClientRequest(ACTOR_ID, PROJECT_ID, {
      title: 'Need Domain DNS Access',
      pausesDeliveryTimer: true,
      smsReminderEnabled: true,
      smsEventKey: 'PROJECT_CLIENT_INFO_REMINDER',
    });
    expect(created.status).toBe(ClientRequestStatus.OPEN);
    expect(txCreate.project.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          deliveryStage: ProjectDeliveryStage.WAITING_FOR_CLIENT,
          stageBeforeWait: ProjectDeliveryStage.IN_PROGRESS,
        }),
      }),
    );

    const txResolve = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: PROJECT_ID }]),
      projectClientRequest: {
        findFirst: vi.fn().mockResolvedValue({
          id: CLIENT_REQ_ID,
          projectId: PROJECT_ID,
          pausesDeliveryTimer: true,
          pausedAt,
          status: ClientRequestStatus.CUSTOMER_RESPONDED,
        }),
        update: vi.fn().mockResolvedValue({
          id: CLIENT_REQ_ID,
          status: ClientRequestStatus.RESOLVED,
          pausedSeconds: 3600n,
        }),
        count: vi.fn().mockResolvedValue(0),
      },
      project: {
        findUnique: vi.fn().mockResolvedValue({
          timerPausedAt: pausedAt,
          totalPausedSeconds: 0n,
          clientDueAt: baseClientDue,
          internalDueAt: baseInternalDue,
          stageBeforeWait: ProjectDeliveryStage.IN_PROGRESS,
          deliveryStage: ProjectDeliveryStage.WAITING_FOR_CLIENT,
        }),
        update: vi.fn().mockResolvedValue({}),
      },
      auditLog: { create: vi.fn().mockResolvedValue({}) },
    };

    const resolveService = new DeliveryRequestsService(
      { $transaction: vi.fn((fn: (t: typeof txResolve) => unknown) => fn(txResolve)) } as never,
      createAuthzMock() as never,
    );
    const resolved = await resolveService.closeClientRequest(
      ACTOR_ID,
      PROJECT_ID,
      CLIENT_REQ_ID,
      ClientRequestStatus.RESOLVED,
      { note: 'Received DNS credentials' },
    );

    expect(resolved.timerResumed).toBe(true);
    expect(Number(resolved.extendedBySeconds)).toBeGreaterThanOrEqual(3599);
    expect(txResolve.project.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          deliveryStage: ProjectDeliveryStage.IN_PROGRESS,
          timerPausedAt: null,
        }),
      }),
    );
  });

  it('dispatches pattern SMS reminder via SmsService and enforces smsMaxReminders cap', async () => {
    const smsMock = {
      sendEvent: vi.fn().mockResolvedValue({ logId: 'log-1', status: 'SIMULATED', providerMessageId: '123', errorCode: null }),
    };

    const db = {
      projectClientRequest: {
        findFirst: vi
          .fn()
          .mockResolvedValueOnce({
            id: CLIENT_REQ_ID,
            title: 'ارسال نام دامنه',
            status: ClientRequestStatus.OPEN,
            smsReminderEnabled: true,
            smsEventKey: 'PROJECT_CLIENT_INFO_REMINDER',
            smsReminderIntervalHours: 24,
            smsMaxReminders: 3,
            smsSentCount: 0,
            project: {
              name: 'فروشگاه نمونه',
              company: {
                name: 'شرکت نمونه',
                members: [{ user: { phone: '+989123456789', firstName: 'علی', lastName: 'رضایی' } }],
              },
            },
          })
          .mockResolvedValueOnce({
            id: CLIENT_REQ_ID,
            title: 'ارسال نام دامنه',
            status: ClientRequestStatus.OPEN,
            smsReminderEnabled: true,
            smsEventKey: 'PROJECT_CLIENT_INFO_REMINDER',
            smsReminderIntervalHours: 24,
            smsMaxReminders: 3,
            smsSentCount: 3,
            project: {
              name: 'فروشگاه نمونه',
              company: { name: 'شرکت نمونه', members: [{ user: { phone: '+989123456789' } }] },
            },
          }),
        update: vi.fn().mockResolvedValue({}),
      },
      auditLog: { create: vi.fn().mockResolvedValue({}) },
    };

    const service = new DeliveryRequestsService(db as never, createAuthzMock() as never, smsMock as never);
    const sent = await service.sendClientRequestSmsReminder(ACTOR_ID, PROJECT_ID, CLIENT_REQ_ID, 'req-1');
    expect(sent.smsSentCount).toBe(1);
    expect(smsMock.sendEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        eventKey: 'PROJECT_CLIENT_INFO_REMINDER',
        recipient: '+989123456789',
      }),
    );

    await expect(service.sendClientRequestSmsReminder(ACTOR_ID, PROJECT_ID, CLIENT_REQ_ID)).rejects.toThrow(ConflictException);
  });

  it('rejects unknown SMS event key when configuring delivery settings', async () => {
    const service = new DeliveryRequestsService({} as never, createAuthzMock() as never);
    await expect(
      service.updateDeliverySettings(ACTOR_ID, { defaultClientReminderEventKey: 'NON_EXISTENT_PATTERN' }),
    ).rejects.toThrow(BadRequestException);
  });
});
