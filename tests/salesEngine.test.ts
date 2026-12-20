import { describe, expect, it } from 'vitest';
import type { InventoryRecord, Product } from '../src/types/store.ts';
import { calculateWeightedAverageCost } from '../src/utils/purchaseEngine.ts';
import {
  cancelPaidUnpickedSale,
  computeSalesSummary,
  confirmSalePaid,
  confirmSalePickedUp,
  createSaleRecordDraft,
  returnPickedUpSale,
} from '../src/utils/salesEngine.ts';

function makeStock(physical = 10, avgCost = 70000) {
  const products: Product[] = [
    {
      id: 'prod-a',
      name: 'Seragam putih',
      category: 'seragam',
      gender: 'Putra',
      description: 'Fixture',
      active: true,
      images: [],
      variants: [
        { id: 'v-m', label: 'M', price: 100000, availableStock: physical, active: true },
        { id: 'v-l', label: 'L', price: 110000, availableStock: 0, active: true },
      ],
    },
  ];
  const inventory: InventoryRecord[] = [
    {
      id: 'prod-a__v-m',
      productId: 'prod-a',
      variantId: 'v-m',
      productName: 'Seragam putih',
      variantLabel: 'M',
      physicalStock: physical,
      paidUnpicked: 0,
      availableStock: physical,
      averageCost: avgCost,
      lowStockThreshold: 3,
      updatedAt: '2026-12-20T00:00:00.000Z',
    },
    {
      id: 'prod-a__v-l',
      productId: 'prod-a',
      variantId: 'v-l',
      productName: 'Seragam putih',
      variantLabel: 'L',
      physicalStock: 0,
      paidUnpicked: 0,
      availableStock: 0,
      averageCost: avgCost,
      lowStockThreshold: 3,
      updatedAt: '2026-12-20T00:00:00.000Z',
    },
  ];
  return { products, inventory };
}

