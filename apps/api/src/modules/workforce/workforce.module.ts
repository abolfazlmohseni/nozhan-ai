import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { AuthorizationModule } from '../authorization/authorization.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import {
  AdminCompanyStaffController,
  AdminProjectWorkforceController,
  AdminStaffDirectoryController,
  AdminTaskReviewController,
  ClientTasksController,
  StaffWorkspaceController,
} from './workforce.controller.js';
import { WorkforceService } from './workforce.service.js';

@Module({
  imports: [PrismaModule, AuthorizationModule, IdentityModule, NotificationsModule],
  controllers: [
    AdminStaffDirectoryController,
    AdminCompanyStaffController,
    AdminProjectWorkforceController,
    AdminTaskReviewController,
    StaffWorkspaceController,
    ClientTasksController,
  ],
  providers: [WorkforceService],
  exports: [WorkforceService],
})
export class WorkforceModule {}
