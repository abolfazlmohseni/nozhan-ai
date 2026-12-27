import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/identity.module.js';
import { AuthorizationModule } from '../authorization/authorization.module.js';
import { CatalogModule } from '../catalog/catalog.module.js';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { PageSettingsAdminController, PublicContentAdminController, PublicSiteController } from './public-site.controller.js';
import { PublicSiteService } from './public-site.service.js';

@Module({
  imports: [PrismaModule, IdentityModule, AuthorizationModule, CatalogModule],
  controllers: [PublicSiteController, PublicContentAdminController, PageSettingsAdminController],
  providers: [PublicSiteService],
})
export class PublicSiteModule {}
