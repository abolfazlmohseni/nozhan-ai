import { BadRequestException, ConflictException, ForbiddenException, HttpException, HttpStatus, Injectable, NotFoundException, UnauthorizedException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, randomInt, randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import type { RequestWithId } from '../../common/http/request-id.middleware.js';
import { OtpPurpose, AuditSource, AuditStatus } from '../../generated/prisma/enums.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { SmsService } from '../sms/sms.service.js';

@Injectable()
export class AuthService {
  private readonly otpLength: number;
  private readonly otpExpirySeconds: number;
  private readonly otpMaxAttempts: number;
  private readonly resendSeconds: number;
  private readonly sessionExpirySeconds: number;
  private readonly otpSecret: string;

  constructor(private readonly db: PrismaService, private readonly sms: SmsService, config: ConfigService) {
    this.otpLength = config.getOrThrow<number>('auth.otp.length');
    this.otpExpirySeconds = config.getOrThrow<number>('auth.otp.expirySeconds');
    this.otpMaxAttempts = config.getOrThrow<number>('auth.otp.maxAttempts');
    this.resendSeconds = config.getOrThrow<number>('auth.otp.resendSeconds');
    this.sessionExpirySeconds = config.getOrThrow<number>('auth.session.expirySeconds');
    this.otpSecret = config.getOrThrow<string>('auth.otp.secret');
  }

  private normalizePhone(value: string): string {
    const phone = value.trim();
    if (/^09\d{9}$/.test(phone)) return `+98${phone.slice(1)}`;
    if (/^\+989\d{9}$/.test(phone)) return phone;
    if (/^989\d{9}$/.test(phone)) return `+${phone}`;
    throw new UnauthorizedException('AUTH_INVALID_REQUEST');
  }

  private hashOtp(phone: string, code: string): string {
    return createHmac('sha256', this.otpSecret).update(`${phone}:${code}`).digest('hex');
  }

  private requestDetails(req: RequestWithId) {
    return { ipAddress: req.ip, userAgent: req.get('user-agent')?.slice(0, 1000) };
  }

  async requestOtp(rawPhone: string, req: RequestWithId) {
    const phone = this.normalizePhone(rawPhone);
    const now = new Date();
    const since = new Date(now.getTime() - this.resendSeconds * 1000);
    const details = this.requestDetails(req);
    const recent = await this.db.otpChallenge.findFirst({
      where: { phone, purpose: OtpPurpose.LOGIN, createdAt: { gte: since }, consumedAt: null, invalidatedAt: null },
      select: { id: true },
    });
    if (recent) throw new HttpException('AUTH_OTP_RESEND_TOO_SOON', HttpStatus.TOO_MANY_REQUESTS);
    const ipRecent = details.ipAddress
      ? await this.db.otpChallenge.count({ where: { ipAddress: details.ipAddress, createdAt: { gte: new Date(now.getTime() - 60_000) } } })
      : 0;
    if (ipRecent >= 10) throw new HttpException('AUTH_OTP_RATE_LIMITED', HttpStatus.TOO_MANY_REQUESTS);

    const user = await this.db.user.findUnique({ where: { phone }, select: { id: true, isActive: true, deletedAt: true } });
    const code = randomInt(0, 10 ** this.otpLength).toString().padStart(this.otpLength, '0');
    const challenge = await this.db.otpChallenge.create({
      data: {
        phone,
        purpose: OtpPurpose.LOGIN,
        userId: user && user.isActive && !user.deletedAt ? user.id : null,
        codeHash: this.hashOtp(phone, code),
        maxAttempts: this.otpMaxAttempts,
        expiresAt: new Date(now.getTime() + this.otpExpirySeconds * 1000),
        ...details,
      },
    });
    try {
      const result = await this.sms.sendEvent({ eventKey: 'AUTH_LOGIN', recipient: phone, values: { code } });
      if (!['ACCEPTED', 'SIMULATED'].includes(result.status)) throw new Error('SMS_NOT_ACCEPTED');
    } catch {
      await this.db.otpChallenge.update({ where: { id: challenge.id }, data: { invalidatedAt: new Date() } });
      throw new ServiceUnavailableException('AUTH_OTP_DELIVERY_UNAVAILABLE');
    }
    return { message: 'If this phone can sign in, a verification code has been sent.' };
  }

  async verifyOtp(rawPhone: string, code: string, req: RequestWithId) {
    const phone = this.normalizePhone(rawPhone);
    if (!new RegExp(`^\\d{${this.otpLength}}$`).test(code)) throw new UnauthorizedException('AUTH_OTP_INVALID');
    const now = new Date();
    const challenge = await this.db.otpChallenge.findFirst({
      where: { phone, purpose: OtpPurpose.LOGIN, consumedAt: null, invalidatedAt: null, expiresAt: { gt: now } },
      orderBy: { createdAt: 'desc' },
    });
    if (!challenge || challenge.attempts >= challenge.maxAttempts) throw new UnauthorizedException('AUTH_OTP_INVALID');
    const supplied = Buffer.from(this.hashOtp(phone, code), 'hex');
    const expected = Buffer.from(challenge.codeHash, 'hex');
    const valid = supplied.length === expected.length && timingSafeEqual(supplied, expected);
    if (!valid) {
      const updated = await this.db.otpChallenge.updateMany({
        where: { id: challenge.id, attempts: challenge.attempts, consumedAt: null, invalidatedAt: null },
        data: { attempts: { increment: 1 }, ...(challenge.attempts + 1 >= challenge.maxAttempts ? { invalidatedAt: now } : {}) },
      });
      if (updated.count !== 1) throw new UnauthorizedException('AUTH_OTP_INVALID');
      await this.audit('auth.login.failed', AuditStatus.FAILURE, req, undefined, 'AUTH_OTP_INVALID');
      throw new UnauthorizedException('AUTH_OTP_INVALID');
    }

    const details = this.requestDetails(req);
    const rawToken = randomBytes(32).toString('base64url');
    const tokenHash = createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(now.getTime() + this.sessionExpirySeconds * 1000);
    const result = await this.db.$transaction(async tx => {
      const consumed = await tx.otpChallenge.updateMany({
        where: { id: challenge.id, attempts: challenge.attempts, consumedAt: null, invalidatedAt: null, expiresAt: { gt: now } },
        data: { consumedAt: now },
      });
      if (consumed.count !== 1) throw new UnauthorizedException('AUTH_OTP_INVALID');
      const user = await tx.user.upsert({
        where: { phone },
        create: { phone, phoneVerifiedAt: now },
        update: { phoneVerifiedAt: now },
      });
      if (!user.isActive || user.deletedAt) throw new UnauthorizedException('AUTH_ACCOUNT_INACTIVE');
      const session = await tx.userSession.create({ data: { userId: user.id, tokenHash, expiresAt, ...details } });
      await tx.auditLog.create({ data: { actorId: user.id, sessionId: session.id, requestId: req.requestId ?? null, action: 'auth.login.succeeded', resourceType: 'user', resourceId: user.id, source: AuditSource.API, status: AuditStatus.SUCCESS, ...details } });
      return { user: { id: user.id, phone: user.phone, firstName: user.firstName, lastName: user.lastName, email: user.email } };
    });
    return { ...result, accessToken: rawToken, tokenType: 'Bearer', expiresAt: expiresAt.toISOString() };
  }

  async logout(authorization?: string) {
    const token = authorization?.match(/^Bearer ([A-Za-z0-9_-]{43,128})$/)?.[1];
    if (!token) return;
    const tokenHash = createHash('sha256').update(token).digest('hex');
    await this.db.userSession.updateMany({ where: { tokenHash, revokedAt: null }, data: { revokedAt: new Date(), revokedReason: 'USER_LOGOUT' } });
  }

  async listSessions(userId: string, currentSessionId?: string) {
    const now = new Date();
    const sessions = await this.db.userSession.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: now } },
      orderBy: [{ lastSeenAt: 'desc' }, { createdAt: 'desc' }],
      select: {
        id: true,
        ipAddress: true,
        userAgent: true,
        createdAt: true,
        lastSeenAt: true,
        expiresAt: true,
        activeCompanyId: true,
        activeProjectId: true,
      },
    });
    return sessions.map(session => ({
      ...session,
      isCurrent: session.id === currentSessionId,
    }));
  }

  async revokeSession(userId: string, targetSessionId: string, reason: string | undefined, req: RequestWithId, currentSessionId?: string) {
    const now = new Date();
    const cleanReason = typeof reason === 'string' && reason.trim() ? reason.trim().slice(0, 150) : 'USER_REVOKED';
    const updated = await this.db.userSession.updateMany({
      where: { id: targetSessionId, userId, revokedAt: null },
      data: { revokedAt: now, revokedReason: cleanReason, activeCompanyId: null, activeProjectId: null },
    });
    if (!updated.count) throw new NotFoundException('AUTH_SESSION_NOT_FOUND');
    await this.audit('auth.session.revoked', AuditStatus.SUCCESS, req, userId, undefined, currentSessionId, 'UserSession', targetSessionId);
    return { sessionId: targetSessionId, revoked: true, revokedAt: now.toISOString() };
  }

  async getProfile(userId: string, sessionId?: string) {
    const now = new Date();
    const user = await this.db.user.findUniqueOrThrow({
      where: { id: userId },
      select: {
        id: true,
        phone: true,
        firstName: true,
        lastName: true,
        email: true,
        phoneVerifiedAt: true,
        companyMemberships: {
          where: { isActive: true, company: { isActive: true, deletedAt: null } },
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            companyId: true,
            company: { select: { id: true, name: true, projects: { where: { status: 'ACTIVE', deletedAt: null }, select: { id: true, name: true, code: true, status: true } } } },
            roles: {
              where: {
                AND: [
                  { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
                  { role: { is: { isActive: true, deletedAt: null, scope: 'COMPANY' } } },
                ],
              },
              select: {
                role: {
                  select: {
                    code: true,
                    scope: true,
                    permissions: {
                      where: { permission: { is: { isActive: true, deletedAt: null } } },
                      select: {
                        permission: {
                          select: { code: true, scope: true },
                        },
                      },
                    },
                  },
                },
              },
            },
            projectMemberships: {
              where: { isActive: true, project: { status: 'ACTIVE', deletedAt: null } },
              select: {
                id: true,
                project: { select: { id: true, name: true, code: true, status: true } },
                roles: {
                  where: { scope: 'PROJECT', AND: [{ OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] }, { role: { is: { scope: 'PROJECT', isActive: true, deletedAt: null } } }] },
                  select: { role: { select: { code: true, scope: true, permissions: { where: { permission: { is: { isActive: true, deletedAt: null } } }, select: { permission: { select: { code: true, scope: true } } } } } } },
                },
              },
            },
          },
        },
        staffMember: {
          select: {
            isActive: true,
            deletedAt: true,
            terminatedAt: true,
            roles: {
              where: {
                AND: [
                  { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
                  { role: { is: { isActive: true, deletedAt: null, scope: 'SYSTEM' } } },
                ],
              },
              select: {
                role: {
                  select: {
                    code: true,
                    scope: true,
            permissions: {
                      where: { permission: { is: { isActive: true, deletedAt: null } } },
                      select: {
                        permission: {
                          select: { code: true, scope: true },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    const effectiveRole = (role: {
      code: string;
      scope: string;
      permissions: Array<{ permission: { code: string; scope: string } }>;
    }) => ({
      code: role.code,
      scope: role.scope,
      permissions: [...new Set(role.permissions.map(item => item.permission.code))].sort(),
    });

    const memberships = user.companyMemberships.map(membership => {
      const roles = membership.roles
        .map(assignment => assignment.role)
        .filter((role): role is NonNullable<typeof role> => role !== null)
        .map(effectiveRole);
      const projects = membership.projectMemberships.map(projectMembership => {
        const projectRoles = projectMembership.roles.map(assignment => assignment.role).filter((role): role is NonNullable<typeof role> => role !== null).map(effectiveRole);
        const companyPermissions = roles.flatMap(role => role.permissions);
        return { ...projectMembership.project, membershipId: projectMembership.id, roles: projectRoles, permissions: [...new Set([...companyPermissions, ...projectRoles.flatMap(role => role.permissions)])].sort() };
      });
      const companyPermissionCodes = roles.flatMap(role => role.permissions);
      const companyHasProjectRead = companyPermissionCodes.some(code => ['projects.read', 'projects.manage', 'projects.members.manage', 'company.contracts.read', 'company.contracts.manage', 'company.billing.read', 'sites.read', 'sites.manage', 'company.forms.read', 'company.forms.submit'].includes(code));
      const inheritedProjectPermissions = [
        ...companyPermissionCodes,
        ...(companyPermissionCodes.includes('projects.read') ? ['project.read'] : []),
        ...(companyPermissionCodes.includes('projects.members.manage') ? ['project.members.manage'] : []),
        ...(companyPermissionCodes.includes('company.contracts.read') ? ['project.contracts.read'] : []),
        ...(companyPermissionCodes.includes('company.contracts.manage') ? ['project.contracts.manage'] : []),
        ...(companyPermissionCodes.includes('company.billing.read') ? ['project.billing.read'] : []),
        ...(companyPermissionCodes.includes('sites.read') ? ['project.sites.read'] : []),
        ...(companyPermissionCodes.includes('sites.manage') ? ['project.sites.manage'] : []),
        ...(companyPermissionCodes.includes('company.forms.read') ? ['project.forms.read'] : []),
        ...(companyPermissionCodes.includes('company.forms.submit') ? ['project.forms.submit'] : []),
      ];
      const projectsById = new Map(projects.map(project => [project.id, project]));
      const accessibleProjects = companyHasProjectRead
        ? membership.company.projects.map(project => {
            const explicit = projectsById.get(project.id);
            return {
              ...project,
              membershipId: explicit?.membershipId ?? null,
              roles: explicit?.roles ?? [],
              permissions: [...new Set([...inheritedProjectPermissions, ...(explicit?.permissions ?? [])])].sort(),
            };
          })
        : projects;
      return {
        id: membership.id,
        company: { id: membership.company.id, name: membership.company.name },
        roles,
        permissions: [...new Set(roles.flatMap(role => role.permissions))].sort(),
        projects: accessibleProjects,
      };
    });

    const activeStaff = user.staffMember?.isActive && !user.staffMember.deletedAt && !user.staffMember.terminatedAt;
    const staffRoles = ((activeStaff ? user.staffMember?.roles : []) ?? [])
      .map(assignment => assignment.role)
      .filter((role): role is NonNullable<typeof role> => role !== null)
      .map(effectiveRole);
    const systemAdminPermissions = staffRoles.some(role => role.code === 'SYSTEM_ADMIN')
      ? await this.db.permission.findMany({ where: { audience: 'ADMIN', scope: 'SYSTEM', isActive: true, deletedAt: null }, select: { code: true } }).then(items => items.map(item => item.code))
      : [];
    const staffPermissions = [...new Set([
      ...staffRoles.flatMap(role => role.permissions),
      ...systemAdminPermissions,
    ])].sort();

    return {
      user: {
        id: user.id,
        phone: user.phone,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        phoneVerifiedAt: user.phoneVerifiedAt,
      },
      memberships,
      activeContext: sessionId ? await this.db.userSession.findFirst({ where: { id: sessionId, userId }, select: { activeCompanyId: true, activeProjectId: true } }) : null,
      staff: user.staffMember
        ? {
            roles: staffRoles,
            permissions: staffPermissions,
          }
        : null,
    };
  }

  async getPermissionCatalog(userId: string) {
    const MODULE_LABELS_FA: Record<string, string> = {
      academy: 'آموزش و آکادمی',
      audit: 'گزارش‌ها و لاگ سیستم',
      authorization: 'نقش‌ها و سطح دسترسی',
      billing: 'مالی، فاکتور و پرداخت',
      catalog: 'خدمات و پلن‌ها',
      companies: 'شرکت و اعضا',
      contracts: 'قراردادها',
      crm: 'درخواست‌های مشاوره',
      forms: 'فرم‌ها و اطلاعات پروژه',
      projects: 'پروژه‌ها و تحویل',
      'public-site': 'محتوای سایت، وبلاگ و دیدگاه‌ها',
      sites: 'سایت‌ها و دامنه‌ها',
      sms: 'پیامک و اطلاع‌رسانی',
      storage: 'فایل‌ها و فضای ذخیره‌سازی',
    };
    const staff = await this.db.staffMember.findUnique({ where: { userId }, select: { isActive: true, deletedAt: true, terminatedAt: true } });
    const canSeeAdmin = Boolean(staff?.isActive && !staff.deletedAt && !staff.terminatedAt);
    const rawPermissions = await this.db.permission.findMany({ where: { isActive: true, deletedAt: null, ...(canSeeAdmin ? {} : { audience: 'CUSTOMER' }) }, orderBy: [{ moduleKey: 'asc' }, { code: 'asc' }], select: { code: true, name: true, description: true, moduleKey: true, audience: true, scope: true, isSensitive: true, isDelegable: true } });
    const permissions = rawPermissions.map(p => ({
      ...p,
      moduleLabel: MODULE_LABELS_FA[p.moduleKey] ?? p.moduleKey,
    }));
    const modules = new Map<string, typeof permissions>();
    for (const permission of permissions) modules.set(permission.moduleKey, [...(modules.get(permission.moduleKey) ?? []), permission]);
    return { modules: Object.fromEntries(modules), moduleLabels: MODULE_LABELS_FA, permissions };
  }

  async switchContext(userId: string, sessionId: string, companyId: string | null, projectId: string | null) {
    if (companyId === null && projectId !== null) throw new UnauthorizedException('INVALID_ACTIVE_CONTEXT');
    if (companyId !== null) {
      const membership = await this.db.companyMember.findFirst({ where: { userId, companyId, isActive: true, company: { isActive: true, deletedAt: null } }, select: { id: true } });
      if (!membership) throw new UnauthorizedException('COMPANY_MEMBERSHIP_REQUIRED');
    }
    if (projectId !== null) {
      const [membership, companyPermissions] = await Promise.all([
        this.db.projectMember.findFirst({ where: { userId, companyId: companyId!, projectId, isActive: true, companyMember: { isActive: true }, project: { status: 'ACTIVE', deletedAt: null } }, select: { id: true } }),
        this.getCompanyPermissions(userId, companyId!),
      ]);
      if (!membership && !companyPermissions.some(code => ['projects.read', 'projects.manage', 'projects.members.manage', 'company.contracts.read', 'company.contracts.manage', 'company.billing.read'].includes(code))) throw new UnauthorizedException('PROJECT_MEMBERSHIP_REQUIRED');
    }
    const updated = await this.db.userSession.updateMany({ where: { id: sessionId, userId, revokedAt: null, expiresAt: { gt: new Date() } }, data: { activeCompanyId: companyId, activeProjectId: projectId } });
    if (!updated.count) throw new UnauthorizedException('AUTH_SESSION_INVALID');
    return { activeCompanyId: companyId, activeProjectId: projectId };
  }

  private getCompanyPermissions(userId: string, companyId: string) {
    return this.db.companyMember.findFirst({
      where: { userId, companyId, isActive: true },
      select: {
        roles: {
          where: { scope: 'COMPANY', AND: [{ OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] }] },
          select: { role: { select: {
            isActive: true, deletedAt: true,
            permissions: {
              where: { permission: { is: { audience: 'CUSTOMER', isActive: true, deletedAt: null } } },
              select: { permission: { select: { code: true } } },
            },
          } } },
        },
      },
    }).then(membership => (membership?.roles ?? []).flatMap(assignment => assignment.role?.isActive && !assignment.role.deletedAt ? assignment.role.permissions.map(item => item.permission.code) : []));
  }

  async updateProfile(
    userId: string,
    raw: unknown,
    req: RequestWithId,
    sessionId?: string,
  ) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      throw new BadRequestException('INVALID_REQUEST_BODY');
    }
    const body = raw as Record<string, unknown>;
    if ('phone' in body) {
      throw new ForbiddenException('PHONE_CHANGE_REQUIRES_APPROVED_REQUEST');
    }

    const current = await this.db.user.findUnique({
      where: { id: userId },
      select: { id: true, firstName: true, lastName: true, email: true, phone: true },
    });
    if (!current) throw new NotFoundException('USER_NOT_FOUND');

    const updateData: { firstName?: string | null; lastName?: string | null; email?: string | null } = {};
    if (body.firstName !== undefined) {
      if (body.firstName !== null && (typeof body.firstName !== 'string' || body.firstName.trim().length > 100)) {
        throw new BadRequestException('INVALID_FIRST_NAME');
      }
      updateData.firstName = body.firstName === null ? null : body.firstName.trim() || null;
    }
    if (body.lastName !== undefined) {
      if (body.lastName !== null && (typeof body.lastName !== 'string' || body.lastName.trim().length > 100)) {
        throw new BadRequestException('INVALID_LAST_NAME');
      }
      updateData.lastName = body.lastName === null ? null : body.lastName.trim() || null;
    }
    if (body.email !== undefined) {
      if (body.email === null || (typeof body.email === 'string' && body.email.trim() === '')) {
        updateData.email = null;
      } else if (typeof body.email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim()) || body.email.trim().length > 254) {
        throw new BadRequestException('INVALID_EMAIL');
      } else {
        updateData.email = body.email.trim().toLowerCase();
      }
    }

    if (Object.keys(updateData).length === 0) {
      throw new BadRequestException('NO_PROFILE_FIELDS_PROVIDED');
    }

    const details = this.requestDetails(req);
    try {
      const updated = await this.db.$transaction(async tx => {
        const saved = await tx.user.update({
          where: { id: userId },
          data: updateData,
          select: { id: true, firstName: true, lastName: true, email: true, phone: true, updatedAt: true },
        });
        await tx.auditLog.create({
          data: {
            actorId: userId,
            sessionId: sessionId ?? null,
            requestId: req.requestId ?? null,
            action: 'user.profile.updated',
            resourceType: 'User',
            resourceId: userId,
            source: AuditSource.API,
            status: AuditStatus.SUCCESS,
            ...details,
            oldValues: { firstName: current.firstName, lastName: current.lastName, email: current.email },
            newValues: { firstName: saved.firstName, lastName: saved.lastName, email: saved.email },
          },
        });
        return saved;
      });
      return updated;
    } catch (error) {
      if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002') {
        throw new ConflictException('EMAIL_ALREADY_IN_USE');
      }
      throw error;
    }
  }

  private audit(
    action: string,
    status: AuditStatus,
    req: RequestWithId,
    actorId?: string,
    errorCode?: string,
    sessionId?: string,
    resourceType?: string,
    resourceId?: string,
  ) {
    const details = this.requestDetails(req);
    return this.db.auditLog.create({
      data: {
        action,
        status,
        source: AuditSource.API,
        actorId,
        sessionId: sessionId ?? null,
        requestId: req.requestId ?? null,
        resourceType: resourceType ?? null,
        resourceId: resourceId ?? null,
        errorCode,
        ...details,
      },
    }).catch(() => undefined);
  }
}
