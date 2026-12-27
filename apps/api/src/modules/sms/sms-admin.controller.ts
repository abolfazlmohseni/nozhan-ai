import { BadRequestException, Body, Controller, Get, HttpCode, Post, Put, Query, Req, UseGuards } from '@nestjs/common';
import type { RequestWithId } from '../../common/http/request-id.middleware.js';
import { AuditSource, AuditStatus } from '../../generated/prisma/enums.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuthorizationService } from '../authorization/authorization.service.js';
import { SessionGuard } from '../identity/session.guard.js';
import { SmsEventsService } from './events/sms-events.service.js';
import { SmsLogsService } from './logs/sms-logs.service.js';
import { SmsPatternsService } from './patterns/sms-patterns.service.js';
import { SmsSendersService } from './senders/sms-senders.service.js';

@Controller('admin/sms')
@UseGuards(SessionGuard)
export class SmsAdminController {
  constructor(
    private readonly access: AuthorizationService,
    private readonly db: PrismaService,
    private readonly senders: SmsSendersService,
    private readonly patterns: SmsPatternsService,
    private readonly events: SmsEventsService,
    private readonly logs: SmsLogsService,
  ) {}

  @Get('senders')
  async listSenders(@Req() req: RequestWithId & { authUser: { id: string } }) {
    await this.access.requireSystemPermission(req.authUser.id, 'admin.roles.manage');
    return this.senders.list();
  }

  @Post('senders/sync')
  @HttpCode(200)
  async syncSenders(@Req() req: RequestWithId & { authUser: { id: string } }) {
    await this.access.requireSystemPermission(req.authUser.id, 'admin.roles.manage');
    return this.senders.sync();
  }

  @Get('patterns')
  async listPatterns(@Req() req: RequestWithId & { authUser: { id: string } }) {
    await this.access.requireSystemPermission(req.authUser.id, 'admin.roles.manage');
    return this.patterns.list();
  }

  @Post('patterns/sync')
  @HttpCode(200)
  async syncPatterns(@Req() req: RequestWithId & { authUser: { id: string } }) {
    await this.access.requireSystemPermission(req.authUser.id, 'admin.roles.manage');
    return this.patterns.sync();
  }

  @Get('events/registry')
  async listRegistry(@Req() req: RequestWithId & { authUser: { id: string } }) {
    await this.access.requireSystemPermission(req.authUser.id, 'admin.roles.manage');
    return this.events.registry();
  }

  @Get('events/bindings')
  async listBindings(@Req() req: RequestWithId & { authUser: { id: string } }) {
    await this.access.requireSystemPermission(req.authUser.id, 'admin.roles.manage');
    return this.events.list();
  }

  @Put('events/bindings')
  async saveBinding(@Body() body: unknown, @Req() req: RequestWithId & { authUser: { id: string } }) {
    await this.access.requireSystemPermission(req.authUser.id, 'admin.roles.manage');
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new BadRequestException('INVALID_REQUEST_BODY');
    }
    const rec = body as Record<string, unknown>;
    if (
      typeof rec.eventKey !== 'string' ||
      typeof rec.senderId !== 'string' ||
      typeof rec.patternId !== 'string' ||
      !rec.variableMapping ||
      typeof rec.variableMapping !== 'object' ||
      Array.isArray(rec.variableMapping)
    ) {
      throw new BadRequestException('INVALID_SMS_BINDING_PAYLOAD');
    }

    const saved = await this.events.save({
      eventKey: rec.eventKey,
      senderId: rec.senderId,
      patternId: rec.patternId,
      variableMapping: rec.variableMapping as Record<string, string>,
    });

    const activate = rec.isActive === true;
    const finalBinding = activate
      ? await this.db.smsEventBinding.update({
          where: { id: saved.id },
          data: { isActive: true },
          include: { sender: true, pattern: true },
        })
      : saved;

    await this.db.auditLog.create({
      data: {
        actorId: req.authUser.id,
        requestId: req.requestId ?? null,
        action: 'sms.event_binding.saved',
        resourceType: 'SmsEventBinding',
        resourceId: saved.id,
        source: AuditSource.API,
        status: AuditStatus.SUCCESS,
        newValues: { eventKey: rec.eventKey, senderId: rec.senderId, patternId: rec.patternId, isActive: activate },
      },
    });

    return finalBinding;
  }

  @Get('logs')
  async listLogs(
    @Query() query: { eventKey?: string; take?: string },
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    await this.access.requireSystemPermission(req.authUser.id, 'admin.roles.manage');
    const take = query.take === undefined ? 50 : Number(query.take);
    if (!Number.isInteger(take) || take < 1 || take > 100) {
      throw new BadRequestException('INVALID_TAKE');
    }
    return this.logs.list({ eventKey: query.eventKey, take });
  }
}
