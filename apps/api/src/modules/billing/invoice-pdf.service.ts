import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { Readable } from 'node:stream';
import PDFDocument from 'pdfkit';
import { sharedPdfRenderGuard } from '../../common/utils/pdf-render-guard.util.js';
import {
  shapePdfText,
  toPersianDigits,
  type PdfLocaleLayoutConfig,
} from '../contracts/contract-pdf.service.js';

const MM_TO_PT = 2.8346456693;

export interface InvoicePdfLineInput {
  description: string;
  qty: number;
  unitPrice: string;
  discount: string;
  taxRateBps: number;
  lineTotal: string;
}

export interface OfficialInvoicePdfInput {
  id: string;
  invoiceNo: string;
  status: string;
  issuedAt: Date | null;
  dueAt: Date | null;
  paidAt: Date | null;
  taxRegistryId?: string | null;
  currency: string;
  subtotal: string;
  discount: string;
  taxAmount: string;
  totalAmount: string;
  paidAmount: string;
  remainingAmount: string;
  sellerName?: string | null;
  sellerNationalId?: string | null;
  sellerRegistrationNo?: string | null;
  sellerEconomicCode?: string | null;
  sellerPhone?: string | null;
  sellerPostalCode?: string | null;
  sellerAddress?: string | null;
  signatoryName?: string | null;
  signatoryTitle?: string | null;
  buyerName?: string | null;
  buyerNationalId?: string | null;
  buyerRegistrationNo?: string | null;
  buyerEconomicCode?: string | null;
  buyerPostalCode?: string | null;
  buyerAddress?: string | null;
  lines: InvoicePdfLineInput[];
  layout?: Partial<PdfLocaleLayoutConfig>;
}

const DEFAULT_EN_INVOICE_LABELS: Record<string, string> = {
  invoiceTitle: 'Official Sales & Services Invoice',
  draftTitle: 'Proforma / Draft Invoice',
  invoiceNo: 'Invoice No',
  status: 'Status',
  issuedAt: 'Issued Date',
  dueAt: 'Due Date',
  sellerHeading: 'Seller Information',
  buyerHeading: 'Buyer Information',
  itemsHeading: 'Invoice Line Items',
  subtotal: 'Subtotal',
  discount: 'Discount',
  tax: 'VAT / Tax',
  total: 'Grand Total',
  paid: 'Paid Amount',
  remaining: 'Remaining Balance',
  signaturesHeading: 'Authorized Signature & Official Stamp',
};

@Injectable()
export class InvoicePdfService {
  private readonly storageRoot = path.resolve(process.cwd(), 'storage', 'invoices');

  async renderPdfBuffer(input: OfficialInvoicePdfInput): Promise<{ buffer: Buffer; sha256: string }> {
    const dedupeKey = `invoice:${input.id}:${input.status}:${input.paidAmount}:${input.layout?.locale ?? 'fa'}`;
    return sharedPdfRenderGuard.run(dedupeKey, async () => {
      const buffer = await this.buildPdf(input);
      const sha256 = createHash('sha256').update(buffer).digest('hex');
      return { buffer, sha256 };
    });
  }

  async renderAndCache(
    input: OfficialInvoicePdfInput,
  ): Promise<{ storageKey: string; sha256: string; buffer: Buffer }> {
    const safeVersion = `${input.status}-${input.paidAmount}`.replace(/[^a-zA-Z0-9_-]/g, '');
    const storageKey = `${input.id}-${safeVersion}.pdf`;
    const dedupeKey = `invoice-cache:${storageKey}`;

    return sharedPdfRenderGuard.run(dedupeKey, async () => {
      const buffer = await this.buildPdf(input);
      const sha256 = createHash('sha256').update(buffer).digest('hex');
      await mkdir(this.storageRoot, { recursive: true });
      await writeFile(this.resolveSafePath(storageKey), buffer);
      return { storageKey, sha256, buffer };
    });
  }

