import type {
  BannerItem,
  CategoryItem,
  InventoryRecord,
  PaymentMethod,
  Product,
  PurchaseOrder,
  PurchaseReceipt,
  SaleRecord,
  SaleReversal,
  StockMovement,
  StoreSettings,
} from '../types/store';

export const SCHOOL_TIMEZONE = 'Asia/Jakarta';

const DATE_KEY_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: SCHOOL_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const DATE_TIME_FORMATTER = new Intl.DateTimeFormat('id-ID', {
  timeZone: SCHOOL_TIMEZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const SHORT_LABEL_FORMATTER = new Intl.DateTimeFormat('id-ID', {
  timeZone: SCHOOL_TIMEZONE,
  day: 'numeric',
  month: 'short',
});

export function toJakartaDateKey(input: string | Date): string {
  const date = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) {
    if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input)) {
      return input;
    }
    return DATE_KEY_FORMATTER.format(new Date());
  }
  const parts = DATE_KEY_FORMATTER.formatToParts(date);
  const year = parts.find((p) => p.type === 'year')?.value || '1970';
  const month = parts.find((p) => p.type === 'month')?.value || '01';
  const day = parts.find((p) => p.type === 'day')?.value || '01';
  return `${year}-${month}-${day}`;
}

export function formatJakartaDateTime(input: string | Date = new Date()): string {
  const date = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) return String(input);
  return `${DATE_TIME_FORMATTER.format(date).replace('.', ':')} WIB`;
}

export function formatDateKeyLabel(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
}

export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return utc.toISOString().slice(0, 10);
}

export function getDefaultReportRange(days = 7, now = new Date()): {
  fromDate: string;
  toDate: string;
} {
  const toDate = toJakartaDateKey(now);
  const fromDate = addDaysToDateKey(toDate, -(Math.max(1, days) - 1));
  return { fromDate, toDate };
}

export function getMonthStartDateKey(now = new Date()): string {
  const key = toJakartaDateKey(now);
  return `${key.slice(0, 7)}-01`;
}

export function formatPeriodLabel(fromDate: string, toDate: string): string {
  if (fromDate === toDate) return formatDateKeyLabel(fromDate);
  return `${formatDateKeyLabel(fromDate)} – ${formatDateKeyLabel(toDate)}`;
}

function isInRange(dateKey: string, fromDate: string, toDate: string): boolean {
  return dateKey >= fromDate && dateKey <= toDate;
}

export interface DailySalesPoint {
  dateKey: string;
  label: string;
  netSales: number;
  grossProfit: number;
  transactionCount: number;
}

export interface StockReportRow {
  id: string;
  productId: string;
  variantId: string;
  productName: string;
  variantLabel: string;
  physicalStock: number;
  paidUnpicked: number;
  availableStock: number;
  damagedStock: number;
  averageCost: number;
  inventoryValue: number;
  lowStockThreshold: number;
  isLowStock: boolean;
}

export interface StoreReport {
  storeName: string;
  timezone: typeof SCHOOL_TIMEZONE;
  fromDate: string;
  toDate: string;
  periodLabel: string;
  exportedAtIso: string;
  exportedAtLabel: string;
  grossSales: number;
  grossCogs: number;
  totalRefunded: number;
  totalCogsReversed: number;
  netSales: number;
  netCogs: number;
  grossProfit: number;
  totalPurchasedOrderedCost: number;
  totalPurchasedReceivedQty: number;
  totalPurchasedReceivedCost: number;
  paymentBreakdown: Record<PaymentMethod, number>;
  waitingPickupCount: number;
  lowStockCount: number;
  totalInventoryValue: number;
  recognizedSales: SaleRecord[];
  periodReversals: SaleReversal[];
  periodPurchases: PurchaseOrder[];
  periodReceipts: PurchaseReceipt[];
  periodMovements: StockMovement[];
  stockRows: StockReportRow[];
  dailySeries: DailySalesPoint[];
}

export interface BuildStoreReportInput {
  fromDate: string;
  toDate: string;
  sales: SaleRecord[];
  reversals: SaleReversal[];
  purchases: PurchaseOrder[];
  receipts: PurchaseReceipt[];
  inventory: InventoryRecord[];
  movements: StockMovement[];
  storeName?: string;
  exportedAt?: string | Date;
}

