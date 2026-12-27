import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { AdminAccessController } from './admin-access.controller.js';
import { AdminAccessService } from './admin-access.service.js';
import { AuthorizationService } from './authorization.service.js';
import { AdminRolesController, CompanyRolesController } from './roles-management.controller.js';
import { RolesManagementService } from './roles-management.service.js';

@Module({
  imports: [PrismaModule, IdentityModule],
  controllers: [AdminAccessController, AdminRolesController, CompanyRolesController],
  providers: [AuthorizationService, AdminAccessService, RolesManagementService],
  exports: [AuthorizationService, RolesManagementService],
})
export class AuthorizationModule {}
