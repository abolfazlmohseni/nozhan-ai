import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { AuditSource, AuditStatus, ExpenseCategory, InvoiceStatus, LedgerDirection, LedgerSourceType } from '../../generated/prisma/enums.js';
import { toBigIntAmount, toJsonAmount } from '../../common/utils/money.util.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuthorizationService } from '../authorization/authorization.service.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EXPENSE_CATEGORIES = ['STAFF', 'HOSTING', 'TEMPLATE', 'LICENSE', 'COMMISSION', 'OTHER'] as const;

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new BadRequestException('INVALID_REQUEST_BODY');
  return value as Record<string, unknown>;
}

@Injectable()
export class LedgerService {
  constructor(
    private readonly db: PrismaService,
    private readonly authorization: AuthorizationService,
  ) {}

  async getCompanyWallet(actorId: string, companyId: string) {
    try {
      await this.authorization.requireCompanyPermission(actorId, companyId, 'company.billing.read');
    } catch {
      await this.authorization.requireSystemPermission(actorId, 'billing.manage');
    }

    const account = await this.db.walletAccount.findUnique({
      where: { companyId },
      select: { id: true, companyId: true, currency: true, createdAt: true },
    });
    if (!account) {
      return { companyId, accountId: null, currency: 'IRR', balance: 0, entries: [] };
    }

    const [creditAgg, debitAgg, entries] = await Promise.all([
      this.db.ledgerEntry.aggregate({ where: { accountId: account.id, direction: LedgerDirection.CREDIT }, _sum: { amount: true } }),
      this.db.ledgerEntry.aggregate({ where: { accountId: account.id, direction: LedgerDirection.DEBIT }, _sum: { amount: true } }),
      this.db.ledgerEntry.findMany({ where: { accountId: account.id }, orderBy: [{ bookedAt: 'desc' }, { id: 'desc' }], take: 50 }),
    ]);

    const balance = (creditAgg._sum.amount ?? 0n) - (debitAgg._sum.amount ?? 0n);
    return {
      companyId,
      accountId: account.id,
      currency: account.currency,
      balance: toJsonAmount(balance),
      entries: entries.map(entry => ({ ...entry, amount: toJsonAmount(entry.amount) })),
    };
  }

  async topupCompanyWallet(actorId: string, companyId: string, raw: unknown, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'billing.manage');
    const body = asRecord(raw);
    const amount = toBigIntAmount(body.amount as bigint | number | string | undefined);
    if (amount === null || amount <= 0n) throw new BadRequestException('INVALID_TOPUP_AMOUNT');
    const idempotencyKey = this.requireIdempotencyKey(body.idempotencyKey);
    const sourceId = typeof body.sourceId === 'string' && body.sourceId.trim() ? body.sourceId.trim().slice(0, 150) : idempotencyKey;
    const notes = typeof body.notes === 'string' && body.notes.trim() ? body.notes.trim().slice(0, 1000) : null;