  async readVerifiedCachedStream(
    storageKey: string,
    expectedSha256: string,
  ): Promise<{ stream: Readable; contentLength: number }> {
    const filePath = this.resolveSafePath(storageKey);
    let info: { size: number };
    try {
      info = await stat(filePath);
    } catch {
      throw new NotFoundException('INVOICE_PDF_NOT_FOUND');
    }

    const actualHash = await new Promise<string>((resolve, reject) => {
      const hash = createHash('sha256');
      const s = createReadStream(filePath);
      s.on('data', chunk => hash.update(chunk));
      s.on('end', () => resolve(hash.digest('hex')));
      s.on('error', reject);
    });
    if (actualHash !== expectedSha256) {
      throw new ConflictException('INVOICE_PDF_INTEGRITY_MISMATCH');
    }
    return { stream: createReadStream(filePath), contentLength: info.size };
  }

  async readVerifiedCached(storageKey: string, expectedSha256: string): Promise<Buffer> {
    let buffer: Buffer;
    try {
      buffer = await readFile(this.resolveSafePath(storageKey));
    } catch {
      throw new NotFoundException('INVOICE_PDF_NOT_FOUND');
    }
    const actualHash = createHash('sha256').update(buffer).digest('hex');
    if (actualHash !== expectedSha256) {
      throw new ConflictException('INVOICE_PDF_INTEGRITY_MISMATCH');
    }
    return buffer;
  }

  private resolveSafePath(storageKey: string): string {
    if (!/^[a-zA-Z0-9._-]+$/.test(storageKey) || storageKey.includes('..')) {
      throw new ConflictException('INVALID_INVOICE_PDF_KEY');
    }
    const resolved = path.resolve(this.storageRoot, storageKey);
    if (!resolved.startsWith(this.storageRoot + path.sep)) {
      throw new ConflictException('INVALID_INVOICE_PDF_KEY');
    }
    return resolved;
  }

