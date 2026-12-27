import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { AuditModule } from '../audit/audit.module.js';
import { AuthorizationModule } from '../authorization/authorization.module.js';
import { ProjectDeliveryModule } from '../delivery/project-delivery.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { SmsAdminController } from '../sms/sms-admin.controller.js';
import { SmsModule } from '../sms/sms.module.js';
import { AdminJobsController } from './jobs.controller.js';
import { SchedulerService } from './scheduler.service.js';

@Module({
  imports: [PrismaModule, AuthorizationModule, IdentityModule, SmsModule, ProjectDeliveryModule, AuditModule],
  controllers: [AdminJobsController, SmsAdminController],
  providers: [SchedulerService],
  exports: [SchedulerService],
})
export class JobsModule {}
