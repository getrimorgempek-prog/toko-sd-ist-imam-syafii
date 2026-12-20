import { formatJakartaDateTime, triggerBrowserDownload, type StoreReport } from './reporting';

type CellValue = string | number | boolean | null | undefined;

interface ZipEntryInput {
  name: string;
  content: string;
}

const TEXT_ENCODER = new TextEncoder();

// Tabel CRC32 standar (polinomial IEEE 802.3)
const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let j = 0; j < 8; j += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function writeU16(target: Uint8Array, offset: number, value: number) {
  target[offset] = value & 0xff;
  target[offset + 1] = (value >>> 8) & 0xff;
}

function writeU32(target: Uint8Array, offset: number, value: number) {
  target[offset] = value & 0xff;
  target[offset + 1] = (value >>> 8) & 0xff;
  target[offset + 2] = (value >>> 16) & 0xff;
  target[offset + 3] = (value >>> 24) & 0xff;
}

/**
 * Membuat arsip ZIP valid (metode STORE / 0) untuk berkas OpenXML `.xlsx`.
 */
function buildZipArchive(entries: ZipEntryInput[]): Uint8Array {
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = TEXT_ENCODER.encode(entry.name);
    const dataBytes = TEXT_ENCODER.encode(entry.content);
    const checksum = crc32(dataBytes);

    const localHeader = new Uint8Array(30 + nameBytes.length);
    writeU32(localHeader, 0, 0x04034b50); // Local file header signature
    writeU16(localHeader, 4, 20); // Version needed
    writeU16(localHeader, 6, 0x0800); // UTF-8 flag
    writeU16(localHeader, 8, 0); // Method: STORE
    writeU16(localHeader, 10, 0); // Mod time
    writeU16(localHeader, 12, 0x5421); // Mod date
    writeU32(localHeader, 14, checksum);
    writeU32(localHeader, 18, dataBytes.length);
    writeU32(localHeader, 22, dataBytes.length);
    writeU16(localHeader, 26, nameBytes.length);
    writeU16(localHeader, 28, 0);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, dataBytes);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    writeU32(centralHeader, 0, 0x02014b50); // Central directory signature
    writeU16(centralHeader, 4, 20); // Version made by
    writeU16(centralHeader, 6, 20); // Version needed
    writeU16(centralHeader, 8, 0x0800); // UTF-8 flag
    writeU16(centralHeader, 10, 0); // Method: STORE
    writeU16(centralHeader, 12, 0);
    writeU16(centralHeader, 14, 0x5421);
    writeU32(centralHeader, 16, checksum);
    writeU32(centralHeader, 20, dataBytes.length);
    writeU32(centralHeader, 24, dataBytes.length);
    writeU16(centralHeader, 28, nameBytes.length);
    writeU16(centralHeader, 30, 0);
    writeU16(centralHeader, 32, 0);
    writeU16(centralHeader, 34, 0);
    writeU16(centralHeader, 36, 0);
    writeU32(centralHeader, 38, 0);
    writeU32(centralHeader, 42, offset);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
  const eocd = new Uint8Array(22);
  writeU32(eocd, 0, 0x06054b50); // End of central directory signature
  writeU16(eocd, 4, 0);
  writeU16(eocd, 6, 0);
  writeU16(eocd, 8, entries.length);
  writeU16(eocd, 10, entries.length);
  writeU32(eocd, 12, centralSize);
  writeU32(eocd, 16, offset);
  writeU16(eocd, 20, 0);

  const totalSize = offset + centralSize + eocd.length;
  const result = new Uint8Array(totalSize);
  let pos = 0;
  for (const part of localParts) {
    result.set(part, pos);
    pos += part.length;
  }
  for (const part of centralParts) {
    result.set(part, pos);
    pos += part.length;
  }
  result.set(eocd, pos);
  return result;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function colIndexToLetter(index: number): string {
  let n = index;
  let out = '';
  while (n >= 0) {
    out = String.fromCharCode((n % 26) + 65) + out;
    n = Math.floor(n / 26) - 1;
  }
  return out;
}

