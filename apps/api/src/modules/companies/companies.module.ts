import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { AuthorizationModule } from '../authorization/authorization.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { AdminCompaniesController, CompanyBillingProfileController, CompanyMembersController } from './companies.controller.js';
import { AccessManagementService } from './access-management.service.js';
import { BillingProfileService } from './billing-profile.service.js';

@Module({
  imports: [PrismaModule, AuthorizationModule, IdentityModule],
  controllers: [CompanyMembersController, CompanyBillingProfileController, AdminCompaniesController],
  providers: [AccessManagementService, BillingProfileService],
  exports: [AccessManagementService, BillingProfileService],
})
export class CompaniesModule {}
