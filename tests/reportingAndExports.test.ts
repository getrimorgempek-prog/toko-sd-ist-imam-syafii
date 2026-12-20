import { describe, expect, it } from 'vitest';
import type {
  InventoryRecord,
  Product,
  PurchaseOrder,
  PurchaseReceipt,
  SaleRecord,
  SaleReversal,
  StockMovement,
} from '../src/types/store';
import { formatRupiah } from '../src/utils/cartCheckout';
import { generateReportPdfBytes } from '../src/utils/exportPdf';
import { generateReportXlsxBytes } from '../src/utils/exportXlsx';
import { applyPurchaseReceipt } from '../src/utils/purchaseEngine';
import {
  buildStoreReport,
  parseAndValidateStoreBackup,
  serializeStoreBackup,
} from '../src/utils/reporting';
import {
  cancelPaidUnpickedSale,
  confirmSalePaid,
  createSaleRecordDraft,
} from '../src/utils/salesEngine';

/**
 * Helper kecil untuk mengekstrak daftar entri ZIP STORE dan isinya guna memverifikasi `.xlsx`.
 */
function readZipEntries(bytes: Uint8Array): Map<string, string> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const decoder = new TextDecoder();
  const entries = new Map<string, string>();
  let offset = 0;

  while (offset + 30 <= bytes.length) {
    const sig = view.getUint32(offset, true);
    if (sig !== 0x04034b50) break;
    const compSize = view.getUint32(offset + 18, true);
    const nameLen = view.getUint16(offset + 26, true);
    const extraLen = view.getUint16(offset + 28, true);
    const nameStart = offset + 30;
    const name = decoder.decode(bytes.slice(nameStart, nameStart + nameLen));
    const dataStart = nameStart + nameLen + extraLen;
    const content = decoder.decode(bytes.slice(dataStart, dataStart + compSize));
    entries.set(name, content);
    offset = dataStart + compSize;
  }

  return entries;
}