    return this.db.$transaction(async tx => {
      const existing = await tx.ledgerEntry.findUnique({ where: { idempotencyKey } });
      if (existing) {
        return { entry: { ...existing, amount: toJsonAmount(existing.amount) }, idempotent: true };
      }

      const company = await tx.company.findFirst({ where: { id: companyId, isActive: true, deletedAt: null }, select: { id: true } });
      if (!company) throw new NotFoundException('COMPANY_NOT_FOUND');

      const account = await tx.walletAccount.upsert({
        where: { companyId },
        create: { companyId, currency: 'IRR' },
        update: {},
      });

      const entry = await tx.ledgerEntry.create({
        data: {
          accountId: account.id,
          companyId,
          direction: LedgerDirection.CREDIT,
          amount,
          currency: account.currency,
          sourceType: LedgerSourceType.WALLET_TOPUP,
          sourceId,
          idempotencyKey,
          notes,
          approvedById: actorId,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'wallet.topup.booked',
          resourceType: 'LedgerEntry',
          resourceId: entry.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { companyId, accountId: account.id, amount: toJsonAmount(amount), idempotencyKey, sourceId },
        },
      });

      await tx.outboxEvent.upsert({
        where: { dedupeKey: `wallet.topup:${entry.id}` },
        create: {
          aggregateType: 'WalletAccount',
          aggregateId: account.id,
          eventType: 'wallet.topup.booked',
          dedupeKey: `wallet.topup:${entry.id}`,
          payload: { companyId, accountId: account.id, entryId: entry.id, amount: toJsonAmount(amount), currency: account.currency },
        },
        update: {},
      });

      return { entry: { ...entry, amount: toJsonAmount(entry.amount) }, idempotent: false };
    });
  }

  async payInvoiceFromWallet(actorId: string, companyId: string, raw: unknown, requestId?: string) {
    try {
      await this.authorization.requireCompanyPermission(actorId, companyId, 'company.wallet.pay');
    } catch {
      await this.authorization.requireSystemPermission(actorId, 'billing.manage');
    }

    const body = asRecord(raw);
    if (typeof body.invoiceId !== 'string' || !UUID_RE.test(body.invoiceId)) {
      throw new BadRequestException('INVALID_INVOICE_ID');
    }
    const invoiceId = body.invoiceId;
    const amount = toBigIntAmount(body.amount as bigint | number | string | undefined);
    if (amount === null || amount <= 0n) throw new BadRequestException('INVALID_PAYMENT_AMOUNT');
    const idempotencyKey = this.requireIdempotencyKey(body.idempotencyKey);

    const now = new Date();
    return this.db.$transaction(async tx => {
      const existing = await tx.ledgerEntry.findUnique({ where: { idempotencyKey } });
      if (existing) {
        return { entryId: existing.id, invoiceId: existing.invoiceId, amount: toJsonAmount(existing.amount), idempotent: true };
      }

      const account = await tx.walletAccount.findUnique({ where: { companyId }, select: { id: true, currency: true } });
      if (!account) throw new ConflictException('INSUFFICIENT_WALLET_BALANCE');

      // Acquire row-level lock on wallet account to prevent concurrent double-spend.
      await tx.$queryRaw`SELECT "id" FROM "wallet_accounts" WHERE "id" = ${account.id}::uuid FOR UPDATE`;

      const [creditAgg, debitAgg] = await Promise.all([
        tx.ledgerEntry.aggregate({ where: { accountId: account.id, direction: LedgerDirection.CREDIT }, _sum: { amount: true } }),
        tx.ledgerEntry.aggregate({ where: { accountId: account.id, direction: LedgerDirection.DEBIT }, _sum: { amount: true } }),
      ]);
      const balance = (creditAgg._sum.amount ?? 0n) - (debitAgg._sum.amount ?? 0n);
      if (balance < amount) {
        throw new ConflictException('INSUFFICIENT_WALLET_BALANCE');
      }

      const invoice = await tx.invoice.findFirst({ where: { id: invoiceId, companyId } });
      if (!invoice) throw new NotFoundException('INVOICE_NOT_FOUND');
      if (invoice.status === InvoiceStatus.DRAFT || invoice.status === InvoiceStatus.VOID) {
        throw new ConflictException('INVOICE_NOT_PAYABLE');
      }
      if (invoice.status === InvoiceStatus.PAID) {
        throw new ConflictException('INVOICE_ALREADY_PAID');
      }
      const remaining = invoice.totalAmount - invoice.paidAmount;
      if (amount > remaining) {
        throw new BadRequestException('PAYMENT_EXCEEDS_INVOICE_BALANCE');
      }

      const entry = await tx.ledgerEntry.create({
        data: {
          accountId: account.id,
          companyId,
          direction: LedgerDirection.DEBIT,
          amount,
          currency: account.currency,
          sourceType: LedgerSourceType.INVOICE_PAYMENT,
          sourceId: invoice.id,
          idempotencyKey,
          invoiceId: invoice.id,
          projectId: invoice.projectId,
          approvedById: actorId,
        },
      });

      const nextPaid = invoice.paidAmount + amount;
      const nextStatus = nextPaid >= invoice.totalAmount ? InvoiceStatus.PAID : InvoiceStatus.PARTIAL;
      await tx.invoice.update({
        where: { id: invoice.id },
        data: {
          paidAmount: nextPaid,
          status: nextStatus,
          ...(nextStatus === InvoiceStatus.PAID ? { paidAt: now } : {}),
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'wallet.invoice_payment.booked',
          resourceType: 'Invoice',
          resourceId: invoice.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: {
            companyId,
            entryId: entry.id,
            amount: toJsonAmount(amount),
            invoiceStatus: nextStatus,
            balanceAfter: toJsonAmount(balance - amount),
          },
        },
      });

      await tx.outboxEvent.upsert({
        where: { dedupeKey: `wallet.invoice_payment:${entry.id}` },
        create: {
          aggregateType: 'Invoice',
          aggregateId: invoice.id,
          eventType: 'invoice.paid_from_wallet',
          dedupeKey: `wallet.invoice_payment:${entry.id}`,
          payload: {
            invoiceId: invoice.id,
            invoiceNo: invoice.invoiceNo,
            companyId,
            projectId: invoice.projectId,
            entryId: entry.id,
            amount: toJsonAmount(amount),
            invoiceStatus: nextStatus,
          },
        },
        update: {},
      });

      return {
        entryId: entry.id,
        invoiceId: invoice.id,
        amount: toJsonAmount(amount),
        invoiceStatus: nextStatus,
        walletBalanceAfter: toJsonAmount(balance - amount),
        idempotent: false,
      };
    });
  }

  async refundInvoiceToWallet(actorId: string, invoiceId: string, raw: unknown, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'billing.manage');
    const body = asRecord(raw);
    const amount = toBigIntAmount(body.amount as bigint | number | string | undefined);
    if (amount === null || amount <= 0n) throw new BadRequestException('INVALID_REFUND_AMOUNT');
    const idempotencyKey = this.requireIdempotencyKey(body.idempotencyKey);
    if (typeof body.reason !== 'string' || body.reason.trim().length < 3 || body.reason.length > 1000) {
      throw new BadRequestException('REFUND_REASON_REQUIRED');
    }
    const reason = body.reason.trim();

    return this.db.$transaction(async tx => {
      const existing = await tx.ledgerEntry.findUnique({ where: { idempotencyKey } });
      if (existing) {
        return { entryId: existing.id, invoiceId, amount: toJsonAmount(existing.amount), idempotent: true };
      }

      const invoice = await tx.invoice.findUnique({ where: { id: invoiceId } });
      if (!invoice) throw new NotFoundException('INVOICE_NOT_FOUND');
      if (amount > invoice.paidAmount) {
        throw new ConflictException('REFUND_EXCEEDS_PAID_AMOUNT');
      }

      const account = await tx.walletAccount.upsert({
        where: { companyId: invoice.companyId },
        create: { companyId: invoice.companyId, currency: invoice.currency },
        update: {},
      });

      const entry = await tx.ledgerEntry.create({
        data: {
          accountId: account.id,
          companyId: invoice.companyId,
          direction: LedgerDirection.CREDIT,
          amount,
          currency: invoice.currency,
          sourceType: LedgerSourceType.REFUND,
          sourceId: invoice.id,
          idempotencyKey,
          invoiceId: invoice.id,
          projectId: invoice.projectId,
          notes: reason,
          approvedById: actorId,
        },
      });

      const nextPaid = invoice.paidAmount - amount;
      const nextStatus = nextPaid === 0n ? InvoiceStatus.ISSUED : InvoiceStatus.PARTIAL;
      await tx.invoice.update({
        where: { id: invoice.id },
        data: { paidAmount: nextPaid, status: nextStatus, paidAt: null },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'billing.refund.booked',
          resourceType: 'Invoice',
          resourceId: invoice.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          oldValues: { paidAmount: toJsonAmount(invoice.paidAmount), status: invoice.status },
          newValues: { paidAmount: toJsonAmount(nextPaid), status: nextStatus, refundAmount: toJsonAmount(amount), reason, entryId: entry.id },
        },
      });

      await tx.outboxEvent.upsert({
        where: { dedupeKey: `billing.refund:${entry.id}` },
        create: {
          aggregateType: 'Invoice',
          aggregateId: invoice.id,
          eventType: 'billing.refund.booked',
          dedupeKey: `billing.refund:${entry.id}`,
          payload: { invoiceId: invoice.id, companyId: invoice.companyId, entryId: entry.id, amount: toJsonAmount(amount), reason },
        },
        update: {},
      });

      return { entryId: entry.id, invoiceId: invoice.id, amount: toJsonAmount(amount), invoiceStatus: nextStatus, idempotent: false };
    });
  }

  async recordProjectExpense(actorId: string, projectId: string, raw: unknown, requestId?: string) {
    await this.authorization.requireSystemPermission(actorId, 'billing.manage');
    const body = asRecord(raw);
    if (typeof body.category !== 'string' || !(EXPENSE_CATEGORIES as readonly string[]).includes(body.category)) {
      throw new BadRequestException('INVALID_EXPENSE_CATEGORY');
    }
    if (typeof body.title !== 'string' || !body.title.trim() || body.title.length > 200) {
      throw new BadRequestException('INVALID_EXPENSE_TITLE');
    }
    const amount = toBigIntAmount(body.amount as bigint | number | string | undefined);
    if (amount === null || amount <= 0n) throw new BadRequestException('INVALID_EXPENSE_AMOUNT');
    const receiptRef = typeof body.receiptRef === 'string' && body.receiptRef.trim() ? body.receiptRef.trim().slice(0, 500) : null;
    const notes = typeof body.notes === 'string' && body.notes.trim() ? body.notes.trim().slice(0, 1000) : null;

    const category = body.category as ExpenseCategory;
    const title = body.title.trim();

    return this.db.$transaction(async tx => {
      const project = await tx.project.findFirst({ where: { id: projectId, deletedAt: null }, select: { id: true, companyId: true } });
      if (!project) throw new NotFoundException('PROJECT_NOT_FOUND');

      const expense = await tx.projectExpense.create({
        data: {
          companyId: project.companyId,
          projectId: project.id,
          category,
          title,
          amount,
          currency: 'IRR',
          receiptRef,
          notes,
          approvedById: actorId,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'project.expense.recorded',
          resourceType: 'ProjectExpense',
          resourceId: expense.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { projectId: project.id, companyId: project.companyId, category, title, amount: toJsonAmount(amount) },
        },
      });

      return { ...expense, amount: toJsonAmount(expense.amount) };
    });
  }

  async getProjectProfitability(actorId: string, projectId: string) {
    await this.authorization.requireSystemPermission(actorId, 'billing.manage');
    const project = await this.db.project.findFirst({ where: { id: projectId, deletedAt: null }, select: { id: true, companyId: true, name: true, code: true } });
    if (!project) throw new NotFoundException('PROJECT_NOT_FOUND');

    const [invoices, contractPayments, expenses] = await Promise.all([
      this.db.invoice.findMany({
        where: { projectId, status: { notIn: [InvoiceStatus.DRAFT, InvoiceStatus.VOID] } },
        select: { totalAmount: true, paidAmount: true },
      }),
      this.db.customerContractPayment.findMany({
        where: { contract: { projectId }, status: 'PAID' },
        select: { amount: true },
      }),
      this.db.projectExpense.findMany({
        where: { projectId },
        select: { category: true, amount: true },
      }),
    ]);

    const invoicedRevenue = invoices.reduce((sum, inv) => sum + inv.totalAmount, 0n);
    const invoiceCashCollected = invoices.reduce((sum, inv) => sum + inv.paidAmount, 0n);
    const contractCashCollected = contractPayments.reduce((sum, pay) => sum + pay.amount, 0n);
    const totalCashCollected = invoiceCashCollected + contractCashCollected;
    const accountsReceivable = invoicedRevenue - invoiceCashCollected;

    const expensesByCategory: Record<string, bigint> = {};
    let totalExpenses = 0n;
    for (const exp of expenses) {
      totalExpenses += exp.amount;
      expensesByCategory[exp.category] = (expensesByCategory[exp.category] ?? 0n) + exp.amount;
    }

    const realizedProfit = totalCashCollected - totalExpenses;
    return {
      project,
      currency: 'IRR',
      cashFlow: {
        invoiceCashCollected: toJsonAmount(invoiceCashCollected),
        contractCashCollected: toJsonAmount(contractCashCollected),
        totalCashCollected: toJsonAmount(totalCashCollected),
      },
      receivables: {
        invoicedRevenue: toJsonAmount(invoicedRevenue),
        outstandingBalance: toJsonAmount(accountsReceivable),
      },
      expenses: {
        total: toJsonAmount(totalExpenses),
        byCategory: Object.fromEntries(
          Object.entries(expensesByCategory).map(([key, val]) => [key, toJsonAmount(val)]),
        ),
      },
      profitability: {
        realizedNetProfit: toJsonAmount(realizedProfit),
      },
    };
  }

  private requireIdempotencyKey(value: unknown): string {
    if (typeof value !== 'string' || value.trim().length < 4 || value.length > 200) {
      throw new BadRequestException('IDEMPOTENCY_KEY_REQUIRED');
    }
    return value.trim();
  }
}
