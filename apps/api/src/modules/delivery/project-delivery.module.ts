import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { AuthorizationModule } from '../authorization/authorization.module.js';
import { SmsModule } from '../sms/sms.module.js';
import { DeliveryRequestsService } from './delivery-requests.service.js';
import { ProjectDeliveryService } from './project-delivery.service.js';
import {
  AdminDeliverySettingsController,
  AdminProjectDeliveryController,
  AdminProjectRevisionsController,
  ProjectDeliveryController,
} from './project-delivery.controller.js';

@Module({
  imports: [PrismaModule, IdentityModule, AuthorizationModule, SmsModule],
  controllers: [
    ProjectDeliveryController,
    AdminDeliverySettingsController,
    AdminProjectDeliveryController,
    AdminProjectRevisionsController,
  ],
  providers: [ProjectDeliveryService, DeliveryRequestsService],
  exports: [ProjectDeliveryService, DeliveryRequestsService],
})
export class ProjectDeliveryModule {}
