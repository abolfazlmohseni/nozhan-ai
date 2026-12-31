import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { AuthorizationModule } from '../authorization/authorization.module.js';
import { StorageModule } from '../storage/storage.module.js';
import { BillingService } from './billing.service.js';
import {
  AdminInvoicesController,
  AdminOfflinePaymentsController,
  AdminPaymentGatewaySettingsController,
  AdminPaymentMethodsController,
  AdminPlanMilestonesController,
  AdminProjectFinanceController,
  AdminSubscriptionsController,
  AdminWalletController,
  CompanyInvoicesController,
  CompanyPaymentMethodsController,
  CompanySubscriptionsController,
  CompanyWalletController,
  CustomerContractPaymentsController,
  InvoicesController,
  ProjectBillingController,
  PublicPlanMilestonesController,
  ZibalCallbackController,
} from './billing.controller.js';
import { ZibalGateway } from './gateways/zibal.gateway.js';
import { InvoicePdfService } from './invoice-pdf.service.js';
import { InvoicesService } from './invoices.service.js';
import { LedgerService } from './ledger.service.js';
import { PaymentMethodsService } from './payment-methods.service.js';
import { SubscriptionsService } from './subscriptions.service.js';

@Module({
  imports: [PrismaModule, IdentityModule, AuthorizationModule, StorageModule],
  controllers: [
    AdminPaymentGatewaySettingsController,
    AdminPlanMilestonesController,
    PublicPlanMilestonesController,
    CustomerContractPaymentsController,
    ZibalCallbackController,
    ProjectBillingController,
    AdminInvoicesController,
    CompanyInvoicesController,
    InvoicesController,
    CompanyWalletController,
    AdminWalletController,
    AdminProjectFinanceController,
    AdminSubscriptionsController,
    CompanySubscriptionsController,
    AdminPaymentMethodsController,
    AdminOfflinePaymentsController,
    CompanyPaymentMethodsController,
  ],
  providers: [BillingService, InvoicesService, InvoicePdfService, LedgerService, SubscriptionsService, PaymentMethodsService, ZibalGateway],
  exports: [ZibalGateway, InvoicesService, InvoicePdfService, LedgerService, SubscriptionsService, PaymentMethodsService],
})
export class BillingModule {}
