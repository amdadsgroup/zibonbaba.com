import fs from 'fs';
import path from 'path';
import { PDFDocument, PDFFont, PDFPage, StandardFonts, rgb } from 'pdf-lib';
import type { OrderMemoData } from './orderMemoService';

// A4 dimensions in PDF points (72 DPI)
const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN_X = 40;
const MARGIN_TOP = 40;
const MARGIN_BOTTOM = 54;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2;

// Printer-friendly palette (white background, crisp dark ink, subtle brand accent)
const COLOR_INK = rgb(0.09, 0.12, 0.17); // #171F2B
const COLOR_MUTED = rgb(0.38, 0.42, 0.49); // #616B7D
const COLOR_LIGHT_TEXT = rgb(0.55, 0.59, 0.65);
const COLOR_BORDER = rgb(0.84, 0.86, 0.89); // #D6DBE3
const COLOR_HEADER_BG = rgb(0.95, 0.96, 0.97); // #F2F5F8
const COLOR_ROW_ALT = rgb(0.985, 0.988, 0.992);
const COLOR_GOLD = rgb(0.94, 0.65, 0.04); // Zibonbaba brand gold
const COLOR_GREEN = rgb(0.06, 0.52, 0.31);
const COLOR_RED = rgb(0.75, 0.15, 0.18);
const COLOR_AMBER = rgb(0.72, 0.42, 0.03);

/**
 * Sanitizes strings for PDF StandardFonts (WinAnsi encoding) so production data
 * with currency symbols, dashes, or non-Latin characters never crashes PDF generation.
 */
function sanitizePdfText(input: string | null | undefined): string {
  if (!input) return '';
  return String(input)
    .replace(/৳/g, 'BDT ')
    .replace(/[–—]/g, '-')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/•/g, '|')
    .replace(/\u00A0/g, ' ')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '?')
    .trim();
}

