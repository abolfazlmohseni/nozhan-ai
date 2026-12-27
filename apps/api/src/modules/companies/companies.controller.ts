import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Put, Req, UseGuards } from '@nestjs/common';
import type { RequestWithId } from '../../common/http/request-id.middleware.js';
import { RequireIranIp } from '../../common/security/iran-ip.guard.js';
import { SessionGuard } from '../identity/session.guard.js';
import { AccessManagementService } from './access-management.service.js';
import { BillingProfileService } from './billing-profile.service.js';

@Controller('companies/:companyId/members')
@UseGuards(SessionGuard)
export class CompanyMembersController {
  constructor(private readonly access: AccessManagementService) {}
  @Get() list(@Param('companyId', ParseUUIDPipe) companyId: string, @Req() req: RequestWithId & { authUser: { id: string } }) { return this.access.listCompanyMembers(req.authUser.id, companyId); }
  @Put('access') grant(@Param('companyId', ParseUUIDPipe) companyId: string, @Body() body: unknown, @Req() req: RequestWithId & { authUser: { id: string } }) { return this.access.grantCompanyAccess(req.authUser.id, companyId, body); }
  @Delete(':userId') remove(@Param('companyId', ParseUUIDPipe) companyId: string, @Param('userId', ParseUUIDPipe) userId: string, @Req() req: RequestWithId & { authUser: { id: string } }) { return this.access.removeCompanyMember(req.authUser.id, companyId, userId); }
  @Delete(':userId/roles/:roleId') revoke(@Param('companyId', ParseUUIDPipe) companyId: string, @Param('userId', ParseUUIDPipe) userId: string, @Param('roleId', ParseUUIDPipe) roleId: string, @Req() req: RequestWithId & { authUser: { id: string } }) { return this.access.revokeCompanyAccess(req.authUser.id, companyId, userId, roleId); }
}

@Controller('companies/:companyId/billing-profile')
@UseGuards(SessionGuard)
export class CompanyBillingProfileController {
  constructor(private readonly billingProfile: BillingProfileService) {}

  @Get()
  get(@Param('companyId', ParseUUIDPipe) companyId: string, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.billingProfile.getCompanyBillingProfile(req.authUser.id, companyId);
  }

  @Put()
  @RequireIranIp()
  upsert(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.billingProfile.upsertCompanyBillingProfile(req.authUser.id, companyId, body, req.requestId);
  }
}

@Controller('admin/companies')
@UseGuards(SessionGuard)
export class AdminCompaniesController {
  constructor(
    private readonly access: AccessManagementService,
    private readonly billingProfile: BillingProfileService,
  ) {}

  @Post()
  create(@Body() body: unknown, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.access.createCompany(req.authUser.id, body);
  }

  @Patch(':companyId/billing-profile/kyc')
  reviewKyc(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.billingProfile.reviewCompanyKyc(req.authUser.id, companyId, body, req.requestId);
  }
}
