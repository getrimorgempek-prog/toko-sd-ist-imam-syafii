import { MessageCircle, RefreshCw } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '../contexts/StoreContext';
import { buildOptimizedCloudinaryUrl } from '../services/cloudinaryService';
import {
  captureFlipRects,
  centerOf,
  playLayoutFlip,
  rectOf,
  type MotionRect,
} from '../utils/motion';
import {
  buildWhatsAppLink,
  buildWhatsAppOrderMessage,
  formatRupiah,
  resolveCartLineItems,
  verifyCartAgainstLatestProducts,
  type CartVerificationResult,
} from '../utils/cartCheckout';

function resolveAssetUrl(
  url: string,
  base: string,
  options: { width: number; crop: 'fill' | 'fit' | 'limit' },
): string {
  if (url.includes('res.cloudinary.com') && url.includes('/upload/')) {
    return buildOptimizedCloudinaryUrl(url, options);
  }
  if (url.startsWith('/') && !url.startsWith('//')) {
    return `${base}${url.slice(1)}`;
  }
  return url;
}

export function CartPage() {
  const {
    cart,
    products,
    settings,
    isDemo,
    updateCartQty,
    removeFromCart,
    acknowledgeCartPrices,
    refreshCatalogForCheckout,
  } = useStore();
  const base = import.meta.env.BASE_URL || '/';

  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState('');
  const [verification, setVerification] = useState<CartVerificationResult | null>(null);
  const [copied, setCopied] = useState(false);
  const navigate = useNavigate();
  const cartListRef = useRef<HTMLDivElement | null>(null);
  const prevCartRectsRef = useRef<Map<string, MotionRect>>(new Map());

  function handleOpenProduct(event: MouseEvent<HTMLAnchorElement>, productId: string) {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    event.preventDefault();
    const row = event.currentTarget.closest('.cart-item-v8');
    const thumb = row?.querySelector('.cart-thumb-v8') || event.currentTarget;
    navigate(`/produk/${productId}`, {
      state: {
        backTo: '/keranjang',
        motionOrigin: centerOf(event.currentTarget),
        sharedRect: rectOf(thumb),
      },
    });
  }

  const items = resolveCartLineItems(cart, products);
  const cartOrderKey = items.map((i) => `${i.productId}-${i.variantId}`).join('|');

  useLayoutEffect(() => {
    if (prevCartRectsRef.current.size > 0) {
      playLayoutFlip(cartListRef.current, prevCartRectsRef.current);
    }
    prevCartRectsRef.current = captureFlipRects(cartListRef.current);
  }, [cartOrderKey]);
  const totalQty = items.reduce((sum, item) => sum + item.quantity, 0);
  const totalAmount = items.reduce((sum, item) => sum + item.subtotal, 0);

  // Reset pratinjau WA ketika isi keranjang berubah agar pengguna selalu memeriksa ulang data terbaru
  useEffect(() => {
    setVerification(null);
    setCheckError('');
    setCopied(false);
  }, [cart]);

  async function handleCheckAndPrepareWa() {
    setChecking(true);
    setCheckError('');
    setCopied(false);
    try {
      const latestProducts = await refreshCatalogForCheckout();
      const result = verifyCartAgainstLatestProducts(cart, latestProducts);
      setVerification(result);
    } catch {
      setVerification(null);
      setCheckError(
        'Gagal memeriksa stok dan harga terbaru dari server. Periksa koneksi internet Anda lalu coba lagi.',
      );
    } finally {
      setChecking(false);
    }
  }

  function handleAcknowledgePrices() {
    if (!verification) return;
    acknowledgeCartPrices(products);
    setVerification(null);
  }

  const readyMessage =
    verification && verification.ok
      ? buildWhatsAppOrderMessage(verification.items, verification.totalAmount)
      : null;

  const waUrl = readyMessage ? buildWhatsAppLink(settings.whatsappNumber, readyMessage) : null;

  async function handleCopyMessage() {
    if (!readyMessage) return;
    try {
      await navigator.clipboard.writeText(readyMessage);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCheckError('Browser tidak mengizinkan salin otomatis. Silakan salin teks secara manual dari kotak pratinjau.');
    }
  }

  return (
    <div className="cart-v8">
      <div className="catalog-header-row">
        <h1 className="cart-title font-montserrat">Keranjang ({totalQty})</h1>
        {isDemo && (
          <span className="catalog-demo-pill" title="Data contoh lokal — belum terhubung Firebase">
            Mode Demo
          </span>
        )}
      </div>

      {items.length === 0 ? (
        <div className="home-empty-card cart-empty-card">
          <p style={{ marginTop: 0 }}>
            Keranjang belanja Anda masih kosong.
          </p>
          <Link to="/katalog" className="home-hero-cta font-montserrat" style={{ margin: 0 }}>
            <span>Jelajahi Produk</span>
          </Link>
        </div>
      ) : (
        <div className="cart-v8-layout">
          <div className="cart-items-list" ref={cartListRef}>
            {items.map((item) => (
              <article
                key={`${item.productId}-${item.variantId}`}
                data-flip-id={`${item.productId}-${item.variantId}`}
                className="cart-item-v8"
                data-testid="cart-item-row"
              >
                <Link
                  to={`/produk/${item.productId}`}
                  state={{ backTo: '/keranjang' }}
                  onClick={(event) => handleOpenProduct(event, item.productId)}
                  className="cart-thumb-v8"
                >
                  {item.imageUrl ? (
                    <img
                      src={resolveAssetUrl(item.imageUrl, base, {
                        width: 240,
                        crop: 'fill',
                      })}
                      alt={item.imageAlt}
                    />
                  ) : (
                    <span className="muted" style={{ fontSize: '0.75rem', textAlign: 'center' }}>
                      Tanpa foto
                    </span>
                  )}
                </Link>

                <div className="cart-item-content">
                  <div className="cart-item-top">
                    <Link
                      to={`/produk/${item.productId}`}
                      state={{ backTo: '/keranjang' }}
                      onClick={(event) => handleOpenProduct(event, item.productId)}
                      className="cart-item-name font-montserrat"
                    >
                      {item.productName}
                    </Link>
                    <button
                      type="button"
                      className="cart-remove-btn"
                      data-testid={`cart-remove-${item.variantId}`}
                      onClick={() => removeFromCart(item.productId, item.variantId)}
                    >
                      Hapus
                    </button>
                  </div>

                  <div className="cart-item-variant" data-testid="cart-item-detail">
                    {item.sizeLabel}
                  </div>
                  <div className="cart-item-unit muted">
                    {formatRupiah(item.unitPrice)} / {item.isBundle ? 'paket' : 'buah'}
                  </div>

                  <div className="cart-item-bottom">
                    <span className="cart-item-subtotal" data-testid={`cart-subtotal-${item.variantId}`}>
                      {formatRupiah(item.subtotal)}
                    </span>

                    <div className="cart-stepper-v8" aria-label={`Jumlah ${item.productName}`}>
                      <button
                        type="button"
                        data-testid={`cart-dec-${item.variantId}`}
                        onClick={() =>
                          updateCartQty(item.productId, item.variantId, item.quantity - 1)
                        }
                        aria-label="Kurangi jumlah"
                      >
                        −
                      </button>
                      <span data-testid={`cart-qty-${item.variantId}`}>{item.quantity}</span>
                      <button
                        type="button"
                        data-testid={`cart-inc-${item.variantId}`}
                        disabled={item.quantity >= item.maxQty}
                        onClick={() =>
                          updateCartQty(item.productId, item.variantId, item.quantity + 1)
                        }
                        aria-label="Tambah jumlah"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>

          <div className="cart-checkout-col">
            <section className="cart-summary-card" aria-label="Ringkasan pesanan">
            <h2 className="cart-summary-heading">Ringkasan pesanan</h2>
            <div className="cart-summary-row">
              <span className="cart-summary-muted">Ambil di sekolah</span>
              <strong className="cart-summary-free">Gratis</strong>
            </div>
            <div className="cart-summary-row cart-summary-total-row">
              <strong>Estimasi total</strong>
              <strong className="cart-summary-total" data-testid="cart-total-amount">
                {formatRupiah(totalAmount)}
              </strong>
            </div>
          </section>

          <p className="cart-note-text">
            Guru akan mengonfirmasi stok dan harga. Membuka WhatsApp tidak mengurangi stok dan tidak
            mengosongkan keranjang otomatis.
          </p>

          <button
            type="button"
            className="cart-wa-btn"
            data-testid="cart-wa-check-btn"
            disabled={checking}
            onClick={handleCheckAndPrepareWa}
          >
            <span>
              {checking ? 'Memeriksa stok & harga...' : 'Pesan lewat WhatsApp'}
            </span>
            <span aria-hidden="true">{checking ? <RefreshCw size={17} /> : '→'}</span>
          </button>

          {checkError && (
            <div className="alert alert-error" data-testid="wa-check-error">
              <strong>{checkError}</strong>
              <div style={{ marginTop: 8 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleCheckAndPrepareWa}
                >
                  Coba Lagi
                </button>
              </div>
            </div>
          )}

          {verification && verification.blockedIssues.length > 0 && (
            <div className="alert alert-error" data-testid="wa-stock-blocked">
              <strong>Stok belum memenuhi pesanan — proses WA ditahan</strong>
              <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                {verification.blockedIssues.map((issue) => (
                  <li key={`${issue.productId}-${issue.variantId}`}>{issue.message}</li>
                ))}
              </ul>
            </div>
          )}

          {verification && verification.priceChanges.length > 0 && (
            <div className="alert alert-warning" data-testid="wa-price-changed">
              <strong>Ada perubahan harga — mohon tinjau ulang sebelum memesan</strong>
              <ul style={{ margin: '6px 0 8px', paddingLeft: 18 }}>
                {verification.priceChanges.map((diff) => (
                  <li key={`${diff.productId}-${diff.variantId}`}>
                    {diff.productName} ({diff.sizeLabel}): {formatRupiah(diff.oldUnitPrice)} →{' '}
                    <strong>{formatRupiah(diff.newUnitPrice)}</strong>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleAcknowledgePrices}
              >
                Perbarui &amp; Tinjau Ulang
              </button>
            </div>
          )}

          {readyMessage && (
            <section className="cart-wa-preview" data-testid="wa-message-preview">
              <div className="cart-wa-preview-header">
                <MessageCircle size={18} />
                <strong>Pratinjau pesan WhatsApp</strong>
              </div>
              <pre className="cart-wa-text">{readyMessage}</pre>

              {waUrl ? (
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-primary"
                  style={{ width: '100%' }}
                  data-testid="open-wa-link-btn"
                >
                  Buka WhatsApp Sekarang →
                </a>
              ) : (
                <div style={{ display: 'grid', gap: 10 }}>
                  <div className="alert alert-warning" style={{ margin: 0 }}>
                    Nomor WhatsApp toko belum dikonfigurasi oleh guru. Silakan salin pesan di atas
                    dan kirimkan ke nomor sekolah.
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary"
                    data-testid="copy-wa-message-btn"
                    onClick={handleCopyMessage}
                  >
                    {copied ? 'Pesan Tersalin ✓' : 'Salin Pesan Pesanan'}
                  </button>
                </div>
              )}
            </section>
          )}
          </div>
        </div>
      )}
    </div>
  );
}
