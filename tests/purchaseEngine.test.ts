import { describe, expect, it } from 'vitest';
import type { InventoryRecord, Product, PurchaseOrder, PurchaseReceipt } from '../src/types/store.ts';
import {
  applyPurchaseReceipt,
  calculateWeightedAverageCost,
} from '../src/utils/purchaseEngine.ts';

function makeFixtures() {
  const products: Product[] = [
    {
      id: 'prod-seragam',
      name: 'Seragam putih',
      category: 'seragam',
      gender: 'Putra',
      description: 'Fixture uji',
      active: true,
      images: [],
      variants: [{ id: 'v-m', label: 'M', price: 100000, availableStock: 0, active: true }],
    },
  ];
  const inventory: InventoryRecord[] = [
    {
      id: 'prod-seragam__v-m',
      productId: 'prod-seragam',
      variantId: 'v-m',
      productName: 'Seragam putih',
      variantLabel: 'M',
      physicalStock: 0,
      paidUnpicked: 0,
      availableStock: 0,
      averageCost: 0,
      lowStockThreshold: 3,
      updatedAt: '2026-12-20T00:00:00.000Z',
    },
  ];
  const purchase: PurchaseOrder = {
    id: 'po-1',
    reference: 'PO-001',
    supplier: 'Penjahit A',
    purchaseDate: '2026-12-20',
    paymentStatus: 'unpaid',
    status: 'ordered',
    items: [
      {
        productId: 'prod-seragam',
        variantId: 'v-m',
        productName: 'Seragam putih',
        variantLabel: 'M',
        orderedQty: 20,
        receivedQty: 0,
        unitCost: 70000,
      },
    ],
    totalCost: 1400000,
    createdAt: '2026-12-20T00:00:00.000Z',
    updatedAt: '2026-12-20T00:00:00.000Z',
  };
  return { products, inventory, purchase };
}

describe('Engine Pembelian, Penerimaan Bertahap & Modal Rata-Rata Tertimbang', () => {
  it('menerima 12 lalu 8 dari pesanan 20 (tambahan stok +12 dan +8, total 20)', () => {
    const { products, inventory, purchase } = makeFixtures();

    const r1 = applyPurchaseReceipt({
      purchase,
      existingReceipts: [],
      inventory,
      products,
      receiptQuantities: { 'prod-seragam__v-m': 12 },
      actionId: 'act-1',
      receivedDate: '2026-12-20',
    });
    expect(r1.ok).toBe(true);
    expect(r1.updatedPurchase!.status).toBe('partial');
    expect(r1.updatedPurchase!.items[0].receivedQty).toBe(12);
    expect(r1.updatedInventory![0].physicalStock).toBe(12);
    expect(r1.updatedInventory![0].availableStock).toBe(12);
    expect(r1.updatedInventory![0].averageCost).toBe(70000);

    const r2 = applyPurchaseReceipt({
      purchase: r1.updatedPurchase!,
      existingReceipts: [r1.receipt!],
      inventory: r1.updatedInventory!,
      products: r1.updatedProducts!,
      receiptQuantities: { 'prod-seragam__v-m': 8 },
      actionId: 'act-2',
      receivedDate: '2026-12-21',
    });
    expect(r2.ok).toBe(true);
    expect(r2.updatedPurchase!.status).toBe('completed');
    expect(r2.updatedPurchase!.items[0].receivedQty).toBe(20);
    expect(r2.updatedInventory![0].physicalStock).toBe(20);
    expect(r2.updatedInventory![0].availableStock).toBe(20);
  });

  it('menolak penerimaan melebihi sisa pesanan', () => {
    const { products, inventory, purchase } = makeFixtures();
    const partialPo = {
      ...purchase,
      status: 'partial' as const,
      items: [{ ...purchase.items[0], receivedQty: 12 }],
    };

    const res = applyPurchaseReceipt({
      purchase: partialPo,
      existingReceipts: [],
      inventory,
      products,
      receiptQuantities: { 'prod-seragam__v-m': 9 },
      actionId: 'act-over',
      receivedDate: '2026-12-21',
    });
    expect(res.ok).toBe(false);
    expect(res.error).toContain('melebihi sisa pesanan (8)');
  });

  it('mencegah pencatatan ganda jika actionId sama (idempotensi)', () => {
    const { products, inventory, purchase } = makeFixtures();
    const first = applyPurchaseReceipt({
      purchase,
      existingReceipts: [],
      inventory,
      products,
      receiptQuantities: { 'prod-seragam__v-m': 5 },
      actionId: 'act-dup',
      receivedDate: '2026-12-20',
    });
    expect(first.ok).toBe(true);

    const dup = applyPurchaseReceipt({
      purchase: first.updatedPurchase!,
      existingReceipts: [first.receipt as PurchaseReceipt],
      inventory: first.updatedInventory!,
      products: first.updatedProducts!,
      receiptQuantities: { 'prod-seragam__v-m': 5 },
      actionId: 'act-dup',
      receivedDate: '2026-12-20',
    });
    expect(dup.ok).toBe(false);
    expect(dup.duplicate).toBe(true);
  });

  it('menghitung modal rata-rata tertimbang: 2 @Rp70.000 + 2 @Rp80.000 = Rp75.000', () => {
    expect(calculateWeightedAverageCost(0, 0, 2, 70000)).toBe(70000);
    expect(calculateWeightedAverageCost(2, 70000, 2, 80000)).toBe(75000);
    // Saat stok tersedia 0, gunakan biaya penerimaan selanjutnya
    expect(calculateWeightedAverageCost(0, 70000, 3, 85000)).toBe(85000);
  });
});
