import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { AuthorizationModule } from '../authorization/authorization.module.js';
import { StorageModule } from '../storage/storage.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { BillingService } from './billing.service.js';
import { BudgetProposalsService } from './budget-proposals.service.js';
import {
  AdminBudgetProposalsController,
  AdminInvoicesController,
  AdminOfflinePaymentsController,
  AdminPaymentGatewaySettingsController,
  AdminPaymentMethodsController,
  AdminPlanMilestonesController,
  AdminProjectBudgetProposalsController,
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
  ProjectBudgetProposalsController,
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
  imports: [PrismaModule, IdentityModule, AuthorizationModule, StorageModule, NotificationsModule],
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
    AdminProjectBudgetProposalsController,
    AdminBudgetProposalsController,
    ProjectBudgetProposalsController,
  ],
  providers: [BillingService, BudgetProposalsService, InvoicesService, InvoicePdfService, LedgerService, SubscriptionsService, PaymentMethodsService, ZibalGateway],
  exports: [ZibalGateway, BudgetProposalsService, InvoicesService, InvoicePdfService, LedgerService, SubscriptionsService, PaymentMethodsService],
})
export class BillingModule {}
