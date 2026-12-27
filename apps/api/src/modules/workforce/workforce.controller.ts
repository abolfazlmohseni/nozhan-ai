import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Put, Req, UseGuards } from '@nestjs/common';
import type { RequestWithId } from '../../common/http/request-id.middleware.js';
import { SessionGuard } from '../identity/session.guard.js';
import { WorkforceService } from './workforce.service.js';

@Controller('admin/staff')
@UseGuards(SessionGuard)
export class AdminStaffDirectoryController {
  constructor(private readonly workforce: WorkforceService) {}

  @Get()
  list(@Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.workforce.listStaffDirectory(req.authUser.id);
  }

  @Post()
  create(@Body() body: unknown, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.workforce.createStaffMember(req.authUser.id, body, req.requestId);
  }

  @Patch(':staffMemberId')
  updateSpecialty(
    @Param('staffMemberId', ParseUUIDPipe) staffMemberId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.workforce.updateStaffSpecialty(req.authUser.id, staffMemberId, body);
  }
}

@Controller('admin/companies/:companyId/staff')
@UseGuards(SessionGuard)
export class AdminCompanyStaffController {
  constructor(private readonly workforce: WorkforceService) {}

  @Get()
  list(@Param('companyId', ParseUUIDPipe) companyId: string, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.workforce.listCompanyStaff(req.authUser.id, companyId);
  }

  @Put()
  assign(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.workforce.assignStaffToCompany(req.authUser.id, companyId, body, req.requestId);
  }

  @Delete(':staffMemberId')
  remove(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('staffMemberId', ParseUUIDPipe) staffMemberId: string,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.workforce.removeStaffFromCompany(req.authUser.id, companyId, staffMemberId, req.requestId);
  }
}

@Controller('admin/projects/:projectId')
@UseGuards(SessionGuard)
export class AdminProjectWorkforceController {
  constructor(private readonly workforce: WorkforceService) {}

  @Get('staff')
  listStaff(@Param('projectId', ParseUUIDPipe) projectId: string, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.workforce.listProjectStaff(req.authUser.id, projectId);
  }

  @Put('staff')
  assignStaff(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.workforce.assignStaffToProject(req.authUser.id, projectId, body, req.requestId);
  }

  @Get('tasks')
  listTasks(@Param('projectId', ParseUUIDPipe) projectId: string, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.workforce.listProjectTasksForManager(req.authUser.id, projectId);
  }

  @Post('tasks')
  createTask(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.workforce.createProjectTask(req.authUser.id, projectId, body, req.requestId);
  }
}

@Controller('admin/tasks')
@UseGuards(SessionGuard)
export class AdminTaskReviewController {
  constructor(private readonly workforce: WorkforceService) {}

  @Post(':taskId/review')
  @HttpCode(200)
  review(
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.workforce.reviewTaskByManager(req.authUser.id, taskId, body, req.requestId);
  }
}

@Controller('staff')
@UseGuards(SessionGuard)
export class StaffWorkspaceController {
  constructor(private readonly workforce: WorkforceService) {}

  @Get('companies/:companyId/workspace')
  getCompanyWorkspace(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.workforce.getStaffCompanyWorkspace(req.authUser.id, companyId);
  }

  @Get('projects/:projectId/workspace')
  getWorkspace(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.workforce.getStaffProjectWorkspace(req.authUser.id, projectId);
  }

  @Get('tasks/mine')
  listMyTasks(@Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.workforce.listMyStaffTasks(req.authUser.id);
  }

  @Post('tasks/:taskId/start')
  @HttpCode(200)
  startTask(
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.workforce.startStaffTask(req.authUser.id, taskId, req.requestId);
  }

  @Post('tasks/:taskId/submit')
  @HttpCode(200)
  submitTask(
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.workforce.submitStaffTaskReport(req.authUser.id, taskId, body, req.requestId);
  }
}

@Controller('projects/:projectId/client-tasks')
@UseGuards(SessionGuard)
export class ClientTasksController {
  constructor(private readonly workforce: WorkforceService) {}

  @Get()
  list(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.workforce.listClientVisibleTasks(req.authUser.id, projectId);
  }

  @Post(':taskId/approve')
  @HttpCode(200)
  approve(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.workforce.approveClientTask(req.authUser.id, projectId, taskId, body, req.requestId);
  }

  @Post(':taskId/request-revision')
  @HttpCode(200)
  requestRevision(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.workforce.requestClientTaskRevision(req.authUser.id, projectId, taskId, body, req.requestId);
  }
}
