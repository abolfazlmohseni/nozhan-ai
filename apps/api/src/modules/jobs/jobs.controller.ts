import { Controller, Get, HttpCode, Param, Post, Req, UseGuards } from '@nestjs/common';
import type { RequestWithId } from '../../common/http/request-id.middleware.js';
import { SessionGuard } from '../identity/session.guard.js';
import { SchedulerService } from './scheduler.service.js';

@Controller('admin/jobs')
@UseGuards(SessionGuard)
export class AdminJobsController {
  constructor(private readonly scheduler: SchedulerService) {}

  @Get('status')
  status(@Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.scheduler.getStatus(req.authUser.id);
  }

  @Post(':jobKey/run')
  @HttpCode(200)
  run(
    @Param('jobKey') jobKey: string,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.scheduler.runManually(req.authUser.id, jobKey);
  }
}
