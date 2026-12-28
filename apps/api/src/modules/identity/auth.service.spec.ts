import { describe, expect, it, vi } from 'vitest';
import { AuthService } from './auth.service.js';

function makeConfig() {
  const values: Record<string, unknown> = {
    'auth.otp.length': 6,
    'auth.otp.expirySeconds': 120,
    'auth.otp.maxAttempts': 5,
    'auth.otp.resendSeconds': 60,
    'auth.session.expirySeconds': 86400,
    'auth.otp.secret': 'a'.repeat(64),
  };
  return { getOrThrow: (key: string) => values[key] };
}

describe('AuthService.getProfile', () => {
  it('merges explicit project memberships with company-level project access and loads SYSTEM_ADMIN permissions dynamically', async () => {
    const db = {
      user: {
        findUniqueOrThrow: vi.fn().mockResolvedValue({
          id: 'user-1',
          phone: '+989123456789',
          firstName: 'Ali',
          lastName: 'Rezaei',
          email: 'ali@example.ir',
          phoneVerifiedAt: new Date(),
          companyMemberships: [
            {
              id: 'cm-1',
              companyId: 'company-1',
              company: {
                id: 'company-1',
                name: 'Acme',
                projects: [
                  { id: 'proj-1', name: 'Website', code: 'website', status: 'ACTIVE' },
                  { id: 'proj-2', name: 'SEO', code: 'seo', status: 'ACTIVE' },
                ],
              },
              roles: [
                {
                  role: {
                    code: 'viewer',
                    scope: 'COMPANY',
                    permissions: [{ permission: { code: 'projects.read', scope: 'COMPANY' } }],
                  },
                },
              ],
              projectMemberships: [
                {
                  id: 'pm-1',
                  project: { id: 'proj-1', name: 'Website', code: 'website', status: 'ACTIVE' },
                  roles: [
                    {
                      role: {
                        code: 'project-owner',
                        scope: 'PROJECT',
                        permissions: [{ permission: { code: 'project.contracts.manage', scope: 'PROJECT' } }],
                      },
                    },
                  ],
                },
              ],
            },
          ],
          staffMember: {
            isActive: true,
            deletedAt: null,
            terminatedAt: null,
            roles: [{ role: { code: 'SYSTEM_ADMIN', scope: 'SYSTEM', permissions: [] } }],
          },
        }),
      },
      permission: {
        findMany: vi.fn().mockResolvedValue([
          { code: 'sms.events.manage' },
          { code: 'catalog.manage' },
        ]),
      },
      userSession: {
        findFirst: vi.fn().mockResolvedValue({ activeCompanyId: 'company-1', activeProjectId: 'proj-1' }),
      },
    };

    const service = new AuthService(db as never, {} as never, makeConfig() as never);
    const profile = await service.getProfile('user-1', 'session-1');

    expect(profile.user.email).toBe('ali@example.ir');
    expect(profile.staff?.permissions).toEqual(['catalog.manage', 'sms.events.manage']);
    const proj1 = profile.memberships[0]?.projects.find(p => p.id === 'proj-1');
    const proj2 = profile.memberships[0]?.projects.find(p => p.id === 'proj-2');
    expect(proj1?.membershipId).toBe('pm-1');
    expect(proj1?.roles.map(r => r.code)).toEqual(['project-owner']);
    expect(proj1?.permissions).toEqual(['project.contracts.manage', 'project.read', 'projects.read']);
    expect(proj2?.membershipId).toBeNull();
    expect(proj2?.permissions).toEqual(['project.read', 'projects.read']);
  });

  it('lists active user sessions marking isCurrent and revokes one with AuditLog', async () => {
    const db = {
      userSession: {
        findMany: vi.fn().mockResolvedValue([
          { id: 'sess-1', ipAddress: '127.0.0.1', userAgent: 'Chrome', createdAt: new Date(), lastSeenAt: new Date(), expiresAt: new Date(Date.now() + 60_000), activeCompanyId: null, activeProjectId: null },
          { id: 'sess-2', ipAddress: '127.0.0.2', userAgent: 'Firefox', createdAt: new Date(), lastSeenAt: new Date(), expiresAt: new Date(Date.now() + 60_000), activeCompanyId: 'comp-1', activeProjectId: null },
        ]),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      auditLog: {
        create: vi.fn().mockResolvedValue({}),
      },
    };
    const service = new AuthService(db as never, {} as never, makeConfig() as never);

    const sessions = await service.listSessions('user-1', 'sess-1');
    expect(sessions[0]?.isCurrent).toBe(true);
    expect(sessions[1]?.isCurrent).toBe(false);

    const req = { ip: '127.0.0.1', requestId: 'req-99999999', get: () => 'Chrome' } as never;
    const revoked = await service.revokeSession('user-1', 'sess-2', 'LOST_DEVICE', req, 'sess-1');
    expect(revoked.revoked).toBe(true);
    expect(db.auditLog.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ action: 'auth.session.revoked', resourceId: 'sess-2', requestId: 'req-99999999' }),
    }));
  });
});
