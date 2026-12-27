import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  OnModuleDestroy,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';

export interface RateLimitOptions {
  keyPrefix: string;
  limit: number;
  windowMs: number;
}

export const RATE_LIMIT_KEY = 'app:rate_limit';

export const RateLimit = (options: RateLimitOptions) => SetMetadata(RATE_LIMIT_KEY, options);

const MAX_RATE_LIMIT_BUCKETS = 10_000;
const BUCKET_RETENTION_MS = 10 * 60_000;

@Injectable()
export class RateLimitGuard implements CanActivate, OnModuleDestroy {
  private readonly buckets = new Map<string, number[]>();
  private lastCleanupAt = 0;
  private readonly sweepTimer: NodeJS.Timeout | null;

  constructor(private readonly reflector: Reflector) {
    if (process.env.NODE_ENV !== 'test') {
      this.sweepTimer = setInterval(() => {
        this.sweepExpired(Date.now(), true);
      }, 60_000);
      this.sweepTimer.unref();
    } else {
      this.sweepTimer = null;
    }
  }

  onModuleDestroy(): void {
    if (this.sweepTimer) {
      clearInterval(this.sweepTimer);
    }
    this.buckets.clear();
  }

  canActivate(context: ExecutionContext): boolean {
    const options = this.reflector.getAllAndOverride<RateLimitOptions | undefined>(RATE_LIMIT_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!options) return true;

    const http = context.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();

    const now = Date.now();
    this.sweepExpired(now, false);

    const ip = req.ip || 'unknown';
    const key = `${options.keyPrefix}:${ip}`;
    const cutoff = now - options.windowMs;
    const recent = (this.buckets.get(key) ?? []).filter(timestamp => timestamp > cutoff);

    if (recent.length >= options.limit) {
      const oldest = recent[0] ?? now;
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + options.windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSeconds));
      this.buckets.set(key, recent);
      throw new HttpException('RATE_LIMITED', HttpStatus.TOO_MANY_REQUESTS);
    }

    recent.push(now);
    // Refresh insertion order for FIFO/LRU eviction under max-buckets cap
    this.buckets.delete(key);
    this.buckets.set(key, recent);

    // Hard memory cap: evict oldest keys if unique IP flood exceeds MAX_RATE_LIMIT_BUCKETS
    if (this.buckets.size > MAX_RATE_LIMIT_BUCKETS) {
      const overflow = this.buckets.size - MAX_RATE_LIMIT_BUCKETS;
      let evicted = 0;
      for (const oldestKey of this.buckets.keys()) {
        this.buckets.delete(oldestKey);
        evicted++;
        if (evicted >= overflow) break;
      }
    }

    return true;
  }

  private sweepExpired(now: number, force: boolean): void {
    if (!force && now - this.lastCleanupAt < 60_000 && this.buckets.size < MAX_RATE_LIMIT_BUCKETS) return;
    this.lastCleanupAt = now;
    for (const [key, timestamps] of this.buckets.entries()) {
      const latest = timestamps[timestamps.length - 1];
      if (!latest || now - latest > BUCKET_RETENTION_MS) {
        this.buckets.delete(key);
      }
    }
  }
}
