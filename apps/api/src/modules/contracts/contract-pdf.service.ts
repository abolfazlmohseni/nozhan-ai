import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { Readable } from 'node:stream';
import PDFDocument from 'pdfkit';
import reshaper from 'arabic-persian-reshaper';
import { sharedPdfRenderGuard } from '../../common/utils/pdf-render-guard.util.js';

const MM_TO_PT = 2.8346456693;
const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export interface PdfLocaleLayoutConfig {
  locale: string;
  direction: 'RTL' | 'LTR';
  pageSize: string;
  marginTopMm: number;
  marginRightMm: number;
  marginBottomMm: number;
  marginLeftMm: number;
  fontSizePt: number;
  headingFontSizePt: number;
  lineHeight: number;
  showPageNumbers: boolean;
  pageNumberFormat: string;
  showHeader: boolean;
  showFooter: boolean;
  showFeaturesTable: boolean;
  showPaymentScheduleTable: boolean;
  showSignatureStampBox: boolean;
  primaryColorHex: string;
  accentColorHex: string;
  labels: Record<string, string>;
  regularFontBuffer?: Buffer | null;
  boldFontBuffer?: Buffer | null;
  logoImageBuffer?: Buffer | null;
  signatureImageBuffer?: Buffer | null;
  stampImageBuffer?: Buffer | null;
}

export interface SignedContractPdfInput {
  id: string;
  contractNo: string | null;
  title: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  sellerName?: string | null;
  sellerNationalId?: string | null;
  sellerEconomicCode?: string | null;
  sellerAddress?: string | null;
  signatoryName?: string | null;
  signatoryTitle?: string | null;
  buyerLegalName?: string | null;
  buyerNationalId?: string | null;
  buyerAddress?: string | null;
  customParameters?: Record<string, string>;
  planFeatures?: string[];
  subtotalAmount?: string;
  taxRateBps?: number;
  taxAmount?: string;
  requiresOfficialTaxInvoice?: boolean;
  signatureAssetHash?: string | null;
  stampAssetHash?: string | null;
  totalAmount: string;
  currency: string;
  signedAt: Date;
  signatureName: string;
  signatureIp: string | null;
  bodySnapshot: string;
  paymentSchedule: unknown;
  layout?: Partial<PdfLocaleLayoutConfig>;
}

const DEFAULT_EN_LABELS: Record<string, string> = {
  documentTitle: 'Official Service & Development Agreement',
  contractNo: 'Contract No',
  date: 'Signed Date',
  sellerHeading: 'First Party (Service Provider)',
  buyerHeading: 'Second Party (Client)',
  featuresHeading: 'Included Features & Scope',
  paymentHeading: 'Payment Milestones Schedule',
  financialHeading: 'Financial & Tax Summary',
  clausesHeading: 'Terms & Conditions',
  signaturesHeading: 'Signatures & Official Stamp',
  subtotal: 'Subtotal',
  tax: 'VAT / Tax',
  total: 'Grand Total',
};

export function toPersianDigits(text: string): string {
  return text.replace(/\d/g, d => PERSIAN_DIGITS[Number(d)] ?? d);
}

/**
 * Shapes Persian/Arabic ligatures and reorders visual tokens for RTL PDF rendering
 * when a Unicode TTF/OTF font is loaded. Falls back to clean ASCII when using standard Helvetica.
 */
export function shapePdfText(raw: string, direction: 'RTL' | 'LTR', hasUnicodeFont: boolean): string {
  const cleaned = raw.replace(/\r/g, '').trim();
  if (!cleaned) return '';

  if (!hasUnicodeFont) {
    const ascii = cleaned.replace(/[^\x20-\x7E\n]/g, '?').trim();
    return ascii || '[text]';
  }

  if (direction !== 'RTL') return cleaned;

  const hasRtlChars = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/.test(cleaned);
  if (!hasRtlChars) return cleaned;

  const converter = reshaper?.ArabicShaper?.convertArabic;
  const shaped = typeof converter === 'function' ? converter(cleaned) : cleaned;

  // Reverse visual word order per line for PDFKit RTL display while keeping LTR/numeric tokens intact
  return shaped
    .split('\n')
    .map(line => line.split(/\s+/).filter(Boolean).reverse().join(' '))
    .join('\n');
}

@Injectable()
export class ContractPdfService {
  private readonly storageRoot: string;

