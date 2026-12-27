import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { AuthorizationModule } from '../authorization/authorization.module.js';
import { SmsModule } from '../sms/sms.module.js';
import { StorageModule } from '../storage/storage.module.js';
import { ContractTemplatesService } from './contracts.service.js';
import { ContractPdfService } from './contract-pdf.service.js';
import { ContractSettingsService } from './contract-settings.service.js';
import {
  AdminContractLocalesController,
  AdminContractParametersController,
  AdminContractsController,
  AdminContractSettingsController,
  AdminContractTemplatesController,
  CustomerContractsController,
  ProjectContractsController,
  PublicContractTaxPreviewController,
  PublicContractTemplateController,
} from './contracts.controller.js';

@Module({
  imports: [PrismaModule, IdentityModule, AuthorizationModule, SmsModule, StorageModule],
  controllers: [
    AdminContractTemplatesController,
    AdminContractsController,
    AdminContractSettingsController,
    AdminContractParametersController,
    AdminContractLocalesController,
    PublicContractTemplateController,
    PublicContractTaxPreviewController,
    CustomerContractsController,
    ProjectContractsController,
  ],
  providers: [ContractTemplatesService, ContractPdfService, ContractSettingsService],
  exports: [ContractPdfService, ContractSettingsService],
})
export class ContractsModule {}