export function buildStoreReport(input: BuildStoreReportInput): StoreReport {
  const fromDate = input.fromDate <= input.toDate ? input.fromDate : input.toDate;
  const toDate = input.fromDate <= input.toDate ? input.toDate : input.fromDate;
  const exportedAtDate =
    input.exportedAt instanceof Date
      ? input.exportedAt
      : input.exportedAt
        ? new Date(input.exportedAt)
        : new Date();
  const exportedAtIso = Number.isNaN(exportedAtDate.getTime())
    ? new Date().toISOString()
    : exportedAtDate.toISOString();

  const salesById = new Map(input.sales.map((s) => [s.id, s]));

  const recognizedSales = input.sales.filter((s) => {
    if (s.paymentStatus !== 'paid' && s.paymentStatus !== 'refunded') return false;
    const key = toJakartaDateKey(s.paidAt || s.createdAt);
    return isInRange(key, fromDate, toDate);
  });

  const periodReversals = input.reversals.filter((r) => {
    const key = toJakartaDateKey(r.reversedAt || r.createdAt);
    return isInRange(key, fromDate, toDate);
  });

  const periodReceipts = input.receipts.filter((rcp) => {
    const key = rcp.receivedDate || toJakartaDateKey(rcp.createdAt);
    return isInRange(key, fromDate, toDate);
  });

  const periodPurchases = input.purchases.filter((po) => {
    const key = po.purchaseDate || toJakartaDateKey(po.createdAt);
    return isInRange(key, fromDate, toDate);
  });

  const periodMovements = input.movements.filter((mov) => {
    const key = toJakartaDateKey(mov.createdAt);
    return isInRange(key, fromDate, toDate);
  });

  const grossSales = recognizedSales.reduce((sum, s) => sum + s.totalAmount, 0);
  const grossCogs = recognizedSales.reduce((sum, s) => sum + s.totalCogs, 0);
  const totalRefunded = periodReversals.reduce((sum, r) => sum + r.refundAmount, 0);
  const totalCogsReversed = periodReversals.reduce((sum, r) => sum + r.cogsReversed, 0);

  const netSales = grossSales - totalRefunded;
  const netCogs = grossCogs - totalCogsReversed;
  const grossProfit = netSales - netCogs;

  const totalPurchasedOrderedCost = periodPurchases.reduce((sum, po) => sum + po.totalCost, 0);
  const totalPurchasedReceivedQty = periodReceipts.reduce(
    (sum, rcp) => sum + rcp.totalReceivedQty,
    0,
  );
  const totalPurchasedReceivedCost = periodReceipts.reduce(
    (sum, rcp) => sum + rcp.totalReceivedCost,
    0,
  );

  const paymentBreakdown: Record<PaymentMethod, number> = {
    cash: 0,
    transfer: 0,
    qris: 0,
  };
  for (const sale of recognizedSales) {
    paymentBreakdown[sale.paymentMethod] += sale.totalAmount;
  }
  for (const rev of periodReversals) {
    const orig = salesById.get(rev.originalSaleId);
    const method: PaymentMethod = orig?.paymentMethod || 'transfer';
    paymentBreakdown[method] -= rev.refundAmount;
  }

  // Seri harian (ambil maksimal 14 hari terakhir dari rentang bila rentang sangat panjang)
  const allDates: string[] = [];
  let cursor = fromDate;
  let guard = 0;
  while (cursor <= toDate && guard < 400) {
    allDates.push(cursor);
    cursor = addDaysToDateKey(cursor, 1);
    guard += 1;
  }
  const visibleDates = allDates.length > 14 ? allDates.slice(allDates.length - 14) : allDates;

  const dayMap = new Map<string, DailySalesPoint>();
  for (const dateKey of visibleDates) {
    const [y, m, d] = dateKey.split('-').map(Number);
    const labelDate = new Date(Date.UTC(y, m - 1, d, 5, 0, 0));
    dayMap.set(dateKey, {
      dateKey,
      label: SHORT_LABEL_FORMATTER.format(labelDate),
      netSales: 0,
      grossProfit: 0,
      transactionCount: 0,
    });
  }

  for (const sale of recognizedSales) {
    const key = toJakartaDateKey(sale.paidAt || sale.createdAt);
    const bucket = dayMap.get(key);
    if (bucket) {
      bucket.netSales += sale.totalAmount;
      bucket.grossProfit += sale.totalAmount - sale.totalCogs;
      bucket.transactionCount += 1;
    }
  }
  for (const rev of periodReversals) {
    const key = toJakartaDateKey(rev.reversedAt || rev.createdAt);
    const bucket = dayMap.get(key);
    if (bucket) {
      bucket.netSales -= rev.refundAmount;
      bucket.grossProfit -= rev.refundAmount - rev.cogsReversed;
    }
  }

  const stockRows: StockReportRow[] = input.inventory.map((inv) => {
    const inventoryValue = inv.physicalStock * inv.averageCost;
    return {
      id: inv.id,
      productId: inv.productId,
      variantId: inv.variantId,
      productName: inv.productName,
      variantLabel: inv.variantLabel,
      physicalStock: inv.physicalStock,
      paidUnpicked: inv.paidUnpicked,
      availableStock: inv.availableStock,
      damagedStock: inv.damagedStock || 0,
      averageCost: inv.averageCost,
      inventoryValue,
      lowStockThreshold: inv.lowStockThreshold,
      isLowStock: inv.availableStock <= inv.lowStockThreshold,
    };
  });

  const lowStockCount = stockRows.filter((row) => row.isLowStock).length;
  const totalInventoryValue = stockRows.reduce((sum, row) => sum + row.inventoryValue, 0);
  const waitingPickupCount = input.sales.filter(
    (s) => s.paymentStatus === 'paid' && s.pickupStatus === 'pending',
  ).length;

  return {
    storeName: input.storeName || "Toko SD IST Imam Syafi'i",
    timezone: SCHOOL_TIMEZONE,
    fromDate,
    toDate,
    periodLabel: formatPeriodLabel(fromDate, toDate),
    exportedAtIso,
    exportedAtLabel: formatJakartaDateTime(exportedAtIso),
    grossSales,
    grossCogs,
    totalRefunded,
    totalCogsReversed,
    netSales,
    netCogs,
    grossProfit,
    totalPurchasedOrderedCost,
    totalPurchasedReceivedQty,
    totalPurchasedReceivedCost,
    paymentBreakdown,
    waitingPickupCount,
    lowStockCount,
    totalInventoryValue,
    recognizedSales,
    periodReversals,
    periodPurchases,
    periodReceipts,
    periodMovements,
    stockRows,
    dailySeries: Array.from(dayMap.values()),
  };
}

