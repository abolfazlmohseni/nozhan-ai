import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { AuditSource, AuditStatus } from '../../generated/prisma/enums.js';
import { toBigIntAmount, toJsonAmount, toSafeRialNumber } from '../../common/utils/money.util.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuthorizationService } from '../authorization/authorization.service.js';
import { ZibalGateway } from './gateways/zibal.gateway.js';

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new BadRequestException('INVALID_REQUEST_BODY');
  return value as Record<string, unknown>;
}

@Injectable()
export class BillingService {
  constructor(private readonly db: PrismaService, private readonly access: AuthorizationService, private readonly zibal: ZibalGateway) {}

  async getGatewaySettings(actorId: string, zibal: ZibalGateway) {
    await this.access.requireSystemPermission(actorId, 'billing.manage');
    return [zibal.getPublicSettings()];
  }

  async listPublicMilestones(planId: string) {
    const plan = await this.db.servicePlan.findFirst({ where: { id: planId, isPublished: true, deletedAt: null }, select: { id: true } });
    if (!plan) throw new NotFoundException('SERVICE_PLAN_NOT_FOUND');
    return this.db.servicePlanPaymentMilestone.findMany({ where: { servicePlanId: planId, isActive: true, deletedAt: null }, orderBy: { sortOrder: 'asc' } });
  }

  async listAdminMilestones(actorId: string, planId: string) {
    await this.access.requireSystemPermission(actorId, 'billing.manage');
    await this.ensurePlan(planId);
    return this.db.servicePlanPaymentMilestone.findMany({ where: { servicePlanId: planId, deletedAt: null }, orderBy: { sortOrder: 'asc' } });
  }

