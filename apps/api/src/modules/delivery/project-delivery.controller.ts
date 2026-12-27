import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, Query, Req, UseGuards } from '@nestjs/common';
import type { RequestWithId } from '../../common/http/request-id.middleware.js';
import { ClientRequestStatus } from '../../generated/prisma/enums.js';
import { SessionGuard } from '../identity/session.guard.js';
import { DeliveryRequestsService } from './delivery-requests.service.js';
import { ProjectDeliveryService } from './project-delivery.service.js';

type AuthedRequest = RequestWithId & { authUser: { id: string } };

@Controller('projects/:projectId')
@UseGuards(SessionGuard)
export class ProjectDeliveryController {
  constructor(
    private readonly delivery: ProjectDeliveryService,
    private readonly requests: DeliveryRequestsService,
  ) {}

  @Get('delivery')
  getDelivery(@Param('projectId', ParseUUIDPipe) projectId: string, @Req() req: AuthedRequest) {
    return this.delivery.getProjectDelivery(req.authUser.id, projectId);
  }

  @Post('revisions')
  requestRevision(@Param('projectId', ParseUUIDPipe) projectId: string, @Body() body: unknown, @Req() req: AuthedRequest) {
    return this.delivery.requestRevision(req.authUser.id, projectId, body, req.requestId);
  }

  @Post('revisions/:revisionId/cancel')
  @HttpCode(200)
  cancelRevision(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('revisionId', ParseUUIDPipe) revisionId: string,
    @Req() req: AuthedRequest,
  ) {
    return this.delivery.cancelRevision(req.authUser.id, projectId, revisionId, req.requestId);
  }

  @Get('client-requests')
  listClientRequests(@Param('projectId', ParseUUIDPipe) projectId: string, @Req() req: AuthedRequest) {
    return this.requests.listClientRequests(req.authUser.id, projectId);
  }

  @Post('client-requests/:clientRequestId/respond')
  @HttpCode(200)
  respondClientRequest(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('clientRequestId', ParseUUIDPipe) clientRequestId: string,
    @Body() body: unknown,
    @Req() req: AuthedRequest,
  ) {
    return this.requests.respondToClientRequest(req.authUser.id, projectId, clientRequestId, body, req.requestId);
  }
}

@Controller('admin/delivery/settings')
@UseGuards(SessionGuard)
export class AdminDeliverySettingsController {
  constructor(private readonly requests: DeliveryRequestsService) {}

  @Get()
  get(@Req() req: AuthedRequest) {
    return this.requests.getDeliverySettings(req.authUser.id);
  }

  @Put()
  update(@Body() body: unknown, @Req() req: AuthedRequest) {
    return this.requests.updateDeliverySettings(req.authUser.id, body, req.requestId);
  }
}

@Controller('admin/projects/:projectId')
@UseGuards(SessionGuard)
export class AdminProjectDeliveryController {
  constructor(
    private readonly delivery: ProjectDeliveryService,
    private readonly requests: DeliveryRequestsService,
  ) {}

  @Post('delivery/start')
  @HttpCode(200)
  start(@Param('projectId', ParseUUIDPipe) projectId: string, @Body() body: unknown, @Req() req: AuthedRequest) {
    return this.delivery.startProjectWork(req.authUser.id, projectId, body, req.requestId);
  }

  @Get('delivery/staff-schedule')
  staffSchedule(@Param('projectId', ParseUUIDPipe) projectId: string, @Req() req: AuthedRequest) {
    return this.requests.getStaffDeliverySchedule(req.authUser.id, projectId);
  }

  @Post('delivery/submit-for-review')
  @HttpCode(200)
  submitForReview(@Param('projectId', ParseUUIDPipe) projectId: string, @Body() body: unknown, @Req() req: AuthedRequest) {
    return this.delivery.submitProjectForReview(req.authUser.id, projectId, body, req.requestId);
  }

  @Put('revisions/allowance')
  grantAllowance(@Param('projectId', ParseUUIDPipe) projectId: string, @Body() body: unknown, @Req() req: AuthedRequest) {
    return this.delivery.grantAdditionalRevisions(req.authUser.id, projectId, body, req.requestId);
  }

  @Post('client-requests')
  createClientRequest(@Param('projectId', ParseUUIDPipe) projectId: string, @Body() body: unknown, @Req() req: AuthedRequest) {
    return this.requests.createClientRequest(req.authUser.id, projectId, body, req.requestId);
  }

  @Post('client-requests/:clientRequestId/resolve')
  @HttpCode(200)
  resolveClientRequest(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('clientRequestId', ParseUUIDPipe) clientRequestId: string,
    @Body() body: unknown,
    @Req() req: AuthedRequest,
  ) {
    return this.requests.closeClientRequest(req.authUser.id, projectId, clientRequestId, ClientRequestStatus.RESOLVED, body, req.requestId);
  }

  @Post('client-requests/:clientRequestId/cancel')
  @HttpCode(200)
  cancelClientRequest(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('clientRequestId', ParseUUIDPipe) clientRequestId: string,
    @Body() body: unknown,
    @Req() req: AuthedRequest,
  ) {
    return this.requests.closeClientRequest(req.authUser.id, projectId, clientRequestId, ClientRequestStatus.CANCELLED, body, req.requestId);
  }

  @Post('client-requests/:clientRequestId/remind')
  @HttpCode(200)
  sendSmsReminder(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('clientRequestId', ParseUUIDPipe) clientRequestId: string,
    @Req() req: AuthedRequest,
  ) {
    return this.requests.sendClientRequestSmsReminder(req.authUser.id, projectId, clientRequestId, req.requestId);
  }
}

@Controller('admin/project-revisions')
@UseGuards(SessionGuard)
export class AdminProjectRevisionsController {
  constructor(private readonly delivery: ProjectDeliveryService) {}

  @Get()
  list(@Query() query: { status?: string; projectId?: string; companyId?: string }, @Req() req: AuthedRequest) {
    return this.delivery.listAdminRevisions(req.authUser.id, query);
  }

  @Post(':revisionId/quote')
  @HttpCode(200)
  quote(@Param('revisionId', ParseUUIDPipe) revisionId: string, @Body() body: unknown, @Req() req: AuthedRequest) {
    return this.delivery.quoteExtraRevision(req.authUser.id, revisionId, body, req.requestId);
  }

  @Post(':revisionId/start')
  @HttpCode(200)
  start(@Param('revisionId', ParseUUIDPipe) revisionId: string, @Req() req: AuthedRequest) {
    return this.delivery.startRevision(req.authUser.id, revisionId, req.requestId);
  }

  @Post(':revisionId/deliver')
  @HttpCode(200)
  deliver(@Param('revisionId', ParseUUIDPipe) revisionId: string, @Body() body: unknown, @Req() req: AuthedRequest) {
    return this.delivery.deliverRevision(req.authUser.id, revisionId, body, req.requestId);
  }

  @Post(':revisionId/reject')
  @HttpCode(200)
  reject(@Param('revisionId', ParseUUIDPipe) revisionId: string, @Body() body: unknown, @Req() req: AuthedRequest) {
    return this.delivery.rejectRevision(req.authUser.id, revisionId, body, req.requestId);
  }
}
