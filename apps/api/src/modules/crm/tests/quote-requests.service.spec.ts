import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../../prisma/prisma.service.js';
import { CrmService } from '../crm.service.js';

function makeService() {
  const publicQuoteRequest = {
    create: vi.fn().mockResolvedValue({ id: 'quote-2', createdAt: new Date() }),
    count: vi.fn().mockResolvedValue(1),
    findMany: vi.fn().mockResolvedValue([{ id: 'quote-1', status: 'NEW' }]),
    findUnique: vi.fn().mockResolvedValue({ id: 'quote-1', status: 'NEW' }),
    update: vi.fn().mockResolvedValue({ id: 'quote-1', status: 'CONTACTED', updatedAt: new Date() }),
  };
  const auditLog = { create: vi.fn().mockResolvedValue({}) };
  const tx = { publicQuoteRequest, auditLog };
  const db = {
    publicQuoteRequest,
    $transaction: vi.fn(async (callback: (transaction: typeof tx) => unknown) => callback(tx)),
  } as unknown as PrismaService;
  const authorization = { requireSystemPermission: vi.fn().mockResolvedValue(undefined) };
  const catalog = { getPublishedPlan: vi.fn().mockResolvedValue({ id: 'plan-1', slug: 'starter', name: 'Starter', billingType: 'FIXED', price: 150_000_000, currency: 'IRR', deliveryDays: 30 }) };
  return { service: new CrmService(db, authorization as never, catalog as never), publicQuoteRequest, auditLog, catalog };
}

describe('CrmService quote request management', () => {
  it('lists filtered quote requests with pagination metadata', async () => {
    const { service, publicQuoteRequest } = makeService();
    const result = await service.listQuoteRequests('admin-1', { page: '2', limit: '10', status: 'NEW', q: 'Ali' });
    expect(result.pagination).toEqual({ page: 2, limit: 10, total: 1, pages: 1 });
    expect(publicQuoteRequest.findMany).toHaveBeenCalledWith(expect.objectContaining({
      skip: 10,
      take: 10,
      where: expect.objectContaining({ status: 'NEW', OR: expect.any(Array) }),
    }));
  });

  it('rejects unsupported status filters', async () => {
    const { service } = makeService();
    await expect(service.listQuoteRequests('admin-1', { status: 'WAITING' })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('updates status and records an audit entry', async () => {
    const { service, publicQuoteRequest, auditLog } = makeService();
    await service.updateQuoteRequestStatus('admin-1', '123e4567-e89b-42d3-a456-426614174000', { status: 'CONTACTED' });
    expect(publicQuoteRequest.update).toHaveBeenCalledWith(expect.objectContaining({ data: { status: 'CONTACTED' } }));
    expect(auditLog.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ action: 'quote_request.status_updated', oldValues: { status: 'NEW' }, newValues: { status: 'CONTACTED' } }),
    }));
  });

  it('records consultation requests without asking CRM to calculate a price', async () => {
    const { service, publicQuoteRequest, catalog } = makeService();
    await service.createQuote({ name: 'Customer Name', phone: '09123456789', requestType: 'CONSULTATION', configuration: { topic: 'new website' } });
    expect(catalog.getPublishedPlan).not.toHaveBeenCalled();
    expect(publicQuoteRequest.create).toHaveBeenCalledWith({ data: expect.objectContaining({ subtotal: null, total: null, servicePlanId: null }) , select: { id: true, createdAt: true } });
  });

  it('snapshots selected plan pricing from the catalog module', async () => {
    const { service, publicQuoteRequest, catalog } = makeService();
    await service.createQuote({ name: 'Customer Name', phone: '09123456789', planId: 'plan-1' });
    expect(catalog.getPublishedPlan).toHaveBeenCalledWith('plan-1');
    expect(publicQuoteRequest.create).toHaveBeenCalledWith({ data: expect.objectContaining({ servicePlanId: 'plan-1', subtotal: 150_000_000n, currency: 'IRR' }), select: { id: true, createdAt: true } });
  });
});