  constructor() {
    const configured = process.env.PRIVATE_STORAGE_DIR?.trim();
    this.storageRoot = configured
      ? path.resolve(configured)
      : path.resolve(process.cwd(), 'storage', 'private');
  }

  async createImmutablePdf(input: SignedContractPdfInput): Promise<{ storageKey: string; hash: string }> {
    if (!/^[0-9a-f-]{36}$/i.test(input.id)) {
      throw new ConflictException('INVALID_CONTRACT_PDF_KEY');
    }
    const storageKey = `contracts/${input.id}.pdf`;
    return sharedPdfRenderGuard.run(`contract:${input.id}`, async () => {
      const filePath = this.resolveSafePath(storageKey);
      const buffer = await this.buildPdfDocument(input);
      const hash = createHash('sha256').update(buffer).digest('hex');

      await mkdir(path.dirname(filePath), { recursive: true });
      try {
        await writeFile(filePath, buffer, { flag: 'wx' });
      } catch (error) {
        if (this.isFileExistsError(error)) {
          const existing = await readFile(filePath);
          const existingHash = createHash('sha256').update(existing).digest('hex');
          return { storageKey, hash: existingHash };
        }
        throw error;
      }

      return { storageKey, hash };
    });
  }

  async readAndVerifyStream(
    storageKey: string,
    expectedHash: string,
  ): Promise<{ stream: Readable; contentLength: number }> {
    const filePath = this.resolveSafePath(storageKey);
    let info: { size: number };
    try {
      info = await stat(filePath);
    } catch {
      throw new NotFoundException('CONTRACT_PDF_NOT_FOUND');
    }

    const actualHash = await new Promise<string>((resolve, reject) => {
      const hash = createHash('sha256');
      const s = createReadStream(filePath);
      s.on('data', chunk => hash.update(chunk));
      s.on('end', () => resolve(hash.digest('hex')));
      s.on('error', reject);
    });
    if (actualHash !== expectedHash) {
      throw new ConflictException('CONTRACT_PDF_INTEGRITY_MISMATCH');
    }
    return { stream: createReadStream(filePath), contentLength: info.size };
  }

  async readAndVerify(storageKey: string, expectedHash: string): Promise<Buffer> {
    const filePath = this.resolveSafePath(storageKey);
    let buffer: Buffer;
    try {
      buffer = await readFile(filePath);
    } catch {
      throw new NotFoundException('CONTRACT_PDF_NOT_FOUND');
    }
    const actualHash = createHash('sha256').update(buffer).digest('hex');
    if (actualHash !== expectedHash) {
      throw new ConflictException('CONTRACT_PDF_INTEGRITY_MISMATCH');
    }
    return buffer;
  }

