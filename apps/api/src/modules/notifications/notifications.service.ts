import { BadRequestException, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Prisma } from '../../generated/prisma/client.js';
import { PushChannel } from '../../generated/prisma/enums.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuthorizationService } from '../authorization/authorization.service.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PUSH_CHANNELS = ['WEB_PUSH', 'FCM', 'APNS'] as const;

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new BadRequestException('INVALID_REQUEST_BODY');
  }
  return value as Record<string, unknown>;
}

export interface DispatchNotificationInput {
  userId: string;
  title: string;
  body: string;
  type: string;
  resourceType?: string | null;
  resourceId?: string | null;
  data?: Record<string, unknown>;
}

@Injectable()
export class NotificationsService {
  constructor(
    private readonly db: PrismaService,
    private readonly authorization: AuthorizationService,
    @Optional() private readonly config?: ConfigService,
  ) {}

  getPushPublicConfig() {
    const vapidPublicKey =
      this.config?.get<string>('VAPID_PUBLIC_KEY') ?? process.env.VAPID_PUBLIC_KEY ?? '';
    return {
      webPushEnabled: Boolean(vapidPublicKey.trim()),
      vapidPublicKey: vapidPublicKey.trim() || null,
      supportedChannels: PUSH_CHANNELS,
    };
  }

  async subscribePush(userId: string, raw: unknown) {
    const body = asRecord(raw);
    const channel = body.channel === undefined ? PushChannel.WEB_PUSH : body.channel;
    if (typeof channel !== 'string' || !(PUSH_CHANNELS as readonly string[]).includes(channel)) {
      throw new BadRequestException('INVALID_PUSH_CHANNEL');
    }
    if (typeof body.endpoint !== 'string' || body.endpoint.trim().length < 10 || body.endpoint.length > 2048) {
      throw new BadRequestException('INVALID_PUSH_ENDPOINT');
    }
    const endpoint = body.endpoint.trim();

    const keys = body.keys && typeof body.keys === 'object' && !Array.isArray(body.keys)
      ? (body.keys as Record<string, unknown>)
      : null;
    const p256dh =
      typeof body.p256dh === 'string'
        ? body.p256dh.trim().slice(0, 255)
        : typeof keys?.p256dh === 'string'
          ? keys.p256dh.trim().slice(0, 255)
          : null;
    const auth =
      typeof body.auth === 'string'
        ? body.auth.trim().slice(0, 255)
        : typeof keys?.auth === 'string'
          ? keys.auth.trim().slice(0, 255)
          : null;

    if (channel === PushChannel.WEB_PUSH && (!p256dh || !auth)) {
      throw new BadRequestException('WEB_PUSH_KEYS_REQUIRED');
    }

    const deviceLabel =
      typeof body.deviceLabel === 'string' && body.deviceLabel.trim()
        ? body.deviceLabel.trim().slice(0, 150)
        : null;

    const sub = await this.db.pushSubscription.upsert({
      where: { endpoint },
      create: {
        userId,
        channel: channel as PushChannel,
        endpoint,
        p256dh,
        auth,
        deviceLabel,
        isActive: true,
        lastUsedAt: new Date(),
      },
      update: {
        userId,
        channel: channel as PushChannel,
        p256dh,
        auth,
        deviceLabel,
        isActive: true,
        lastUsedAt: new Date(),
      },
      select: {
        id: true,
        channel: true,
        deviceLabel: true,
        isActive: true,
        createdAt: true,
      },
    });
    return sub;
  }

  async unsubscribePush(userId: string, raw: unknown) {
    const body = asRecord(raw);
    if (typeof body.endpoint !== 'string' || !body.endpoint.trim()) {
      throw new BadRequestException('INVALID_PUSH_ENDPOINT');
    }
    const result = await this.db.pushSubscription.updateMany({
      where: { userId, endpoint: body.endpoint.trim(), isActive: true },
      data: { isActive: false },
    });
    return { unsubscribed: result.count > 0 };
  }

  async listMyNotifications(userId: string, query: { unreadOnly?: string; page?: string; limit?: string }) {
    const page = query.page === undefined ? 1 : Number(query.page);
    const limit = query.limit === undefined ? 20 : Number(query.limit);
    if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
      throw new BadRequestException('INVALID_PAGINATION');
    }
    const where: Prisma.NotificationWhereInput = {
      userId,
      ...(query.unreadOnly === 'true' ? { isRead: false } : {}),
    };

