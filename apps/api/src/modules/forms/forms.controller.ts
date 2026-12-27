import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Put, Query, Req, UseGuards } from '@nestjs/common';
import type { RequestWithId } from '../../common/http/request-id.middleware.js';
import { SessionGuard } from '../identity/session.guard.js';
import { FormsService } from './forms.service.js';

@Controller('admin/forms')
@UseGuards(SessionGuard)
export class AdminFormsController {
  constructor(private readonly forms: FormsService) {}

  @Get()
  list(
    @Query() query: { code?: string; customerType?: string; industry?: string; isPublished?: string },
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.forms.listAdminForms(req.authUser.id, query);
  }

  @Post()
  create(@Body() body: unknown, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.forms.createAdminForm(req.authUser.id, body, req.requestId);
  }

  @Get(':formId')
  get(@Param('formId', ParseUUIDPipe) formId: string, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.forms.getAdminForm(req.authUser.id, formId);
  }

  @Patch(':formId')
  update(
    @Param('formId', ParseUUIDPipe) formId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.forms.updateAdminForm(req.authUser.id, formId, body, req.requestId);
  }

  @Post(':formId/publish')
  @HttpCode(200)
  publish(@Param('formId', ParseUUIDPipe) formId: string, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.forms.publishAdminForm(req.authUser.id, formId, req.requestId);
  }
}

@Controller('admin/form-submissions')
@UseGuards(SessionGuard)
export class AdminFormSubmissionsController {
  constructor(private readonly forms: FormsService) {}

  @Get()
  list(
    @Query() query: { status?: string; projectId?: string },
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.forms.listAdminSubmissions(req.authUser.id, query);
  }

  @Post(':submissionId/review')
  @HttpCode(200)
  review(
    @Param('submissionId', ParseUUIDPipe) submissionId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.forms.reviewAdminSubmission(req.authUser.id, submissionId, body, req.requestId);
  }
}

@Controller('projects/:projectId/forms')
@UseGuards(SessionGuard)
export class ProjectFormsController {
  constructor(private readonly forms: FormsService) {}

  @Get('applicable')
  applicable(@Param('projectId', ParseUUIDPipe) projectId: string, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.forms.listApplicableProjectForms(req.authUser.id, projectId);
  }

  @Get('submissions')
  submissions(@Param('projectId', ParseUUIDPipe) projectId: string, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.forms.listProjectSubmissions(req.authUser.id, projectId);
  }

  @Put(':formId/draft')
  saveDraft(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('formId', ParseUUIDPipe) formId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.forms.saveProjectFormDraft(req.authUser.id, projectId, formId, body, req.requestId);
  }

  @Post('submit')
  submit(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.forms.submitProjectForm(req.authUser.id, projectId, body, req.requestId);
  }
}
