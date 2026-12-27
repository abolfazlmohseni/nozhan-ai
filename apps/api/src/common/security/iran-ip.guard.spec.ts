import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { Reflector } from '@nestjs/core';
import { describe, expect, it, vi } from 'vitest';
import { IranIpGuard } from './iran-ip.guard.js';

function makeConfig(values: Record<string, string>): ConfigService {
  return {
    get: vi.fn((key: string) => values[key]),
  } as unknown as ConfigService;
}

function makeContext(req: Record<string, unknown>): ExecutionContext {
  return {
    getHandler: () => (() => undefined),
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext;
}

describe('IranIpGuard', () => {
  const reflector = {
    getAllAndOverride: vi.fn(() => true),
  } as unknown as Reflector;

  it('allows Iranian IPv4 addresses (including IPv4-mapped IPv6)', () => {
    const guard = new IranIpGuard(reflector, makeConfig({ NODE_ENV: 'production', TRUST_PROXY: 'false' }));

    expect(guard.canActivate(makeContext({ ip: '5.160.12.34', headers: {}, method: 'POST', url: '/contracts/1/sign' }))).toBe(true);
    expect(guard.canActivate(makeContext({ ip: '::ffff:2.180.5.10', headers: {}, method: 'POST', url: '/contracts/1/sign' }))).toBe(true);
  });

  it('blocks non-Iranian IPs with 403 IRAN_IP_REQUIRED and writes a DENIED AuditLog', () => {
    const createAudit = vi.fn().mockResolvedValue({});
    const db = { auditLog: { create: createAudit } };
    const guard = new IranIpGuard(
      reflector,
      makeConfig({ NODE_ENV: 'production', TRUST_PROXY: 'false' }),
      db as never,
    );

    expect(() =>
      guard.canActivate(
        makeContext({
          ip: '8.8.8.8',
          headers: { 'user-agent': 'vitest', 'cf-ipcountry': 'IR' }, // spoofed header must be ignored when TRUST_PROXY=false!
          method: 'POST',
          url: '/api/v1/contracts/1/sign',
          authUser: { id: 'u-1' },
        }),
      ),
    ).toThrow(ForbiddenException);

    expect(createAudit).toHaveBeenCalledTimes(1);
    expect(createAudit.mock.calls[0][0].data.action).toBe('security.iran_ip_blocked');
    expect(createAudit.mock.calls[0][0].data.status).toBe('DENIED');
    expect(createAudit.mock.calls[0][0].data.ipAddress).toBe('8.8.8.8');
  });

  it('honors CF-IPCountry / X-Country-Code when TRUST_PROXY is enabled', () => {
    const guard = new IranIpGuard(reflector, makeConfig({ NODE_ENV: 'production', TRUST_PROXY: 'true' }));

    expect(
      guard.canActivate(
        makeContext({
          ip: '10.0.0.5',
          headers: { 'cf-ipcountry': 'IR', 'cf-connecting-ip': '185.143.232.10' },
          method: 'POST',
          url: '/contracts/1/sign',
        }),
      ),
    ).toBe(true);

    expect(() =>
      guard.canActivate(
        makeContext({
          ip: '10.0.0.5',
          headers: { 'cf-ipcountry': 'DE', 'cf-connecting-ip': '185.220.101.1' },
          method: 'POST',
          url: '/contracts/1/sign',
        }),
      ),
    ).toThrow(ForbiddenException);
  });

  it('allows localhost in development/test and rejects localhost in production by default', () => {
    const devGuard = new IranIpGuard(reflector, makeConfig({ NODE_ENV: 'development', TRUST_PROXY: 'false' }));
    expect(devGuard.canActivate(makeContext({ ip: '127.0.0.1', headers: {}, method: 'POST', url: '/contracts/1/sign' }))).toBe(true);

    const prodGuard = new IranIpGuard(reflector, makeConfig({ NODE_ENV: 'production', TRUST_PROXY: 'false' }));
    expect(() =>
      prodGuard.canActivate(makeContext({ ip: '127.0.0.1', headers: {}, method: 'POST', url: '/contracts/1/sign' })),
    ).toThrow(ForbiddenException);
  });

  it('supports custom IRAN_IP_ALLOWLIST entries', () => {
    const guard = new IranIpGuard(
      reflector,
      makeConfig({ NODE_ENV: 'production', TRUST_PROXY: 'false', IRAN_IP_ALLOWLIST: '203.0.113.0/24' }),
    );
    expect(guard.canActivate(makeContext({ ip: '203.0.113.42', headers: {}, method: 'POST', url: '/contracts/1/sign' }))).toBe(true);
  });
});
