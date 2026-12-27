import { describe, expect, it } from 'vitest';
import { TicketDepartmentRoutingMode } from '../../generated/prisma/enums.js';
import { canStaffAccessTicket, type StaffVisibilityContext } from './support.service.js';

describe('SupportService Visibility, Claim & Transfer Privacy Rules', () => {
  const supportDept = {
    routingMode: TicketDepartmentRoutingMode.DEPARTMENT_POOL,
    managerStaffId: 'mgr-1',
    allowedRoleIds: ['role-support'],
    allowedStaffIds: [],
  };

  const agentA: StaffVisibilityContext = {
    staffId: 'agent-a',
    isSystemAdmin: false,
    staffRoleIds: new Set(['role-support']),
    assignedProjectIds: new Set(), // Note: NOT assigned to the project!
  };

  const agentB: StaffVisibilityContext = {
    staffId: 'agent-b',
    isSystemAdmin: false,
    staffRoleIds: new Set(['role-support']),
    assignedProjectIds: new Set(),
  };

  const deptManager: StaffVisibilityContext = {
    staffId: 'mgr-1',
    isSystemAdmin: false,
    staffRoleIds: new Set(),
    assignedProjectIds: new Set(),
  };

  const supervisorOfA: StaffVisibilityContext = {
    staffId: 'sup-a',
    isSystemAdmin: false,
    staffRoleIds: new Set(),
    assignedProjectIds: new Set(),
  };

  const systemAdmin: StaffVisibilityContext = {
    staffId: null,
    isSystemAdmin: true,
    staffRoleIds: new Set(),
    assignedProjectIds: new Set(),
  };

  it('allows any support department staff to see an UNCLAIMED ticket even if not assigned to the project', () => {
    const unclaimed = { projectId: 'proj-99', claimedByStaffId: null, department: supportDept };
    expect(canStaffAccessTicket(agentA, unclaimed, new Set())).toBe(true);
    expect(canStaffAccessTicket(agentB, unclaimed, new Set())).toBe(true);
  });

  it('restricts a CLAIMED ticket strictly to the claimer, System Admin, Department Manager, and Claimer Supervisor', () => {
    const claimedByA = { projectId: 'proj-99', claimedByStaffId: 'agent-a', department: supportDept };
    const supervisorsOfA = new Set(['sup-a']);

    expect(canStaffAccessTicket(agentA, claimedByA, supervisorsOfA)).toBe(true);
    expect(canStaffAccessTicket(agentB, claimedByA, supervisorsOfA)).toBe(false); // peer blocked!
    expect(canStaffAccessTicket(deptManager, claimedByA, supervisorsOfA)).toBe(true);
    expect(canStaffAccessTicket(supervisorOfA, claimedByA, supervisorsOfA)).toBe(true);
    expect(canStaffAccessTicket(systemAdmin, claimedByA, supervisorsOfA)).toBe(true);
  });

  it('revokes access from the previous agent immediately after transfer to another agent, and restores only if transferred back', () => {
    // Transferred from agent-a -> agent-b
    const afterTransfer = { projectId: 'proj-99', claimedByStaffId: 'agent-b', department: supportDept };
    expect(canStaffAccessTicket(agentA, afterTransfer, new Set())).toBe(false); // agent-a loses access!
    expect(canStaffAccessTicket(agentB, afterTransfer, new Set())).toBe(true); // agent-b now sees history!

    // Transferred back to agent-a
    const returnedToA = { projectId: 'proj-99', claimedByStaffId: 'agent-a', department: supportDept };
    expect(canStaffAccessTicket(agentA, returnedToA, new Set())).toBe(true);
    expect(canStaffAccessTicket(agentB, returnedToA, new Set())).toBe(false);
  });

  it('enforces PROJECT_ASSIGNED_ONLY routing mode for departments restricted to project staff', () => {
    const projectOnlyDept = {
      routingMode: TicketDepartmentRoutingMode.PROJECT_ASSIGNED_ONLY,
      managerStaffId: null,
      allowedRoleIds: [],
      allowedStaffIds: [],
    };
    const ticket = { projectId: 'proj-1', claimedByStaffId: null, department: projectOnlyDept };

    expect(canStaffAccessTicket(agentA, ticket, new Set())).toBe(false);
    const assignedDev: StaffVisibilityContext = { ...agentA, assignedProjectIds: new Set(['proj-1']) };
    expect(canStaffAccessTicket(assignedDev, ticket, new Set())).toBe(true);
  });
});