describe('Engine Penjualan, Pengambilan, Pembatalan & Retur (PRD Bagian 10)', () => {
  it('fisik 10, bayar 2 lalu ambil 2 -> (10,2,8) lalu (8,0,8)', () => {
    const { products, inventory } = makeStock(10, 70000);
    const draft = createSaleRecordDraft({
      orderNumber: 'TRX-001',
      source: 'whatsapp',
      paymentMethod: 'transfer',
      items: [{ productId: 'prod-a', variantId: 'v-m', productName: 'Seragam putih', variantLabel: 'M', quantity: 2, unitPrice: 105000 }],
    });

    const paid = confirmSalePaid({ sale: draft, inventory, products, actionId: 'pay-1' });
    expect(paid.ok).toBe(true);
    expect(paid.updatedInventory![0]).toMatchObject({
      physicalStock: 10,
      paidUnpicked: 2,
      availableStock: 8,
    });

    const picked = confirmSalePickedUp({
      sale: paid.updatedSale!,
      inventory: paid.updatedInventory!,
      products: paid.updatedProducts!,
      actionId: 'pick-1',
    });
    expect(picked.ok).toBe(true);
    expect(picked.updatedInventory![0]).toMatchObject({
      physicalStock: 8,
      paidUnpicked: 0,
      availableStock: 8,
    });
  });

  it('fisik 10, bayar tunai & ambil 2 sekaligus -> (8,0,8), 1 penjualan', () => {
    const { products, inventory } = makeStock(10, 70000);
    const draft = createSaleRecordDraft({
      orderNumber: 'TRX-002',
      source: 'store',
      paymentMethod: 'cash',
      items: [{ productId: 'prod-a', variantId: 'v-m', productName: 'Seragam putih', variantLabel: 'M', quantity: 2, unitPrice: 105000 }],
    });

    const instant = confirmSalePaid({
      sale: draft,
      inventory,
      products,
      actionId: 'inst-1',
      payAndPickupNow: true,
    });
    expect(instant.ok).toBe(true);
    expect(instant.updatedSale!.paymentStatus).toBe('paid');
    expect(instant.updatedSale!.pickupStatus).toBe('picked_up');
    expect(instant.updatedInventory![0]).toMatchObject({
      physicalStock: 8,
      paidUnpicked: 0,
      availableStock: 8,
    });
  });

  it('sisa 1 diproses oleh dua pesanan berbeda -> hanya satu berhasil, stok akhir 0', () => {
    const { products, inventory } = makeStock(1, 70000);
    const order1 = createSaleRecordDraft({
      orderNumber: 'TRX-TAB1',
      source: 'whatsapp',
      paymentMethod: 'transfer',
      items: [{ productId: 'prod-a', variantId: 'v-m', productName: 'Seragam putih', variantLabel: 'M', quantity: 1, unitPrice: 100000 }],
    });
    const order2 = createSaleRecordDraft({
      orderNumber: 'TRX-TAB2',
      source: 'whatsapp',
      paymentMethod: 'transfer',
      items: [{ productId: 'prod-a', variantId: 'v-m', productName: 'Seragam putih', variantLabel: 'M', quantity: 1, unitPrice: 100000 }],
    });

    const res1 = confirmSalePaid({ sale: order1, inventory, products, actionId: 'act-t1' });
    expect(res1.ok).toBe(true);
    expect(res1.updatedInventory![0].availableStock).toBe(0);

    const res2 = confirmSalePaid({
      sale: order2,
      inventory: res1.updatedInventory!,
      products: res1.updatedProducts!,
      actionId: 'act-t2',
    });
    expect(res2.ok).toBe(false);
    expect(res2.error).toContain('tidak cukup');
  });

  it('klik konfirmasi dua kali untuk pesanan sama -> hanya satu perubahan stok dan omzet', () => {
    const { products, inventory } = makeStock(10, 70000);
    const draft = createSaleRecordDraft({
      orderNumber: 'TRX-DUP',
      source: 'whatsapp',
      paymentMethod: 'transfer',
      items: [{ productId: 'prod-a', variantId: 'v-m', productName: 'Seragam putih', variantLabel: 'M', quantity: 2, unitPrice: 100000 }],
    });

    const first = confirmSalePaid({ sale: draft, inventory, products, actionId: 'same-act' });
    expect(first.ok).toBe(true);

    const second = confirmSalePaid({
      sale: first.updatedSale!,
      inventory: first.updatedInventory!,
      products: first.updatedProducts!,
      actionId: 'same-act',
    });
    expect(second.ok).toBe(false);
    expect(second.duplicate).toBe(true);
    expect(first.updatedInventory![0].availableStock).toBe(8);
  });

  it('membatalkan seluruh transaksi atomik bila satu item/komponen stok habis', () => {
    const { products, inventory } = makeStock(5, 70000); // v-m ada 5, v-l habis (0)
    const draft = createSaleRecordDraft({
      orderNumber: 'TRX-ATOMIC',
      source: 'whatsapp',
      paymentMethod: 'transfer',
      items: [
        { productId: 'prod-a', variantId: 'v-m', productName: 'Seragam putih', variantLabel: 'M', quantity: 1, unitPrice: 100000 },
        { productId: 'prod-a', variantId: 'v-l', productName: 'Seragam putih', variantLabel: 'L', quantity: 1, unitPrice: 110000 },
      ],
    });

    const res = confirmSalePaid({ sale: draft, inventory, products, actionId: 'act-atom' });
    expect(res.ok).toBe(false);
    // Tidak ada mutasi ke stok asal
    expect(inventory[0].availableStock).toBe(5);
  });

  it('2 @Rp70.000 + 2 @Rp80.000, jual 2 @Rp100.000 -> modal Rp75.000, omzet Rp200.000, HPP Rp150.000, laba kotor Rp50.000', () => {
    const avgCost = calculateWeightedAverageCost(2, 70000, 2, 80000);
    expect(avgCost).toBe(75000);

    const { products, inventory } = makeStock(4, avgCost);
    const draft = createSaleRecordDraft({
      orderNumber: 'TRX-PROFIT',
      source: 'store',
      paymentMethod: 'cash',
      items: [{ productId: 'prod-a', variantId: 'v-m', productName: 'Seragam putih', variantLabel: 'M', quantity: 2, unitPrice: 100000 }],
    });
    const res = confirmSalePaid({ sale: draft, inventory, products, actionId: 'act-prof', payAndPickupNow: true });
    expect(res.ok).toBe(true);
    expect(res.updatedSale!.totalAmount).toBe(200000);
    expect(res.updatedSale!.totalCogs).toBe(150000);
    expect(res.updatedSale!.grossProfit).toBe(50000);

    const summary = computeSalesSummary([res.updatedSale!], []);
    expect(summary.netSales).toBe(200000);
    expect(summary.netCogs).toBe(150000);
    expect(summary.grossProfit).toBe(50000);
  });

  it('membatalkan transaksi lunas sebelum diambil -> tersedia pulih, fisik tetap, omzet & HPP dibalik sekali', () => {
    const { products, inventory } = makeStock(10, 75000);
    const draft = createSaleRecordDraft({
      orderNumber: 'TRX-CAN',
      source: 'whatsapp',
      paymentMethod: 'transfer',
      items: [{ productId: 'prod-a', variantId: 'v-m', productName: 'Seragam putih', variantLabel: 'M', quantity: 2, unitPrice: 100000 }],
    });
    const paid = confirmSalePaid({ sale: draft, inventory, products, actionId: 'act-c1' });
    const cancelled = cancelPaidUnpickedSale({
      sale: paid.updatedSale!,
      existingReversals: [],
      inventory: paid.updatedInventory!,
      products: paid.updatedProducts!,
      reason: 'Wali membatalkan sebelum ambil',
      actionId: 'act-c2',
    });

    expect(cancelled.ok).toBe(true);
    expect(cancelled.updatedInventory![0]).toMatchObject({
      physicalStock: 10,
      paidUnpicked: 0,
      availableStock: 10,
    });

    const summary = computeSalesSummary([cancelled.updatedSale!], [cancelled.reversal!]);
    expect(summary.netSales).toBe(0);
    expect(summary.netCogs).toBe(0);
    expect(summary.grossProfit).toBe(0);

    // Tidak bisa dibalik dua kali
    const dup = cancelPaidUnpickedSale({
      sale: cancelled.updatedSale!,
      existingReversals: [cancelled.reversal!],
      inventory: cancelled.updatedInventory!,
      products: cancelled.updatedProducts!,
      reason: 'Klik ulang',
      actionId: 'act-c3',
    });
    expect(dup.ok).toBe(false);
  });

  it('retur 1 layak jual setelah diambil memulihkan stok +1, tolak retur berlebih, pisahkan barang rusak', () => {
    const { products, inventory } = makeStock(10, 75000);
    const draft = createSaleRecordDraft({
      orderNumber: 'TRX-RET',
      source: 'store',
      paymentMethod: 'cash',
      items: [{ productId: 'prod-a', variantId: 'v-m', productName: 'Seragam putih', variantLabel: 'M', quantity: 2, unitPrice: 100000 }],
    });
    const sold = confirmSalePaid({ sale: draft, inventory, products, actionId: 'act-r1', payAndPickupNow: true });
    expect(sold.updatedInventory![0].availableStock).toBe(8);

    // Retur 1 unit layak jual
    const ret1 = returnPickedUpSale({
      sale: sold.updatedSale!,
      existingReversals: [],
      inventory: sold.updatedInventory!,
      products: sold.updatedProducts!,
      returnQtyByKey: { 'prod-a__v-m': 1 },
      resellable: true,
      reason: 'Tukar ukuran / batal 1 buah',
      actionId: 'act-r2',
    });
    expect(ret1.ok).toBe(true);
    expect(ret1.updatedInventory![0].availableStock).toBe(9);
    expect(ret1.reversal!.refundAmount).toBe(100000);
    expect(ret1.reversal!.cogsReversed).toBe(75000);

    // Retur berlebih (sisa hanya 1, coba retur 2) ditolak
    const overRet = returnPickedUpSale({
      sale: ret1.updatedSale!,
      existingReversals: [ret1.reversal!],
      inventory: ret1.updatedInventory!,
      products: ret1.updatedProducts!,
      returnQtyByKey: { 'prod-a__v-m': 2 },
      resellable: true,
      reason: 'Salah input',
      actionId: 'act-r3',
    });
    expect(overRet.ok).toBe(false);
    expect(overRet.error).toContain('melebihi sisa yang dapat diretur (1)');

    // Retur 1 unit rusak -> masuk damagedStock, stok layak jual tetap 9
    const damagedRet = returnPickedUpSale({
      sale: ret1.updatedSale!,
      existingReversals: [ret1.reversal!],
      inventory: ret1.updatedInventory!,
      products: ret1.updatedProducts!,
      returnQtyByKey: { 'prod-a__v-m': 1 },
      resellable: false,
      reason: 'Kancing lepas / sobek',
      actionId: 'act-r4',
    });
    expect(damagedRet.ok).toBe(true);
    expect(damagedRet.updatedInventory![0].availableStock).toBe(9);
    expect(damagedRet.updatedInventory![0].damagedStock).toBe(1);
  });
});
