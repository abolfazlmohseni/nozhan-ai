import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { AuthorizationModule } from '../authorization/authorization.module.js';
import { StorageModule } from '../storage/storage.module.js';
import { AcademyService } from './academy.service.js';
import {
  AdminAcademyAlertsController,
  AdminAcademyCapabilitiesController,
  AdminAcademyPlanCapabilitiesController,
  AdminAcademyProjectCapabilitiesController,
  AdminAcademyTutorialsController,
  ProjectAcademyController,
  ProjectAcceptanceController,
} from './academy.controller.js';

@Module({
  imports: [PrismaModule, IdentityModule, AuthorizationModule, StorageModule],
  controllers: [
    AdminAcademyCapabilitiesController,
    AdminAcademyPlanCapabilitiesController,
    AdminAcademyProjectCapabilitiesController,
    AdminAcademyTutorialsController,
    AdminAcademyAlertsController,
    ProjectAcceptanceController,
    ProjectAcademyController,
  ],
  providers: [AcademyService],
  exports: [AcademyService],
})
export class AcademyModule {}