export interface StoreBackupData {
  products: Product[];
  categories: CategoryItem[];
  banners: BannerItem[];
  settings: StoreSettings;
  inventory: InventoryRecord[];
  movements: StockMovement[];
  purchases: PurchaseOrder[];
  receipts: PurchaseReceipt[];
  sales: SaleRecord[];
  reversals: SaleReversal[];
}

export interface StoreBackupPayload {
  schemaVersion: 1;
  appName: string;
  timezone: typeof SCHOOL_TIMEZONE;
  exportedAt: string;
  data: StoreBackupData;
}

export function buildStoreBackupPayload(
  data: StoreBackupData,
  exportedAt: string = new Date().toISOString(),
): StoreBackupPayload {
  return {
    schemaVersion: 1,
    appName: "Toko SD IST Imam Syafi'i",
    timezone: SCHOOL_TIMEZONE,
    exportedAt,
    data,
  };
}

export function serializeStoreBackup(
  data: StoreBackupData,
  exportedAt: string = new Date().toISOString(),
): string {
  return JSON.stringify(buildStoreBackupPayload(data, exportedAt), null, 2);
}

const REQUIRED_BACKUP_ARRAYS: Array<keyof StoreBackupData> = [
  'products',
  'categories',
  'banners',
  'inventory',
  'movements',
  'purchases',
  'receipts',
  'sales',
  'reversals',
];

export function parseAndValidateStoreBackup(rawJson: string): StoreBackupPayload {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('Berkas cadangan bukan JSON yang valid.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Struktur cadangan JSON tidak valid.');
  }

  const candidate = parsed as Partial<StoreBackupPayload>;
  if (candidate.schemaVersion !== 1) {
    throw new Error('Versi format cadangan tidak didukung (harus schemaVersion: 1).');
  }

  if (!candidate.data || typeof candidate.data !== 'object') {
    throw new Error('Bagian "data" pada berkas cadangan tidak ditemukan.');
  }

  const data = candidate.data as Partial<StoreBackupData>;
  for (const key of REQUIRED_BACKUP_ARRAYS) {
    if (!Array.isArray(data[key])) {
      throw new Error(`Koleksi "${String(key)}" wajib berupa array pada berkas cadangan.`);
    }
  }

  if (!data.settings || typeof data.settings !== 'object' || !data.settings.storeName) {
    throw new Error('Pengaturan toko ("settings") pada berkas cadangan tidak lengkap.');
  }

  return {
    schemaVersion: 1,
    appName: typeof candidate.appName === 'string' ? candidate.appName : "Toko SD IST Imam Syafi'i",
    timezone: SCHOOL_TIMEZONE,
    exportedAt:
      typeof candidate.exportedAt === 'string' ? candidate.exportedAt : new Date().toISOString(),
    data: data as StoreBackupData,
  };
}

export function triggerBrowserDownload(bytes: Uint8Array, filename: string, mimeType: string) {
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  const blob = new Blob([buffer], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
