import { describe, expect, it } from 'vitest';
import { DEMO_PRODUCTS } from '../src/data/demoData.ts';
import type { CartItem, Product } from '../src/types/store.ts';
import {
  formatBundleSummary,
  getBundleUnitPrice,
  getMaxBundleQty,
  makeBundleVariantKey,
} from '../src/utils/bundleStock.ts';
import { isSizeGuideDisplayable } from '../src/utils/sizeGuide.ts';

describe('Set Seragam Pramuka Putri, Jilbab Satuan & Helper Paket', () => {
  const pramukaSet = DEMO_PRODUCTS.find((p) => p.id === 'prod-seragam-pramuka-putri')!;
  const jilbab = DEMO_PRODUCTS.find((p) => p.id === 'prod-jilbab-pramuka')!;

  it('menjual Pramuka Putri sebagai 1 set ukuran sama tanpa pemilih ukuran terpisah dan panduan lengkap', () => {
    expect(pramukaSet.isSetSingleSize).toBe(true);
    expect(pramukaSet.isMandatoryBundle).toBeFalsy();
    expect(pramukaSet.bundleComponents).toBeUndefined();
    expect(isSizeGuideDisplayable(pramukaSet)).toBe(true);
    expect(pramukaSet.sizeGuide?.template).toBe('set');
    expect(pramukaSet.sizeGuide?.accent).toBe('Putri');
    expect(pramukaSet.sizeGuide?.columns.map((c) => c.key)).toEqual([
      'dada',
      'baju',
      'lengan',
      'rok',
    ]);
  });

  it('membolehkan jilbab putri dibeli satuan dengan harga berbeda di tiap ukuran dan panduan jilbab valid', () => {
    expect(jilbab.isMandatoryBundle).toBeFalsy();
    expect(jilbab.isSetSingleSize).toBeFalsy();
    expect(isSizeGuideDisplayable(jilbab)).toBe(true);
    expect(jilbab.sizeGuide?.template).toBe('jilbab');
    const prices = jilbab.variants.map((v) => v.price);
    expect(new Set(prices).size).toBe(prices.length);
  });

  it('menjaga helper stok lintas kombinasi tetap akurat bila nanti guru mengaktifkan paket terpisah', () => {
    const sampleBundle: Product = {
      id: 'fixture-bundle',
      name: 'Fixture Paket',
      category: 'seragam',
      gender: 'Putri',
      isMandatoryBundle: true,
      bundlePriceMode: 'fixed',
      bundleFixedPrice: 185000,
      description: 'Fixture uji unit',
      active: true,
      images: [],
      variants: [{ id: 'default', label: '1 Paket', price: 185000, availableStock: 10, active: true }],
      bundleComponents: [
        {
          id: 'atasan',
          label: 'Atasan',
          variants: [
            { id: 'top-m', label: 'M', price: 95000, availableStock: 3, active: true },
          ],
        },
        {
          id: 'rok',
          label: 'Rok',
          variants: [
            { id: 'rok-m', label: 'M', price: 90000, availableStock: 4, active: true },
            { id: 'rok-l', label: 'L', price: 95000, availableStock: 1, active: true },
          ],
        },
      ],
    };

    const combo1 = [
      { componentId: 'atasan', componentLabel: 'Atasan', variantId: 'top-m', variantLabel: 'M' },
      { componentId: 'rok', componentLabel: 'Rok', variantId: 'rok-l', variantLabel: 'L' },
    ];
    const cart: CartItem[] = [
      {
        productId: sampleBundle.id,
        variantId: makeBundleVariantKey(combo1),
        quantity: 1,
        bundleSelection: combo1,
      },
    ];

    expect(formatBundleSummary(1, combo1)).toBe('1 paket · Atasan M · Rok L');
    expect(getBundleUnitPrice(sampleBundle, { atasan: 'top-m', rok: 'rok-l' })).toBe(185000);
    expect(getMaxBundleQty(sampleBundle, { atasan: 'top-m', rok: 'rok-l' }, [])).toBe(1);
    expect(getMaxBundleQty(sampleBundle, { atasan: 'top-m', rok: 'rok-m' }, cart)).toBe(2);
  });
});
