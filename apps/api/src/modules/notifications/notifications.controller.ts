import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Query, Req, UseGuards } from '@nestjs/common';
import type { RequestWithId } from '../../common/http/request-id.middleware.js';
import { SessionGuard } from '../identity/session.guard.js';
import { NotificationsService } from './notifications.service.js';

@Controller('notifications')
export class PublicPushConfigController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get('push/vapid-public-key')
  getVapidConfig() {
    return this.notifications.getPushPublicConfig();
  }
}

@Controller('notifications')
@UseGuards(SessionGuard)
export class UserNotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Post('push/subscribe')
  subscribe(@Body() body: unknown, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.notifications.subscribePush(req.authUser.id, body);
  }

  @Delete('push/unsubscribe')
  unsubscribe(@Body() body: unknown, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.notifications.unsubscribePush(req.authUser.id, body);
  }

  @Get('mine')
  listMine(
    @Query() query: { unreadOnly?: string; page?: string; limit?: string },
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.notifications.listMyNotifications(req.authUser.id, query);
  }

  @Post(':notificationId/read')
  @HttpCode(200)
  markRead(
    @Param('notificationId', ParseUUIDPipe) notificationId: string,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.notifications.markAsRead(req.authUser.id, notificationId);
  }

  @Post('read-all')
  @HttpCode(200)
  markAllRead(@Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.notifications.markAllAsRead(req.authUser.id);
  }
}

@Controller('admin/notifications')
@UseGuards(SessionGuard)
export class AdminNotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Post('send')
  send(@Body() body: unknown, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.notifications.adminSendNotification(req.authUser.id, body);
  }
}
