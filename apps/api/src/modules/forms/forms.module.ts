import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { AuthorizationModule } from '../authorization/authorization.module.js';
import { AdminFormsController, AdminFormSubmissionsController, ProjectFormsController } from './forms.controller.js';
import { FormsService } from './forms.service.js';

@Module({
  imports: [PrismaModule, IdentityModule, AuthorizationModule],
  controllers: [AdminFormsController, AdminFormSubmissionsController, ProjectFormsController],
  providers: [FormsService],
  exports: [FormsService],
})
export class FormsModule {}
