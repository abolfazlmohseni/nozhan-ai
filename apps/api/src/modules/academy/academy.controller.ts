import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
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
import { AcademyService } from './academy.service.js';

@Controller('admin/academy/capabilities')
@UseGuards(SessionGuard)
export class AdminAcademyCapabilitiesController {
  constructor(private readonly academy: AcademyService) {}

  @Get()
  list(
    @Query() query: { moduleGroup?: string; isCustom?: string; serviceId?: string; requiresTraining?: string },
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.academy.listCapabilities(req.authUser.id, query);
  }

  @Post()
  create(@Body() body: unknown, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.academy.createCapability(req.authUser.id, body, req.requestId);
  }

  @Patch(':capabilityId')
  update(
    @Param('capabilityId', ParseUUIDPipe) capabilityId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.academy.updateCapability(req.authUser.id, capabilityId, body, req.requestId);
  }
}

@Controller('admin/academy/plans/:planId/capabilities')
@UseGuards(SessionGuard)
export class AdminAcademyPlanCapabilitiesController {
  constructor(private readonly academy: AcademyService) {}

  @Get()
  list(@Param('planId', ParseUUIDPipe) planId: string, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.academy.listPlanCapabilities(req.authUser.id, planId);
  }

  @Put()
  replace(
    @Param('planId', ParseUUIDPipe) planId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.academy.replacePlanCapabilities(req.authUser.id, planId, body, req.requestId);
  }
}

@Controller('admin/academy/projects/:projectId/capabilities')
@UseGuards(SessionGuard)
export class AdminAcademyProjectCapabilitiesController {
  constructor(private readonly academy: AcademyService) {}

  @Get()
  list(@Param('projectId', ParseUUIDPipe) projectId: string, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.academy.listProjectCapabilities(req.authUser.id, projectId);
  }

  @Post()
  grant(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.academy.grantProjectCapabilities(req.authUser.id, projectId, body, req.requestId);
  }

  @Post('sync-plan')
  @HttpCode(200)
  syncFromPlan(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.academy.syncPlanCapabilitiesToProject(req.authUser.id, projectId, req.requestId);
  }
}

@Controller('admin/academy/tutorials')
@UseGuards(SessionGuard)
export class AdminAcademyTutorialsController {
  constructor(private readonly academy: AcademyService) {}

  @Get()
  list(@Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.academy.listAdminTutorials(req.authUser.id);
  }

  @Post()
  create(@Body() body: unknown, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.academy.createTutorial(req.authUser.id, body, req.requestId);
  }

  @Patch(':tutorialId')
  update(
    @Param('tutorialId', ParseUUIDPipe) tutorialId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.academy.updateTutorial(req.authUser.id, tutorialId, body, req.requestId);
  }
}

@Controller('admin/academy')
@UseGuards(SessionGuard)
export class AdminAcademyAlertsController {
  constructor(private readonly academy: AcademyService) {}

  @Get('missing-videos')
  missingVideos(@Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.academy.getMissingVideoAlerts(req.authUser.id);
  }
}

@Controller('projects/:projectId')
@UseGuards(SessionGuard)
export class ProjectAcceptanceController {
  constructor(private readonly academy: AcademyService) {}

  @Post('accept')
  @HttpCode(200)
  @RequireIranIp()
  accept(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.academy.submitProjectClientAcceptance(req.authUser.id, projectId, body, req.requestId);
  }
}

@Controller('projects/:projectId/academy')
@UseGuards(SessionGuard)
export class ProjectAcademyController {
  constructor(private readonly academy: AcademyService) {}

  @Get('access-status')
  accessStatus(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.academy.getProjectAcademyAccessStatus(req.authUser.id, projectId);
  }

  @Get('tutorials')
  listTutorials(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.academy.listProjectTutorials(req.authUser.id, projectId);
  }

  @Put('tutorials/:tutorialId/progress')
  recordProgress(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('tutorialId', ParseUUIDPipe) tutorialId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.academy.recordTutorialProgress(req.authUser.id, projectId, tutorialId, body);
  }

  @Get('tutorials/:tutorialId/video')
  async streamVideo(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('tutorialId', ParseUUIDPipe) tutorialId: string,
    @Req() req: RequestWithId & { authUser: { id: string } },
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const file = await this.academy.streamTutorialVideo(req.authUser.id, projectId, tutorialId);
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(file.fileName)}"`);
    res.setHeader('X-Content-Hash', file.sha256);
    res.setHeader('Cache-Control', 'no-store');
    return new StreamableFile(file.buffer);
  }
}
