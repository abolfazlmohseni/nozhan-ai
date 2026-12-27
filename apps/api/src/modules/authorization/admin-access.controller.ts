import { Body, Controller, Get, Param, ParseUUIDPipe, Put, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { SessionGuard } from '../identity/session.guard.js';
import { AdminAccessService } from './admin-access.service.js';

@Controller('admin/access/staff')
@UseGuards(SessionGuard)
export class AdminAccessController {
  constructor(private readonly access: AdminAccessService) {}
  @Get(':userId') get(@Param('userId', ParseUUIDPipe) userId: string, @Req() req: Request & { authUser: { id: string } }) { return this.access.getStaffAccess(req.authUser.id, userId); }
  @Put(':userId') set(@Param('userId', ParseUUIDPipe) userId: string, @Body() body: unknown, @Req() req: Request & { authUser: { id: string } }) { return this.access.setStaffAccess(req.authUser.id, userId, body); }
}