  private async buildPdf(input: OfficialInvoicePdfInput): Promise<Buffer> {
    const layout: PdfLocaleLayoutConfig = {
      locale: input.layout?.locale ?? 'fa',
      direction: input.layout?.direction ?? 'RTL',
      pageSize: input.layout?.pageSize ?? 'A4',
      marginTopMm: input.layout?.marginTopMm ?? 18,
      marginRightMm: input.layout?.marginRightMm ?? 16,
      marginBottomMm: input.layout?.marginBottomMm ?? 20,
      marginLeftMm: input.layout?.marginLeftMm ?? 16,
      fontSizePt: input.layout?.fontSizePt ?? 10,
      headingFontSizePt: input.layout?.headingFontSizePt ?? 14,
      lineHeight: input.layout?.lineHeight ?? 1.5,
      showPageNumbers: input.layout?.showPageNumbers ?? true,
      pageNumberFormat:
        input.layout?.pageNumberFormat ??
        (input.layout?.direction === 'LTR' ? 'Page {page} of {total}' : 'صفحه {page} از {total}'),
      showHeader: input.layout?.showHeader ?? true,
      showFooter: input.layout?.showFooter ?? true,
      showFeaturesTable: true,
      showPaymentScheduleTable: true,
      showSignatureStampBox: input.layout?.showSignatureStampBox ?? true,
      primaryColorHex: input.layout?.primaryColorHex ?? '#0F172A',
      accentColorHex: input.layout?.accentColorHex ?? '#0D9488',
      labels: { ...DEFAULT_EN_INVOICE_LABELS, ...input.layout?.labels },
      regularFontBuffer: input.layout?.regularFontBuffer ?? null,
      boldFontBuffer: input.layout?.boldFontBuffer ?? null,
      logoImageBuffer: input.layout?.logoImageBuffer ?? null,
      signatureImageBuffer: input.layout?.signatureImageBuffer ?? null,
      stampImageBuffer: input.layout?.stampImageBuffer ?? null,
    };

    const marginTop = Math.round(layout.marginTopMm * MM_TO_PT);
    const marginRight = Math.round(layout.marginRightMm * MM_TO_PT);
    const marginBottom = Math.round(layout.marginBottomMm * MM_TO_PT);
    const marginLeft = Math.round(layout.marginLeftMm * MM_TO_PT);

    return new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({
        size: layout.pageSize,
        margins: { top: marginTop, right: marginRight, bottom: marginBottom, left: marginLeft },
        bufferPages: true,
        info: {
          Title: `Invoice ${input.invoiceNo}`,
          Author: input.sellerName || 'Noujan Tech OS',
          Subject: `Official Invoice ${input.invoiceNo}`,
        },
      });

      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      let hasUnicodeFont = false;
      let regularFont = 'Helvetica';
      let boldFont = 'Helvetica-Bold';
      try {
        if (layout.regularFontBuffer && layout.regularFontBuffer.length > 0) {
          doc.registerFont('CustomRegular', layout.regularFontBuffer);
          regularFont = 'CustomRegular';
          boldFont = 'CustomRegular';
          hasUnicodeFont = true;
        }
        if (layout.boldFontBuffer && layout.boldFontBuffer.length > 0) {
          doc.registerFont('CustomBold', layout.boldFontBuffer);
          boldFont = 'CustomBold';
          hasUnicodeFont = true;
        }
      } catch {
        regularFont = 'Helvetica';
        boldFont = 'Helvetica-Bold';
        hasUnicodeFont = false;
      }

      const isRtl = layout.direction === 'RTL' && hasUnicodeFont;
      const align = isRtl ? 'right' : 'left';
      const contentWidth = doc.page.width - marginLeft - marginRight;
      const t = (text: string) => shapePdfText(text, layout.direction, hasUnicodeFont);
      const fmtNum = (val: string | number) => {
        const s = String(val);
        return isRtl && layout.locale.startsWith('fa') ? toPersianDigits(s) : s;
      };
      const lbl = (key: string) => t(layout.labels[key] ?? DEFAULT_EN_INVOICE_LABELS[key] ?? key);

      // Header Banner
      if (layout.showHeader) {
        const headerY = marginTop;
        doc.save().rect(marginLeft, headerY, contentWidth, 56).fill(layout.primaryColorHex).restore();
        if (layout.logoImageBuffer) {
          try {
            const logoX = isRtl ? marginLeft + 10 : marginLeft + contentWidth - 52;
            doc.image(layout.logoImageBuffer, logoX, headerY + 8, { fit: [42, 40] });
          } catch {
            // ignore unsupported image
          }
        }
        const docTitle = input.status === 'DRAFT' ? lbl('draftTitle') : lbl('invoiceTitle');
        doc
          .font(boldFont)
          .fontSize(layout.headingFontSizePt)
          .fillColor('#FFFFFF')
          .text(docTitle, marginLeft + 12, headerY + 11, { width: contentWidth - 24, align });
        doc
          .font(regularFont)
          .fontSize(layout.fontSizePt - 1)
          .fillColor('#CBD5E1')
          .text(
            `${lbl('invoiceNo')}: ${fmtNum(input.invoiceNo)}   |   ${lbl('status')}: ${t(input.status)}`,
            marginLeft + 12,
            headerY + 34,
            { width: contentWidth - 24, align },
          );
        doc.y = headerY + 66;
      }

      // Seller & Buyer Info Box
      const partiesY = doc.y;
      const boxWidth = (contentWidth - 10) / 2;
      const leftBoxX = marginLeft;
      const rightBoxX = marginLeft + boxWidth + 10;
      const sellerX = isRtl ? rightBoxX : leftBoxX;
      const buyerX = isRtl ? leftBoxX : rightBoxX;

      doc.save().roundedRect(sellerX, partiesY, boxWidth, 86, 4).strokeColor('#CBD5E1').lineWidth(0.8).stroke().restore();
      doc.save().roundedRect(buyerX, partiesY, boxWidth, 86, 4).strokeColor('#CBD5E1').lineWidth(0.8).stroke().restore();

      doc.font(boldFont).fontSize(layout.fontSizePt).fillColor(layout.accentColorHex).text(lbl('sellerHeading'), sellerX + 8, partiesY + 7, { width: boxWidth - 16, align });
      doc.font(regularFont).fontSize(layout.fontSizePt - 1.5).fillColor('#1E293B');
      const sellerLines = [
        input.sellerName || 'Noujan Tech',
        input.sellerNationalId ? `ID: ${fmtNum(input.sellerNationalId)}` : null,
        input.sellerEconomicCode ? `Eco: ${fmtNum(input.sellerEconomicCode)}` : null,
        input.sellerAddress || null,
      ].filter(Boolean) as string[];
      doc.text(sellerLines.map(t).join('\n'), sellerX + 8, partiesY + 23, { width: boxWidth - 16, align });

      doc.font(boldFont).fontSize(layout.fontSizePt).fillColor(layout.accentColorHex).text(lbl('buyerHeading'), buyerX + 8, partiesY + 7, { width: boxWidth - 16, align });
      doc.font(regularFont).fontSize(layout.fontSizePt - 1.5).fillColor('#1E293B');
      const buyerLines = [
        input.buyerName || '-',
        input.buyerNationalId ? `ID: ${fmtNum(input.buyerNationalId)}` : null,
        input.buyerEconomicCode ? `Eco: ${fmtNum(input.buyerEconomicCode)}` : null,
        input.buyerAddress || null,
      ].filter(Boolean) as string[];
      doc.text(buyerLines.map(t).join('\n'), buyerX + 8, partiesY + 23, { width: boxWidth - 16, align });

      doc.y = partiesY + 96;

      // Line Items Table
      doc.font(boldFont).fontSize(layout.fontSizePt + 1).fillColor(layout.primaryColorHex).text(lbl('itemsHeading'), marginLeft, doc.y, { width: contentWidth, align });
      doc.moveDown(0.3);

      const headerRowY = doc.y;
      doc.save().rect(marginLeft, headerRowY, contentWidth, 20).fill('#F1F5F9').restore();
      doc.font(boldFont).fontSize(layout.fontSizePt - 1.5).fillColor('#0F172A');
      doc.text(t('#'), marginLeft + 4, headerRowY + 5, { width: 24 });
      doc.text(t('Description'), marginLeft + 30, headerRowY + 5, { width: contentWidth - 250, align });
      doc.text(t('Qty'), marginLeft + contentWidth - 215, headerRowY + 5, { width: 35, align: 'right' });
      doc.text(t('Unit'), marginLeft + contentWidth - 175, headerRowY + 5, { width: 80, align: 'right' });
      doc.text(t('Total'), marginLeft + contentWidth - 90, headerRowY + 5, { width: 86, align: 'right' });
      doc.y = headerRowY + 22;

      doc.font(regularFont).fontSize(layout.fontSizePt - 1.5).fillColor('#1E293B');
      input.lines.forEach((line, idx) => {
        if (doc.y > doc.page.height - marginBottom - 120) {
          doc.addPage();
          doc.y = marginTop;
        }
        const rowY = doc.y;
        doc.text(fmtNum(idx + 1), marginLeft + 4, rowY + 3, { width: 24 });
        doc.text(t(line.description), marginLeft + 30, rowY + 3, { width: contentWidth - 250, align });
        doc.text(fmtNum(line.qty), marginLeft + contentWidth - 215, rowY + 3, { width: 35, align: 'right' });
        doc.text(fmtNum(line.unitPrice), marginLeft + contentWidth - 175, rowY + 3, { width: 80, align: 'right' });
        doc.text(fmtNum(line.lineTotal), marginLeft + contentWidth - 90, rowY + 3, { width: 86, align: 'right' });
        doc.y = rowY + 19;
        doc.save().moveTo(marginLeft, doc.y).lineTo(marginLeft + contentWidth, doc.y).strokeColor('#E2E8F0').lineWidth(0.5).stroke().restore();
      });

      doc.moveDown(0.7);

      // Financial Summary Box
      const sumY = doc.y;
      doc.save().roundedRect(marginLeft, sumY, contentWidth, 82, 4).fill('#F8FAFC').strokeColor('#CBD5E1').lineWidth(0.8).stroke().restore();
      doc.font(regularFont).fontSize(layout.fontSizePt - 1).fillColor('#334155');
      doc.text(`${lbl('subtotal')}: ${fmtNum(input.subtotal)} ${input.currency}`, marginLeft + 12, sumY + 8, { width: contentWidth - 24, align });
      doc.text(`${lbl('discount')}: ${fmtNum(input.discount)} ${input.currency}   |   ${lbl('tax')}: ${fmtNum(input.taxAmount)} ${input.currency}`, marginLeft + 12, sumY + 24, { width: contentWidth - 24, align });
      doc.font(boldFont).fontSize(layout.fontSizePt + 1).fillColor(layout.primaryColorHex);
      doc.text(`${lbl('total')}: ${fmtNum(input.totalAmount)} ${input.currency}`, marginLeft + 12, sumY + 42, { width: contentWidth - 24, align });
      doc.font(regularFont).fontSize(layout.fontSizePt - 1).fillColor('#0F766E');
      doc.text(`${lbl('paid')}: ${fmtNum(input.paidAmount)} ${input.currency}   |   ${lbl('remaining')}: ${fmtNum(input.remainingAmount)} ${input.currency}`, marginLeft + 12, sumY + 62, { width: contentWidth - 24, align });
      doc.y = sumY + 92;

      // Signature & Stamp Box (rendered server-side from private assets)
      if (layout.showSignatureStampBox) {
        if (doc.y > doc.page.height - marginBottom - 95) {
          doc.addPage();
          doc.y = marginTop;
        }
        const sigY = doc.y;
        doc.save().roundedRect(marginLeft, sigY, contentWidth, 74, 4).strokeColor('#CBD5E1').lineWidth(0.8).stroke().restore();
        doc.font(boldFont).fontSize(layout.fontSizePt - 1).fillColor(layout.primaryColorHex).text(lbl('signaturesHeading'), marginLeft + 10, sigY + 6, { width: contentWidth - 20, align });
        if (input.signatoryName) {
          doc.font(regularFont).fontSize(layout.fontSizePt - 1.5).fillColor('#475569').text(
            t(`${input.signatoryName}${input.signatoryTitle ? ` (${input.signatoryTitle})` : ''}`),
            marginLeft + 10,
            sigY + 22,
            { width: contentWidth - 20, align },
          );
        }
        if (layout.signatureImageBuffer) {
          try {
            doc.image(layout.signatureImageBuffer, marginLeft + 16, sigY + 28, { fit: [85, 38] });
          } catch {
            // ignore unsupported image
          }
        }
        if (layout.stampImageBuffer) {
          try {
            doc.image(layout.stampImageBuffer, marginLeft + 115, sigY + 22, { fit: [48, 48] });
          } catch {
            // ignore unsupported image
          }
        }
      }

      // Page Numbers Footer
      const range = doc.bufferedPageRange();
      if (layout.showFooter && layout.showPageNumbers) {
        for (let i = range.start; i < range.start + range.count; i++) {
          doc.switchToPage(i);
          const pageNo = i - range.start + 1;
          const totalPages = range.count;
          const text = layout.pageNumberFormat
            .replace('{page}', fmtNum(pageNo))
            .replace('{total}', fmtNum(totalPages));
          doc
            .font(regularFont)
            .fontSize(8.5)
            .fillColor('#64748B')
            .text(t(text), marginLeft, doc.page.height - marginBottom + 6, {
              width: contentWidth,
              align: 'center',
            });
        }
      }

      doc.end();
    });
  }
}
