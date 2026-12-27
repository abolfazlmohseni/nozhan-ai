import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Optional,
  SetMetadata,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { readFileSync } from 'node:fs';
import type { Request } from 'express';
import { AuditSource, AuditStatus } from '../../generated/prisma/enums.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { RequestWithId } from '../http/request-id.middleware.js';
import {
  BUILTIN_IRAN_IPV4_CIDRS,
  compileIpv4Ranges,
  ipv4ToUint32,
  isLoopbackOrPrivateIp,
  isUint32InRanges,
  normalizeClientIp,
  type Ipv4Range,
} from './iran-ip.ranges.js';

export const REQUIRE_IRAN_IP_KEY = 'security:require_iran_ip';

/**
 * Marks a controller or route handler as requiring an Iranian IP address
 * (e.g. contract signing, payments, phone change, legal KYC, project acceptance).
 */
export const RequireIranIp = () => SetMetadata(REQUIRE_IRAN_IP_KEY, true);

@Injectable()
export class IranIpGuard implements CanActivate {
  private readonly compiledRanges: Ipv4Range[];
  private readonly enforcementEnabled: boolean;
  private readonly trustProxy: boolean;
  private readonly allowLocalhost: boolean;

  constructor(
    private readonly reflector: Reflector,
    @Optional() private readonly config?: ConfigService,
    @Optional() private readonly db?: PrismaService,
  ) {
    const nodeEnv = this.config?.get<string>('NODE_ENV') ?? process.env.NODE_ENV ?? 'development';
    const rawEnabled = this.config?.get<string>('IRAN_IP_ENFORCEMENT_ENABLED') ?? process.env.IRAN_IP_ENFORCEMENT_ENABLED ?? 'true';
    this.enforcementEnabled = rawEnabled !== 'false';

    const rawTrust = this.config?.get<string>('TRUST_PROXY') ?? process.env.TRUST_PROXY ?? 'false';
    this.trustProxy = rawTrust !== 'false' && rawTrust !== '0';

    const rawAllowLocal =
      this.config?.get<string>('ALLOW_LOCALHOST_AS_IRAN_IP') ??
      process.env.ALLOW_LOCALHOST_AS_IRAN_IP ??
      (nodeEnv === 'production' ? 'false' : 'true');
    this.allowLocalhost = rawAllowLocal === 'true';

    const cidrs: string[] = [...BUILTIN_IRAN_IPV4_CIDRS];

    const allowlistRaw = this.config?.get<string>('IRAN_IP_ALLOWLIST') ?? process.env.IRAN_IP_ALLOWLIST ?? '';
    if (allowlistRaw.trim()) {
      for (const entry of allowlistRaw.split(',')) {
        if (entry.trim()) cidrs.push(entry.trim());
      }
    }

    const cidrFile = this.config?.get<string>('IRAN_IP_CIDR_FILE') ?? process.env.IRAN_IP_CIDR_FILE ?? '';
    if (cidrFile.trim()) {
      try {
        const fileContent = readFileSync(cidrFile.trim(), 'utf8');
        for (const line of fileContent.split(/\r?\n/)) {
          if (line.trim()) cidrs.push(line.trim());
        }
      } catch {
        // Ignore missing custom CIDR file; built-in ranges remain active
      }
    }

    this.compiledRanges = compileIpv4Ranges(cidrs);
  }

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<boolean>(REQUIRE_IRAN_IP_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || !this.enforcementEnabled) return true;

    const req = context.switchToHttp().getRequest<
      RequestWithId & Request & { authUser?: { id: string }; authSessionId?: string }
    >();

    const evaluation = this.evaluateRequest(req);
    if (evaluation.allowed) return true;

