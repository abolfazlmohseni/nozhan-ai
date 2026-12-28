import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';

import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { IranIpGuard } from './common/security/iran-ip.guard.js';

import { PrismaModule } from './prisma/prisma.module.js';
import { SmsModule } from './modules/sms/sms.module.js';
import { IdentityModule } from './modules/identity/identity.module.js';
import { PublicSiteModule } from './modules/public-site/public-site.module.js';
import { ContractsModule } from './modules/contracts/contracts.module.js';
import { BillingModule } from './modules/billing/billing.module.js';
import { CatalogModule } from './modules/catalog/catalog.module.js';
import { CrmModule } from './modules/crm/crm.module.js';
import { CompaniesModule } from './modules/companies/companies.module.js';
import { ProjectsModule } from './modules/projects/projects.module.js';
import { SitesModule } from './modules/sites/sites.module.js';
import { FormsModule } from './modules/forms/forms.module.js';
import { StorageModule } from './modules/storage/storage.module.js';
import { AcademyModule } from './modules/academy/academy.module.js';
import { ProjectDeliveryModule } from './modules/delivery/project-delivery.module.js';
import { AuditModule } from './modules/audit/audit.module.js';
import { NotificationsModule } from './modules/notifications/notifications.module.js';
import { WorkforceModule } from './modules/workforce/workforce.module.js';
import { JobsModule } from './modules/jobs/jobs.module.js';
import { SupportModule } from './modules/support/support.module.js';
import { CmsModule } from './modules/cms/cms.module.js';
import { CommentsModule } from './modules/comments/comments.module.js';
import { HealthModule } from './modules/health/health.module.js';

import { validateEnv } from './config/env.validation.js';

import appConfig from './config/app.config.js';
import authConfig from './config/auth.config.js';
import databaseConfig from './config/database.config.js';
import smsConfig from './config/sms.config.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      envFilePath: '.env',
      validate: validateEnv,
      load: [
        appConfig,
        authConfig,
        databaseConfig,
        smsConfig,
      ],
    }),

    PrismaModule,
    SmsModule,
    IdentityModule,
    PublicSiteModule,
    ContractsModule,
    BillingModule,
    CatalogModule,
    CrmModule,
    CompaniesModule,
    ProjectsModule,
    SitesModule,
    FormsModule,
    StorageModule,
    AcademyModule,
    ProjectDeliveryModule,
    AuditModule,
    NotificationsModule,
    WorkforceModule,
    JobsModule,
    SupportModule,
    CmsModule,
    CommentsModule,
    HealthModule,
  ],

  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: IranIpGuard,
    },
  ],
})
export class AppModule {}