function buildWorksheetXml(
  rows: CellValue[][],
  colWidths?: number[],
  headerRowIndex = 0,
): string {
  const colsXml = colWidths
    ? `<cols>${colWidths
        .map((w, idx) => `<col min="${idx + 1}" max="${idx + 1}" width="${w}" customWidth="1"/>`)
        .join('')}</cols>`
    : '';

  const rowsXml = rows
    .map((row, rIdx) => {
      const rowNum = rIdx + 1;
      const isHeader = rIdx === headerRowIndex;
      const cellsXml = row
        .map((val, cIdx) => {
          const ref = `${colIndexToLetter(cIdx)}${rowNum}`;
          if (val === null || val === undefined || val === '') {
            return '';
          }
          if (typeof val === 'number' && Number.isFinite(val)) {
            const style = isHeader ? '1' : '2';
            return `<c r="${ref}" s="${style}" t="n"><v>${val}</v></c>`;
          }
          const text = String(val);
          const style = isHeader ? '1' : '0';
          return `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(text)}</t></is></c>`;
        })
        .join('');
      return `<row r="${rowNum}">${cellsXml}</row>`;
    })
    .join('');

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    colsXml +
    `<sheetData>${rowsXml}</sheetData>` +
    `</worksheet>`;
}

const METHOD_LABEL: Record<string, string> = {
  cash: 'Tunai',
  transfer: 'Transfer',
  qris: 'QRIS',
};

