import {
  CallHandler,
  ExecutionContext,
  HttpException,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import type { Prisma } from '../../generated/prisma/client.js';
import { AuditSource, AuditStatus } from '../../generated/prisma/enums.js';
import type { RequestWithId } from '../../common/http/request-id.middleware.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { normalizeClientIp, sanitizeAuditPayload } from './audit-sanitizer.util.js';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const SENSITIVE_GET_RE =
  /\/(?:contracts\/[^/]+\/pdf|storage\/assets\/[^/]+\/download|academy\/tutorials\/[^/]+\/video|admin\/audit\/archives\/[^/]+\/download)$/;

@Injectable()
export class AuditHttpInterceptor implements NestInterceptor {
  constructor(private readonly db: PrismaService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();

    const req = context.switchToHttp().getRequest<
      RequestWithId & {
        authUser?: { id: string };
        authSessionId?: string;
        route?: { path?: string };
      }
    >();

    const method = (req.method ?? 'GET').toUpperCase();
    const rawPath = (req.originalUrl ?? req.url ?? '').split('?')[0];
    const isSensitiveGet = method === 'GET' && SENSITIVE_GET_RE.test(rawPath);

    if (!MUTATING_METHODS.has(method) && !isSensitiveGet) {
      return next.handle();
    }

    const start = Date.now();
    const routePattern = typeof req.route?.path === 'string' ? req.route.path : rawPath;
    const action = `http.${method.toLowerCase()}.${routePattern}`.slice(0, 150);
    const ipAddress = normalizeClientIp(req.ip);
    const userAgent = req.get?.('user-agent')?.slice(0, 500) ?? null;
    const sanitizedBody =
      method !== 'GET' && req.body && typeof req.body === 'object'
        ? sanitizeAuditPayload(req.body)
        : undefined;

    const persist = (status: AuditStatus, statusCode: number, errorCode: string | null) => {
      const actorId = req.authUser?.id ?? null;
      const sessionId = actorId && req.authSessionId ? req.authSessionId : null;
      const durationMs = Date.now() - start;

      // Fire-and-forget so audit logging never blocks or fails user requests
      void this.db.auditLog
        .create({
          data: {
            actorId,
            sessionId,
            requestId: req.requestId ?? null,
            action,
            resourceType: isSensitiveGet ? 'SensitiveDownload' : 'HttpEndpoint',
            resourceId: rawPath.slice(0, 150),
            source: AuditSource.API,
            status,
            ipAddress,
            userAgent,
            errorCode,
            metadata: {
              method,
              path: rawPath,
              statusCode,
              durationMs,
              ...(sanitizedBody !== undefined ? { payload: sanitizedBody } : {}),
            } as Prisma.InputJsonValue,
          },
        })
        .catch(() => undefined);
    };

    return next.handle().pipe(
      tap({
        next: () => {
          const res = context.switchToHttp().getResponse<{ statusCode?: number }>();
          persist(AuditStatus.SUCCESS, res?.statusCode ?? 200, null);
        },
        error: (err: unknown) => {
          const statusCode = err instanceof HttpException ? err.getStatus() : 500;
          const auditStatus = statusCode === 401 || statusCode === 403 ? AuditStatus.DENIED : AuditStatus.FAILURE;
          const errorCode =
            err instanceof HttpException
              ? err.message.slice(0, 100)
              : err instanceof Error
                ? err.name.slice(0, 100)
                : 'INTERNAL_ERROR';
          persist(auditStatus, statusCode, errorCode);
        },
      }),
    );
  }
}
