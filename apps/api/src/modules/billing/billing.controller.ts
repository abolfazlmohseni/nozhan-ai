import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Put, Query, Req, Res, StreamableFile, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import type { RequestWithId } from '../../common/http/request-id.middleware.js';
import { RequireIranIp } from '../../common/security/iran-ip.guard.js';
import { SessionGuard } from '../identity/session.guard.js';
import { BillingService } from './billing.service.js';
import { BudgetProposalsService } from './budget-proposals.service.js';
import { ZibalGateway } from './gateways/zibal.gateway.js';
import { InvoicesService } from './invoices.service.js';
import { LedgerService } from './ledger.service.js';
import { PaymentMethodsService } from './payment-methods.service.js';
import { SubscriptionsService } from './subscriptions.service.js';

@Controller('admin/billing/plans/:planId/milestones')
@UseGuards(SessionGuard)
export class AdminPlanMilestonesController {
  constructor(private readonly billing: BillingService) {}
  @Get() list(@Param('planId', ParseUUIDPipe) planId: string, @Req() req: RequestWithId & { authUser: { id: string } }) { return this.billing.listAdminMilestones(req.authUser.id, planId); }
  @Put() replace(@Param('planId', ParseUUIDPipe) planId: string, @Body() body: unknown, @Req() req: RequestWithId & { authUser: { id: string } }) { return this.billing.replaceMilestones(req.authUser.id, planId, body); }
}

@Controller('public/billing/plans/:planId/milestones')
export class PublicPlanMilestonesController {
  constructor(private readonly billing: BillingService) {}
  @Get() list(@Param('planId', ParseUUIDPipe) planId: string) { return this.billing.listPublicMilestones(planId); }
}

@Controller('admin/billing/gateways')
@UseGuards(SessionGuard)
export class AdminPaymentGatewaySettingsController {
  constructor(private readonly zibal: ZibalGateway, private readonly billing: BillingService) {}
  @Get() list(@Req() req: RequestWithId & { authUser: { id: string } }) { return this.billing.getGatewaySettings(req.authUser.id, this.zibal); }
}

@Controller('contracts/:contractId/payments')
@UseGuards(SessionGuard)
export class CustomerContractPaymentsController {
  constructor(private readonly billing: BillingService) {}
  @Post(':milestoneCode/request')
  @RequireIranIp()
  request(@Param('contractId', ParseUUIDPipe) contractId: string, @Param('milestoneCode') milestoneCode: string, @Req() req: RequestWithId & { authUser: { id: string } }) { return this.billing.requestInstallmentPayment(req.authUser.id, contractId, milestoneCode); }
}

@Controller('billing/zibal')
export class ZibalCallbackController {
  constructor(private readonly billing: BillingService) {}
  @Get('callback') callback(@Query('trackId') trackId: string, @Query('success') success: string | undefined, @Query('orderId') orderId: string | undefined) {
    const numericTrackId = Number(trackId);
    return this.billing.handleZibalCallback(numericTrackId, success, orderId);
  }
}

@Controller('projects/:projectId/billing/installments')
@UseGuards(SessionGuard)
export class ProjectBillingController {
  constructor(private readonly billing: BillingService) {}
  @Get() list(@Param('projectId', ParseUUIDPipe) projectId: string, @Req() req: RequestWithId & { authUser: { id: string } }) { return this.billing.listProjectInstallments(req.authUser.id, projectId); }
}

@Controller('admin/billing/invoices')
@UseGuards(SessionGuard)
export class AdminInvoicesController {
  constructor(
    private readonly invoices: InvoicesService,
    private readonly ledger: LedgerService,
  ) {}

  @Post()
  create(@Body() body: unknown, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.invoices.createInvoice(req.authUser.id, body, req.requestId);
  }

  @Get()
  list(
    @Query() query: { companyId?: string; projectId?: string; status?: string; page?: string; limit?: string },
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.invoices.listAdminInvoices(req.authUser.id, query);
  }

  @Post(':invoiceId/issue')
  @HttpCode(200)
  issue(@Param('invoiceId', ParseUUIDPipe) invoiceId: string, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.invoices.issueInvoice(req.authUser.id, invoiceId, req.requestId);
  }

  @Post(':invoiceId/record-payment')
  @HttpCode(200)
  recordManualPayment(
    @Param('invoiceId', ParseUUIDPipe) invoiceId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.invoices.recordManualPayment(req.authUser.id, invoiceId, body, req.requestId);
  }

