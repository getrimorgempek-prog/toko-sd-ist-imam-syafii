import type {
  InventoryRecord,
  PaymentMethod,
  Product,
  SaleLineItem,
  SaleRecord,
  SaleReversal,
  SaleSource,
  StockMovement,
} from '../types/store';
import { calculateWeightedAverageCost } from './purchaseEngine';

export interface SaleTransitionResult {
  ok: boolean;
  duplicate?: boolean;
  error?: string;
  updatedSale?: SaleRecord;
  reversal?: SaleReversal;
  updatedInventory?: InventoryRecord[];
  updatedProducts?: Product[];
  newMovements?: StockMovement[];
}

export function createSaleRecordDraft(input: {
  orderNumber: string;
  source: SaleSource;
  paymentMethod: PaymentMethod;
  items: Array<{
    productId: string;
    variantId: string;
    productName: string;
    variantLabel: string;
    quantity: number;
    unitPrice: number;
  }>;
  buyerName?: string;
  buyerPhone?: string;
  notes?: string;
  nowIso?: string;
}): SaleRecord {
  const now = input.nowIso || new Date().toISOString();
  const saleItems: SaleLineItem[] = input.items.map((item) => ({
    ...item,
    lineTotal: item.quantity * item.unitPrice,
    returnedQty: 0,
  }));
  const totalAmount = saleItems.reduce((sum, i) => sum + i.lineTotal, 0);

  return {
    id: `sale-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    orderNumber: input.orderNumber,
    source: input.source,
    buyerName: input.buyerName?.trim() || undefined,
    buyerPhone: input.buyerPhone?.trim() || undefined,
    paymentMethod: input.paymentMethod,
    paymentStatus: 'unpaid',
    pickupStatus: 'pending',
    items: saleItems,
    totalAmount,
    totalCogs: 0,
    grossProfit: 0,
    processedActionIds: [],
    notes: input.notes?.trim() || undefined,
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Mengonfirmasi pelunasan secara atomik:
 * - Jika `payAndPickupNow === false`: fisik tetap, lunasBelumDiambil +q, tersedia -q.
 * - Jika `payAndPickupNow === true`: fisik -q, lunasBelumDiambil tetap, tersedia -q.
 * Jika satu saja item/varian stoknya kurang, seluruh perubahan dibatalkan!
 */
export function confirmSalePaid(input: {
  sale: SaleRecord;
  inventory: InventoryRecord[];
  products: Product[];
  actionId: string;
  payAndPickupNow?: boolean;
  nowIso?: string;
}): SaleTransitionResult {
  const now = input.nowIso || new Date().toISOString();
  const actionId = input.actionId.trim();

  if (input.sale.processedActionIds.includes(actionId) || input.sale.paymentStatus === 'paid') {
    return {
      ok: false,
      duplicate: true,
      error: 'Pembayaran untuk transaksi ini sudah dikonfirmasi sebelumnya (klik ganda dicegah).',
    };
  }

  if (input.sale.paymentStatus !== 'unpaid') {
    return { ok: false, error: 'Hanya pesanan belum lunas yang dapat dikonfirmasi lunas.' };
  }

  const invById = new Map<string, InventoryRecord>(
    input.inventory.map((rec) => [rec.id, { ...rec }]),
  );
  const prodById = new Map<string, Product>(
    input.products.map((prod) => [
      prod.id,
      { ...prod, variants: prod.variants.map((v) => ({ ...v })) },
    ]),
  );

  // Tahap 1: agregasi total kebutuhan per varian dan cek kecukupan stok secara atomik
  const requiredByKey = new Map<string, { qty: number; label: string }>();
  for (const item of input.sale.items) {
    if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
      return { ok: false, error: 'Jumlah item harus bilangan bulat minimal 1.' };
    }
    const key = `${item.productId}__${item.variantId}`;
    const prev = requiredByKey.get(key);
    requiredByKey.set(key, {
      qty: (prev?.qty || 0) + item.quantity,
      label: `${item.productName} · ${item.variantLabel}`,
    });
  }

  for (const [key, req] of requiredByKey.entries()) {
    const inv = invById.get(key);
    const available = inv ? inv.availableStock : 0;
    if (!inv || available < req.qty) {
      return {
        ok: false,
        error: `Stok ${req.label} tidak cukup (tersedia ${available}, dibutuhkan ${req.qty}). Seluruh perubahan dibatalkan.`,
      };
    }
  }

  // Tahap 2: terapkan perubahan stok & simpan HPP saat lunas
  const updatedItems: SaleLineItem[] = [];
  const newMovements: StockMovement[] = [];
  let totalCogs = 0;

  for (const item of input.sale.items) {
    const key = `${item.productId}__${item.variantId}`;
    const inv = invById.get(key)!;
    const prod = prodById.get(item.productId);
    const variant = prod?.variants.find((v) => v.id === item.variantId);

    const unitCogs = inv.averageCost;
    const lineCogs = unitCogs * item.quantity;
    totalCogs += lineCogs;

    const physicalDelta = input.payAndPickupNow ? -item.quantity : 0;
    const paidUnpickedDelta = input.payAndPickupNow ? 0 : item.quantity;
    const newPhysical = inv.physicalStock + physicalDelta;
    const newPaidUnpicked = inv.paidUnpicked + paidUnpickedDelta;
    const newAvailable = newPhysical - newPaidUnpicked;

    invById.set(key, {
      ...inv,
      physicalStock: newPhysical,
      paidUnpicked: newPaidUnpicked,
      availableStock: newAvailable,
      updatedAt: now,
    });
    if (variant) {
      variant.availableStock = newAvailable;
    }

    updatedItems.push({
      ...item,
      unitCogs,
      lineCogs,
    });

    newMovements.push({
      id: `mov-sale-${Date.now()}-${item.variantId}-${Math.random().toString(36).slice(2, 6)}`,
      productId: item.productId,
      variantId: item.variantId,
      type: input.payAndPickupNow ? 'sale_picked' : 'sale_paid',
      quantity: item.quantity,
      reason: input.payAndPickupNow
        ? `Bayar & ambil ${input.sale.orderNumber}`
        : `Pelunasan ${input.sale.orderNumber} (menunggu pengambilan)`,
      referenceId: input.sale.id,
      physicalDelta,
      paidUnpickedDelta,
      availableDelta: -item.quantity,
      physicalAfter: newPhysical,
      paidUnpickedAfter: newPaidUnpicked,
      availableAfter: newAvailable,
      unitCost: unitCogs,
      createdAt: now,
    });
  }

  const updatedSale: SaleRecord = {
    ...input.sale,
    items: updatedItems,
    paymentStatus: 'paid',
    pickupStatus: input.payAndPickupNow ? 'picked_up' : 'pending',
    totalCogs,
    grossProfit: input.sale.totalAmount - totalCogs,
    processedActionIds: [...input.sale.processedActionIds, actionId],
    paidAt: now,
    pickedUpAt: input.payAndPickupNow ? now : undefined,
    updatedAt: now,
  };

  return {
    ok: true,
    updatedSale,
    updatedInventory: Array.from(invById.values()),
    updatedProducts: Array.from(prodById.values()),
    newMovements,
  };
}

/**
 * Menandai barang lunas sudah diambil: fisik -q, lunasBelumDiambil -q, tersedia TETAP.
 * Omzet tidak bertambah lagi.
 */
export function confirmSalePickedUp(input: {
  sale: SaleRecord;
  inventory: InventoryRecord[];
  products: Product[];
  actionId: string;
  nowIso?: string;
}): SaleTransitionResult {
  const now = input.nowIso || new Date().toISOString();
  const actionId = input.actionId.trim();

  if (input.sale.processedActionIds.includes(actionId) || input.sale.pickupStatus === 'picked_up') {
    return {
      ok: false,
      duplicate: true,
      error: 'Pengambilan untuk transaksi ini sudah dicatat sebelumnya.',
    };
  }

  if (input.sale.paymentStatus !== 'paid' || input.sale.pickupStatus !== 'pending') {
    return { ok: false, error: 'Hanya pesanan lunas yang menunggu pengambilan yang dapat ditandai diambil.' };
  }

  const invById = new Map<string, InventoryRecord>(
    input.inventory.map((rec) => [rec.id, { ...rec }]),
  );
  const prodById = new Map<string, Product>(
    input.products.map((prod) => [
      prod.id,
      { ...prod, variants: prod.variants.map((v) => ({ ...v })) },
    ]),
  );
  const newMovements: StockMovement[] = [];

  for (const item of input.sale.items) {
    const key = `${item.productId}__${item.variantId}`;
    const inv = invById.get(key);
    if (!inv || inv.physicalStock < item.quantity || inv.paidUnpicked < item.quantity) {
      return {
        ok: false,
        error: `Data stok menunggu pengambilan tidak konsisten untuk ${item.productName} · ${item.variantLabel}.`,
      };
    }

    const newPhysical = inv.physicalStock - item.quantity;
    const newPaidUnpicked = inv.paidUnpicked - item.quantity;
    const newAvailable = newPhysical - newPaidUnpicked; // tetap sama

    invById.set(key, {
      ...inv,
      physicalStock: newPhysical,
      paidUnpicked: newPaidUnpicked,
      availableStock: newAvailable,
      updatedAt: now,
    });

    const prod = prodById.get(item.productId);
    const variant = prod?.variants.find((v) => v.id === item.variantId);
    if (variant) variant.availableStock = newAvailable;

    newMovements.push({
      id: `mov-pick-${Date.now()}-${item.variantId}-${Math.random().toString(36).slice(2, 6)}`,
      productId: item.productId,
      variantId: item.variantId,
      type: 'sale_picked',
      quantity: item.quantity,
      reason: `Pengambilan ${input.sale.orderNumber}`,
      referenceId: input.sale.id,
      physicalDelta: -item.quantity,
      paidUnpickedDelta: -item.quantity,
      availableDelta: 0,
      physicalAfter: newPhysical,
      paidUnpickedAfter: newPaidUnpicked,
      availableAfter: newAvailable,
      createdAt: now,
    });
  }

  return {
    ok: true,
    updatedSale: {
      ...input.sale,
      pickupStatus: 'picked_up',
      pickedUpAt: now,
      processedActionIds: [...input.sale.processedActionIds, actionId],
      updatedAt: now,
    },
    updatedInventory: Array.from(invById.values()),
    updatedProducts: Array.from(prodById.values()),
    newMovements,
  };
}

/**
 * Pembatalan transaksi lunas sebelum diambil dengan pengembalian dana:
 * fisik tetap, lunasBelumDiambil -q, tersedia +q, omzet & HPP dibalik sekali.
 */
export function cancelPaidUnpickedSale(input: {
  sale: SaleRecord;
  existingReversals: SaleReversal[];
  inventory: InventoryRecord[];
  products: Product[];
  reason: string;
  actionId: string;
  nowIso?: string;
}): SaleTransitionResult {
  const now = input.nowIso || new Date().toISOString();
  const reason = input.reason.trim();
  const actionId = input.actionId.trim();

  if (!reason) {
    return { ok: false, error: 'Alasan pembatalan wajib diisi.' };
  }
  if (
    input.sale.processedActionIds.includes(actionId) ||
    input.sale.paymentStatus === 'refunded' ||
    input.existingReversals.some(
      (r) => r.originalSaleId === input.sale.id && r.type === 'cancel_paid_unpicked',
    )
  ) {
    return {
      ok: false,
      duplicate: true,
      error: 'Pembatalan transaksi lunas ini sudah dicatat sebelumnya.',
    };
  }
  if (input.sale.paymentStatus !== 'paid' || input.sale.pickupStatus !== 'pending') {
    return {
      ok: false,
      error: 'Hanya transaksi lunas yang belum diambil yang dapat dibatalkan dengan refund penuh.',
    };
  }

  const invById = new Map<string, InventoryRecord>(
    input.inventory.map((rec) => [rec.id, { ...rec }]),
  );
  const prodById = new Map<string, Product>(
    input.products.map((prod) => [
      prod.id,
      { ...prod, variants: prod.variants.map((v) => ({ ...v })) },
    ]),
  );
  const newMovements: StockMovement[] = [];
  const revItems: SaleReversal['items'] = [];

  for (const item of input.sale.items) {
    const key = `${item.productId}__${item.variantId}`;
    const inv = invById.get(key)!;
    const origCogs = item.unitCogs ?? inv.averageCost;

    // Hitung ulang modal rata-rata tertimbang saat unit kembali ke stok tersedia
    const nextAvgCost = calculateWeightedAverageCost(
      inv.availableStock,
      inv.averageCost,
      item.quantity,
      origCogs,
    );
    const newPaidUnpicked = Math.max(0, inv.paidUnpicked - item.quantity);
    const newAvailable = inv.physicalStock - newPaidUnpicked;

    invById.set(key, {
      ...inv,
      paidUnpicked: newPaidUnpicked,
      availableStock: newAvailable,
      averageCost: nextAvgCost,
      updatedAt: now,
    });

    const prod = prodById.get(item.productId);
    const variant = prod?.variants.find((v) => v.id === item.variantId);
    if (variant) variant.availableStock = newAvailable;

    revItems.push({
      productId: item.productId,
      variantId: item.variantId,
      productName: item.productName,
      variantLabel: item.variantLabel,
      quantity: item.quantity,
      refundUnitPrice: item.unitPrice,
      originalUnitCogs: origCogs,
    });

    newMovements.push({
      id: `mov-can-${Date.now()}-${item.variantId}-${Math.random().toString(36).slice(2, 6)}`,
      productId: item.productId,
      variantId: item.variantId,
      type: 'reversal_cancel',
      quantity: item.quantity,
      reason: `Batal lunas ${input.sale.orderNumber}: ${reason}`,
      referenceId: input.sale.id,
      physicalDelta: 0,
      paidUnpickedDelta: -item.quantity,
      availableDelta: item.quantity,
      physicalAfter: inv.physicalStock,
      paidUnpickedAfter: newPaidUnpicked,
      availableAfter: newAvailable,
      unitCost: origCogs,
      createdAt: now,
    });
  }

  const reversal: SaleReversal = {
    id: `REV-${String(input.existingReversals.length + 1).padStart(3, '0')}`,
    originalSaleId: input.sale.id,
    orderNumber: input.sale.orderNumber,
    type: 'cancel_paid_unpicked',
    items: revItems,
    refundAmount: input.sale.totalAmount,
    cogsReversed: input.sale.totalCogs,
    resellable: true,
    reason,
    actionId,
    reversedAt: now,
    createdAt: now,
  };

  return {
    ok: true,
    updatedSale: {
      ...input.sale,
      paymentStatus: 'refunded',
      pickupStatus: 'cancelled',
      processedActionIds: [...input.sale.processedActionIds, actionId],
      updatedAt: now,
    },
    reversal,
    updatedInventory: Array.from(invById.values()),
    updatedProducts: Array.from(prodById.values()),
    newMovements,
  };
}

/**
 * Retur setelah barang diambil:
 * - Batasi jumlah retur <= sisa yang belum diretur (tolak retur berlebih).
 * - Gunakan harga & HPP asli dari transaksi.
 * - Jika `resellable === true`: fisik +q, tersedia +q, hitung ulang modal rata-rata dengan HPP asli.
 * - Jika `resellable === false`: barang rusak dipisahkan ke `damagedStock +q`, stok layak jual tetap.
 */
export function returnPickedUpSale(input: {
  sale: SaleRecord;
  existingReversals: SaleReversal[];
  inventory: InventoryRecord[];
  products: Product[];
  returnQtyByKey: Record<string, number>; // `${productId}__${variantId}` -> qty
  resellable: boolean;
  reason: string;
  actionId: string;
  nowIso?: string;
}): SaleTransitionResult {
  const now = input.nowIso || new Date().toISOString();
  const reason = input.reason.trim();
  const actionId = input.actionId.trim();

  if (!reason) {
    return { ok: false, error: 'Alasan retur wajib diisi.' };
  }
  if (input.existingReversals.some((r) => r.actionId === actionId)) {
    return { ok: false, duplicate: true, error: 'Retur ini sudah tercatat sebelumnya.' };
  }
  if (input.sale.paymentStatus !== 'paid' || input.sale.pickupStatus !== 'picked_up') {
    return { ok: false, error: 'Retur hanya berlaku untuk transaksi lunas yang sudah diambil.' };
  }

  const invById = new Map<string, InventoryRecord>(
    input.inventory.map((rec) => [rec.id, { ...rec }]),
  );
  const prodById = new Map<string, Product>(
    input.products.map((prod) => [
      prod.id,
      { ...prod, variants: prod.variants.map((v) => ({ ...v })) },
    ]),
  );

  const nextItems = input.sale.items.map((item) => ({ ...item }));
  const revItems: SaleReversal['items'] = [];
  const newMovements: StockMovement[] = [];
  let refundAmount = 0;
  let cogsReversed = 0;

  for (const item of nextItems) {
    const key = `${item.productId}__${item.variantId}`;
    const qty = Number(input.returnQtyByKey[key] || 0);
    if (qty === 0) continue;

    if (!Number.isInteger(qty) || qty < 0) {
      return { ok: false, error: 'Jumlah retur harus bilangan bulat positif.' };
    }

    const alreadyReturned = item.returnedQty || 0;
    const returnable = item.quantity - alreadyReturned;
    if (qty > returnable) {
      return {
        ok: false,
        error: `Jumlah retur (${qty}) untuk ${item.productName} · ${item.variantLabel} melebihi sisa yang dapat diretur (${returnable}).`,
      };
    }

    const inv = invById.get(key)!;
    const origCogs = item.unitCogs ?? inv.averageCost;
    item.returnedQty = alreadyReturned + qty;

    refundAmount += qty * item.unitPrice;
    cogsReversed += qty * origCogs;

    if (input.resellable) {
      const nextAvgCost = calculateWeightedAverageCost(
        inv.availableStock,
        inv.averageCost,
        qty,
        origCogs,
      );
      const newPhysical = inv.physicalStock + qty;
      const newAvailable = newPhysical - inv.paidUnpicked;

      invById.set(key, {
        ...inv,
        physicalStock: newPhysical,
        availableStock: newAvailable,
        averageCost: nextAvgCost,
        updatedAt: now,
      });

      const prod = prodById.get(item.productId);
      const variant = prod?.variants.find((v) => v.id === item.variantId);
      if (variant) variant.availableStock = newAvailable;

      newMovements.push({
        id: `mov-ret-${Date.now()}-${item.variantId}-${Math.random().toString(36).slice(2, 6)}`,
        productId: item.productId,
        variantId: item.variantId,
        type: 'reversal_return',
        quantity: qty,
        reason: `Retur layak jual ${input.sale.orderNumber}: ${reason}`,
        referenceId: input.sale.id,
        physicalDelta: qty,
        paidUnpickedDelta: 0,
        availableDelta: qty,
        physicalAfter: newPhysical,
        paidUnpickedAfter: inv.paidUnpicked,
        availableAfter: newAvailable,
        unitCost: origCogs,
        createdAt: now,
      });
    } else {
      // Pisahkan barang rusak dari stok layak jual
      invById.set(key, {
        ...inv,
        damagedStock: (inv.damagedStock || 0) + qty,
        updatedAt: now,
      });
    }

    revItems.push({
      productId: item.productId,
      variantId: item.variantId,
      productName: item.productName,
      variantLabel: item.variantLabel,
      quantity: qty,
      refundUnitPrice: item.unitPrice,
      originalUnitCogs: origCogs,
    });
  }

  if (revItems.length === 0) {
    return { ok: false, error: 'Masukkan jumlah retur minimal 1 unit.' };
  }

  const reversal: SaleReversal = {
    id: `REV-${String(input.existingReversals.length + 1).padStart(3, '0')}`,
    originalSaleId: input.sale.id,
    orderNumber: input.sale.orderNumber,
    type: 'return_after_pickup',
    items: revItems,
    refundAmount,
    cogsReversed,
    resellable: input.resellable,
    reason,
    actionId,
    reversedAt: now,
    createdAt: now,
  };

  return {
    ok: true,
    updatedSale: {
      ...input.sale,
      items: nextItems,
      processedActionIds: [...input.sale.processedActionIds, actionId],
      updatedAt: now,
    },
    reversal,
    updatedInventory: Array.from(invById.values()),
    updatedProducts: Array.from(prodById.values()),
    newMovements,
  };
}

export function computeSalesSummary(sales: SaleRecord[], reversals: SaleReversal[]) {
  const recognizedSales = sales.filter(
    (s) => s.paymentStatus === 'paid' || s.paymentStatus === 'refunded',
  );
  const grossSales = recognizedSales.reduce((sum, s) => sum + s.totalAmount, 0);
  const grossCogs = recognizedSales.reduce((sum, s) => sum + s.totalCogs, 0);

  const totalRefunded = reversals.reduce((sum, r) => sum + r.refundAmount, 0);
  const totalCogsReversed = reversals.reduce((sum, r) => sum + r.cogsReversed, 0);

  const netSales = grossSales - totalRefunded;
  const netCogs = grossCogs - totalCogsReversed;
  const grossProfit = netSales - netCogs;
  const waitingPickupCount = sales.filter(
    (s) => s.paymentStatus === 'paid' && s.pickupStatus === 'pending',
  ).length;

  return {
    grossSales,
    totalRefunded,
    netSales,
    netCogs,
    grossProfit,
    waitingPickupCount,
  };
}
