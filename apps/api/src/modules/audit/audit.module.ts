import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { AuthorizationModule } from '../authorization/authorization.module.js';
import { SmsModule } from '../sms/sms.module.js';
import { AuditHttpInterceptor } from './audit-http.interceptor.js';
import { AdminAuditController, CustomerPhoneChangeController } from './audit.controller.js';
import { AuditService } from './audit.service.js';

@Module({
  imports: [PrismaModule, IdentityModule, AuthorizationModule, SmsModule],
  controllers: [AdminAuditController, CustomerPhoneChangeController],
  providers: [
    AuditService,
    {
      provide: APP_INTERCEPTOR,
      useClass: AuditHttpInterceptor,
    },
  ],
  exports: [AuditService],
})
export class AuditModule {}
