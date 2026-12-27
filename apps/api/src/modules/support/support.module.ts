import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { AuthorizationModule } from '../authorization/authorization.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import {
  AdminSupportSettingsController,
  AdminTicketsController,
  CompanySupportAccessController,
  CompanyTicketsController,
  ProjectSupportQuotaController,
  SupportDepartmentsCustomerController,
  TicketsController,
} from './support.controller.js';
import { SupportService } from './support.service.js';

@Module({
  imports: [PrismaModule, AuthorizationModule, IdentityModule, NotificationsModule],
  controllers: [
    SupportDepartmentsCustomerController,
    AdminSupportSettingsController,
    ProjectSupportQuotaController,
    CompanyTicketsController,
    CompanySupportAccessController,
    TicketsController,
    AdminTicketsController,
  ],
  providers: [SupportService],
  exports: [SupportService],
})
export class SupportModule {}
