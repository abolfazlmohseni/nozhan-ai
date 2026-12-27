import { BadRequestException, HttpException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { ApiExceptionFilter } from './api-exception.filter.js';
import { RateLimitGuard } from './rate-limit.guard.js';
import { requestIdMiddleware } from './request-id.middleware.js';

describe('HTTP P0 pipeline primitives', () => {
  it('preserves a valid incoming X-Request-Id and rejects unsafe values', () => {
    const setHeader = vi.fn();
    const next = vi.fn();
    const req1 = { header: vi.fn().mockReturnValue('req_12345678') } as never;
    requestIdMiddleware(req1, { setHeader } as never, next);
    expect((req1 as { requestId?: string }).requestId).toBe('req_12345678');
    expect(setHeader).toHaveBeenCalledWith('X-Request-Id', 'req_12345678');

    const req2 = { header: vi.fn().mockReturnValue('<script>bad') } as never;
    requestIdMiddleware(req2, { setHeader } as never, next);
    expect((req2 as { requestId?: string }).requestId).toMatch(/^[0-9a-f-]{36}$/i);
  });

  it('normalizes HTTP exceptions and masks unexpected 500 errors with ErrorEnvelope', () => {
    const filter = new ApiExceptionFilter();
    const json = vi.fn();
    const status = vi.fn().mockReturnValue({ json });
    const host = {
      switchToHttp: () => ({
        getRequest: () => ({ requestId: 'req-abc-123' }),
        getResponse: () => ({ status }),
      }),
    };

    filter.catch(new BadRequestException('INVALID_QUOTE_PHONE'), host as never);
    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith({
      code: 'INVALID_QUOTE_PHONE',
      message: 'INVALID_QUOTE_PHONE',
      fieldErrors: [],
      requestId: 'req-abc-123',
    });

    filter.catch(new Error('secret database password leaked'), host as never);
    expect(status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenLastCalledWith({
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred.',
      fieldErrors: [],
      requestId: 'req-abc-123',
    });
  });

  it('enforces sliding-window rate limits per IP and sets Retry-After', () => {
    const reflector = {
      getAllAndOverride: vi.fn().mockReturnValue({ keyPrefix: 'quotes', limit: 2, windowMs: 60_000 }),
    };
    const guard = new RateLimitGuard(reflector as never);
    const setHeader = vi.fn();
    const context = {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({ ip: '203.0.113.10' }),
        getResponse: () => ({ setHeader }),
      }),
    };

    expect(guard.canActivate(context as never)).toBe(true);
    expect(guard.canActivate(context as never)).toBe(true);
    expect(() => guard.canActivate(context as never)).toThrow(HttpException);
    expect(setHeader).toHaveBeenCalledWith('Retry-After', expect.any(String));
  });
});