  /**
   * Renders a multi-page executive PDF document with custom fonts, custom mm margins,
   * RTL/LTR direction, bordered feature/payment tables, embedded logo/signature/stamp,
   * and Page X of Y numbering on every page.
   */
  async buildPdfDocument(input: SignedContractPdfInput): Promise<Buffer> {
    const layout: PdfLocaleLayoutConfig = {
      locale: input.layout?.locale ?? 'en',
      direction: input.layout?.direction ?? 'LTR',
      pageSize: input.layout?.pageSize ?? 'A4',
      marginTopMm: input.layout?.marginTopMm ?? 20,
      marginRightMm: input.layout?.marginRightMm ?? 18,
      marginBottomMm: input.layout?.marginBottomMm ?? 22,
      marginLeftMm: input.layout?.marginLeftMm ?? 18,
      fontSizePt: input.layout?.fontSizePt ?? 10,
      headingFontSizePt: input.layout?.headingFontSizePt ?? 14,
      lineHeight: input.layout?.lineHeight ?? 1.5,
      showPageNumbers: input.layout?.showPageNumbers ?? true,
      pageNumberFormat: input.layout?.pageNumberFormat ?? 'Page {page} of {total}',
      showHeader: input.layout?.showHeader ?? true,
      showFooter: input.layout?.showFooter ?? true,
      showFeaturesTable: input.layout?.showFeaturesTable ?? true,
      showPaymentScheduleTable: input.layout?.showPaymentScheduleTable ?? true,
      showSignatureStampBox: input.layout?.showSignatureStampBox ?? true,
      primaryColorHex: input.layout?.primaryColorHex ?? '#0F172A',
      accentColorHex: input.layout?.accentColorHex ?? '#0D9488',
      labels: { ...DEFAULT_EN_LABELS, ...input.layout?.labels },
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

    const doc = new PDFDocument({
      size: layout.pageSize,
      margins: { top: marginTop, right: marginRight, bottom: marginBottom, left: marginLeft },
      bufferPages: true,
      info: {
        Title: input.title,
        Author: input.sellerName ?? 'Noujan Tech OS',
        Subject: input.contractNo ?? input.id,
      },
    });

    const chunks: Buffer[] = [];
    const done = new Promise<Buffer>((resolve, reject) => {
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
    });

    let regularFont = 'Helvetica';
    let boldFont = 'Helvetica-Bold';
    let hasUnicodeFont = false;

    if (layout.regularFontBuffer) {
      try {
        doc.registerFont('CustomRegular', layout.regularFontBuffer);
        regularFont = 'CustomRegular';
        boldFont = 'CustomRegular';
        hasUnicodeFont = true;
      } catch {
        // Fall back safely to built-in Helvetica if font binary is invalid
      }
    }
    if (layout.boldFontBuffer && hasUnicodeFont) {
      try {
        doc.registerFont('CustomBold', layout.boldFontBuffer);
        boldFont = 'CustomBold';
      } catch {
        // Keep CustomRegular as bold fallback
      }
    }

    const isRtl = layout.direction === 'RTL';
    const align: 'right' | 'left' = isRtl ? 'right' : 'left';
    const contentWidth = doc.page.width - marginLeft - marginRight;
    const text = (s: string) => shapePdfText(s, layout.direction, hasUnicodeFont);
    const lineGap = Math.max(2, Math.round(layout.fontSizePt * (layout.lineHeight - 1)));
    const bodyHash = createHash('sha256').update(input.bodySnapshot, 'utf8').digest('hex');

    // 1. Branded Header
    if (layout.showHeader) {
      const headerY = doc.y;
      doc.save();
      doc.rect(marginLeft, headerY, contentWidth, 58).fill(layout.primaryColorHex);
      doc.restore();

      if (layout.logoImageBuffer) {
        try {
          const logoX = isRtl ? marginLeft + 10 : marginLeft + contentWidth - 52;
          doc.image(layout.logoImageBuffer, logoX, headerY + 9, { fit: [42, 40] });
        } catch {
          // Ignore unsupported image binary gracefully
        }
      }

      doc
        .font(boldFont)
        .fontSize(layout.headingFontSizePt)
        .fillColor('#FFFFFF')
        .text(text(layout.labels.documentTitle || input.title), marginLeft + 14, headerY + 11, {
          width: contentWidth - 28,
          align,
        });

      const metaLine = `${layout.labels.contractNo}: ${input.contractNo ?? input.id}   |   ${layout.labels.date}: ${input.signedAt.toISOString().slice(0, 10)}`;
      doc
        .font(regularFont)
        .fontSize(Math.max(8, layout.fontSizePt - 1))
        .fillColor('#E2E8F0')
        .text(text(metaLine), marginLeft + 14, headerY + 34, {
          width: contentWidth - 28,
          align,
        });

      doc.y = headerY + 70;
      doc.fillColor('#0F172A');
    }

    // 2. Seller & Buyer Info Box
    const partyBoxWidth = (contentWidth - 10) / 2;
    const partyY = doc.y;
    const sellerLines = [
      input.sellerName ?? 'Noujan Tech',
      input.sellerNationalId ? `ID: ${input.sellerNationalId}` : null,
      input.sellerEconomicCode ? `Economic: ${input.sellerEconomicCode}` : null,
      input.signatoryName ? `${input.signatoryName}${input.signatoryTitle ? ` (${input.signatoryTitle})` : ''}` : null,
      input.sellerAddress ?? null,
    ].filter((l): l is string => Boolean(l));

    const buyerLines = [
      input.buyerLegalName ?? input.customerName,
      input.buyerNationalId ? `ID: ${input.buyerNationalId}` : null,
      `Phone: ${input.customerPhone}`,
      input.customerEmail ? `Email: ${input.customerEmail}` : null,
      ...(input.customParameters
        ? Object.entries(input.customParameters).map(([k, v]) => `${k}: ${v}`)
        : []),
    ].filter((l): l is string => Boolean(l));

    const partyHeight = Math.max(78, Math.max(sellerLines.length, buyerLines.length) * (layout.fontSizePt + 5) + 28);
    const leftX = marginLeft;
    const rightX = marginLeft + partyBoxWidth + 10;
    const sellerX = isRtl ? rightX : leftX;
    const buyerX = isRtl ? leftX : rightX;

    this.drawInfoBox(doc, sellerX, partyY, partyBoxWidth, partyHeight, layout.accentColorHex, boldFont, regularFont, layout.fontSizePt, align, text(layout.labels.sellerHeading), sellerLines.map(text));
    this.drawInfoBox(doc, buyerX, partyY, partyBoxWidth, partyHeight, layout.primaryColorHex, boldFont, regularFont, layout.fontSizePt, align, text(layout.labels.buyerHeading), buyerLines.map(text));
    doc.y = partyY + partyHeight + 14;

    // 3. Features & Scope Table
    const features = (input.planFeatures ?? []).filter(f => typeof f === 'string' && f.trim().length > 0);
    if (layout.showFeaturesTable && features.length > 0) {
      this.drawSectionTitle(doc, marginLeft, contentWidth, boldFont, layout.fontSizePt + 2, layout.primaryColorHex, align, text(layout.labels.featuresHeading));
      this.drawTable(
        doc,
        marginLeft,
        contentWidth,
        isRtl,
        layout.primaryColorHex,
        boldFont,
        regularFont,
        layout.fontSizePt - 1,
        [
          { label: '#', widthRatio: 0.1 },
          { label: text(layout.labels.featuresHeading), widthRatio: 0.72 },
          { label: text('Status'), widthRatio: 0.18 },
        ],
        features.map((feat, idx) => [String(idx + 1), text(feat), text('Included')]),
      );
      doc.moveDown(0.7);
    }

    // 4. Contract Clauses
    this.drawSectionTitle(doc, marginLeft, contentWidth, boldFont, layout.fontSizePt + 2, layout.primaryColorHex, align, text(layout.labels.clausesHeading));
    doc
      .font(regularFont)
      .fontSize(layout.fontSizePt)
      .fillColor('#1E293B')
      .text(text(input.bodySnapshot), marginLeft, doc.y, {
        width: contentWidth,
        align,
        lineGap,
      });
    doc.moveDown(0.8);

    // 5. Financial & Tax Summary Table
    this.ensureSpace(doc, 100, marginBottom);
    this.drawSectionTitle(doc, marginLeft, contentWidth, boldFont, layout.fontSizePt + 2, layout.primaryColorHex, align, text(layout.labels.financialHeading));
    const financialRows: string[][] = [
      [text(layout.labels.subtotal), `${input.subtotalAmount ?? input.totalAmount} ${input.currency}`],
    ];
    if (input.taxRateBps && input.taxRateBps > 0) {
      financialRows.push([
        text(`${layout.labels.tax} (${(input.taxRateBps / 100).toFixed(2)}%)`),
        `${input.taxAmount ?? '0'} ${input.currency}`,
      ]);
    }
    financialRows.push([text(layout.labels.total), `${input.totalAmount} ${input.currency}`]);

    this.drawTable(
      doc,
      marginLeft,
      contentWidth,
      isRtl,
      layout.accentColorHex,
      boldFont,
      regularFont,
      layout.fontSizePt - 1,
      [
        { label: text(layout.labels.financialHeading), widthRatio: 0.65 },
        { label: input.currency, widthRatio: 0.35 },
      ],
      financialRows,
    );
    doc.moveDown(0.7);

    // 6. Payment Schedule Table
    const scheduleRows = Array.isArray(input.paymentSchedule)
      ? input.paymentSchedule
          .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object' && !Array.isArray(item))
          .map((item, idx) => {
            const title = typeof item.title === 'string' ? item.title : (typeof item.code === 'string' ? item.code : `Milestone ${idx + 1}`);
            const pct = typeof item.percentage === 'number' || typeof item.percentage === 'string' ? `${String(item.percentage)}%` : '-';
            const amt = typeof item.amount === 'number' || typeof item.amount === 'string' ? `${String(item.amount)} ${input.currency}` : '-';
            return [String(idx + 1), text(title), pct, amt];
          })
      : [];

    if (layout.showPaymentScheduleTable && scheduleRows.length > 0) {
      this.ensureSpace(doc, 90, marginBottom);
      this.drawSectionTitle(doc, marginLeft, contentWidth, boldFont, layout.fontSizePt + 2, layout.primaryColorHex, align, text(layout.labels.paymentHeading));
      this.drawTable(
        doc,
        marginLeft,
        contentWidth,
        isRtl,
        layout.primaryColorHex,
        boldFont,
        regularFont,
        layout.fontSizePt - 1,
        [
          { label: '#', widthRatio: 0.1 },
          { label: text('Milestone'), widthRatio: 0.45 },
          { label: '%', widthRatio: 0.15 },
          { label: input.currency, widthRatio: 0.3 },
        ],
        scheduleRows,
      );
      doc.moveDown(0.8);
    }

    // 7. Signatures & Official Stamp Box
    if (layout.showSignatureStampBox) {
      this.ensureSpace(doc, 130, marginBottom);
      this.drawSectionTitle(doc, marginLeft, contentWidth, boldFont, layout.fontSizePt + 2, layout.primaryColorHex, align, text(layout.labels.signaturesHeading));
      const sigY = doc.y;
      const sigBoxH = 105;

      doc.rect(sellerX, sigY, partyBoxWidth, sigBoxH).strokeColor('#CBD5E1').lineWidth(0.8).stroke();
      doc.rect(buyerX, sigY, partyBoxWidth, sigBoxH).strokeColor('#CBD5E1').lineWidth(0.8).stroke();

      doc.font(boldFont).fontSize(layout.fontSizePt - 1).fillColor(layout.primaryColorHex)
        .text(text(layout.labels.sellerHeading), sellerX + 8, sigY + 8, { width: partyBoxWidth - 16, align });
      doc.font(regularFont).fontSize(Math.max(8, layout.fontSizePt - 2)).fillColor('#334155')
        .text(text(input.signatoryName ?? input.sellerName ?? 'Noujan Tech'), sellerX + 8, sigY + 24, { width: partyBoxWidth - 16, align });

      if (layout.signatureImageBuffer) {
        try {
          doc.image(layout.signatureImageBuffer, sellerX + 10, sigY + 42, { fit: [80, 48] });
        } catch {
          // ignore invalid image
        }
      }
      if (layout.stampImageBuffer) {
        try {
          doc.image(layout.stampImageBuffer, sellerX + partyBoxWidth - 78, sigY + 40, { fit: [64, 52] });
        } catch {
          // ignore invalid image
        }
      }

      doc.font(boldFont).fontSize(layout.fontSizePt - 1).fillColor(layout.primaryColorHex)
        .text(text(layout.labels.buyerHeading), buyerX + 8, sigY + 8, { width: partyBoxWidth - 16, align });
      const buyerSigMeta = [
        `Signed by: ${input.signatureName}`,
        `UTC: ${input.signedAt.toISOString()}`,
        `IP: ${input.signatureIp ?? '-'}`,
        `Hash: ${bodyHash.slice(0, 20)}...`,
      ];
      doc.font(regularFont).fontSize(Math.max(8, layout.fontSizePt - 2)).fillColor('#334155')
        .text(buyerSigMeta.map(text).join('\n'), buyerX + 8, sigY + 26, { width: partyBoxWidth - 16, align });

      doc.y = sigY + sigBoxH + 10;
    }

    // 8. Stamp Page Numbers & Footer on EVERY page
    const range = doc.bufferedPageRange();
    const totalPages = range.count;
    for (let i = 0; i < totalPages; i++) {
      doc.switchToPage(range.start + i);
      const footerY = doc.page.height - Math.max(24, marginBottom - 12);

      if (layout.showFooter) {
        doc
          .save()
          .moveTo(marginLeft, footerY - 6)
          .lineTo(doc.page.width - marginRight, footerY - 6)
          .strokeColor('#E2E8F0')
          .lineWidth(0.6)
          .stroke()
          .restore();
      }

      if (layout.showPageNumbers) {
        const rawPageLabel = layout.pageNumberFormat
          .replace('{page}', String(i + 1))
          .replace('{total}', String(totalPages));
        const formattedPageLabel =
          layout.locale.startsWith('fa') && hasUnicodeFont ? toPersianDigits(rawPageLabel) : rawPageLabel;

        doc
          .font(regularFont)
          .fontSize(8.5)
          .fillColor('#64748B')
          .text(text(formattedPageLabel), marginLeft, footerY, {
            width: contentWidth,
            align: 'center',
            lineBreak: false,
          });
      }
    }

    doc.end();
    return done;
  }

  private drawSectionTitle(
    doc: PDFKit.PDFDocument,
    x: number,
    width: number,
    font: string,
    fontSize: number,
    color: string,
    align: 'left' | 'right',
    title: string,
  ) {
    doc.font(font).fontSize(fontSize).fillColor(color).text(title, x, doc.y, { width, align });
    const lineY = doc.y + 2;
    doc.save().moveTo(x, lineY).lineTo(x + width, lineY).strokeColor(color).lineWidth(0.7).stroke().restore();
    doc.y = lineY + 6;
  }

  private drawInfoBox(
    doc: PDFKit.PDFDocument,
    x: number,
    y: number,
    width: number,
    height: number,
    headerColor: string,
    boldFont: string,
    regularFont: string,
    fontSize: number,
    align: 'left' | 'right',
    title: string,
    lines: string[],
  ) {
    doc.save();
    doc.rect(x, y, width, height).strokeColor('#CBD5E1').lineWidth(0.8).stroke();
    doc.rect(x, y, width, 20).fill(headerColor);
    doc.restore();

    doc.font(boldFont).fontSize(Math.max(8.5, fontSize - 1)).fillColor('#FFFFFF')
      .text(title, x + 6, y + 5, { width: width - 12, align });
    doc.font(regularFont).fontSize(Math.max(8, fontSize - 1.5)).fillColor('#1E293B')
      .text(lines.join('\n'), x + 6, y + 25, { width: width - 12, align, lineGap: 2 });
  }

  private drawTable(
    doc: PDFKit.PDFDocument,
    x: number,
    totalWidth: number,
    isRtl: boolean,
    headerColor: string,
    boldFont: string,
    regularFont: string,
    fontSize: number,
    columns: Array<{ label: string; widthRatio: number }>,
    rows: string[][],
  ) {
    const orderedCols = isRtl ? [...columns].reverse() : columns;
    const colWidths = orderedCols.map(c => c.widthRatio * totalWidth);
    const rowHeight = Math.max(20, fontSize + 11);

    // Header row
    let y = doc.y;
    doc.save().rect(x, y, totalWidth, rowHeight).fill(headerColor).restore();
    let cursorX = x;
    orderedCols.forEach((col, i) => {
      doc.font(boldFont).fontSize(fontSize).fillColor('#FFFFFF')
        .text(col.label, cursorX + 5, y + 5, { width: colWidths[i] - 10, align: isRtl ? 'right' : 'left', lineBreak: false });
      cursorX += colWidths[i];
    });
    y += rowHeight;

    // Data rows
    rows.forEach((rawRow, rIdx) => {
      if (y + rowHeight > doc.page.height - doc.page.margins.bottom - 20) {
        doc.addPage();
        y = doc.page.margins.top;
      }
      const orderedRow = isRtl ? [...rawRow].reverse() : rawRow;
      if (rIdx % 2 === 1) {
        doc.save().rect(x, y, totalWidth, rowHeight).fill('#F8FAFC').restore();
      }
      doc.save().rect(x, y, totalWidth, rowHeight).strokeColor('#CBD5E1').lineWidth(0.5).stroke().restore();

      let cellX = x;
      orderedRow.forEach((cell, cIdx) => {
        doc.font(regularFont).fontSize(fontSize).fillColor('#0F172A')
          .text(cell, cellX + 5, y + 5, { width: colWidths[cIdx] - 10, align: isRtl ? 'right' : 'left', lineBreak: false });
        cellX += colWidths[cIdx];
      });
      y += rowHeight;
    });

    doc.y = y;
  }

  private ensureSpace(doc: PDFKit.PDFDocument, neededHeight: number, marginBottom: number) {
    if (doc.y + neededHeight > doc.page.height - marginBottom - 20) {
      doc.addPage();
    }
  }

  private resolveSafePath(storageKey: string): string {
    if (!/^contracts\/[0-9a-f-]{36}\.pdf$/i.test(storageKey)) {
      throw new NotFoundException('CONTRACT_PDF_NOT_FOUND');
    }
    const resolved = path.resolve(this.storageRoot, storageKey);
    const normalizedRoot = path.resolve(this.storageRoot) + path.sep;
    if (!resolved.startsWith(normalizedRoot)) {
      throw new NotFoundException('CONTRACT_PDF_NOT_FOUND');
    }
    return resolved;
  }

  private isFileExistsError(error: unknown): boolean {
    return typeof error === 'object' && error !== null && 'code' in error && error.code === 'EEXIST';
  }
}
