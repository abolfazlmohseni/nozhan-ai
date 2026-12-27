import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { AuthorizationModule } from '../authorization/authorization.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import {
  AdminCustomPackagesController,
  CustomerCustomPackagesController,
  PublicCustomPackageBuilderController,
} from './custom-packages.controller.js';
import { CustomPackagesService } from './custom-packages.service.js';
import {
  AdminServicesController,
  PublicServicePlanPricingController,
  PublicServicesController,
} from './services.catalog.controller.js';
import { ServicesCatalogService } from './services.catalog.service.js';

@Module({
  imports: [PrismaModule, AuthorizationModule, IdentityModule],
  controllers: [
    PublicServicesController,
    PublicServicePlanPricingController,
    PublicCustomPackageBuilderController,
    CustomerCustomPackagesController,
    AdminServicesController,
    AdminCustomPackagesController,
  ],
  providers: [ServicesCatalogService, CustomPackagesService],
  exports: [ServicesCatalogService, CustomPackagesService],
})
export class CatalogModule {}
