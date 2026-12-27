import {
  BadRequestException,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ClientRequestStatus, SubscriptionStatus } from '../../generated/prisma/enums.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { AuthorizationService } from '../authorization/authorization.service.js';
import { DeliveryRequestsService } from '../delivery/delivery-requests.service.js';

export type ScheduledJobKey = 'client-reminders' | 'subscription-overdue' | 'audit-archive';

export interface JobRuntimeState {
  key: ScheduledJobKey;
  intervalMs: number;
  running: boolean;
  lastRunAt: string | null;
  lastDurationMs: number | null;
  lastResult: unknown;
  lastError: string | null;
}

@Injectable()
export class SchedulerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SchedulerService.name);
  private readonly timers: NodeJS.Timeout[] = [];
  private readonly enabled: boolean;

  private readonly states = new Map<ScheduledJobKey, JobRuntimeState>([
    ['client-reminders', { key: 'client-reminders', intervalMs: 15 * 60 * 1000, running: false, lastRunAt: null, lastDurationMs: null, lastResult: null, lastError: null }],
    ['subscription-overdue', { key: 'subscription-overdue', intervalMs: 60 * 60 * 1000, running: false, lastRunAt: null, lastDurationMs: null, lastResult: null, lastError: null }],
    ['audit-archive', { key: 'audit-archive', intervalMs: 24 * 60 * 60 * 1000, running: false, lastRunAt: null, lastDurationMs: null, lastResult: null, lastError: null }],
  ]);

  constructor(
    private readonly db: PrismaService,
    private readonly access: AuthorizationService,
    @Optional() private readonly deliveryRequests?: DeliveryRequestsService,
    @Optional() private readonly audit?: AuditService,
    @Optional() private readonly config?: ConfigService,
  ) {
    const nodeEnv = this.config?.get<string>('NODE_ENV') ?? process.env.NODE_ENV ?? 'development';
    const rawEnabled = this.config?.get<string>('SCHEDULER_ENABLED') ?? process.env.SCHEDULER_ENABLED ?? (nodeEnv === 'test' ? 'false' : 'true');
    this.enabled = rawEnabled === 'true';
  }

  onModuleInit() {
    if (!this.enabled) return;
    for (const [key, state] of this.states.entries()) {
      const timer = setInterval(() => {
        void this.executeJob(key);
      }, state.intervalMs);
      timer.unref();
      this.timers.push(timer);
    }
  }

  onModuleDestroy() {
    for (const timer of this.timers) {
      clearInterval(timer);
    }
    this.timers.length = 0;
  }

  async getStatus(actorId: string) {
    await this.access.requireSystemPermission(actorId, 'admin.roles.manage');
    return {
      schedulerEnabled: this.enabled,
      jobs: [...this.states.values()],
    };
  }

  async runManually(actorId: string, jobKey: string) {
    await this.access.requireSystemPermission(actorId, 'admin.roles.manage');
    if (!this.states.has(jobKey as ScheduledJobKey)) {
      throw new BadRequestException('UNKNOWN_JOB_KEY');
    }
    return this.executeJob(jobKey as ScheduledJobKey, actorId);
  }

  async executeJob(key: ScheduledJobKey, actorId?: string) {
    const state = this.states.get(key)!;
    if (state.running) {
      return { key, skipped: true, reason: 'ALREADY_RUNNING' };
    }
    state.running = true;
    const started = Date.now();
    try {
      let result: unknown;
      if (key === 'client-reminders') {
        result = await this.runClientReminders(actorId);
      } else if (key === 'subscription-overdue') {
        result = await this.runSubscriptionOverdueSweep();
      } else {
        result = await this.runAuditArchive(actorId);
      }
      state.lastRunAt = new Date().toISOString();
      state.lastDurationMs = Date.now() - started;
      state.lastResult = result;
      state.lastError = null;
      return { key, ok: true, durationMs: state.lastDurationMs, result };
    } catch (error) {
      state.lastRunAt = new Date().toISOString();
      state.lastDurationMs = Date.now() - started;
      state.lastError = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Scheduled job ${key} failed: ${state.lastError}`);
      return { key, ok: false, error: state.lastError };
    } finally {
      state.running = false;
    }
  }

  private async runClientReminders(actorId?: string) {
    if (!this.deliveryRequests) return { skipped: true, reason: 'DELIVERY_UNAVAILABLE' };
    const systemActorId = actorId ?? (await this.resolveSystemActorId());
    if (!systemActorId) return { skipped: true, reason: 'NO_SYSTEM_ACTOR' };

    const now = new Date();
    const dueRequests = await this.db.projectClientRequest.findMany({
      where: {
        status: ClientRequestStatus.OPEN,
        smsReminderEnabled: true,
        nextSmsReminderAt: { lte: now },
      },
      select: { id: true, projectId: true, smsSentCount: true, smsMaxReminders: true },
      take: 50,
    });

    let sent = 0;
    let failed = 0;
    for (const req of dueRequests) {
      if (req.smsSentCount >= req.smsMaxReminders) continue;
      try {
        await this.deliveryRequests.sendClientRequestSmsReminder(systemActorId, req.projectId, req.id);
        sent++;
      } catch {
        failed++;
      }
    }
    return { checked: dueRequests.length, sent, failed };
  }

  private async runSubscriptionOverdueSweep() {
    const now = new Date();
    const expiredActive = await this.db.serviceSubscription.findMany({
      where: {
        status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.GRACE] },
        currentPeriodEnd: { lt: now },
        autoSuspendExempt: false,
      },
      select: { id: true, status: true, currentPeriodEnd: true, graceDays: true },
    });

    let movedToGrace = 0;
    let suspended = 0;

    for (const sub of expiredActive) {
      const graceEnd = new Date(sub.currentPeriodEnd.getTime() + sub.graceDays * 86_400_000);
      if (now >= graceEnd) {
        await this.db.serviceSubscription.update({
          where: { id: sub.id },
          data: { status: SubscriptionStatus.SUSPENDED, suspendedAt: now },
        });
        suspended++;
      } else if (sub.status === SubscriptionStatus.ACTIVE) {
        await this.db.serviceSubscription.update({
          where: { id: sub.id },
          data: { status: SubscriptionStatus.GRACE },
        });
        movedToGrace++;
      }
    }

    return { checked: expiredActive.length, movedToGrace, suspended };
  }

  private async runAuditArchive(actorId?: string) {
    if (!this.audit) return { skipped: true, reason: 'AUDIT_UNAVAILABLE' };
    const systemActorId = actorId ?? (await this.resolveSystemActorId());
    if (!systemActorId) return { skipped: true, reason: 'NO_SYSTEM_ACTOR' };
    return this.audit.archiveAndPruneOldLogs(systemActorId, { dryRun: false });
  }

  private async resolveSystemActorId(): Promise<string | null> {
    const staff = await this.db.staffMember.findFirst({
      where: { isActive: true, deletedAt: null },
      select: { userId: true },
    });
    return staff?.userId ?? null;
  }
}
