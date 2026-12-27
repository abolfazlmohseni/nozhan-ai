import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { AuthorizationModule } from '../authorization/authorization.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { AdminCmsController, PublicCmsController } from './cms.controller.js';
import { CmsService } from './cms.service.js';

@Module({
  imports: [PrismaModule, AuthorizationModule, IdentityModule],
  controllers: [PublicCmsController, AdminCmsController],
  providers: [CmsService],
  exports: [CmsService],
})
export class CmsModule {}