export function generateReportXlsxBytes(report: StoreReport): Uint8Array {
  const summaryRows: CellValue[][] = [
    ['Laporan', report.storeName],
    ['Periode', report.periodLabel],
    ['Zona Waktu', `${report.timezone} (WIB)`],
    ['Waktu Ekspor', report.exportedAtLabel],
    [],
    ['Indikator', 'Nilai (Rp / Jumlah)'],
    ['Omzet Kotor', report.grossSales],
    ['Refund / Retur', -report.totalRefunded],
    ['Omzet Bersih', report.netSales],
    ['HPP Kotor', report.grossCogs],
    ['Pembalikan HPP', -report.totalCogsReversed],
    ['HPP Bersih', report.netCogs],
    ['Laba Kotor', report.grossProfit],
    ['Pembelian Diterima (Qty)', report.totalPurchasedReceivedQty],
    ['Pembelian Diterima (Rp)', report.totalPurchasedReceivedCost],
    ['Pesanan Menunggu Pengambilan', report.waitingPickupCount],
    ['Varian Stok Menipis', report.lowStockCount],
    ['Total Nilai Persediaan', report.totalInventoryValue],
    [],
    ['Metode Pembayaran', 'Omzet Bersih (Rp)'],
    ['Tunai', report.paymentBreakdown.cash],
    ['Transfer Bank', report.paymentBreakdown.transfer],
    ['QRIS', report.paymentBreakdown.qris],
  ];

  const salesRows: CellValue[][] = [
    ['Tanggal (WIB)', 'Jenis', 'Nomor', 'Metode', 'Status', 'Omzet (Rp)', 'HPP (Rp)', 'Laba Kotor (Rp)', 'Catatan'],
  ];
  for (const s of report.recognizedSales) {
    salesRows.push([
      formatJakartaDateTime(s.paidAt || s.createdAt),
      'Penjualan',
      s.orderNumber,
      METHOD_LABEL[s.paymentMethod] || s.paymentMethod,
      s.paymentStatus === 'refunded' ? 'Lunas (Refund)' : s.pickupStatus === 'picked_up' ? 'Lunas & Diambil' : 'Lunas (Belum Diambil)',
      s.totalAmount,
      s.totalCogs,
      s.totalAmount - s.totalCogs,
      s.buyerName || s.notes || '',
    ]);
  }
  for (const r of report.periodReversals) {
    salesRows.push([
      formatJakartaDateTime(r.reversedAt || r.createdAt),
      r.type === 'cancel_paid_unpicked' ? 'Batal Lunas' : 'Retur',
      r.id,
      r.orderNumber,
      r.resellable ? 'Layak jual kembali' : 'Barang rusak',
      -r.refundAmount,
      -r.cogsReversed,
      -(r.refundAmount - r.cogsReversed),
      r.reason,
    ]);
  }
  salesRows.push([
    'TOTAL',
    '',
    '',
    '',
    '',
    report.netSales,
    report.netCogs,
    report.grossProfit,
    'Sama dengan layar Laporan',
  ]);

  const purchaseRows: CellValue[][] = [
    ['Tanggal Terima', 'Ref PO', 'ID Penerimaan', 'Total Unit', 'Total Nilai (Rp)', 'Catatan'],
  ];
  for (const rcp of report.periodReceipts) {
    purchaseRows.push([
      rcp.receivedDate,
      rcp.purchaseReference,
      rcp.id,
      rcp.totalReceivedQty,
      rcp.totalReceivedCost,
      rcp.notes || '',
    ]);
  }
  purchaseRows.push([
    'TOTAL',
    '',
    '',
    report.totalPurchasedReceivedQty,
    report.totalPurchasedReceivedCost,
    'Sama dengan layar Laporan',
  ]);

  const stockRows: CellValue[][] = [
    ['Produk', 'Varian', 'Fisik', 'Lunas Belum Diambil', 'Tersedia', 'Rusak', 'Modal Rata-rata (Rp)', 'Nilai Persediaan (Rp)', 'Status'],
  ];
  for (const row of report.stockRows) {
    stockRows.push([
      row.productName,
      row.variantLabel,
      row.physicalStock,
      row.paidUnpicked,
      row.availableStock,
      row.damagedStock,
      row.averageCost,
      row.inventoryValue,
      row.isLowStock ? 'Menipis' : 'Aman',
    ]);
  }
  stockRows.push([
    'TOTAL',
    '',
    report.stockRows.reduce((s, r) => s + r.physicalStock, 0),
    report.stockRows.reduce((s, r) => s + r.paidUnpicked, 0),
    report.stockRows.reduce((s, r) => s + r.availableStock, 0),
    report.stockRows.reduce((s, r) => s + r.damagedStock, 0),
    '',
    report.totalInventoryValue,
    '',
  ]);

  const movementRows: CellValue[][] = [
    ['Waktu (WIB)', 'Jenis', 'Produk ID', 'Varian ID', 'Qty', 'Delta Fisik', 'Delta Tersedia', 'Alasan'],
  ];
  for (const m of report.periodMovements) {
    movementRows.push([
      formatJakartaDateTime(m.createdAt),
      m.type,
      m.productId,
      m.variantId,
      m.quantity,
      m.physicalDelta,
      m.availableDelta,
      m.reason,
    ]);
  }

  const sheets = [
    { name: 'Ringkasan', xml: buildWorksheetXml(summaryRows, [30, 26], 5) },
    { name: 'Penjualan', xml: buildWorksheetXml(salesRows, [20, 14, 14, 12, 22, 16, 16, 16, 26], 0) },
    { name: 'Pembelian', xml: buildWorksheetXml(purchaseRows, [16, 16, 20, 12, 18, 28], 0) },
    { name: 'Stok', xml: buildWorksheetXml(stockRows, [28, 16, 10, 18, 10, 10, 20, 20, 12], 0) },
    { name: 'Pergerakan', xml: buildWorksheetXml(movementRows, [20, 16, 20, 16, 8, 12, 14, 30], 0) },
  ];

  const entries: ZipEntryInput[] = [
    {
      name: '[Content_Types].xml',
      content:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
        `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
        `<Default Extension="xml" ContentType="application/xml"/>` +
        `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
        `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
        sheets
          .map(
            (_, idx) =>
              `<Override PartName="/xl/worksheets/sheet${idx + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
          )
          .join('') +
        `</Types>`,
    },
    {
      name: '_rels/.rels',
      content:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
        `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
        `</Relationships>`,
    },
    {
      name: 'xl/workbook.xml',
      content:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
        `<sheets>` +
        sheets
          .map(
            (s, idx) =>
              `<sheet name="${escapeXml(s.name)}" sheetId="${idx + 1}" r:id="rId${idx + 1}"/>`,
          )
          .join('') +
        `</sheets></workbook>`,
    },
    {
      name: 'xl/_rels/workbook.xml.rels',
      content:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
        sheets
          .map(
            (_, idx) =>
              `<Relationship Id="rId${idx + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${idx + 1}.xml"/>`,
          )
          .join('') +
        `<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
        `</Relationships>`,
    },
    {
      name: 'xl/styles.xml',
      content:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
        `<numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0"/></numFmts>` +
        `<fonts count="2">` +
        `<font><sz val="11"/><name val="Calibri"/></font>` +
        `<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>` +
        `</fonts>` +
        `<fills count="3">` +
        `<fill><patternFill patternType="none"/></fill>` +
        `<fill><patternFill patternType="gray125"/></fill>` +
        `<fill><patternFill patternType="solid"><fgColor rgb="FF00664E"/></patternFill></fill>` +
        `</fills>` +
        `<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>` +
        `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
        `<cellXfs count="3">` +
        `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>` +
        `<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>` +
        `<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>` +
        `</cellXfs>` +
        `</styleSheet>`,
    },
    ...sheets.map((s, idx) => ({
      name: `xl/worksheets/sheet${idx + 1}.xml`,
      content: s.xml,
    })),
  ];

  return buildZipArchive(entries);
}

export function downloadReportXlsx(report: StoreReport): string {
  const filename = `laporan-toko-sd-ist-${report.fromDate}_${report.toDate}.xlsx`;
  const bytes = generateReportXlsxBytes(report);
  triggerBrowserDownload(
    bytes,
    filename,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  );
  return filename;
}
