import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Req, UseGuards } from '@nestjs/common';
import type { RequestWithId } from '../../common/http/request-id.middleware.js';
import { SessionGuard } from '../identity/session.guard.js';
import { RolesManagementService } from './roles-management.service.js';

@Controller('admin/roles')
@UseGuards(SessionGuard)
export class AdminRolesController {
  constructor(private readonly roles: RolesManagementService) {}

  @Get()
  list(@Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.roles.listAdminRoles(req.authUser.id);
  }

  @Post()
  create(@Body() body: unknown, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.roles.createAdminRole(req.authUser.id, body, req.requestId);
  }

  @Patch(':roleId')
  update(
    @Param('roleId', ParseUUIDPipe) roleId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.roles.updateAdminRole(req.authUser.id, roleId, body, req.requestId);
  }

  @Delete(':roleId')
  remove(@Param('roleId', ParseUUIDPipe) roleId: string, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.roles.deleteAdminRole(req.authUser.id, roleId, req.requestId);
  }

  @Post(':roleId/assign')
  assign(
    @Param('roleId', ParseUUIDPipe) roleId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.roles.assignAdminRoleToStaff(req.authUser.id, roleId, body, req.requestId);
  }

  @Delete(':roleId/assign/:staffMemberId')
  revoke(
    @Param('roleId', ParseUUIDPipe) roleId: string,
    @Param('staffMemberId', ParseUUIDPipe) staffMemberId: string,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.roles.revokeAdminRoleFromStaff(req.authUser.id, roleId, staffMemberId, req.requestId);
  }
}

@Controller('companies/:companyId/roles')
@UseGuards(SessionGuard)
export class CompanyRolesController {
  constructor(private readonly roles: RolesManagementService) {}

  @Get()
  list(@Param('companyId', ParseUUIDPipe) companyId: string, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.roles.listCompanyRoles(req.authUser.id, companyId);
  }

  @Post()
  create(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.roles.createCompanyRole(req.authUser.id, companyId, body, req.requestId);
  }

  @Patch(':roleId')
  update(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('roleId', ParseUUIDPipe) roleId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.roles.updateCompanyRole(req.authUser.id, companyId, roleId, body, req.requestId);
  }

  @Delete(':roleId')
  remove(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('roleId', ParseUUIDPipe) roleId: string,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.roles.deleteCompanyRole(req.authUser.id, companyId, roleId, req.requestId);
  }

  @Post(':roleId/assign')
  assign(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('roleId', ParseUUIDPipe) roleId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.roles.assignCompanyRoleToMember(req.authUser.id, companyId, roleId, body, req.requestId);
  }
}