function makeScenarioFixtures() {
  const baseProduct: Product = {
    id: 'prod-kemeja-test',
    name: 'Kemeja Uji Laba',
    category: 'seragam',
    gender: 'Putra',
    description: 'Produk uji Tahap 12',
    active: true,
    images: [],
    variants: [{ id: 'var-m', label: 'M', price: 100000, availableStock: 0, active: true }],
  };

  const baseInventory: InventoryRecord = {
    id: 'prod-kemeja-test__var-m',
    productId: 'prod-kemeja-test',
    variantId: 'var-m',
    productName: 'Kemeja Uji Laba',
    variantLabel: 'M',
    physicalStock: 0,
    paidUnpicked: 0,
    availableStock: 0,
    averageCost: 0,
    lowStockThreshold: 2,
    updatedAt: '2026-12-18T02:00:00.000Z',
  };

  const po1: PurchaseOrder = {
    id: 'po-1',
    reference: 'PO-001',
    supplier: 'Penjahit A',
    purchaseDate: '2026-12-18',
    paymentStatus: 'paid',
    status: 'ordered',
    items: [
      {
        productId: 'prod-kemeja-test',
        variantId: 'var-m',
        productName: 'Kemeja Uji Laba',
        variantLabel: 'M',
        orderedQty: 2,
        receivedQty: 0,
        unitCost: 70000,
      },
    ],
    totalCost: 140000,
    createdAt: '2026-12-18T02:00:00.000Z',
    updatedAt: '2026-12-18T02:00:00.000Z',
  };

  const po2: PurchaseOrder = {
    id: 'po-2',
    reference: 'PO-002',
    supplier: 'Penjahit B',
    purchaseDate: '2026-12-19',
    paymentStatus: 'paid',
    status: 'ordered',
    items: [
      {
        productId: 'prod-kemeja-test',
        variantId: 'var-m',
        productName: 'Kemeja Uji Laba',
        variantLabel: 'M',
        orderedQty: 2,
        receivedQty: 0,
        unitCost: 80000,
      },
    ],
    totalCost: 160000,
    createdAt: '2026-12-19T02:00:00.000Z',
    updatedAt: '2026-12-19T02:00:00.000Z',
  };

  // Terima 2 unit @Rp70.000
  const r1 = applyPurchaseReceipt({
    purchase: po1,
    existingReceipts: [],
    inventory: [baseInventory],
    products: [baseProduct],
    receiptQuantities: { 'prod-kemeja-test__var-m': 2 },
    actionId: 'act-r1',
    receivedDate: '2026-12-18',
    nowIso: '2026-12-18T03:00:00.000Z',
  });
  expect(r1.ok).toBe(true);

  // Terima 2 unit @Rp80.000
  const r2 = applyPurchaseReceipt({
    purchase: po2,
    existingReceipts: [r1.receipt!],
    inventory: r1.updatedInventory!,
    products: r1.updatedProducts!,
    receiptQuantities: { 'prod-kemeja-test__var-m': 2 },
    actionId: 'act-r2',
    receivedDate: '2026-12-19',
    nowIso: '2026-12-19T03:00:00.000Z',
  });
  expect(r2.ok).toBe(true);

  // Modal rata-rata harus tepat Rp75.000
  expect(r2.updatedInventory![0].averageCost).toBe(75000);
  expect(r2.updatedInventory![0].physicalStock).toBe(4);
  expect(r2.updatedInventory![0].availableStock).toBe(4);

  // Jual 2 unit @Rp100.000
  const saleDraft = createSaleRecordDraft({
    orderNumber: 'TRX-001',
    source: 'whatsapp',
    paymentMethod: 'transfer',
    buyerName: 'Wali Uji',
    items: [
      {
        productId: 'prod-kemeja-test',
        variantId: 'var-m',
        productName: 'Kemeja Uji Laba',
        variantLabel: 'M',
        quantity: 2,
        unitPrice: 100000,
      },
    ],
    nowIso: '2026-12-20T02:00:00.000Z',
  });

  const paid = confirmSalePaid({
    sale: saleDraft,
    inventory: r2.updatedInventory!,
    products: r2.updatedProducts!,
    actionId: 'act-pay-1',
    payAndPickupNow: false,
    nowIso: '2026-12-20T02:15:00.000Z',
  });
  expect(paid.ok).toBe(true);

  const receipts: PurchaseReceipt[] = [r1.receipt!, r2.receipt!];
  const movements: StockMovement[] = [
    ...r1.newMovements!,
    ...r2.newMovements!,
    ...paid.newMovements!,
  ];

  return {
    products: paid.updatedProducts!,
    inventory: paid.updatedInventory!,
    purchases: [r1.updatedPurchase!, r2.updatedPurchase!],
    receipts,
    sales: [paid.updatedSale!],
    reversals: [] as SaleReversal[],
    movements,
  };
}