function formatMoney(amount: number, currency = 'BDT'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `${sanitizePdfText(currency)} ${safe.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

function formatDateTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  } catch {
    return iso;
  }
}

function wrapText(text: string, font: PDFFont, fontSize: number, maxWidth: number): string[] {
  const safe = sanitizePdfText(text);
  if (!safe) return [''];

  const words = safe.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
        current = '';
      }
      // Handle very long unbroken tokens (like long SKUs or UUIDs)
      if (font.widthOfTextAtSize(word, fontSize) > maxWidth) {
        let chunk = '';
        for (const ch of word) {
          if (font.widthOfTextAtSize(chunk + ch, fontSize) <= maxWidth) {
            chunk += ch;
          } else {
            if (chunk) lines.push(chunk);
            chunk = ch;
          }
        }
        current = chunk;
      } else {
        current = word;
      }
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [''];
}

function drawRightAlignedText(
  page: PDFPage,
  text: string,
  rightX: number,
  y: number,
  font: PDFFont,
  size: number,
  color = COLOR_INK
) {
  const safe = sanitizePdfText(text);
  const w = font.widthOfTextAtSize(safe, size);
  page.drawText(safe, { x: rightX - w, y, size, font, color });
}

async function loadBrandLogo(pdfDoc: PDFDocument) {
  const candidatePaths = [
    path.join(process.cwd(), 'public', 'icons', 'icon-192x192.png'),
    path.join(process.cwd(), 'frontend', 'public', 'icons', 'icon-192x192.png'),
    path.join(process.cwd(), 'public', 'apple-icon.png')
  ];

  for (const p of candidatePaths) {
    try {
      if (fs.existsSync(p)) {
        const bytes = fs.readFileSync(p);
        return await pdfDoc.embedPng(bytes);
      }
    } catch {
      // Fall through to vector badge fallback
    }
  }
  return null;
}

export async function generateOrderMemoPdf(memo: OrderMemoData): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`Zibonbaba Order Memo - ${memo.order.shortCode}`);
  pdfDoc.setAuthor(memo.business.name);
  pdfDoc.setSubject(`Order Memo ${memo.memoNumber} for Order ${memo.order.id}`);
  pdfDoc.setCreator('Zibonbaba.com Order Memo System');
  pdfDoc.setCreationDate(new Date());

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const logoImage = await loadBrandLogo(pdfDoc);

  // Table column geometry (total width = 515.28 pt)
  const colWidths = {
    idx: 26,
    product: 205,
    sku: 96,
    qty: 40,
    unitPrice: 74,
    total: CONTENT_WIDTH - (26 + 205 + 96 + 40 + 74) // ~74.28
  };
  const colX = {
    idx: MARGIN_X,
    product: MARGIN_X + colWidths.idx,
    sku: MARGIN_X + colWidths.idx + colWidths.product,
    qty: MARGIN_X + colWidths.idx + colWidths.product + colWidths.sku,
    unitPrice: MARGIN_X + colWidths.idx + colWidths.product + colWidths.sku + colWidths.qty,
    total: MARGIN_X + colWidths.idx + colWidths.product + colWidths.sku + colWidths.qty + colWidths.unitPrice
  };

  let page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  let y = PAGE_HEIGHT - MARGIN_TOP;

  const drawTopAccentBar = (p: PDFPage) => {
    p.drawRectangle({
      x: 0,
      y: PAGE_HEIGHT - 5,
      width: PAGE_WIDTH,
      height: 5,
      color: COLOR_GOLD
    });
  };

  const drawTableHeader = (p: PDFPage, startY: number): number => {
    const headerHeight = 22;
    p.drawRectangle({
      x: MARGIN_X,
      y: startY - headerHeight,
      width: CONTENT_WIDTH,
      height: headerHeight,
      color: COLOR_HEADER_BG,
      borderColor: COLOR_BORDER,
      borderWidth: 0.75
    });

    const textY = startY - 14.5;
    p.drawText('#', { x: colX.idx + 6, y: textY, size: 8.5, font: fontBold, color: COLOR_INK });
    p.drawText('PRODUCT', { x: colX.product + 6, y: textY, size: 8.5, font: fontBold, color: COLOR_INK });
    p.drawText('SKU', { x: colX.sku + 6, y: textY, size: 8.5, font: fontBold, color: COLOR_INK });
    drawRightAlignedText(p, 'QTY', colX.qty + colWidths.qty - 6, textY, fontBold, 8.5, COLOR_INK);
    drawRightAlignedText(p, 'UNIT PRICE', colX.unitPrice + colWidths.unitPrice - 6, textY, fontBold, 8.5, COLOR_INK);
    drawRightAlignedText(p, 'TOTAL', colX.total + colWidths.total - 6, textY, fontBold, 8.5, COLOR_INK);

    return startY - headerHeight;
  };

  const startContinuationPage = (withTableHeader: boolean) => {
    page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    drawTopAccentBar(page);
    y = PAGE_HEIGHT - MARGIN_TOP;

    page.drawText(sanitizePdfText(`${memo.business.name} - ORDER MEMO (CONTINUED)`), {
      x: MARGIN_X,
      y: y - 10,
      size: 10,
      font: fontBold,
      color: COLOR_INK
    });
    drawRightAlignedText(
      page,
      `Memo: ${memo.memoNumber}  |  Order: ${memo.order.shortCode}`,
      PAGE_WIDTH - MARGIN_X,
      y - 10,
      fontRegular,
      8.5,
      COLOR_MUTED
    );

    y -= 18;
    page.drawLine({
      start: { x: MARGIN_X, y },
      end: { x: PAGE_WIDTH - MARGIN_X, y },
      thickness: 0.75,
      color: COLOR_BORDER
    });
    y -= 14;

    if (withTableHeader) {
      y = drawTableHeader(page, y);
    }
  };

  // =========================================================================
  // PAGE 1 HEADER: BUSINESS BRANDING + MEMO METADATA
  // =========================================================================
  drawTopAccentBar(page);

  const logoSize = 36;
  const brandTextX = MARGIN_X + logoSize + 10;

  if (logoImage) {
    page.drawImage(logoImage, {
      x: MARGIN_X,
      y: y - logoSize + 4,
      width: logoSize,
      height: logoSize
    });
  } else {
    page.drawRectangle({
      x: MARGIN_X,
      y: y - logoSize + 4,
      width: logoSize,
      height: logoSize,
      color: COLOR_GOLD
    });
    page.drawText('Z', {
      x: MARGIN_X + 11,
      y: y - logoSize + 14,
      size: 20,
      font: fontBold,
      color: COLOR_INK
    });
  }

  page.drawText(sanitizePdfText(memo.business.name), {
    x: brandTextX,
    y: y - 8,
    size: 16,
    font: fontBold,
    color: COLOR_INK
  });

  let leftInfoY = y - 22;
  const businessLines = [
    `Phone: ${memo.business.phone}  |  Email: ${memo.business.email}`,
    `Website: ${memo.business.website}`
  ];
  if (memo.business.address) {
    businessLines.push(`Address: ${memo.business.address}`);
  }
  for (const line of businessLines) {
    const wrapped = wrapText(line, fontRegular, 8.2, 270);
    for (const wl of wrapped) {
      page.drawText(wl, { x: brandTextX, y: leftInfoY, size: 8.2, font: fontRegular, color: COLOR_MUTED });
      leftInfoY -= 11;
    }
  }

  // Right side: Document heading + Memo metadata
  const rightEdge = PAGE_WIDTH - MARGIN_X;
  drawRightAlignedText(page, 'ORDER MEMO / INVOICE', rightEdge, y - 6, fontBold, 14, COLOR_INK);

  const metaRows: Array<[string, string]> = [
    ['Memo No:', memo.memoNumber],
    ['Order ID:', memo.order.shortCode],
    ['Order Date:', formatDateTime(memo.order.createdAt)],
    ['Memo Date:', formatDateTime(memo.memoGeneratedAt)],
    ['Order Status:', memo.order.status]
  ];

  let rightMetaY = y - 22;
  for (const [label, val] of metaRows) {
    const valSafe = sanitizePdfText(val);
    const valWidth = fontBold.widthOfTextAtSize(valSafe, 8.2);
    const labelSafe = sanitizePdfText(label);
    const labelWidth = fontRegular.widthOfTextAtSize(labelSafe, 8.2);

    page.drawText(labelSafe, {
      x: rightEdge - valWidth - labelWidth - 6,
      y: rightMetaY,
      size: 8.2,
      font: fontRegular,
      color: COLOR_MUTED
    });
    page.drawText(valSafe, {
      x: rightEdge - valWidth,
      y: rightMetaY,
      size: 8.2,
      font: fontBold,
      color: COLOR_INK
    });
    rightMetaY -= 11.5;
  }

  y = Math.min(leftInfoY, rightMetaY) - 10;

  // Divider line
  page.drawLine({
    start: { x: MARGIN_X, y },
    end: { x: rightEdge, y },
    thickness: 1,
    color: COLOR_BORDER
  });
  y -= 14;

  // =========================================================================
  // CUSTOMER & DELIVERY INFORMATION CARDS
  // =========================================================================
  const boxGap = 12;
  const boxWidth = (CONTENT_WIDTH - boxGap) / 2;
  const boxPadding = 10;
  const boxInnerWidth = boxWidth - boxPadding * 2;

  const customerLines: Array<{ text: string; bold?: boolean; muted?: boolean }> = [
    { text: memo.customer.name, bold: true }
  ];
  if (memo.customer.phone) customerLines.push({ text: `Phone: ${memo.customer.phone}` });
  if (memo.customer.email) customerLines.push({ text: `Email: ${memo.customer.email}`, muted: true });
  if (memo.customer.customerAddress) {
    for (const l of wrapText(`Address: ${memo.customer.customerAddress}`, fontRegular, 8.3, boxInnerWidth)) {
      customerLines.push({ text: l });
    }
  } else {
    customerLines.push({ text: 'Address: Not provided on customer profile', muted: true });
  }

  const deliveryLines: Array<{ text: string; bold?: boolean; muted?: boolean }> = [];
  if (memo.customer.deliveryAddress) {
    const labelPrefix = memo.customer.isDeliveryAddressDifferent ? 'Delivery Address: ' : 'Shipping Address: ';
    for (const l of wrapText(`${labelPrefix}${memo.customer.deliveryAddress}`, fontRegular, 8.3, boxInnerWidth)) {
      deliveryLines.push({ text: l });
    }
  } else {
    deliveryLines.push({ text: 'Delivery Address: Same as customer / Not specified', muted: true });
  }
  deliveryLines.push({ text: `Fulfillment Store: ${memo.order.storeName}`, bold: true });
  if (memo.order.branchName) {
    deliveryLines.push({ text: `Branch: ${memo.order.branchName}`, muted: true });
  }
  deliveryLines.push({ text: `Channel: ${memo.order.source}  |  Full Order Ref: ${memo.order.id}`, muted: true });

  // Wrap any long lines in deliveryLines
  const wrappedDeliveryLines: Array<{ text: string; bold?: boolean; muted?: boolean }> = [];
  for (const dl of deliveryLines) {
    const f = dl.bold ? fontBold : fontRegular;
    const parts = wrapText(dl.text, f, 8.3, boxInnerWidth);
    for (const p of parts) {
      wrappedDeliveryLines.push({ text: p, bold: dl.bold, muted: dl.muted });
    }
  }

  const maxInfoLines = Math.max(customerLines.length, wrappedDeliveryLines.length);
  const infoBoxHeight = 26 + maxInfoLines * 11.5 + 8;

  // Left Box: Customer Information
  page.drawRectangle({
    x: MARGIN_X,
    y: y - infoBoxHeight,
    width: boxWidth,
    height: infoBoxHeight,
    borderColor: COLOR_BORDER,
    borderWidth: 0.75
  });
  page.drawText('CUSTOMER INFORMATION', {
    x: MARGIN_X + boxPadding,
    y: y - 15,
    size: 8,
    font: fontBold,
    color: COLOR_MUTED
  });
  let cy = y - 29;
  for (const cl of customerLines) {
    page.drawText(sanitizePdfText(cl.text), {
      x: MARGIN_X + boxPadding,
      y: cy,
      size: 8.3,
      font: cl.bold ? fontBold : fontRegular,
      color: cl.muted ? COLOR_MUTED : COLOR_INK
    });
    cy -= 11.5;
  }

  // Right Box: Delivery & Fulfillment
  const rightBoxX = MARGIN_X + boxWidth + boxGap;
  page.drawRectangle({
    x: rightBoxX,
    y: y - infoBoxHeight,
    width: boxWidth,
    height: infoBoxHeight,
    borderColor: COLOR_BORDER,
    borderWidth: 0.75
  });
  page.drawText('DELIVERY & FULFILLMENT', {
    x: rightBoxX + boxPadding,
    y: y - 15,
    size: 8,
    font: fontBold,
    color: COLOR_MUTED
  });
  let dy = y - 29;
  for (const dl of wrappedDeliveryLines) {
    page.drawText(sanitizePdfText(dl.text), {
      x: rightBoxX + boxPadding,
      y: dy,
      size: 8.3,
      font: dl.bold ? fontBold : fontRegular,
      color: dl.muted ? COLOR_MUTED : COLOR_INK
    });
    dy -= 11.5;
  }

  y = y - infoBoxHeight - 16;

  // =========================================================================
  // PRODUCT DETAILS TABLE (WITH AUTOMATIC MULTI-PAGE SUPPORT)
  // =========================================================================
  page.drawText(`ORDER ITEMS (${memo.items.length})`, {
    x: MARGIN_X,
    y,
    size: 9,
    font: fontBold,
    color: COLOR_INK
  });
  y -= 8;
  y = drawTableHeader(page, y);

  if (memo.items.length === 0) {
    const emptyHeight = 26;
    page.drawRectangle({
      x: MARGIN_X,
      y: y - emptyHeight,
      width: CONTENT_WIDTH,
      height: emptyHeight,
      borderColor: COLOR_BORDER,
      borderWidth: 0.5
    });
    page.drawText('No items recorded on this order.', {
      x: MARGIN_X + 10,
      y: y - 16,
      size: 8.5,
      font: fontRegular,
      color: COLOR_MUTED
    });
    y -= emptyHeight;
  } else {
    for (let i = 0; i < memo.items.length; i++) {
      const item = memo.items[i];
      const nameLines = wrapText(item.productName, fontBold, 8.5, colWidths.product - 12);
      const variantLines = item.variantSummary
        ? wrapText(item.variantSummary, fontRegular, 7.5, colWidths.product - 12)
        : [];
      const skuLines = wrapText(item.sku, fontRegular, 8, colWidths.sku - 12);

      const productBlockLines = nameLines.length + variantLines.length;
      const maxRowLines = Math.max(productBlockLines, skuLines.length, 1);
      const rowHeight = Math.max(22, maxRowLines * 11 + 10);

      // Page break before row if needed
      if (y - rowHeight < MARGIN_BOTTOM + 12) {
        startContinuationPage(true);
      }

      const rowBottomY = y - rowHeight;

      // Subtle alternating row tint
      if (i % 2 === 1) {
        page.drawRectangle({
          x: MARGIN_X,
          y: rowBottomY,
          width: CONTENT_WIDTH,
          height: rowHeight,
          color: COLOR_ROW_ALT
        });
      }

      // Row border
      page.drawRectangle({
        x: MARGIN_X,
        y: rowBottomY,
        width: CONTENT_WIDTH,
        height: rowHeight,
        borderColor: COLOR_BORDER,
        borderWidth: 0.5
      });

      const firstLineY = y - 13.5;

      // Index
      page.drawText(String(i + 1), {
        x: colX.idx + 6,
        y: firstLineY,
        size: 8.2,
        font: fontRegular,
        color: COLOR_MUTED
      });

      // Product Name + Variant Summary
      let py = firstLineY;
      for (const nl of nameLines) {
        page.drawText(nl, {
          x: colX.product + 6,
          y: py,
          size: 8.5,
          font: fontBold,
          color: COLOR_INK
        });
        py -= 11;
      }
      for (const vl of variantLines) {
        page.drawText(vl, {
          x: colX.product + 6,
          y: py,
          size: 7.5,
          font: fontRegular,
          color: COLOR_MUTED
        });
        py -= 10;
      }

      // SKU
      let sy = firstLineY;
      for (const sl of skuLines) {
        page.drawText(sl, {
          x: colX.sku + 6,
          y: sy,
          size: 8,
          font: fontRegular,
          color: COLOR_MUTED
        });
        sy -= 10.5;
      }

      // Quantity, Unit Price, Line Total
      drawRightAlignedText(
        page,
        String(item.quantity),
        colX.qty + colWidths.qty - 6,
        firstLineY,
        fontBold,
        8.5,
        COLOR_INK
      );
      drawRightAlignedText(
        page,
        formatMoney(item.unitPrice, memo.financials.currency),
        colX.unitPrice + colWidths.unitPrice - 6,
        firstLineY,
        fontRegular,
        8.2,
        COLOR_INK
      );
      drawRightAlignedText(
        page,
        formatMoney(item.lineTotal, memo.financials.currency),
        colX.total + colWidths.total - 6,
        firstLineY,
        fontBold,
        8.5,
        COLOR_INK
      );

      y = rowBottomY;
    }
  }

  y -= 18;

  // =========================================================================
  // FINANCIAL SUMMARY & PAYMENT DETAILS (KEEP TOGETHER ON ONE PAGE)
  // =========================================================================
  const summaryRows: Array<{ label: string; value: string; bold?: boolean }> = [
    { label: 'Subtotal', value: formatMoney(memo.financials.subTotal, memo.financials.currency) }
  ];
  if (memo.financials.discount > 0) {
    summaryRows.push({
      label: 'Discount',
      value: `- ${formatMoney(memo.financials.discount, memo.financials.currency)}`
    });
  }
  summaryRows.push({
    label: 'Delivery Charge',
    value: formatMoney(memo.financials.deliveryCharge, memo.financials.currency)
  });
  if (memo.financials.tax > 0) {
    summaryRows.push({
      label: 'Tax / VAT',
      value: formatMoney(memo.financials.tax, memo.financials.currency)
    });
  }
  if (Math.abs(memo.financials.otherCharges) >= 0.01) {
    summaryRows.push({
      label: 'Other Order Charges',
      value: formatMoney(memo.financials.otherCharges, memo.financials.currency)
    });
  }

  const summaryBlockHeight = Math.max(132, summaryRows.length * 16 + 64);

  if (y - summaryBlockHeight < MARGIN_BOTTOM + 8) {
    startContinuationPage(false);
  }

  const leftSummaryWidth = 250;
  const rightSummaryWidth = CONTENT_WIDTH - leftSummaryWidth - 16;
  const rightSummaryX = MARGIN_X + leftSummaryWidth + 16;

  // Left: Payment Status & Accounting Note
  page.drawRectangle({
    x: MARGIN_X,
    y: y - summaryBlockHeight,
    width: leftSummaryWidth,
    height: summaryBlockHeight,
    borderColor: COLOR_BORDER,
    borderWidth: 0.75
  });

  page.drawText('PAYMENT INFORMATION', {
    x: MARGIN_X + 10,
    y: y - 16,
    size: 8,
    font: fontBold,
    color: COLOR_MUTED
  });

  const payStatusColor =
    memo.financials.paymentStatus === 'PAID'
      ? COLOR_GREEN
      : memo.financials.paymentStatus === 'FAILED'
        ? COLOR_RED
        : COLOR_AMBER;

  let payY = y - 32;
  const payRows: Array<[string, string, typeof COLOR_INK]> = [
    ['Payment Method:', memo.financials.paymentMethod, COLOR_INK],
    ['Payment Status:', memo.financials.paymentStatus.replace('_', ' '), payStatusColor],
    ['Amount Paid:', formatMoney(memo.financials.amountPaid, memo.financials.currency), COLOR_INK],
    [
      'Outstanding Balance:',
      formatMoney(memo.financials.outstandingBalance, memo.financials.currency),
      memo.financials.outstandingBalance > 0 ? COLOR_AMBER : COLOR_GREEN
    ]
  ];

  for (const [label, val, color] of payRows) {
    page.drawText(label, { x: MARGIN_X + 10, y: payY, size: 8.3, font: fontRegular, color: COLOR_MUTED });
    drawRightAlignedText(page, val, MARGIN_X + leftSummaryWidth - 10, payY, fontBold, 8.3, color);
    payY -= 15;
  }

  const disclaimerLines = wrapText(
    'Note: This order memo reflects saved order and payment records. Memo generation does not constitute payment confirmation unless Payment Status is PAID.',
    fontRegular,
    7.2,
    leftSummaryWidth - 20
  );
  let discY = payY - 4;
  for (const dl of disclaimerLines) {
    page.drawText(dl, { x: MARGIN_X + 10, y: discY, size: 7.2, font: fontRegular, color: COLOR_LIGHT_TEXT });
    discY -= 9.5;
  }

  // Right: Financial Totals
  page.drawRectangle({
    x: rightSummaryX,
    y: y - summaryBlockHeight,
    width: rightSummaryWidth,
    height: summaryBlockHeight,
    borderColor: COLOR_BORDER,
    borderWidth: 0.75
  });

  page.drawText('FINANCIAL SUMMARY', {
    x: rightSummaryX + 10,
    y: y - 16,
    size: 8,
    font: fontBold,
    color: COLOR_MUTED
  });

  let finY = y - 33;
  for (const row of summaryRows) {
    page.drawText(sanitizePdfText(row.label), {
      x: rightSummaryX + 10,
      y: finY,
      size: 8.6,
      font: fontRegular,
      color: COLOR_MUTED
    });
    drawRightAlignedText(
      page,
      row.value,
      rightSummaryX + rightSummaryWidth - 10,
      finY,
      fontBold,
      8.6,
      COLOR_INK
    );
    finY -= 16;
  }

  // Grand Total Band
  const grandTotalY = y - summaryBlockHeight + 14;
  page.drawLine({
    start: { x: rightSummaryX + 10, y: grandTotalY + 18 },
    end: { x: rightSummaryX + rightSummaryWidth - 10, y: grandTotalY + 18 },
    thickness: 1,
    color: COLOR_INK
  });

  page.drawText('GRAND TOTAL', {
    x: rightSummaryX + 10,
    y: grandTotalY + 2,
    size: 10,
    font: fontBold,
    color: COLOR_INK
  });
  drawRightAlignedText(
    page,
    formatMoney(memo.financials.grandTotal, memo.financials.currency),
    rightSummaryX + rightSummaryWidth - 10,
    grandTotalY + 2,
    fontBold,
    11,
    COLOR_INK
  );

  // =========================================================================
  // FOOTER & PAGE NUMBERS ON EVERY PAGE
  // =========================================================================
  const pages = pdfDoc.getPages();
  const totalPages = pages.length;

  pages.forEach((p, idx) => {
    const footerLineY = MARGIN_BOTTOM - 16;
    p.drawLine({
      start: { x: MARGIN_X, y: footerLineY },
      end: { x: PAGE_WIDTH - MARGIN_X, y: footerLineY },
      thickness: 0.5,
      color: COLOR_BORDER
    });

    const footerLeft = sanitizePdfText(
      `${memo.business.name}  |  Support: ${memo.business.phone}  |  ${memo.business.email}`
    );
    p.drawText(footerLeft, {
      x: MARGIN_X,
      y: footerLineY - 12,
      size: 7.5,
      font: fontRegular,
      color: COLOR_LIGHT_TEXT
    });

    const footerRight =
      totalPages > 1
        ? `Page ${idx + 1} of ${totalPages}`
        : `Memo ${memo.memoNumber}`;
    drawRightAlignedText(p, footerRight, PAGE_WIDTH - MARGIN_X, footerLineY - 12, fontBold, 7.5, COLOR_MUTED);
  });

  return pdfDoc.save();
}
