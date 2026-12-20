import { describe, expect, it } from 'vitest';
import { DEMO_PRODUCTS } from '../src/data/demoData.ts';
import {
  createEmptySizeGuideDraft,
  parsePositiveCm,
  validateSizeGuideForPublish,
} from '../src/utils/sizeGuide.ts';
import { validateStockAdjustment } from '../src/utils/stockAdjustment.ts';

describe('Editor Panduan Ukuran & Koreksi Stok Beralasan', () => {
  const kemeja = DEMO_PRODUCTS.find((p) => p.id === 'prod-seragam-merah-putih-putra')!;

  it('mengurai angka cm positif dengan koma desimal dan menolak nilai tidak valid', () => {
    expect(parsePositiveCm('36,5')).toBe(36.5);
    expect(parsePositiveCm('48')).toBe(48);
    expect(parsePositiveCm('12.25')).toBe(12.25);
    expect(parsePositiveCm('')).toBeNull();
    expect(parsePositiveCm('0')).toBeNull();
    expect(parsePositiveCm('-10')).toBeNull();
    expect(parsePositiveCm('abc')).toBeNull();
  });

  it('membuat draf kosong tanpa angka perkiraan dan menolak penerbitan draf kosong/parsial', () => {
    const emptyDraft = createEmptySizeGuideDraft(kemeja, 'baju');
    expect(emptyDraft.published).toBe(false);
    expect(emptyDraft.rows).toHaveLength(kemeja.variants.length);
    for (const row of emptyDraft.rows) {
      for (const col of emptyDraft.columns) {
        expect(row.values[col.key]).toBe('');
      }
    }

    const emptyCheck = validateSizeGuideForPublish(emptyDraft, kemeja.variants);
    expect(emptyCheck.valid).toBe(false);

    // Isi seluruh sel dengan angka positif (termasuk koma desimal)
    const filled = {
      ...emptyDraft,
      rows: emptyDraft.rows.map((row) => ({
        ...row,
        values: { dada: '36,5', panjang: '48', lengan: '17,5' },
      })),
    };
    const filledCheck = validateSizeGuideForPublish(filled, kemeja.variants);
    expect(filledCheck.valid).toBe(true);
    expect(filledCheck.errors).toHaveLength(0);
  });

  it('menolak koreksi stok tanpa alasan atau stok fisik kurang dari lunas belum diambil', () => {
    expect(
      validateStockAdjustment({
        currentPhysical: 10,
        paidUnpicked: 2,
        newPhysicalStock: 12,
        reason: '   ',
      }).valid,
    ).toBe(false);

    expect(
      validateStockAdjustment({
        currentPhysical: 10,
        paidUnpicked: 2,
        newPhysicalStock: 1,
        reason: 'Salah hitung',
      }).valid,
    ).toBe(false);

    const ok = validateStockAdjustment({
      currentPhysical: 10,
      paidUnpicked: 2,
      newPhysicalStock: 12,
      reason: 'Stok tambahan dari rak cadangan',
    });
    expect(ok.valid).toBe(true);
    expect(ok.physicalDelta).toBe(2);
    expect(ok.newAvailableStock).toBe(10);
  });

  it('memuat tepat 15 produk utama dengan pemisahan Putra/Putri, jadwal awal, dan olahraga unisex', () => {
    expect(DEMO_PRODUCTS).toHaveLength(15);
    const names = DEMO_PRODUCTS.map((p) => p.name);
    expect(names).toEqual([
      'Seragam Merah Putih Putra',
      'Seragam Merah Putih Putri',
      'Seragam Hijau Putra',
      'Seragam Hijau Putri',
      'Seragam Pramuka Putra',
      'Seragam Pramuka Putri',
      'Seragam Olahraga',
      'Jilbab Merah Putih',
      'Jilbab Hijau',
      'Jilbab Pramuka',
      'Buku LKS',
      'Buku Diniyah',
      'Buku Tulis',
      'Tas',
      'Songkok',
    ]);

    expect(DEMO_PRODUCTS.find((p) => p.id === 'prod-seragam-merah-putih-putra')?.dayGroups).toEqual([
      'Senin-Selasa',
    ]);
    expect(DEMO_PRODUCTS.find((p) => p.id === 'prod-seragam-hijau-putri')?.dayGroups).toEqual([
      'Rabu-Kamis',
    ]);
    expect(DEMO_PRODUCTS.find((p) => p.id === 'prod-seragam-pramuka-putri')?.dayGroups).toEqual([
      'Jumat-Sabtu',
    ]);
    const olahraga = DEMO_PRODUCTS.find((p) => p.id === 'prod-seragam-olahraga')!;
    expect(olahraga.isSports).toBe(true);
    expect(olahraga.gender).toBe('Umum');
    expect(olahraga.isSetSingleSize).toBe(true);
  });
});