describe('Tahap 12 — Laporan, HPP saat lunas, ekspor Excel & PDF, cadangan JSON', () => {
  it('skenario wajib PRD: 2×Rp70.000 + 2×Rp80.000, jual 2×Rp100.000 → laba kotor Rp50.000', () => {
    const data = makeScenarioFixtures();

    expect(data.sales[0].totalAmount).toBe(200000);
    expect(data.sales[0].totalCogs).toBe(150000);
    expect(data.sales[0].grossProfit).toBe(50000);

    const report = buildStoreReport({
      fromDate: '2026-12-18',
      toDate: '2026-12-20',
      sales: data.sales,
      reversals: data.reversals,
      purchases: data.purchases,
      receipts: data.receipts,
      inventory: data.inventory,
      movements: data.movements,
      storeName: "Toko SD IST Imam Syafi'i",
      exportedAt: '2026-12-20T03:00:00.000Z',
    });

    expect(report.grossSales).toBe(200000);
    expect(report.netSales).toBe(200000);
    expect(report.netCogs).toBe(150000);
    expect(report.grossProfit).toBe(50000);
    expect(report.totalPurchasedReceivedQty).toBe(4);
    expect(report.totalPurchasedReceivedCost).toBe(300000);
    expect(report.paymentBreakdown.transfer).toBe(200000);
    expect(report.paymentBreakdown.cash).toBe(0);
    expect(report.paymentBreakdown.qris).toBe(0);
    expect(report.waitingPickupCount).toBe(1);
    expect(report.lowStockCount).toBe(1); // tersedia 2 <= batas 2
    expect(report.totalInventoryValue).toBe(300000); // fisik 4 * modal rata-rata 75.000
  });

  it('ekspor Excel (.xlsx) valid ZIP OpenXML dengan 5 sheet dan total sama persis dengan layar', () => {
    const data = makeScenarioFixtures();
    const report = buildStoreReport({
      fromDate: '2026-12-18',
      toDate: '2026-12-20',
      ...data,
      storeName: "Toko SD IST Imam Syafi'i",
      exportedAt: '2026-12-20T03:00:00.000Z',
    });

    const xlsxBytes = generateReportXlsxBytes(report);
    // Magic bytes ZIP: PK\x03\x04
    expect(xlsxBytes[0]).toBe(0x50);
    expect(xlsxBytes[1]).toBe(0x4b);
    expect(xlsxBytes[2]).toBe(0x03);
    expect(xlsxBytes[3]).toBe(0x04);

    const zipEntries = readZipEntries(xlsxBytes);
    expect(zipEntries.has('[Content_Types].xml')).toBe(true);
    expect(zipEntries.has('xl/workbook.xml')).toBe(true);
    expect(zipEntries.has('xl/worksheets/sheet1.xml')).toBe(true);
    expect(zipEntries.has('xl/worksheets/sheet2.xml')).toBe(true);
    expect(zipEntries.has('xl/worksheets/sheet3.xml')).toBe(true);
    expect(zipEntries.has('xl/worksheets/sheet4.xml')).toBe(true);
    expect(zipEntries.has('xl/worksheets/sheet5.xml')).toBe(true);

    const workbookXml = zipEntries.get('xl/workbook.xml')!;
    expect(workbookXml).toContain('Ringkasan');
    expect(workbookXml).toContain('Penjualan');
    expect(workbookXml).toContain('Pembelian');
    expect(workbookXml).toContain('Stok');
    expect(workbookXml).toContain('Pergerakan');

    const summarySheet = zipEntries.get('xl/worksheets/sheet1.xml')!;
    expect(summarySheet).toContain('<v>200000</v>');
    expect(summarySheet).toContain('<v>150000</v>');
    expect(summarySheet).toContain('<v>50000</v>');
    expect(summarySheet).toContain('<v>300000</v>');
    expect(summarySheet).toContain('WIB');

    const salesSheet = zipEntries.get('xl/worksheets/sheet2.xml')!;
    expect(salesSheet).toContain('TOTAL');
    expect(salesSheet).toContain('<v>200000</v>');
    expect(salesSheet).toContain('<v>150000</v>');
    expect(salesSheet).toContain('<v>50000</v>');
  });

  it('ekspor PDF (%PDF-1.4) valid dengan periode, stempel WIB, dan total sama persis dengan layar', () => {
    const data = makeScenarioFixtures();
    const report = buildStoreReport({
      fromDate: '2026-12-18',
      toDate: '2026-12-20',
      ...data,
      storeName: "Toko SD IST Imam Syafi'i",
      exportedAt: '2026-12-20T03:00:00.000Z',
    });

    const pdfBytes = generateReportPdfBytes(report);
    const pdfText = new TextDecoder().decode(pdfBytes);

    expect(pdfText.startsWith('%PDF-1.4')).toBe(true);
    expect(pdfText.trimEnd().endsWith('%%EOF')).toBe(true);
    expect(pdfText).toContain('WIB');
    expect(pdfText).toContain(report.periodLabel.replace(/–/g, '-'));
    expect(pdfText).toContain(formatRupiah(report.netSales).replace(/\u00a0/g, ' '));
    expect(pdfText).toContain(formatRupiah(report.netCogs).replace(/\u00a0/g, ' '));
    expect(pdfText).toContain(formatRupiah(report.grossProfit).replace(/\u00a0/g, ' '));
    expect(pdfText).toContain(formatRupiah(report.totalPurchasedReceivedCost).replace(/\u00a0/g, ' '));
  });

  it('memfilter tanggal secara ketat dan mengurangi omzet/HPP pada tanggal pembalikan', () => {
    const data = makeScenarioFixtures();
    const cancelled = cancelPaidUnpickedSale({
      sale: data.sales[0],
      existingReversals: [],
      inventory: data.inventory,
      products: data.products,
      reason: 'Wali membatalkan sebelum diambil',
      actionId: 'act-cancel-1',
      nowIso: '2026-12-21T02:00:00.000Z',
    });
    expect(cancelled.ok).toBe(true);

    const sales: SaleRecord[] = [cancelled.updatedSale!];
    const reversals: SaleReversal[] = [cancelled.reversal!];

    // Pada tanggal 20 Des: penjualan masih tercatat penuh
    const day20 = buildStoreReport({
      fromDate: '2026-12-20',
      toDate: '2026-12-20',
      sales,
      reversals,
      purchases: data.purchases,
      receipts: data.receipts,
      inventory: cancelled.updatedInventory!,
      movements: [...data.movements, ...cancelled.newMovements!],
    });
    expect(day20.netSales).toBe(200000);
    expect(day20.netCogs).toBe(150000);
    expect(day20.grossProfit).toBe(50000);
    expect(day20.totalPurchasedReceivedCost).toBe(0);

    // Rentang 20–21 Des: pembalikan menetralkan omzet & HPP menjadi 0
    const day20to21 = buildStoreReport({
      fromDate: '2026-12-20',
      toDate: '2026-12-21',
      sales,
      reversals,
      purchases: data.purchases,
      receipts: data.receipts,
      inventory: cancelled.updatedInventory!,
      movements: [...data.movements, ...cancelled.newMovements!],
    });
    expect(day20to21.grossSales).toBe(200000);
    expect(day20to21.totalRefunded).toBe(200000);
    expect(day20to21.netSales).toBe(0);
    expect(day20to21.netCogs).toBe(0);
    expect(day20to21.grossProfit).toBe(0);
  });

  it('cadangan JSON roundtrip berhasil dan menolak berkas rusak atau versi salah', () => {
    const data = makeScenarioFixtures();
    const json = serializeStoreBackup(
      {
        products: data.products,
        categories: [],
        banners: [],
        settings: {
          storeName: "Toko SD IST Imam Syafi'i",
          address: 'Jl. Sekolah No. 1',
          whatsappNumber: '6281234567890',
          serviceHours: 'Senin–Sabtu 07.00–13.00',
          bankAccountInfo: 'BSI 1234567890',
          cashEnabled: true,
          transferEnabled: true,
          qrisEnabled: false,
        },
        inventory: data.inventory,
        movements: data.movements,
        purchases: data.purchases,
        receipts: data.receipts,
        sales: data.sales,
        reversals: data.reversals,
      },
      '2026-12-20T03:00:00.000Z',
    );

    const restored = parseAndValidateStoreBackup(json);
    expect(restored.schemaVersion).toBe(1);
    expect(restored.data.sales[0].grossProfit).toBe(50000);
    expect(restored.data.settings.whatsappNumber).toBe('6281234567890');

    expect(() => parseAndValidateStoreBackup('{bukan json')).toThrow(/JSON yang valid/);
    expect(() => parseAndValidateStoreBackup('{"schemaVersion":2,"data":{}}')).toThrow(
      /schemaVersion: 1/,
    );
  });
});
