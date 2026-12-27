import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Req,
  Res,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import type { RequestWithId } from '../../common/http/request-id.middleware.js';
import { RequireIranIp } from '../../common/security/iran-ip.guard.js';
import { SessionGuard } from '../identity/session.guard.js';
import { AuditService } from './audit.service.js';

type AuthedRequest = RequestWithId & { authUser: { id: string }; authSessionId?: string };

@Controller('admin/audit')
@UseGuards(SessionGuard)
export class AdminAuditController {
  constructor(private readonly audit: AuditService) {}

  @Get('logs')
  listLogs(
    @Query()
    query: {
      actorId?: string;
      action?: string;
      resourceType?: string;
      resourceId?: string;
      ipAddress?: string;
      status?: string;
      source?: string;
      requestId?: string;
      from?: string;
      to?: string;
      q?: string;
      page?: string;
      limit?: string;
    },
    @Req() req: AuthedRequest,
  ) {
    return this.audit.listAuditLogs(req.authUser.id, query);
  }

  @Get('stats')
  stats(@Req() req: AuthedRequest) {
    return this.audit.getAuditStats(req.authUser.id);
  }

  @Get('retention-policy')
  getPolicy(@Req() req: AuthedRequest) {
    return this.audit.getRetentionPolicy(req.authUser.id);
  }

  @Put('retention-policy')
  updatePolicy(@Body() body: unknown, @Req() req: AuthedRequest) {
    return this.audit.updateRetentionPolicy(req.authUser.id, body, req.requestId);
  }

  @Get('archives')
  listArchives(@Req() req: AuthedRequest) {
    return this.audit.listArchives(req.authUser.id);
  }

  @Get('archives/:archiveId/download')
  async downloadArchive(
    @Param('archiveId', ParseUUIDPipe) archiveId: string,
    @Req() req: AuthedRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const file = await this.audit.downloadArchive(req.authUser.id, archiveId);
    res.setHeader('Content-Type', 'application/gzip');
    res.setHeader('Content-Disposition', `attachment; filename="${file.fileName}"`);
    res.setHeader('X-Content-Hash', file.sha256);
    res.setHeader('Cache-Control', 'no-store');
    return new StreamableFile(file.buffer);
  }

  @Post('maintenance/archive-and-prune')
  @HttpCode(200)
  archiveAndPrune(@Body() body: unknown, @Req() req: AuthedRequest) {
    return this.audit.archiveAndPruneOldLogs(req.authUser.id, body, req.requestId);
  }

  @Get('phone-change-requests')
  listPhoneRequests(@Query() query: { status?: string }, @Req() req: AuthedRequest) {
    return this.audit.listAdminPhoneChangeRequests(req.authUser.id, query);
  }

  @Post('phone-change-requests/:requestId/review')
  @HttpCode(200)
  @RequireIranIp()
  reviewPhoneRequest(
    @Param('requestId', ParseUUIDPipe) phoneRequestId: string,
    @Body() body: unknown,
    @Req() req: AuthedRequest,
  ) {
    return this.audit.reviewPhoneChangeRequest(req.authUser.id, phoneRequestId, body, req.requestId);
  }
}

@Controller('auth/phone-change')
@UseGuards(SessionGuard)
export class CustomerPhoneChangeController {
  constructor(private readonly audit: AuditService) {}

  @Get('status')
  status(@Req() req: AuthedRequest) {
    return this.audit.getMyPhoneChangeStatus(req.authUser.id);
  }

  @Post('requests')
  @RequireIranIp()
  request(@Body() body: unknown, @Req() req: AuthedRequest) {
    return this.audit.requestPhoneChange(req.authUser.id, body, req.ip, req.get('user-agent'), req.requestId);
  }

  @Post('challenge')
  @HttpCode(202)
  @RequireIranIp()
  challenge(@Body() body: unknown, @Req() req: AuthedRequest) {
    return this.audit.requestPhoneChangeOtp(req.authUser.id, body, req.ip, req.get('user-agent'), req.requestId);
  }

  @Post('confirm')
  @HttpCode(200)
  @RequireIranIp()
  confirm(@Body() body: unknown, @Req() req: AuthedRequest) {
    return this.audit.confirmPhoneChange(req.authUser.id, req.authSessionId, body, req.ip, req.get('user-agent'), req.requestId);
  }
}
