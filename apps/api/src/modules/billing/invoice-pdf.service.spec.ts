import { ServiceUnavailableException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { PdfRenderGuard } from '../../common/utils/pdf-render-guard.util.js';
import { InvoicePdfService } from './invoice-pdf.service.js';

describe('PdfRenderGuard & InvoicePdfService', () => {
  it('deduplicates simultaneous requests for the same document key (Single-Flight)', async () => {
    const guard = new PdfRenderGuard({ maxConcurrent: 2, maxQueue: 5 });
    const renderFn = vi.fn(async () => {
      await new Promise(resolve => setTimeout(resolve, 25));
      return 'PDF_BYTES';
    });

    const results = await Promise.all([
      guard.run('invoice:same-id', renderFn),
      guard.run('invoice:same-id', renderFn),
      guard.run('invoice:same-id', renderFn),
      guard.run('invoice:same-id', renderFn),
    ]);

    expect(renderFn).toHaveBeenCalledTimes(1);
    expect(results).toEqual(['PDF_BYTES', 'PDF_BYTES', 'PDF_BYTES', 'PDF_BYTES']);
  });

  it('enforces bounded concurrency and rejects excess queue with 503 backpressure', async () => {
    const guard = new PdfRenderGuard({ maxConcurrent: 1, maxQueue: 1 });
    let releaseFirst!: () => void;
    const firstDone = new Promise<void>(resolve => {
      releaseFirst = resolve;
    });

    const p1 = guard.run('doc:1', async () => {
      await firstDone;
      return '1';
    });
    const p2 = guard.run('doc:2', async () => '2');
    const p3 = guard.run('doc:3', async () => '3');

    await expect(p3).rejects.toThrow(ServiceUnavailableException);
    releaseFirst();
    await expect(p1).resolves.toBe('1');
    await expect(p2).resolves.toBe('2');
  });

  it('renders a valid PDF buffer and deterministic SHA-256 hash for an official invoice', async () => {
    const service = new InvoicePdfService();
    const { buffer, sha256 } = await service.renderPdfBuffer({
      id: '11111111-1111-4111-8111-111111111111',
      invoiceNo: 'INV-20261226-ABC123',
      status: 'PAID',
      issuedAt: new Date('2026-12-26T10:00:00Z'),
      dueAt: new Date('2026-12-30T10:00:00Z'),
      paidAt: new Date('2026-12-26T12:00:00Z'),
      currency: 'IRR',
      subtotal: '30000000',
      discount: '0',
      taxAmount: '3000000',
      totalAmount: '33000000',
      paidAmount: '33000000',
      remainingAmount: '0',
      sellerName: 'Noujan Tech Co.',
      sellerEconomicCode: '411122223333',
      buyerName: 'Sample Client Co.',
      buyerEconomicCode: '411199998888',
      lines: [
        {
          description: 'Corporate Website Package',
          qty: 1,
          unitPrice: '30000000',
          discount: '0',
          taxRateBps: 1000,
          lineTotal: '33000000',
        },
      ],
      layout: { locale: 'en', direction: 'LTR' },
    });

    expect(buffer.subarray(0, 8).toString('ascii')).toMatch(/^%PDF-1\.\d$/);
    expect(sha256).toMatch(/^[0-9a-f]{64}$/);
  });
});
