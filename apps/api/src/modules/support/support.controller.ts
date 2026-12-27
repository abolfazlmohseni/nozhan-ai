import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Put, Query, Req, UseGuards } from '@nestjs/common';
import type { RequestWithId } from '../../common/http/request-id.middleware.js';
import { SessionGuard } from '../identity/session.guard.js';
import { SupportService } from './support.service.js';

@Controller('support')
@UseGuards(SessionGuard)
export class SupportDepartmentsCustomerController {
  constructor(private readonly support: SupportService) {}

  @Get('departments')
  listDepartments() {
    return this.support.listCustomerDepartments();
  }
}

@Controller('admin/support')
@UseGuards(SessionGuard)
export class AdminSupportSettingsController {
  constructor(private readonly support: SupportService) {}

  @Get('departments')
  list(@Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.support.listAdminDepartments(req.authUser.id);
  }

  @Post('departments')
  create(@Body() body: unknown, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.support.createDepartment(req.authUser.id, body, req.requestId);
  }

  @Patch('departments/:departmentId')
  update(
    @Param('departmentId', ParseUUIDPipe) departmentId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.support.updateDepartment(req.authUser.id, departmentId, body, req.requestId);
  }

  @Post('recharges/:rechargeId/credit')
  @HttpCode(200)
  creditRecharge(
    @Param('rechargeId', ParseUUIDPipe) rechargeId: string,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.support.creditTicketQuotaRecharge(req.authUser.id, rechargeId, req.requestId);
  }
}

@Controller('projects/:projectId/support')
@UseGuards(SessionGuard)
export class ProjectSupportQuotaController {
  constructor(private readonly support: SupportService) {}

  @Get('quota')
  getQuota(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.support.getProjectSupportQuota(req.authUser.id, projectId);
  }

  @Post('recharge')
  recharge(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.support.requestTicketQuotaRecharge(req.authUser.id, projectId, body, req.ip, req.requestId);
  }
}

@Controller('companies/:companyId/tickets')
@UseGuards(SessionGuard)
export class CompanyTicketsController {
  constructor(private readonly support: SupportService) {}

  @Post()
  create(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.support.createCustomerTicket(req.authUser.id, companyId, body, req.ip, req.requestId);
  }

  @Get()
  list(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.support.listCompanyTickets(req.authUser.id, companyId);
  }
}

@Controller('companies/:companyId')
@UseGuards(SessionGuard)
export class CompanySupportAccessController {
  constructor(private readonly support: SupportService) {}

  @Get('support/departments')
  listAllowedDepartments(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.support.listCompanyMemberVisibleDepartments(req.authUser.id, companyId);
  }

  @Get('members/:userId/ticket-departments')
  getMemberDepartments(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.support.getCompanyMemberDepartmentAccess(req.authUser.id, companyId, userId);
  }

  @Put('members/:userId/ticket-departments')
  setMemberDepartments(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.support.setCompanyMemberDepartmentAccess(req.authUser.id, companyId, userId, body, req.requestId);
  }
}

@Controller('tickets')
@UseGuards(SessionGuard)
export class TicketsController {
  constructor(private readonly support: SupportService) {}

  @Get(':ticketId')
  get(@Param('ticketId', ParseUUIDPipe) ticketId: string, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.support.getTicket(req.authUser.id, ticketId);
  }

  @Post(':ticketId/messages')
  reply(
    @Param('ticketId', ParseUUIDPipe) ticketId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.support.postMessage(req.authUser.id, ticketId, body, false, req.ip, req.requestId);
  }

  @Post(':ticketId/close')
  @HttpCode(200)
  close(@Param('ticketId', ParseUUIDPipe) ticketId: string, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.support.closeTicket(req.authUser.id, ticketId, req.ip, req.requestId);
  }
}

@Controller('admin/tickets')
@UseGuards(SessionGuard)
export class AdminTicketsController {
  constructor(private readonly support: SupportService) {}

  @Get()
  list(
    @Query()
    query: {
      status?: string;
      priority?: string;
      category?: string;
      departmentId?: string;
      assignedStaffId?: string;
      unclaimedOnly?: string;
    },
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.support.listAdminTickets(req.authUser.id, query);
  }

  @Post(':ticketId/claim')
  @HttpCode(200)
  claim(
    @Param('ticketId', ParseUUIDPipe) ticketId: string,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.support.claimTicket(req.authUser.id, ticketId, req.ip, req.requestId);
  }

  @Post(':ticketId/transfer')
  @HttpCode(200)
  transfer(
    @Param('ticketId', ParseUUIDPipe) ticketId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.support.transferTicket(req.authUser.id, ticketId, body, req.ip, req.requestId);
  }

  @Patch(':ticketId')
  update(
    @Param('ticketId', ParseUUIDPipe) ticketId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.support.updateAdminTicket(req.authUser.id, ticketId, body, req.ip, req.requestId);
  }

  @Post(':ticketId/messages')
  replyAsStaff(
    @Param('ticketId', ParseUUIDPipe) ticketId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.support.postMessage(req.authUser.id, ticketId, body, true, req.ip, req.requestId);
  }
}