    const [total, unreadCount, items] = await Promise.all([
      this.db.notification.count({ where }),
      this.db.notification.count({ where: { userId, isRead: false } }),
      this.db.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return {
      items,
      unreadCount,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    };
  }

  async markAsRead(userId: string, notificationId: string) {
    const now = new Date();
    const res = await this.db.notification.updateMany({
      where: { id: notificationId, userId, isRead: false },
      data: { isRead: true, readAt: now },
    });
    if (!res.count) {
      const exists = await this.db.notification.findFirst({ where: { id: notificationId, userId }, select: { id: true } });
      if (!exists) throw new NotFoundException('NOTIFICATION_NOT_FOUND');
    }
    return { id: notificationId, isRead: true };
  }

  async markAllAsRead(userId: string) {
    const res = await this.db.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });
    return { updatedCount: res.count };
  }

  async adminSendNotification(actorId: string, raw: unknown) {
    await this.authorization.requireSystemPermission(actorId, 'admin.roles.manage');
    const body = asRecord(raw);
    if (typeof body.userId !== 'string' || !UUID_RE.test(body.userId)) {
      throw new BadRequestException('INVALID_USER_ID');
    }
    if (typeof body.title !== 'string' || !body.title.trim() || body.title.length > 200) {
      throw new BadRequestException('INVALID_NOTIFICATION_TITLE');
    }
    if (typeof body.body !== 'string' || !body.body.trim()) {
      throw new BadRequestException('INVALID_NOTIFICATION_BODY');
    }
    return this.sendToUser({
      userId: body.userId,
      title: body.title.trim(),
      body: body.body.trim(),
      type: typeof body.type === 'string' && body.type.trim() ? body.type.trim().slice(0, 80) : 'ADMIN_ANNOUNCEMENT',
      data: body.data && typeof body.data === 'object' && !Array.isArray(body.data)
        ? (body.data as Record<string, unknown>)
        : {},
    });
  }

  /**
   * Creates an In-App notification and queues/dispatches to active PushSubscriptions
   * (non-blocking — never fails the parent business transaction if push endpoint is offline).
   */
  async sendToUser(input: DispatchNotificationInput) {
    const created = await this.db.notification.create({
      data: {
        userId: input.userId,
        title: input.title.slice(0, 200),
        body: input.body,
        type: input.type.slice(0, 80),
        resourceType: input.resourceType ?? null,
        resourceId: input.resourceId ?? null,
        data: (input.data ?? {}) as Prisma.InputJsonValue,
      },
    });

    // Check active push subscriptions & record dispatch outbox event asynchronously
    void this.dispatchPushAsync(created.id, input).catch(() => undefined);
    return created;
  }

  async sendToUsers(userIds: readonly string[], payload: Omit<DispatchNotificationInput, 'userId'>) {
    const unique = [...new Set(userIds.filter(Boolean))];
    await Promise.all(unique.map(userId => this.sendToUser({ ...payload, userId })));
  }

  private async dispatchPushAsync(notificationId: string, input: DispatchNotificationInput) {
    const subs = await this.db.pushSubscription.findMany({
      where: { userId: input.userId, isActive: true },
      select: { id: true, channel: true, endpoint: true },
    });
    if (subs.length === 0) return;

    const now = new Date();
    await this.db.$transaction([
      this.db.notification.update({
        where: { id: notificationId },
        data: { pushDispatchedAt: now },
      }),
      this.db.outboxEvent.upsert({
        where: { dedupeKey: `push.notification:${notificationId}` },
        create: {
          aggregateType: 'Notification',
          aggregateId: notificationId,
          eventType: 'push.notification.dispatched',
          dedupeKey: `push.notification:${notificationId}`,
          payload: {
            notificationId,
            userId: input.userId,
            title: input.title,
            body: input.body,
            type: input.type,
            subscriptionCount: subs.length,
            channels: [...new Set(subs.map(s => s.channel))],
          },
        },
        update: {},
      }),
    ]);
  }
}