  @Post(':invoiceId/void')
  @HttpCode(200)
  voidInvoice(
    @Param('invoiceId', ParseUUIDPipe) invoiceId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.invoices.voidInvoice(req.authUser.id, invoiceId, body, req.requestId);
  }

  @Post(':invoiceId/refunds')
  @HttpCode(200)
  refundToWallet(
    @Param('invoiceId', ParseUUIDPipe) invoiceId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.ledger.refundInvoiceToWallet(req.authUser.id, invoiceId, body, req.requestId);
  }
}

@Controller('companies/:companyId/invoices')
@UseGuards(SessionGuard)
export class CompanyInvoicesController {
  constructor(private readonly invoices: InvoicesService) {}

  @Get()
  list(@Param('companyId', ParseUUIDPipe) companyId: string, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.invoices.listCompanyInvoices(req.authUser.id, companyId);
  }
}

@Controller('invoices')
@UseGuards(SessionGuard)
export class InvoicesController {
  constructor(private readonly invoices: InvoicesService) {}

  @Get(':invoiceId')
  get(@Param('invoiceId', ParseUUIDPipe) invoiceId: string, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.invoices.getInvoice(req.authUser.id, invoiceId);
  }

  @Get(':invoiceId/pdf')
  async downloadPdf(
    @Param('invoiceId', ParseUUIDPipe) invoiceId: string,
    @Req() req: RequestWithId & { authUser: { id: string } },
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const file = await this.invoices.downloadInvoicePdf(req.authUser.id, invoiceId);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(file.fileName)}"`);
    res.setHeader('Content-Length', String(file.contentLength));
    res.setHeader('X-Content-Hash', file.sha256);
    res.setHeader('Cache-Control', 'no-store');
    return new StreamableFile(file.stream);
  }
}

@Controller('companies/:companyId/wallet')
@UseGuards(SessionGuard)
export class CompanyWalletController {
  constructor(private readonly ledger: LedgerService) {}

  @Get()
  getWallet(@Param('companyId', ParseUUIDPipe) companyId: string, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.ledger.getCompanyWallet(req.authUser.id, companyId);
  }

  @Post('payments')
  @HttpCode(200)
  @RequireIranIp()
  payInvoice(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.ledger.payInvoiceFromWallet(req.authUser.id, companyId, body, req.requestId);
  }
}

@Controller('admin/billing/companies/:companyId/wallet')
@UseGuards(SessionGuard)
export class AdminWalletController {
  constructor(private readonly ledger: LedgerService) {}

  @Post('topups')
  topup(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.ledger.topupCompanyWallet(req.authUser.id, companyId, body, req.requestId);
  }
}

@Controller('admin/billing/projects/:projectId')
@UseGuards(SessionGuard)
export class AdminProjectFinanceController {
  constructor(private readonly ledger: LedgerService) {}

  @Post('expenses')
  recordExpense(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.ledger.recordProjectExpense(req.authUser.id, projectId, body, req.requestId);
  }

  @Get('profitability')
  getProfitability(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.ledger.getProjectProfitability(req.authUser.id, projectId);
  }
}

@Controller('admin/billing/subscriptions')
@UseGuards(SessionGuard)
export class AdminSubscriptionsController {
  constructor(private readonly subscriptions: SubscriptionsService) {}

  @Post()
  create(@Body() body: unknown, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.subscriptions.createSubscription(req.authUser.id, body, req.requestId);
  }

  @Post(':subscriptionId/renew')
  @HttpCode(200)
  renew(
    @Param('subscriptionId', ParseUUIDPipe) subscriptionId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.subscriptions.renewSubscription(req.authUser.id, subscriptionId, body, req.requestId);
  }

  @Post(':subscriptionId/suspend')
  @HttpCode(200)
  suspend(
    @Param('subscriptionId', ParseUUIDPipe) subscriptionId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.subscriptions.suspendSubscription(req.authUser.id, subscriptionId, body, req.requestId);
  }

  @Post(':subscriptionId/unsuspend')
  @HttpCode(200)
  unsuspend(
    @Param('subscriptionId', ParseUUIDPipe) subscriptionId: string,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.subscriptions.unsuspendSubscription(req.authUser.id, subscriptionId, req.requestId);
  }
}

@Controller('companies/:companyId/subscriptions')
@UseGuards(SessionGuard)
export class CompanySubscriptionsController {
  constructor(private readonly subscriptions: SubscriptionsService) {}

