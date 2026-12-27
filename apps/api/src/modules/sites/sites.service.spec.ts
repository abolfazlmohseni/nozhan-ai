import { BadRequestException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { SitesService } from './sites.service.js';

describe('SitesService multi-company isolation', () => {
  it('registers a normalized HTTPS site and writes an audit log', async () => {
    const siteCreate = vi.fn().mockResolvedValue({
      id: 'site-1',
      companyId: 'company-a',
      domainAscii: 'example.ir',
      siteUrl: 'https://example.ir',
      environment: 'PRODUCTION',
      status: 'PENDING',
      createdAt: new Date(),
    });
    const auditCreate = vi.fn().mockResolvedValue({});
    const tx = { site: { create: siteCreate }, auditLog: { create: auditCreate } };
    const db = { $transaction: vi.fn(async (cb: (t: typeof tx) => unknown) => cb(tx)) };
    const authorization = { requireCompanyPermission: vi.fn().mockResolvedValue(undefined) };

    const service = new SitesService(db as never, authorization as never);
    const created = await service.createCompanySite('user-1', 'company-a', { domain: 'EXAMPLE.IR' }, 'req-12345678');

    expect(created.domainAscii).toBe('example.ir');
    expect(siteCreate).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ companyId: 'company-a', domainAscii: 'example.ir', siteUrl: 'https://example.ir' }),
    }));
    expect(auditCreate).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ action: 'site.created', requestId: 'req-12345678' }),
    }));
  });

  it('rejects non-HTTPS site URLs', async () => {
    const authorization = { requireCompanyPermission: vi.fn().mockResolvedValue(undefined) };
    const service = new SitesService({} as never, authorization as never);
    await expect(
      service.createCompanySite('user-1', 'company-a', { domain: 'example.ir', siteUrl: 'http://example.ir' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('blocks linking a site from another company to a project (BOLA isolation)', async () => {
    const db = {
      project: { findFirst: vi.fn().mockResolvedValue({ id: 'proj-a', companyId: 'company-a' }) },
      site: { findFirst: vi.fn().mockResolvedValue(null) },
    };
    const authorization = { requireProjectPermission: vi.fn().mockResolvedValue(undefined) };
    const service = new SitesService(db as never, authorization as never);

    await expect(
      service.linkSiteToProject('user-1', 'proj-a', { siteId: '123e4567-e89b-42d3-a456-426614174000' }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(db.site.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ companyId: 'company-a' }),
    }));
  });
});
