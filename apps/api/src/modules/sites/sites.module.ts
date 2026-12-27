import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { AuthorizationModule } from '../authorization/authorization.module.js';
import { CompanySitesController, ProjectSiteLinksController } from './sites.controller.js';
import { SitesService } from './sites.service.js';

@Module({
  imports: [PrismaModule, IdentityModule, AuthorizationModule],
  controllers: [CompanySitesController, ProjectSiteLinksController],
  providers: [SitesService],
  exports: [SitesService],
})
export class SitesModule {}
