import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { SessionGuard } from '../identity/session.guard.js';
import { ServicesCatalogService } from './services.catalog.service.js';

@Controller('public/services')
export class PublicServicesController {
  constructor(private readonly services: ServicesCatalogService) {}
  @Get() list() { return this.services.listPublic(); }
  @Get(':slug') get(@Param('slug') slug: string) { return this.services.getPublic(slug); }
}

@Controller('public/services/plans')
export class PublicServicePlanPricingController {
  constructor(private readonly services: ServicesCatalogService) {}
  @Get(':planId/price') getPrice(@Param('planId', ParseUUIDPipe) planId: string) { return this.services.getPublishedPlanPrice(planId); }
}

@Controller('admin/services')
@UseGuards(SessionGuard)
export class AdminServicesController {
  constructor(private readonly services: ServicesCatalogService) {}
  @Get() list(@Req() req: Request & { authUser: { id: string } }) { return this.services.listAdmin(req.authUser.id); }
  @Get(':serviceId') get(@Param('serviceId', ParseUUIDPipe) serviceId: string, @Req() req: Request & { authUser: { id: string } }) { return this.services.getAdmin(req.authUser.id, serviceId); }
  @Post() create(@Body() body: unknown, @Req() req: Request & { authUser: { id: string } }) { return this.services.create(req.authUser.id, body); }
  @Patch(':serviceId') update(@Param('serviceId', ParseUUIDPipe) serviceId: string, @Body() body: unknown, @Req() req: Request & { authUser: { id: string } }) { return this.services.update(req.authUser.id, serviceId, body); }
  @Delete(':serviceId') remove(@Param('serviceId', ParseUUIDPipe) serviceId: string, @Req() req: Request & { authUser: { id: string } }) { return this.services.remove(req.authUser.id, serviceId); }

  // Service Categories (optional grouping for plans)
  @Get(':serviceId/categories') listCategories(@Param('serviceId', ParseUUIDPipe) serviceId: string, @Req() req: Request & { authUser: { id: string } }) { return this.services.listCategories(req.authUser.id, serviceId); }
  @Post(':serviceId/categories') createCategory(@Param('serviceId', ParseUUIDPipe) serviceId: string, @Body() body: unknown, @Req() req: Request & { authUser: { id: string } }) { return this.services.createCategory(req.authUser.id, serviceId, body); }
  @Patch(':serviceId/categories/:categoryId') updateCategory(@Param('serviceId', ParseUUIDPipe) serviceId: string, @Param('categoryId', ParseUUIDPipe) categoryId: string, @Body() body: unknown, @Req() req: Request & { authUser: { id: string } }) { return this.services.updateCategory(req.authUser.id, serviceId, categoryId, body); }
  @Delete(':serviceId/categories/:categoryId') removeCategory(@Param('serviceId', ParseUUIDPipe) serviceId: string, @Param('categoryId', ParseUUIDPipe) categoryId: string, @Req() req: Request & { authUser: { id: string } }) { return this.services.removeCategory(req.authUser.id, serviceId, categoryId); }

  // Service Capabilities (priced feature catalog with requiresTraining flag)
  @Get(':serviceId/capabilities') listCapabilities(@Param('serviceId', ParseUUIDPipe) serviceId: string, @Req() req: Request & { authUser: { id: string } }) { return this.services.listServiceCapabilities(req.authUser.id, serviceId); }
  @Post(':serviceId/capabilities') createCapability(@Param('serviceId', ParseUUIDPipe) serviceId: string, @Body() body: unknown, @Req() req: Request & { authUser: { id: string } }) { return this.services.createServiceCapability(req.authUser.id, serviceId, body); }
  @Patch(':serviceId/capabilities/:capabilityId') updateCapability(@Param('serviceId', ParseUUIDPipe) serviceId: string, @Param('capabilityId', ParseUUIDPipe) capabilityId: string, @Body() body: unknown, @Req() req: Request & { authUser: { id: string } }) { return this.services.updateServiceCapability(req.authUser.id, serviceId, capabilityId, body); }
  @Delete(':serviceId/capabilities/:capabilityId') removeCapability(@Param('serviceId', ParseUUIDPipe) serviceId: string, @Param('capabilityId', ParseUUIDPipe) capabilityId: string, @Req() req: Request & { authUser: { id: string } }) { return this.services.removeServiceCapability(req.authUser.id, serviceId, capabilityId); }

  // Service Plans (with optional categoryId, capabilityIds, and payment milestones)
  @Post(':serviceId/plans') createPlan(@Param('serviceId', ParseUUIDPipe) serviceId: string, @Body() body: unknown, @Req() req: Request & { authUser: { id: string } }) { return this.services.createPlan(req.authUser.id, serviceId, body); }
  @Patch(':serviceId/plans/:planId') updatePlan(@Param('serviceId', ParseUUIDPipe) serviceId: string, @Param('planId', ParseUUIDPipe) planId: string, @Body() body: unknown, @Req() req: Request & { authUser: { id: string } }) { return this.services.updatePlan(req.authUser.id, serviceId, planId, body); }
  @Delete(':serviceId/plans/:planId') removePlan(@Param('serviceId', ParseUUIDPipe) serviceId: string, @Param('planId', ParseUUIDPipe) planId: string, @Req() req: Request & { authUser: { id: string } }) { return this.services.removePlan(req.authUser.id, serviceId, planId); }
}
