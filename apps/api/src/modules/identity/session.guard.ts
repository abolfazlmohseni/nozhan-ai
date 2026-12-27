import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import { createHash } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private readonly db: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request & { authUser?: unknown; authSessionId?: string }>();
    const token = request.headers.authorization?.match(/^Bearer ([A-Za-z0-9_-]{43,128})$/)?.[1];
    if (!token) throw new UnauthorizedException('AUTH_REQUIRED');
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const session = await this.db.userSession.findUnique({
      where: { tokenHash },
      include: { user: true },
    });
    const now = new Date();
    if (!session || session.revokedAt || session.expiresAt <= now || !session.user.isActive || session.user.deletedAt) {
      throw new UnauthorizedException('AUTH_SESSION_INVALID');
    }
    request.authUser = {
      id: session.user.id,
      phone: session.user.phone,
      firstName: session.user.firstName,
      lastName: session.user.lastName,
    };
    request.authSessionId = session.id;
    (request as Request & { authContext?: { companyId: string | null; projectId: string | null } }).authContext = { companyId: session.activeCompanyId, projectId: session.activeProjectId };
    void this.db.userSession.update({ where: { id: session.id }, data: { lastSeenAt: now } }).catch(() => undefined);
    return true;
  }
}
