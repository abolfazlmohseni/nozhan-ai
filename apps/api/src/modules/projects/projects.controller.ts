import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post, Put, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { SessionGuard } from '../identity/session.guard.js';
import { AccessManagementService } from '../companies/access-management.service.js';

@Controller('companies/:companyId/projects')
@UseGuards(SessionGuard)
export class CompanyProjectsController {
  constructor(private readonly access: AccessManagementService) {}
  @Get() list(@Param('companyId', ParseUUIDPipe) companyId: string, @Req() req: Request & { authUser: { id: string } }) { return this.access.listProjects(req.authUser.id, companyId); }
  @Post() create(@Param('companyId', ParseUUIDPipe) companyId: string, @Body() body: unknown, @Req() req: Request & { authUser: { id: string } }) { return this.access.createProject(req.authUser.id, companyId, body); }
}

@Controller('projects/:projectId/members')
@UseGuards(SessionGuard)
export class ProjectMembersController {
  constructor(private readonly access: AccessManagementService) {}
  @Get() list(@Param('projectId', ParseUUIDPipe) projectId: string, @Req() req: Request & { authUser: { id: string } }) { return this.access.listProjectMembers(req.authUser.id, projectId); }
  @Put('access') grant(@Param('projectId', ParseUUIDPipe) projectId: string, @Body() body: unknown, @Req() req: Request & { authUser: { id: string } }) { return this.access.grantProjectAccess(req.authUser.id, projectId, body); }
  @Delete(':userId') remove(@Param('projectId', ParseUUIDPipe) projectId: string, @Param('userId', ParseUUIDPipe) userId: string, @Req() req: Request & { authUser: { id: string } }) { return this.access.removeProjectMember(req.authUser.id, projectId, userId); }
  @Delete(':userId/roles/:roleId') revoke(@Param('projectId', ParseUUIDPipe) projectId: string, @Param('userId', ParseUUIDPipe) userId: string, @Param('roleId', ParseUUIDPipe) roleId: string, @Req() req: Request & { authUser: { id: string } }) { return this.access.revokeProjectAccess(req.authUser.id, projectId, userId, roleId); }
}