  @Get()
  list(@Param('companyId', ParseUUIDPipe) companyId: string, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.subscriptions.listCompanySubscriptions(req.authUser.id, companyId);
  }
}

@Controller('admin/billing/payment-methods')
@UseGuards(SessionGuard)
export class AdminPaymentMethodsController {
  constructor(private readonly paymentMethods: PaymentMethodsService) {}

  @Get()
  list(@Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.paymentMethods.listAdminPaymentMethods(req.authUser.id);
  }

  @Post()
  create(@Body() body: unknown, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.paymentMethods.createPaymentMethod(req.authUser.id, body, req.requestId);
  }

  @Patch(':methodId')
  update(
    @Param('methodId', ParseUUIDPipe) methodId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.paymentMethods.updatePaymentMethod(req.authUser.id, methodId, body, req.requestId);
  }

  @Delete(':methodId')
  remove(@Param('methodId', ParseUUIDPipe) methodId: string, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.paymentMethods.deletePaymentMethod(req.authUser.id, methodId, req.requestId);
  }
}

@Controller('admin/billing/offline-payments')
@UseGuards(SessionGuard)
export class AdminOfflinePaymentsController {
  constructor(private readonly paymentMethods: PaymentMethodsService) {}

  @Get()
  list(
    @Query() query: { status?: string; companyId?: string },
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.paymentMethods.listAdminOfflinePayments(req.authUser.id, query);
  }

  @Post(':requestId/review')
  @HttpCode(200)
  review(
    @Param('requestId', ParseUUIDPipe) requestIdParam: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.paymentMethods.reviewOfflinePayment(req.authUser.id, requestIdParam, body, req.requestId);
  }
}

@Controller('companies/:companyId/billing')
@UseGuards(SessionGuard)
export class CompanyPaymentMethodsController {
  constructor(private readonly paymentMethods: PaymentMethodsService) {}

  @Get('payment-methods')
  listAvailable(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Query('amount') amount: string | undefined,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.paymentMethods.listCompanyPaymentMethods(req.authUser.id, companyId, amount);
  }

  @Get('offline-payments')
  listOffline(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.paymentMethods.listCompanyOfflinePayments(req.authUser.id, companyId);
  }

  @Post('offline-payments')
  @RequireIranIp()
  submitOffline(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.paymentMethods.submitOfflinePayment(req.authUser.id, companyId, body, req.requestId);
  }
}

@Controller('admin/projects/:projectId/budget-proposals')
@UseGuards(SessionGuard)
export class AdminProjectBudgetProposalsController {
  constructor(private readonly proposals: BudgetProposalsService) {}

  @Get()
  list(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Query('status') status: string | undefined,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.proposals.listAdminProposals(req.authUser.id, projectId, status);
  }

  @Post()
  create(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.proposals.createProposal(req.authUser.id, projectId, body, req.requestId);
  }
}

@Controller('admin/budget-proposals')
@UseGuards(SessionGuard)
export class AdminBudgetProposalsController {
  constructor(private readonly proposals: BudgetProposalsService) {}

  @Post(':proposalId/mark-paid')
  @HttpCode(200)
  markPaid(
    @Param('proposalId', ParseUUIDPipe) proposalId: string,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.proposals.markProposalPaidAndInProgress(req.authUser.id, proposalId, req.requestId);
  }

  @Post(':proposalId/complete')
  @HttpCode(200)
  complete(
    @Param('proposalId', ParseUUIDPipe) proposalId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.proposals.completeProposalWithReport(req.authUser.id, proposalId, body, req.requestId);
  }
}

@Controller('projects/:projectId/budget-proposals')
@UseGuards(SessionGuard)
export class ProjectBudgetProposalsController {
  constructor(private readonly proposals: BudgetProposalsService) {}

  @Get()
  list(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.proposals.listCustomerProposals(req.authUser.id, projectId);
  }

  @Post(':proposalId/approve')
  @HttpCode(200)
  @RequireIranIp()
  approve(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('proposalId', ParseUUIDPipe) proposalId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.proposals.approveProposalByCustomer(req.authUser.id, projectId, proposalId, body, req.ip, req.requestId);
  }

  @Post(':proposalId/reject')
  @HttpCode(200)
  reject(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('proposalId', ParseUUIDPipe) proposalId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.proposals.rejectProposalByCustomer(req.authUser.id, projectId, proposalId, body, req.ip, req.requestId);
  }
}
