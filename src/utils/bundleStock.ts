import type { BundleComponent, CartBundleSelection, CartItem, Product } from '../types/store';

export function makeBundleVariantKey(selections: CartBundleSelection[]): string {
  return [...selections]
    .sort((a, b) => a.componentId.localeCompare(b.componentId))
    .map((s) => `${s.componentId}:${s.variantId}`)
    .join('|');
}

export function formatBundleSummary(
  quantity: number,
  selections: CartBundleSelection[],
): string {
  const parts = selections.map((s) => `${s.componentLabel} ${s.variantLabel}`);
  return `${quantity} paket · ${parts.join(' · ')}`;
}

export function getBundleUnitPrice(
  product: Product,
  selectedVariantByComponent: Record<string, string>,
): number {
  if (product.bundlePriceMode === 'fixed' && typeof product.bundleFixedPrice === 'number') {
    return product.bundleFixedPrice;
  }

  const components = product.bundleComponents || [];
  const total = components.reduce((sum, comp) => {
    const varId = selectedVariantByComponent[comp.id];
    const variant = comp.variants.find((v) => v.id === varId);
    return sum + (variant ? variant.price : 0);
  }, 0);

  return total > 0 ? total : product.variants[0]?.price || 0;
}

export function getComponentUsedQtyInCart(
  productId: string,
  componentId: string,
  variantId: string,
  cart: CartItem[],
  excludeCartVariantId?: string,
): number {
  return cart.reduce((sum, item) => {
    if (item.productId !== productId) return sum;
    if (excludeCartVariantId && item.variantId === excludeCartVariantId) return sum;
    if (!item.bundleSelection || item.bundleSelection.length === 0) return sum;
    const usesVariant = item.bundleSelection.some(
      (sel) => sel.componentId === componentId && sel.variantId === variantId,
    );
    return usesVariant ? sum + item.quantity : sum;
  }, 0);
}

/**
 * Mengembalikan batas maksimum jumlah paket yang boleh dibeli untuk kombinasi terpilih,
 * sudah dikurangi pemakaian varian yang sama oleh kombinasi paket lain di keranjang.
 */
export function getMaxBundleQty(
  product: Product,
  selectedVariantByComponent: Record<string, string>,
  cart: CartItem[],
  excludeCartVariantId?: string,
): number {
  const components = product.bundleComponents || [];
  if (components.length === 0) return 0;

  let minRemaining = Infinity;
  for (const comp of components) {
    const variantId = selectedVariantByComponent[comp.id];
    if (!variantId) return 0;
    const variant = comp.variants.find((v) => v.id === variantId && v.active !== false);
    if (!variant) return 0;
    const usedElsewhere = getComponentUsedQtyInCart(
      product.id,
      comp.id,
      variantId,
      cart,
      excludeCartVariantId,
    );
    const remaining = Math.max(0, variant.availableStock - usedElsewhere);
    if (remaining < minRemaining) {
      minRemaining = remaining;
    }
  }

  return Number.isFinite(minRemaining) ? minRemaining : 0;
}

export function isComponentGuideDisplayable(component: BundleComponent): boolean {
  const guide = component.sizeGuide;
  if (!guide || !guide.published) return false;
  if (guide.columns.length === 0 || guide.rows.length === 0) return false;

  const activeVariants = component.variants.filter((v) => v.active !== false);
  if (activeVariants.length === 0) return false;

  return activeVariants.every((variant) => {
    const row = guide.rows.find((r) => r.variantId === variant.id);
    if (!row) return false;
    return guide.columns.every((col) => {
      const val = row.values[col.key];
      return typeof val === 'string' && val.trim().length > 0;
    });
  });
}
