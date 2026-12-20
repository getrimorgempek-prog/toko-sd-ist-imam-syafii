import type {
  InventoryRecord,
  Product,
  PurchaseOrder,
  PurchaseReceipt,
  PurchaseStatus,
  ReceiptLineItem,
  StockMovement,
} from '../types/store';

/**
 * Modal rata-rata tertimbang per varian (PRD bagian 6):
 * - Jika stok tersedia lama <= 0, gunakan biaya barang baru yang diterima.
 * - Jika stok tersedia lama > 0, (nilai lama + biaya baru) / (qty lama + qty baru).
 */
export function calculateWeightedAverageCost(
  oldAvailableQty: number,
  oldAvgCost: number,
  incomingQty: number,
  incomingUnitCost: number,
): number {
  if (incomingQty <= 0) return oldAvgCost;
  if (oldAvailableQty <= 0) return incomingUnitCost;

  const totalQty = oldAvailableQty + incomingQty;
  const totalValue = oldAvailableQty * oldAvgCost + incomingQty * incomingUnitCost;
  return totalValue / totalQty;
}

export function derivePurchaseStatus(purchase: PurchaseOrder): PurchaseStatus {
  const totalReceived = purchase.items.reduce((sum, item) => sum + item.receivedQty, 0);
  const totalOrdered = purchase.items.reduce((sum, item) => sum + item.orderedQty, 0);
  if (totalReceived <= 0) return 'ordered';
  if (totalReceived >= totalOrdered) return 'completed';
  return 'partial';
}

export interface ApplyReceiptInput {
  purchase: PurchaseOrder;
  existingReceipts: PurchaseReceipt[];
  inventory: InventoryRecord[];
  products: Product[];
  receiptQuantities: Record<string, number>; // key: `${productId}__${variantId}`
  actionId: string;
  receivedDate: string;
  notes?: string;
  nowIso?: string;
}

export interface ApplyReceiptResult {
  ok: boolean;
  error?: string;
  duplicate?: boolean;
  updatedPurchase?: PurchaseOrder;
  receipt?: PurchaseReceipt;
  updatedInventory?: InventoryRecord[];
  updatedProducts?: Product[];
  newMovements?: StockMovement[];
}

export function applyPurchaseReceipt(input: ApplyReceiptInput): ApplyReceiptResult {
  const now = input.nowIso || new Date().toISOString();
  const trimmedActionId = input.actionId.trim();

  if (!trimmedActionId) {
    return { ok: false, error: 'ID tindakan penerimaan tidak valid.' };
  }

  // Pencegahan pencatatan ganda (idempotensi)
  if (input.existingReceipts.some((r) => r.actionId === trimmedActionId)) {
    return {
      ok: false,
      duplicate: true,
      error: 'Penerimaan dengan ID tindakan ini sudah tercatat sebelumnya (dicegah agar stok tidak ganda).',
    };
  }

  const nextPurchaseItems = input.purchase.items.map((item) => ({ ...item }));
  const invById = new Map<string, InventoryRecord>(
    input.inventory.map((rec) => [rec.id, { ...rec }]),
  );
  const prodById = new Map<string, Product>(
    input.products.map((prod) => [
      prod.id,
      { ...prod, variants: prod.variants.map((v) => ({ ...v })) },
    ]),
  );

  const receiptItems: ReceiptLineItem[] = [];
  const newMovements: StockMovement[] = [];

  for (const poItem of nextPurchaseItems) {
    const key = `${poItem.productId}__${poItem.variantId}`;
    const qty = Number(input.receiptQuantities[key] || 0);
    if (qty === 0) continue;

    if (!Number.isInteger(qty) || qty < 0) {
      return {
        ok: false,
        error: `Jumlah diterima untuk ${poItem.productName} · ${poItem.variantLabel} harus bilangan bulat positif.`,
      };
    }

    const remaining = poItem.orderedQty - poItem.receivedQty;
    if (qty > remaining) {
      return {
        ok: false,
        error: `Jumlah diterima (${qty}) untuk ${poItem.productName} · ${poItem.variantLabel} melebihi sisa pesanan (${remaining}).`,
      };
    }

    const product = prodById.get(poItem.productId);
    const variant = product?.variants.find((v) => v.id === poItem.variantId);
    if (!product || !variant) {
      return {
        ok: false,
        error: `Produk/varian ${poItem.productName} · ${poItem.variantLabel} tidak ditemukan.`,
      };
    }

    const currentInv = invById.get(key) || {
      id: key,
      productId: poItem.productId,
      variantId: poItem.variantId,
      productName: poItem.productName,
      variantLabel: poItem.variantLabel,
      physicalStock: variant.availableStock,
      paidUnpicked: 0,
      availableStock: variant.availableStock,
      averageCost: 0,
      lowStockThreshold: 3,
      updatedAt: now,
    };

    const newAvgCost = calculateWeightedAverageCost(
      currentInv.availableStock,
      currentInv.averageCost,
      qty,
      poItem.unitCost,
    );
    const newPhysical = currentInv.physicalStock + qty;
    const newAvailable = Math.max(0, newPhysical - currentInv.paidUnpicked);

    invById.set(key, {
      ...currentInv,
      physicalStock: newPhysical,
      availableStock: newAvailable,
      averageCost: newAvgCost,
      updatedAt: now,
    });

    variant.availableStock = newAvailable;
    product.updatedAt = now;
    poItem.receivedQty += qty;

    receiptItems.push({
      productId: poItem.productId,
      variantId: poItem.variantId,
      productName: poItem.productName,
      variantLabel: poItem.variantLabel,
      receivedQty: qty,
      unitCost: poItem.unitCost,
      lineTotalCost: qty * poItem.unitCost,
      newAverageCost: newAvgCost,
    });

    newMovements.push({
      id: `mov-rcp-${Date.now()}-${poItem.variantId}-${Math.random().toString(36).slice(2, 6)}`,
      productId: poItem.productId,
      variantId: poItem.variantId,
      type: 'receipt',
      quantity: qty,
      reason: `Penerimaan ${input.purchase.reference} (${input.purchase.supplier})`,
      referenceId: input.purchase.id,
      physicalDelta: qty,
      paidUnpickedDelta: 0,
      availableDelta: qty,
      physicalAfter: newPhysical,
      paidUnpickedAfter: currentInv.paidUnpicked,
      availableAfter: newAvailable,
      unitCost: poItem.unitCost,
      createdAt: now,
    });
  }

  if (receiptItems.length === 0) {
    return { ok: false, error: 'Masukkan jumlah diterima minimal 1 unit.' };
  }

  const updatedPurchase: PurchaseOrder = {
    ...input.purchase,
    items: nextPurchaseItems,
    status: derivePurchaseStatus({ ...input.purchase, items: nextPurchaseItems }),
    updatedAt: now,
  };

  const receipt: PurchaseReceipt = {
    id: `RCP-${String(input.existingReceipts.length + 1).padStart(3, '0')}`,
    purchaseId: input.purchase.id,
    purchaseReference: input.purchase.reference,
    actionId: trimmedActionId,
    receivedDate: input.receivedDate,
    items: receiptItems,
    totalReceivedQty: receiptItems.reduce((sum, item) => sum + item.receivedQty, 0),
    totalReceivedCost: receiptItems.reduce((sum, item) => sum + item.lineTotalCost, 0),
    notes: input.notes?.trim() || undefined,
    createdAt: now,
  };

  return {
    ok: true,
    updatedPurchase,
    receipt,
    updatedInventory: Array.from(invById.values()),
    updatedProducts: Array.from(prodById.values()),
    newMovements,
  };
}
