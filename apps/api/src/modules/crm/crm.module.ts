import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { AuthorizationModule } from '../authorization/authorization.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { CatalogModule } from '../catalog/catalog.module.js';
import { AdminQuoteRequestsController, PublicCrmController } from './crm.controller.js';
import { CrmService } from './crm.service.js';

@Module({ imports: [PrismaModule, AuthorizationModule, IdentityModule, CatalogModule], controllers: [AdminQuoteRequestsController, PublicCrmController], providers: [CrmService] })
export class CrmModule {}
