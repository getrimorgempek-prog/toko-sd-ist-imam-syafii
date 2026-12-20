import { formatRupiah } from './cartCheckout';
import { formatJakartaDateTime, triggerBrowserDownload, type StoreReport } from './reporting';

const TEXT_ENCODER = new TextEncoder();

const METHOD_LABEL: Record<string, string> = {
  cash: 'Tunai',
  transfer: 'Transfer',
  qris: 'QRIS',
};

function sanitizePdfText(value: string): string {
  // Normalisasi karakter non-ASCII agar Helvetica built-in PDF 1.4 selalu valid
  const normalized = value
    .replace(/–|—/g, '-')
    .replace(/·/g, '|')
    .replace(/×/g, 'x')
    .replace(/[^\x20-\x7E]/g, ' ');
  return normalized.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

interface PdfLine {
  text: string;
  size: number;
  bold?: boolean;
  gapBefore?: number;
  gapAfter?: number;
}

function wrapLine(text: string, maxChars: number): string[] {
  if (text.length <= maxChars) return [text];
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Menghasilkan berkas PDF 1.4 asli (A4, multi-halaman otomatis) tanpa dependensi eksternal.
 */
export function generateReportPdfBytes(report: StoreReport): Uint8Array {
  const lines: PdfLine[] = [
    { text: `LAPORAN ${report.storeName.toUpperCase()}`, size: 14, bold: true, gapAfter: 2 },
    { text: `Periode: ${report.periodLabel} (${report.timezone} / WIB)`, size: 10 },
    { text: `Waktu Ekspor: ${report.exportedAtLabel}`, size: 9, gapAfter: 10 },

    { text: '1. RINGKASAN KEUANGAN & PERSEDIAAN', size: 11, bold: true, gapBefore: 4, gapAfter: 4 },
    { text: `Omzet Kotor                 : ${formatRupiah(report.grossSales)}`, size: 10 },
    { text: `Refund / Retur              : -${formatRupiah(report.totalRefunded)}`, size: 10 },
    { text: `Omzet Bersih                : ${formatRupiah(report.netSales)}`, size: 10, bold: true },
    { text: `HPP Bersih                  : ${formatRupiah(report.netCogs)}`, size: 10 },
    { text: `Laba Kotor                  : ${formatRupiah(report.grossProfit)}`, size: 10, bold: true },
    {
      text: `Pembelian Diterima          : ${report.totalPurchasedReceivedQty} unit | ${formatRupiah(report.totalPurchasedReceivedCost)}`,
      size: 10,
    },
    { text: `Pesanan Menunggu Pengambilan: ${report.waitingPickupCount} pesanan`, size: 10 },
    { text: `Varian Stok Menipis         : ${report.lowStockCount} varian`, size: 10 },
    {
      text: `Total Nilai Persediaan      : ${formatRupiah(report.totalInventoryValue)}`,
      size: 10,
      gapAfter: 10,
    },

    { text: '2. RINCIAN METODE PEMBAYARAN (OMZET BERSIH)', size: 11, bold: true, gapAfter: 4 },
    { text: `Tunai                       : ${formatRupiah(report.paymentBreakdown.cash)}`, size: 10 },
    {
      text: `Transfer Bank               : ${formatRupiah(report.paymentBreakdown.transfer)}`,
      size: 10,
    },
    {
      text: `QRIS                        : ${formatRupiah(report.paymentBreakdown.qris)}`,
      size: 10,
      gapAfter: 10,
    },

    { text: '3. DAFTAR PENJUALAN & PEMBALIKAN', size: 11, bold: true, gapAfter: 4 },
  ];

  if (report.recognizedSales.length === 0 && report.periodReversals.length === 0) {
    lines.push({ text: 'Tidak ada transaksi penjualan atau retur pada periode ini.', size: 9 });
  } else {
    for (const s of report.recognizedSales) {
      const rowText = `${s.orderNumber} | ${METHOD_LABEL[s.paymentMethod] || s.paymentMethod} | ${formatJakartaDateTime(s.paidAt || s.createdAt)} | Omzet ${formatRupiah(s.totalAmount)} | HPP ${formatRupiah(s.totalCogs)} | Laba ${formatRupiah(s.totalAmount - s.totalCogs)}`;
      for (const wrapped of wrapLine(rowText, 92)) {
        lines.push({ text: wrapped, size: 8.5 });
      }
    }
    for (const r of report.periodReversals) {
      const kind = r.type === 'cancel_paid_unpicked' ? 'Batal Lunas' : 'Retur';
      const rowText = `${r.id} (${kind} ${r.orderNumber}) | Refund -${formatRupiah(r.refundAmount)} | HPP -${formatRupiah(r.cogsReversed)} | ${r.reason}`;
      for (const wrapped of wrapLine(rowText, 92)) {
        lines.push({ text: wrapped, size: 8.5 });
      }
    }
  }
  lines.push({
    text: `TOTAL PENJUALAN: Omzet ${formatRupiah(report.netSales)} | HPP ${formatRupiah(report.netCogs)} | Laba ${formatRupiah(report.grossProfit)}`,
    size: 9.5,
    bold: true,
    gapBefore: 3,
    gapAfter: 10,
  });

  lines.push({ text: '4. PENERIMAAN PEMBELIAN STOK', size: 11, bold: true, gapAfter: 4 });
  if (report.periodReceipts.length === 0) {
    lines.push({ text: 'Tidak ada penerimaan pembelian pada periode ini.', size: 9 });
  } else {
    for (const rcp of report.periodReceipts) {
      const rowText = `${rcp.receivedDate} | ${rcp.purchaseReference} (${rcp.id}) | ${rcp.totalReceivedQty} unit | ${formatRupiah(rcp.totalReceivedCost)}`;
      for (const wrapped of wrapLine(rowText, 92)) {
        lines.push({ text: wrapped, size: 8.5 });
      }
    }
  }
  lines.push({
    text: `TOTAL PEMBELIAN DITERIMA: ${report.totalPurchasedReceivedQty} unit | ${formatRupiah(report.totalPurchasedReceivedCost)}`,
    size: 9.5,
    bold: true,
    gapBefore: 3,
    gapAfter: 10,
  });

  lines.push({ text: '5. RINGKASAN POSISI STOK', size: 11, bold: true, gapAfter: 4 });
  const lowRows = report.stockRows.filter((r) => r.isLowStock);
  lines.push({
    text: `Jumlah varian tercatat: ${report.stockRows.length} | Menipis: ${lowRows.length} | Nilai total: ${formatRupiah(report.totalInventoryValue)}`,
    size: 9,
    gapAfter: 3,
  });
  for (const row of report.stockRows.slice(0, 35)) {
    const status = row.isLowStock ? 'MENIPIS' : 'AMAN';
    const text = `${row.productName} - ${row.variantLabel} | Fisik ${row.physicalStock} | Tersedia ${row.availableStock} | Modal ${formatRupiah(row.averageCost)} | ${status}`;
    for (const wrapped of wrapLine(text, 92)) {
      lines.push({ text: wrapped, size: 8 });
    }
  }
  if (report.stockRows.length > 35) {
    lines.push({
      text: `... dan ${report.stockRows.length - 35} varian lainnya (lihat berkas Excel untuk daftar lengkap).`,
      size: 8,
    });
  }

  // Paginasi ke halaman A4 (595 x 842 pt)
  const pageHeight = 842;
  const pageWidth = 595;
  const marginX = 44;
  const topY = pageHeight - 48;
  const bottomY = 48;

  const pages: string[][] = [];
  let currentCmds: string[] = [];
  let y = topY;

  for (const line of lines) {
    const needed = (line.gapBefore || 0) + line.size + 4 + (line.gapAfter || 0);
    if (y - needed < bottomY && currentCmds.length > 0) {
      pages.push(currentCmds);
      currentCmds = [];
      y = topY;
    }
    y -= line.gapBefore || 0;
    const fontKey = line.bold ? '/F2' : '/F1';
    currentCmds.push(
      `BT ${fontKey} ${line.size} Tf 1 0 0 1 ${marginX} ${y.toFixed(1)} Tm (${sanitizePdfText(line.text)}) Tj ET`,
    );
    y -= line.size + 4 + (line.gapAfter || 0);
  }
  if (currentCmds.length > 0) {
    pages.push(currentCmds);
  }

  // Susun objek PDF 1.4:
  // 1: Catalog, 2: Pages, 3: Helvetica, 4: Helvetica-Bold
  // kemudian untuk tiap halaman: Page obj + Content obj
  const objects: string[] = [];
  const pageObjectNumbers: number[] = [];

  objects.push('<< /Type /Catalog /Pages 2 0 R >>');
  objects.push(''); // placeholder Pages
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');

  pages.forEach((cmds, idx) => {
    const footer = `BT /F1 8 Tf 1 0 0 1 ${marginX} 26 Tm (${sanitizePdfText(`Halaman ${idx + 1} dari ${pages.length} | ${report.storeName} | ${report.exportedAtLabel}`)}) Tj ET`;
    const stream = [...cmds, footer].join('\n');
    const streamLen = TEXT_ENCODER.encode(stream).length;
    const pageObjNum = objects.length + 1;
    const contentObjNum = pageObjNum + 1;
    pageObjectNumbers.push(pageObjNum);

    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObjNum} 0 R >>`,
    );
    objects.push(`<< /Length ${streamLen} >>\nstream\n${stream}\nendstream`);
  });

  objects[1] = `<< /Type /Pages /Kids [${pageObjectNumbers.map((n) => `${n} 0 R`).join(' ')}] /Count ${pageObjectNumbers.length} >>`;

  const chunks: string[] = ['%PDF-1.4\n'];
  const offsets: number[] = [0];
  let byteOffset = TEXT_ENCODER.encode(chunks[0]).length;

  objects.forEach((obj, idx) => {
    offsets.push(byteOffset);
    const entry = `${idx + 1} 0 obj\n${obj}\nendobj\n`;
    chunks.push(entry);
    byteOffset += TEXT_ENCODER.encode(entry).length;
  });

  const xrefOffset = byteOffset;
  chunks.push(`xref\n0 ${objects.length + 1}\n`);
  chunks.push('0000000000 65535 f \n');
  for (let i = 1; i <= objects.length; i += 1) {
    chunks.push(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  chunks.push(
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`,
  );

  return TEXT_ENCODER.encode(chunks.join(''));
}

export function downloadReportPdf(report: StoreReport): string {
  const filename = `laporan-toko-sd-ist-${report.fromDate}_${report.toDate}.pdf`;
  const bytes = generateReportPdfBytes(report);
  triggerBrowserDownload(bytes, filename, 'application/pdf');
  return filename;
}
