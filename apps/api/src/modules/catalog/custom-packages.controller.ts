import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import type { RequestWithId } from '../../common/http/request-id.middleware.js';
import { SessionGuard } from '../identity/session.guard.js';
import { CustomPackagesService } from './custom-packages.service.js';

@Controller('public/services/:serviceId')
export class PublicCustomPackageBuilderController {
  constructor(private readonly customPackages: CustomPackagesService) {}

  @Get('builder')
  getBuilder(@Param('serviceId', ParseUUIDPipe) serviceId: string) {
    return this.customPackages.getPublicServiceBuilder(serviceId);
  }

  @Post('custom-package/estimate')
  @HttpCode(200)
  estimate(@Param('serviceId', ParseUUIDPipe) serviceId: string, @Body() body: unknown) {
    return this.customPackages.estimateCustomPackage(serviceId, body);
  }
}

@Controller('custom-packages')
@UseGuards(SessionGuard)
export class CustomerCustomPackagesController {
  constructor(private readonly customPackages: CustomPackagesService) {}

  @Post()
  create(@Body() body: unknown, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.customPackages.createCustomerPackage(req.authUser.id, body, req.requestId);
  }

  @Get('mine')
  listMine(@Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.customPackages.listCustomerPackages(req.authUser.id);
  }

  @Get(':packageId')
  getOne(
    @Param('packageId', ParseUUIDPipe) packageId: string,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.customPackages.getCustomerPackage(req.authUser.id, packageId);
  }
}

@Controller('admin/custom-packages')
@UseGuards(SessionGuard)
export class AdminCustomPackagesController {
  constructor(private readonly customPackages: CustomPackagesService) {}

  @Get()
  list(
    @Query() query: { status?: string; origin?: string; serviceId?: string },
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.customPackages.listAdminPackages(req.authUser.id, query);
  }

  @Post()
  provision(@Body() body: unknown, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.customPackages.adminProvisionCustomPackage(req.authUser.id, body, req.requestId);
  }

  @Patch(':packageId/configure')
  configure(
    @Param('packageId', ParseUUIDPipe) packageId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.customPackages.configureAdminPackage(req.authUser.id, packageId, body, req.requestId);
  }

  @Post(':packageId/finalize')
  @HttpCode(200)
  finalize(
    @Param('packageId', ParseUUIDPipe) packageId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.customPackages.finalizeAdminPackage(req.authUser.id, packageId, body, req.requestId);
  }
}
