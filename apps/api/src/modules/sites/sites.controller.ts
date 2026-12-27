import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Req, UseGuards } from '@nestjs/common';
import type { RequestWithId } from '../../common/http/request-id.middleware.js';
import { SessionGuard } from '../identity/session.guard.js';
import { SitesService } from './sites.service.js';

@Controller('companies/:companyId/sites')
@UseGuards(SessionGuard)
export class CompanySitesController {
  constructor(private readonly sites: SitesService) {}

  @Get()
  list(@Param('companyId', ParseUUIDPipe) companyId: string, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.sites.listCompanySites(req.authUser.id, companyId);
  }

  @Post()
  create(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.sites.createCompanySite(req.authUser.id, companyId, body, req.requestId);
  }
}

@Controller('projects/:projectId/site-links')
@UseGuards(SessionGuard)
export class ProjectSiteLinksController {
  constructor(private readonly sites: SitesService) {}

  @Get()
  list(@Param('projectId', ParseUUIDPipe) projectId: string, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.sites.listProjectSites(req.authUser.id, projectId);
  }

  @Post()
  link(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.sites.linkSiteToProject(req.authUser.id, projectId, body, req.requestId);
  }
}