  async replaceMilestones(actorId: string, planId: string, body: unknown) {
    await this.access.requireSystemPermission(actorId, 'billing.manage');
    await this.ensurePlan(planId);
    if (!Array.isArray(body) || body.length < 1 || body.length > 20) throw new BadRequestException('INVALID_PAYMENT_MILESTONES');
    const milestones = body.map((value, index) => {
      const item = record(value);
      if (typeof item.code !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.code)) throw new BadRequestException('INVALID_PAYMENT_MILESTONE_CODE');
      if (typeof item.title !== 'string' || !item.title.trim() || item.title.length > 150) throw new BadRequestException('INVALID_PAYMENT_MILESTONE_TITLE');
      if (!Number.isSafeInteger(item.percentage) || (item.percentage as number) < 1 || (item.percentage as number) > 100) throw new BadRequestException('INVALID_PAYMENT_MILESTONE_PERCENTAGE');
      if (item.description !== undefined && item.description !== null && (typeof item.description !== 'string' || item.description.length > 1000)) throw new BadRequestException('INVALID_PAYMENT_MILESTONE_DESCRIPTION');
      const sortOrder = item.sortOrder === undefined ? index : item.sortOrder;
      if (!Number.isSafeInteger(sortOrder) || (sortOrder as number) < 0 || (sortOrder as number) > 100_000) throw new BadRequestException('INVALID_PAYMENT_MILESTONE_SORT_ORDER');
      return { code: item.code, title: item.title.trim(), description: item.description as string | null | undefined, percentage: item.percentage as number, sortOrder: sortOrder as number };
    });
    if (new Set(milestones.map(item => item.code)).size !== milestones.length || milestones.reduce((sum, item) => sum + item.percentage, 0) !== 100) throw new BadRequestException('PAYMENT_MILESTONE_PERCENTAGES_MUST_TOTAL_100');
    return this.db.$transaction(async tx => {
      await tx.servicePlanPaymentMilestone.updateMany({ where: { servicePlanId: planId, deletedAt: null }, data: { isActive: false, deletedAt: new Date() } });
      for (const milestone of milestones) await tx.servicePlanPaymentMilestone.upsert({
        where: { servicePlanId_code: { servicePlanId: planId, code: milestone.code } },
        create: { servicePlanId: planId, ...milestone },
        update: { ...milestone, isActive: true, deletedAt: null },
      });
      return tx.servicePlanPaymentMilestone.findMany({ where: { servicePlanId: planId, isActive: true, deletedAt: null }, orderBy: { sortOrder: 'asc' } });
    });
  }

  async requestInstallmentPayment(actorId: string, contractId: string, milestoneCode: string) {
    const contract = await this.db.customerContract.findFirst({ where: { id: contractId, customerUserId: actorId }, select: { id: true, status: true, customerPhone: true, currency: true, paymentSchedule: true } });
    if (!contract) throw new NotFoundException('CUSTOMER_CONTRACT_NOT_FOUND');
    if (contract.status !== 'SIGNED') throw new ConflictException('CONTRACT_MUST_BE_SIGNED');
    if (!Array.isArray(contract.paymentSchedule)) throw new ConflictException('CONTRACT_PAYMENT_SCHEDULE_INVALID');
    const installment = contract.paymentSchedule.find(value => value && typeof value === 'object' && !Array.isArray(value) && (value as Record<string, unknown>).code === milestoneCode) as Record<string, unknown> | undefined;
    const installmentAmount = installment && (typeof installment.amount === 'number' || typeof installment.amount === 'string') ? toBigIntAmount(installment.amount) : null;
    if (!installment || typeof installment.title !== 'string' || installmentAmount === null || installmentAmount < 1000n) throw new NotFoundException('CONTRACT_INSTALLMENT_NOT_FOUND');
    const payment = await this.db.customerContractPayment.upsert({ where: { contractId_milestoneCode: { contractId, milestoneCode } }, create: { contractId, milestoneCode, title: installment.title, amount: installmentAmount, currency: contract.currency }, update: {} });
    if (payment.status === 'PAID') throw new ConflictException('INSTALLMENT_ALREADY_PAID');
    if (payment.status === 'PENDING' && payment.trackId !== null) return { paymentId: payment.id, trackId: Number(payment.trackId), paymentUrl: `https://gateway.zibal.ir/start/${payment.trackId}` };
    const claimed = await this.db.customerContractPayment.updateMany({ where: { id: payment.id, OR: [{ status: 'PENDING', trackId: null }, { status: 'FAILED' }] }, data: { status: 'REQUESTING', trackId: null } });
    if (!claimed.count) throw new ConflictException('PAYMENT_REQUEST_IN_PROGRESS');
    try {
      const amountRial = toSafeRialNumber(payment.amount);
      const request = await this.zibal.requestPayment({ amountRial, orderId: payment.id, description: `${contractId}:${payment.title}`, mobile: contract.customerPhone });
      const saved = await this.db.customerContractPayment.update({ where: { id: payment.id }, data: { status: 'PENDING', trackId: BigInt(request.trackId) } });
      return { paymentId: saved.id, trackId: request.trackId, paymentUrl: request.paymentUrl };
    } catch (error) {
      await this.db.customerContractPayment.update({ where: { id: payment.id }, data: { status: 'FAILED' } });
      throw error;
    }
  }

  async handleZibalCallback(trackId: number, success: string | undefined, orderId: string | undefined) {
    if (!Number.isSafeInteger(trackId) || trackId <= 0) throw new BadRequestException('INVALID_ZIBAL_CALLBACK');
    const payment = await this.db.customerContractPayment.findUnique({ where: { trackId: BigInt(trackId) }, include: { contract: { select: { id: true, totalAmount: true, currency: true, projectId: true } } } });
    if (!payment || !orderId || orderId !== payment.id) throw new NotFoundException('PAYMENT_NOT_FOUND');
    if (payment.status === 'PAID') return { paymentId: payment.id, status: 'PAID' };
    if (success !== '1') {
      await this.db.customerContractPayment.updateMany({ where: { id: payment.id, status: { not: 'PAID' } }, data: { status: 'FAILED' } });
      return { paymentId: payment.id, status: 'FAILED' };
    }
    const expectedAmountRial = toSafeRialNumber(payment.amount);
    const verified = await this.zibal.verifyPayment(trackId, expectedAmountRial);
    if (!verified.verified) throw new ConflictException('PAYMENT_NOT_VERIFIED');
    if ('amountRial' in verified && verified.amountRial !== expectedAmountRial) throw new ConflictException('PAYMENT_AMOUNT_MISMATCH');
    if ('orderId' in verified && verified.orderId && verified.orderId !== payment.id) throw new ConflictException('PAYMENT_ORDER_MISMATCH');
    const refNumber = 'refNumber' in verified && verified.refNumber ? BigInt(verified.refNumber) : payment.refNumber;
    const paidAt = new Date();
    await this.db.$transaction(async tx => {
      const updated = await tx.customerContractPayment.updateMany({
        where: { id: payment.id, trackId: BigInt(trackId), status: { not: 'PAID' } },
        data: { status: 'PAID', paidAt, refNumber },
      });
      if (!updated.count) return;
      await tx.auditLog.create({
        data: {
          action: 'billing.payment.verified',
          resourceType: 'CustomerContractPayment',
          resourceId: payment.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: {
            contractId: payment.contractId,
            milestoneCode: payment.milestoneCode,
            amount: toJsonAmount(payment.amount),
            trackId: String(trackId),
            refNumber: refNumber !== null ? refNumber.toString() : null,
          },
        },
      });
      await tx.outboxEvent.upsert({
        where: { dedupeKey: `billing.payment.verified:${payment.id}` },
        create: {
          aggregateType: 'CustomerContractPayment',
          aggregateId: payment.id,
          eventType: 'billing.payment.verified',
          dedupeKey: `billing.payment.verified:${payment.id}`,
          payload: {
            paymentId: payment.id,
            contractId: payment.contractId,
            projectId: payment.contract.projectId,
            milestoneCode: payment.milestoneCode,
            amount: toJsonAmount(payment.amount),
            currency: payment.currency,
            paidAt: paidAt.toISOString(),
          },
        },
        update: {},
      });
    });
    return { paymentId: payment.id, status: 'PAID' };
  }

  async listProjectInstallments(actorId: string, projectId: string) {
    await this.access.requireProjectPermission(actorId, projectId, 'project.billing.read');
    const installments = await this.db.customerContractPayment.findMany({ where: { contract: { projectId } }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], select: { id: true, contractId: true, milestoneCode: true, title: true, amount: true, currency: true, status: true, gateway: true, refNumber: true, createdAt: true, paidAt: true } });
    return installments.map(item => ({
      ...item,
      amount: toJsonAmount(item.amount),
      refNumber: item.refNumber !== null ? item.refNumber.toString() : null,
    }));
  }

  private async ensurePlan(planId: string) {
    const plan = await this.db.servicePlan.findFirst({ where: { id: planId, deletedAt: null }, select: { id: true } });
    if (!plan) throw new NotFoundException('SERVICE_PLAN_NOT_FOUND');
  }
}
