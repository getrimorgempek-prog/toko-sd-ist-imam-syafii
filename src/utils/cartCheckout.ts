import type { CartItem, Product } from '../types/store';
import {
  formatBundleSummary,
  getBundleUnitPrice,
  getMaxBundleQty,
} from './bundleStock';

export interface ResolvedCartLine {
  productId: string;
  variantId: string;
  quantity: number;
  productName: string;
  imageUrl: string | null;
  imageAlt: string;
  sizeLabel: string;
  isBundle: boolean;
  unitPrice: number;
  addedUnitPrice: number;
  maxQty: number;
  subtotal: number;
  waLine: string;
}

export interface CartStockIssue {
  productId: string;
  variantId: string;
  productName: string;
  sizeLabel: string;
  requestedQty: number;
  availableStock: number;
  reason: 'inactive_product' | 'inactive_variant' | 'out_of_stock' | 'insufficient_stock';
  message: string;
}

export interface CartPriceDiff {
  productId: string;
  variantId: string;
  productName: string;
  sizeLabel: string;
  oldUnitPrice: number;
  newUnitPrice: number;
  diffPerUnit: number;
}

export interface CartVerificationResult {
  ok: boolean;
  items: ResolvedCartLine[];
  blockedIssues: CartStockIssue[];
  priceChanges: CartPriceDiff[];
  totalAmount: number;
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function resolveCartLineItems(
  cart: CartItem[],
  products: Product[],
): ResolvedCartLine[] {
  const results: ResolvedCartLine[] = [];

  for (const item of cart) {
    const product = products.find((p) => p.id === item.productId);
    if (!product) continue;

    const primaryImage =
      product.images.find((img) => img.isPrimary) || product.images[0] || null;

    if (item.bundleSelection && item.bundleSelection.length > 0 && product.isMandatoryBundle) {
      const selectionMap: Record<string, string> = {};
      for (const sel of item.bundleSelection) {
        selectionMap[sel.componentId] = sel.variantId;
      }
      const unitPrice = getBundleUnitPrice(product, selectionMap);
      const maxQty = getMaxBundleQty(product, selectionMap, cart, item.variantId);
      const partsText = item.bundleSelection
        .map((s) => `${s.componentLabel} ${s.variantLabel}`)
        .join(' · ');

      results.push({
        productId: item.productId,
        variantId: item.variantId,
        quantity: item.quantity,
        productName: product.name,
        imageUrl: primaryImage?.url || null,
        imageAlt: primaryImage?.alt || product.name,
        sizeLabel: formatBundleSummary(item.quantity, item.bundleSelection),
        isBundle: true,
        unitPrice,
        addedUnitPrice: typeof item.addedUnitPrice === 'number' ? item.addedUnitPrice : unitPrice,
        maxQty,
        subtotal: unitPrice * item.quantity,
        waLine: `- ${product.name} (${partsText}) sebanyak ${item.quantity} paket × ${formatRupiah(unitPrice)}`,
      });
      continue;
    }

    const variant = product.variants.find((v) => v.id === item.variantId);
    if (!variant) continue;

    results.push({
      productId: item.productId,
      variantId: item.variantId,
      quantity: item.quantity,
      productName: product.name,
      imageUrl: primaryImage?.url || null,
      imageAlt: primaryImage?.alt || product.name,
      sizeLabel: `Ukuran ${variant.label}`,
      isBundle: false,
      unitPrice: variant.price,
      addedUnitPrice:
        typeof item.addedUnitPrice === 'number' ? item.addedUnitPrice : variant.price,
      maxQty: variant.availableStock,
      subtotal: variant.price * item.quantity,
      waLine: `- ${product.name} ukuran ${variant.label} sebanyak ${item.quantity} buah × ${formatRupiah(variant.price)}`,
    });
  }

  return results;
}

export function verifyCartAgainstLatestProducts(
  cart: CartItem[],
  latestProducts: Product[],
): CartVerificationResult {
  const blockedIssues: CartStockIssue[] = [];
  const priceChanges: CartPriceDiff[] = [];
  const items = resolveCartLineItems(cart, latestProducts);

  for (const item of cart) {
    const product = latestProducts.find((p) => p.id === item.productId);
    if (!product || !product.active) {
      blockedIssues.push({
        productId: item.productId,
        variantId: item.variantId,
        productName: product?.name || 'Produk tidak tersedia',
        sizeLabel: item.variantId,
        requestedQty: item.quantity,
        availableStock: 0,
        reason: 'inactive_product',
        message: `${product?.name || 'Salah satu produk'} sudah tidak aktif. Hapus item ini untuk melanjutkan.`,
      });
      continue;
    }

    if (item.bundleSelection && item.bundleSelection.length > 0 && product.isMandatoryBundle) {
      const selectionMap: Record<string, string> = {};
      for (const sel of item.bundleSelection) {
        selectionMap[sel.componentId] = sel.variantId;
      }
      const maxQty = getMaxBundleQty(product, selectionMap, cart, item.variantId);
      const unitPrice = getBundleUnitPrice(product, selectionMap);
      const sizeText = item.bundleSelection
        .map((s) => `${s.componentLabel} ${s.variantLabel}`)
        .join(' · ');

      if (maxQty <= 0) {
        blockedIssues.push({
          productId: item.productId,
          variantId: item.variantId,
          productName: product.name,
          sizeLabel: sizeText,
          requestedQty: item.quantity,
          availableStock: 0,
          reason: 'out_of_stock',
          message: `Stok ${product.name} (${sizeText}) saat ini habis. Hapus item ini untuk melanjutkan.`,
        });
      } else if (item.quantity > maxQty) {
        blockedIssues.push({
          productId: item.productId,
          variantId: item.variantId,
          productName: product.name,
          sizeLabel: sizeText,
          requestedQty: item.quantity,
          availableStock: maxQty,
          reason: 'insufficient_stock',
          message: `Stok ${product.name} (${sizeText}) tersisa ${maxQty} paket, tetapi di keranjang ada ${item.quantity}. Kurangi jumlahnya terlebih dahulu.`,
        });
      }

      if (typeof item.addedUnitPrice === 'number' && item.addedUnitPrice !== unitPrice) {
        priceChanges.push({
          productId: item.productId,
          variantId: item.variantId,
          productName: product.name,
          sizeLabel: sizeText,
          oldUnitPrice: item.addedUnitPrice,
          newUnitPrice: unitPrice,
          diffPerUnit: unitPrice - item.addedUnitPrice,
        });
      }
      continue;
    }

    const variant = product.variants.find((v) => v.id === item.variantId);
    if (!variant || variant.active === false) {
      blockedIssues.push({
        productId: item.productId,
        variantId: item.variantId,
        productName: product.name,
        sizeLabel: variant?.label || item.variantId,
        requestedQty: item.quantity,
        availableStock: 0,
        reason: 'inactive_variant',
        message: `Ukuran ${variant?.label || item.variantId} pada ${product.name} sudah tidak tersedia. Hapus item ini untuk melanjutkan.`,
      });
      continue;
    }

    if (variant.availableStock <= 0) {
      blockedIssues.push({
        productId: item.productId,
        variantId: item.variantId,
        productName: product.name,
        sizeLabel: `Ukuran ${variant.label}`,
        requestedQty: item.quantity,
        availableStock: 0,
        reason: 'out_of_stock',
        message: `Stok ${product.name} ukuran ${variant.label} sedang habis. Hapus atau ganti ukuran lain terlebih dahulu.`,
      });
    } else if (item.quantity > variant.availableStock) {
      blockedIssues.push({
        productId: item.productId,
        variantId: item.variantId,
        productName: product.name,
        sizeLabel: `Ukuran ${variant.label}`,
        requestedQty: item.quantity,
        availableStock: variant.availableStock,
        reason: 'insufficient_stock',
        message: `Stok ${product.name} ukuran ${variant.label} tersisa ${variant.availableStock}, tetapi di keranjang ada ${item.quantity}. Kurangi jumlahnya terlebih dahulu.`,
      });
    }

    if (typeof item.addedUnitPrice === 'number' && item.addedUnitPrice !== variant.price) {
      priceChanges.push({
        productId: item.productId,
        variantId: item.variantId,
        productName: product.name,
        sizeLabel: `Ukuran ${variant.label}`,
        oldUnitPrice: item.addedUnitPrice,
        newUnitPrice: variant.price,
        diffPerUnit: variant.price - item.addedUnitPrice,
      });
    }
  }

  const totalAmount = items.reduce((sum, line) => sum + line.subtotal, 0);

  return {
    ok: blockedIssues.length === 0 && priceChanges.length === 0 && items.length > 0,
    items,
    blockedIssues,
    priceChanges,
    totalAmount,
  };
}

export function buildWhatsAppOrderMessage(
  items: ResolvedCartLine[],
  totalAmount: number,
): string {
  const lines = items.map((item) => item.waLine);
  return `Assalamu’alaikum, saya ingin memesan:\n${lines.join(
    '\n',
  )}\nEstimasi total ${formatRupiah(totalAmount)}. Saya akan mengambilnya di sekolah. Mohon konfirmasi ketersediaannya.`;
}

export function buildWhatsAppLink(
  whatsappNumber: string,
  message: string,
): string | null {
  const cleaned = whatsappNumber.replace(/[^0-9]/g, '');
  if (!cleaned) return null;
  const normalized = cleaned.startsWith('0') ? `62${cleaned.slice(1)}` : cleaned;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}