    // Fire-and-forget audit log so security denial never blocks the response
    if (this.db?.auditLog) {
      void this.db.auditLog
        .create({
          data: {
            actorId: req.authUser?.id ?? null,
            sessionId: req.authSessionId ?? null,
            requestId: req.requestId ?? null,
            action: 'security.iran_ip_blocked',
            resourceType: 'HttpEndpoint',
            resourceId: `${req.method} ${req.originalUrl ?? req.url}`.slice(0, 150),
            source: AuditSource.API,
            status: AuditStatus.DENIED,
            ipAddress: evaluation.clientIp ?? null,
            userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : null,
            errorCode: 'IRAN_IP_REQUIRED',
            metadata: {
              reason: evaluation.reason,
              proxyCountry: evaluation.proxyCountry ?? null,
              path: req.originalUrl ?? req.url,
            },
          },
        })
        .catch(() => undefined);
    }

    throw new ForbiddenException({
      code: 'IRAN_IP_REQUIRED',
      message: 'برای انجام این عملیات حساس، لطفاً فیلترشکن (VPN) خود را خاموش کرده و با آی‌پی ایران اقدام کنید.',
    });
  }

  evaluateRequest(req: Pick<Request, 'ip' | 'headers' | 'socket'>): {
    allowed: boolean;
    clientIp: string | null;
    reason: string;
    proxyCountry?: string;
  } {
    const clientIp = this.extractClientIp(req);

    // 1. If behind trusted CDN/proxy (ArvanCloud / Cloudflare / Nginx GeoIP), honor country header
    if (this.trustProxy) {
      const countryRaw =
        (typeof req.headers['cf-ipcountry'] === 'string' && req.headers['cf-ipcountry']) ||
        (typeof req.headers['x-country-code'] === 'string' && req.headers['x-country-code']) ||
        (typeof req.headers['ar-country'] === 'string' && req.headers['ar-country']) ||
        '';
      const country = countryRaw.trim().toUpperCase();
      if (country) {
        if (country === 'IR') {
          return { allowed: true, clientIp, reason: 'TRUSTED_PROXY_COUNTRY_IR', proxyCountry: country };
        }
        if (/^[A-Z0-9]{2}$/.test(country) && country !== 'XX') {
          return { allowed: false, clientIp, reason: `TRUSTED_PROXY_COUNTRY_${country}`, proxyCountry: country };
        }
      }
    }

    if (!clientIp) {
      return { allowed: false, clientIp: null, reason: 'MISSING_CLIENT_IP' };
    }

    // 2. Localhost / private LAN handling (dev/test vs production)
    if (isLoopbackOrPrivateIp(clientIp)) {
      return {
        allowed: this.allowLocalhost,
        clientIp,
        reason: this.allowLocalhost ? 'LOCALHOST_ALLOWED_IN_NON_PROD' : 'PRIVATE_IP_REJECTED_IN_PROD',
      };
    }

    // 3. O(log N) binary search over compiled Iranian IPv4 ranges
    const ipNum = ipv4ToUint32(clientIp);
    if (ipNum !== null && isUint32InRanges(ipNum, this.compiledRanges)) {
      return { allowed: true, clientIp, reason: 'IRAN_IPV4_CIDR_MATCH' };
    }

    return { allowed: false, clientIp, reason: 'NON_IRAN_IP' };
  }

  private extractClientIp(req: Pick<Request, 'ip' | 'headers' | 'socket'>): string | null {
    if (this.trustProxy) {
      const arReal = typeof req.headers['ar-real-ip'] === 'string' ? req.headers['ar-real-ip'] : null;
      if (arReal) return normalizeClientIp(arReal);
      const cfIp = typeof req.headers['cf-connecting-ip'] === 'string' ? req.headers['cf-connecting-ip'] : null;
      if (cfIp) return normalizeClientIp(cfIp);
      const xff = typeof req.headers['x-forwarded-for'] === 'string' ? req.headers['x-forwarded-for'].split(',')[0] : null;
      if (xff) return normalizeClientIp(xff);
    }
    return normalizeClientIp(req.ip ?? req.socket?.remoteAddress ?? null);
  }
}
