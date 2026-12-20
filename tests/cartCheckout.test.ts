import { describe, expect, it } from 'vitest';
import { DEMO_PRODUCTS } from '../src/data/demoData.ts';
import type { CartItem, Product } from '../src/types/store.ts';
import {
  buildWhatsAppLink,
  buildWhatsAppOrderMessage,
  verifyCartAgainstLatestProducts,
} from '../src/utils/cartCheckout.ts';

describe('Verifikasi Keranjang & Pesan WhatsApp', () => {
  const kemeja = DEMO_PRODUCTS.find((p) => p.id === 'prod-seragam-merah-putih-putra')!;
  const pramuka = DEMO_PRODUCTS.find((p) => p.id === 'prod-seragam-pramuka-putri')!;

  it('menghasilkan 2 baris pesan WA benar untuk 2 ukuran/produk tanpa mengubah stok produk asal', () => {
    const initialStockM = kemeja.variants.find((v) => v.id === 'v-m')!.availableStock;
    const cart: CartItem[] = [
      { productId: kemeja.id, variantId: 'v-m', quantity: 2, addedUnitPrice: 165000 },
      { productId: pramuka.id, variantId: 'v-m', quantity: 1, addedUnitPrice: 185000 },
    ];

    const check = verifyCartAgainstLatestProducts(cart, DEMO_PRODUCTS);
    expect(check.ok).toBe(true);
    expect(check.blockedIssues).toHaveLength(0);
    expect(check.priceChanges).toHaveLength(0);
    expect(check.totalAmount).toBe(515000);

    const msg = buildWhatsAppOrderMessage(check.items, check.totalAmount);
    expect(msg).toContain('Seragam Merah Putih Putra ukuran Set M sebanyak 2 buah');
    expect(msg).toContain('Seragam Pramuka Putri ukuran Set M sebanyak 1 buah');
    expect(msg).toContain('515.000');
    expect(msg).toContain('mengambilnya di sekolah');

    // Stok asal tidak berubah
    expect(kemeja.variants.find((v) => v.id === 'v-m')!.availableStock).toBe(initialStockM);
  });

  it('menahan proses WA ketika stok terbaru kurang dari jumlah di keranjang', () => {
    const cart: CartItem[] = [
      { productId: kemeja.id, variantId: 'v-m', quantity: 3, addedUnitPrice: 165000 },
    ];
    const updatedProducts: Product[] = DEMO_PRODUCTS.map((p) =>
      p.id === kemeja.id
        ? {
            ...p,
            variants: p.variants.map((v) =>
              v.id === 'v-m' ? { ...v, availableStock: 1 } : v,
            ),
          }
        : p,
    );

    const check = verifyCartAgainstLatestProducts(cart, updatedProducts);
    expect(check.ok).toBe(false);
    expect(check.blockedIssues).toHaveLength(1);
    expect(check.blockedIssues[0].reason).toBe('insufficient_stock');
    expect(check.blockedIssues[0].availableStock).toBe(1);
  });

  it('mendeteksi perubahan harga dan menampilkan selisih lama vs baru', () => {
    const cart: CartItem[] = [
      { productId: kemeja.id, variantId: 'v-m', quantity: 1, addedUnitPrice: 100000 },
    ];

    const check = verifyCartAgainstLatestProducts(cart, DEMO_PRODUCTS);
    expect(check.ok).toBe(false);
    expect(check.priceChanges).toHaveLength(1);
    expect(check.priceChanges[0].oldUnitPrice).toBe(100000);
    expect(check.priceChanges[0].newUnitPrice).toBe(165000);
    expect(check.priceChanges[0].diffPerUnit).toBe(65000);
  });

  it('memformat nomor WA internasional dan meng-encode pesan, atau mengembalikan null jika kosong', () => {
    expect(buildWhatsAppLink('', 'Halo')).toBeNull();
    const url = buildWhatsAppLink('0812-3456-7890', 'Assalamu’alaikum, tes pesan');
    expect(url).toContain('https://wa.me/6281234567890?text=');
    expect(url).toContain(encodeURIComponent('Assalamu’alaikum, tes pesan'));
  });
});
