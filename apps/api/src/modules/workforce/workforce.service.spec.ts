import { ConflictException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { ProjectTaskStatus, StaffProjectRole } from '../../generated/prisma/enums.js';
import { getRoleDefaultVisibility, WorkforceService } from './workforce.service.js';

describe('WorkforceService (Sequential Tasks & Staff Visibility)', () => {
  it('enforces default financial visibility per specialty role (Tech=none, Sales=summary only, Accountant=full)', () => {
    const tech = getRoleDefaultVisibility(StaffProjectRole.WEB_DESIGNER);
    expect(tech.canViewProjectInfo).toBe(true);
    expect(tech.canViewFinancialSummary).toBe(false);
    expect(tech.canViewFinancialAmounts).toBe(false);
    expect(tech.canManageInvoicesAndPayments).toBe(false);

    const sales = getRoleDefaultVisibility(StaffProjectRole.SALES);
    expect(sales.canViewCustomerContact).toBe(true);
    expect(sales.canViewFinancialSummary).toBe(true);
    expect(sales.canViewFinancialAmounts).toBe(false);
    expect(sales.canManageInvoicesAndPayments).toBe(false);

    const accountant = getRoleDefaultVisibility(StaffProjectRole.ACCOUNTANT);
    expect(accountant.canViewFinancialAmounts).toBe(true);
    expect(accountant.canManageInvoicesAndPayments).toBe(true);
  });

  it('hides description and attachments of QUEUED tasks while employee has an active IN_PROGRESS task', async () => {
    const db = {
      staffMember: { findFirst: vi.fn().mockResolvedValue({ id: 'staff-1', userId: 'u-1', employeeCode: 'E01', specialty: 'designer' }) },
      projectTask: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: 't-1',
            projectId: 'p-1',
            sequenceOrder: 1,
            title: 'طراحی صفحه اول',
            description: 'جزئیات صفحه اول',
            attachmentAssetIds: ['asset-1'],
            status: ProjectTaskStatus.IN_PROGRESS,
          },
          {
            id: 't-2',
            projectId: 'p-1',
            sequenceOrder: 2,
            title: 'طراحی صفحه درباره ما',
            description: 'جزئیات مخفی تا اتمام کار اول',
            attachmentAssetIds: ['asset-2'],
            status: ProjectTaskStatus.QUEUED,
          },
        ]),
      },
    };
    const service = new WorkforceService(db as never, {} as never);
    const res = await service.listMyStaffTasks('u-1');

    expect(res.hasActiveTask).toBe(true);
    expect(res.canStartNewQueuedTask).toBe(false);
    expect(res.tasks[0].description).toBe('جزئیات صفحه اول');
    expect(res.tasks[0].isLocked).toBe(false);
    expect(res.tasks[1].description).toBeNull();
    expect(res.tasks[1].attachmentAssetIds).toEqual([]);
    expect(res.tasks[1].isLocked).toBe(true);
    expect(res.tasks[1].lockReason).toBe('COMPLETE_ACTIVE_TASK_FIRST');
  });

  it('blocks starting a QUEUED task if employee has an active task OR a pending client revision', async () => {
    // Case A: Active task already IN_PROGRESS
    const txActive = {
      projectTask: {
        findUnique: vi.fn().mockResolvedValue({ id: 't-2', projectId: 'p-1', assigneeStaffId: 'staff-1', sequenceOrder: 2, status: ProjectTaskStatus.QUEUED }),
        findFirst: vi.fn().mockResolvedValueOnce({ id: 't-1', title: 'Active task' }),
      },
    };
    const dbA = {
      staffMember: { findFirst: vi.fn().mockResolvedValue({ id: 'staff-1', userId: 'u-1' }) },
      $transaction: vi.fn(async (cb: (tx: typeof txActive) => Promise<unknown>) => cb(txActive)),
    };
    const serviceA = new WorkforceService(dbA as never, {} as never);
    await expect(serviceA.startStaffTask('u-1', 't-2')).rejects.toThrow(ConflictException);

    // Case B: No active task, but a CLIENT_REVISION_REQUESTED task is waiting -> blocks QUEUED task
    const txRev = {
      projectTask: {
        findUnique: vi.fn().mockResolvedValue({ id: 't-3', projectId: 'p-1', assigneeStaffId: 'staff-1', sequenceOrder: 3, status: ProjectTaskStatus.QUEUED }),
        findFirst: vi
          .fn()
          .mockResolvedValueOnce(null) // no IN_PROGRESS
          .mockResolvedValueOnce({ id: 't-1', title: 'Client revision on homepage' }), // pending revision!
      },
    };
    const dbB = {
      staffMember: { findFirst: vi.fn().mockResolvedValue({ id: 'staff-1', userId: 'u-1' }) },
      $transaction: vi.fn(async (cb: (tx: typeof txRev) => Promise<unknown>) => cb(txRev)),
    };
    const serviceB = new WorkforceService(dbB as never, {} as never);
    await expect(serviceB.startStaffTask('u-1', 't-3')).rejects.toThrow(ConflictException);
  });

  it('notifies customer ONLY when notifyClientAfterApproval is true on manager approval', async () => {
    const sendToUsers = vi.fn().mockResolvedValue(undefined);
    const notifications = { sendToUser: vi.fn(), sendToUsers };
    const access = { requireSystemPermission: vi.fn().mockResolvedValue(undefined) };

    const makeDb = (notifyClient: boolean) => {
      const tx = {
        projectTask: {
          update: vi.fn().mockResolvedValue({
            id: 't-1',
            title: 'طراحی صفحه اول',
            status: notifyClient ? ProjectTaskStatus.AWAITING_CLIENT_REVIEW : ProjectTaskStatus.APPROVED_COMPLETED,
            assigneeStaff: { userId: 'staff-user-1' },
          }),
        },
        projectTaskReport: { create: vi.fn().mockResolvedValue({}) },
        auditLog: { create: vi.fn().mockResolvedValue({}) },
        projectMember: { findMany: vi.fn().mockResolvedValue([{ userId: 'client-1' }]) },
      };
      return {
        projectTask: {
          findUnique: vi.fn().mockResolvedValue({
            id: 't-1',
            projectId: 'p-1',
            status: ProjectTaskStatus.PENDING_MANAGER_REVIEW,
            notifyClientAfterApproval: notifyClient,
          }),
        },
        $transaction: vi.fn(async (cb: (c: typeof tx) => Promise<unknown>) => cb(tx)),
      };
    };

    // notifyClientAfterApproval = true -> AWAITING_CLIENT_REVIEW + notifies client
    const s1 = new WorkforceService(makeDb(true) as never, access as never, notifications as never);
    const r1 = await s1.reviewTaskByManager('mgr-1', 't-1', { decision: 'APPROVE' });
    expect(r1.status).toBe(ProjectTaskStatus.AWAITING_CLIENT_REVIEW);
    expect(sendToUsers).toHaveBeenCalledTimes(1);

    sendToUsers.mockClear();

    // notifyClientAfterApproval = false -> APPROVED_COMPLETED + does NOT notify client
    const s2 = new WorkforceService(makeDb(false) as never, access as never, notifications as never);
    const r2 = await s2.reviewTaskByManager('mgr-1', 't-1', { decision: 'APPROVE' });
    expect(r2.status).toBe(ProjectTaskStatus.APPROVED_COMPLETED);
    expect(sendToUsers).not.toHaveBeenCalled();
  });
});
