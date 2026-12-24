import {
  centerOf,
  revealDetail,
  revealSharedElement,
  type MotionPoint,
  type MotionRect,
} from '../utils/motion';
import { ArrowLeft, ShoppingCart } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { SizeGuidePanel } from '../components/SizeGuidePanel';
import { useStore } from '../contexts/StoreContext';
import { buildOptimizedCloudinaryUrl } from '../services/cloudinaryService';
import type { BundleComponent, CartBundleSelection } from '../types/store';
import {
  formatBundleSummary,
  getBundleUnitPrice,
  getComponentUsedQtyInCart,
  getMaxBundleQty,
  isComponentGuideDisplayable,
  makeBundleVariantKey,
} from '../utils/bundleStock';
import { isSizeGuideDisplayable } from '../utils/sizeGuide';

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

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function ProductDetailPage() {
  const [guideOrigin, setGuideOrigin] = useState<MotionPoint>();
  const detailRef = useRef<HTMLDivElement>(null);
  const heroMediaRef = useRef<HTMLDivElement>(null);
  const guideTriggerRef = useRef<HTMLButtonElement | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const { id } = useParams();
  const location = useLocation();
  const navState = location.state as {
    backTo?: string;
    motionOrigin?: MotionPoint;
    sharedRect?: MotionRect;
  } | null;
  const backTo = navState?.backTo || '/katalog';
  const motionOrigin = navState?.motionOrigin;
  const sharedRect = navState?.sharedRect;
  const { products, cart, addToCart, isDemo } = useStore();
  const base = import.meta.env.BASE_URL || '/';
  const totalCartItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const product = products.find((p) => p.id === id);

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState<string>(
    product?.variants.find((v) => v.availableStock > 0)?.id || product?.variants[0]?.id || '',
  );
  const [bundleSelections, setBundleSelections] = useState<Record<string, string>>({});
  const [activeComponentGuide, setActiveComponentGuide] = useState<BundleComponent | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [showSizeGuide, setShowSizeGuide] = useState(false);
  const [addedNotice, setAddedNotice] = useState('');

  useEffect(() => {
    if (!product) return;
    setSelectedImageIdx(0);
    setSelectedVariantId(
      product.variants.find((v) => v.availableStock > 0)?.id || product.variants[0]?.id || '',
    );
    setBundleSelections({});
    setActiveComponentGuide(null);
    setQuantity(1);
    setShowSizeGuide(false);
    setAddedNotice('');
  }, [product?.id]);

  useLayoutEffect(() => {
    const cleanups: Array<(() => void) | undefined> = [];
    if (detailRef.current) {
      cleanups.push(revealDetail(detailRef.current, motionOrigin));
    }
    if (heroMediaRef.current && sharedRect) {
      cleanups.push(revealSharedElement(heroMediaRef.current, sharedRect));
    }
    return () => {
      for (const fn of cleanups) fn?.();
    };
  }, [product?.id, location.key]);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  function closeGuidePanel() {
    setShowSizeGuide(false);
    setActiveComponentGuide(null);
    const trigger = guideTriggerRef.current;
    if (trigger && typeof trigger.focus === 'function') {
      requestAnimationFrame(() => trigger.focus({ preventScroll: true }));
    }
  }

  if (!product) {
    return (
      <div className="container">
        <div className="card">
          <p>Produk tidak ditemukan.</p>
          <Link to={backTo} className="btn btn-secondary btn-sm">
            ← Kembali ke Katalog
          </Link>
        </div>
      </div>
    );
  }

  const isMandatoryBundle = Boolean(
    product.isMandatoryBundle && product.bundleComponents && product.bundleComponents.length > 0,
  );

  // === Mode Paket Wajib (mis. Pramuka Putri: Atasan + Rok mandiri) ===
  if (isMandatoryBundle && product.bundleComponents) {
    const components = product.bundleComponents;
    const allSelected = components.every((comp) => Boolean(bundleSelections[comp.id]));
    const maxAddable = allSelected ? getMaxBundleQty(product, bundleSelections, cart) : 0;
    const unitPrice = getBundleUnitPrice(product, bundleSelections);

    const selectionArray: CartBundleSelection[] = allSelected
      ? components.map((comp) => {
          const variant = comp.variants.find((v) => v.id === bundleSelections[comp.id])!;
          return {
            componentId: comp.id,
            componentLabel: comp.label,
            variantId: variant.id,
            variantLabel: variant.label,
          };
        })
      : [];

    const clampedQty = maxAddable > 0 ? Math.min(Math.max(1, quantity), maxAddable) : 1;

    function handleSelectBundleVariant(compId: string, variantId: string) {
      const nextMap = { ...bundleSelections, [compId]: variantId };
      setBundleSelections(nextMap);
      setAddedNotice('');
      const nextAll = components.every((c) => Boolean(nextMap[c.id]));
      if (nextAll) {
        const nextMax = getMaxBundleQty(product!, nextMap, cart);
        setQuantity((prev) => (nextMax > 0 ? Math.min(Math.max(1, prev), nextMax) : 1));
      } else {
        setQuantity(1);
      }
    }

    function handleAddBundle() {
      if (!product || !allSelected || maxAddable <= 0) return;
      const bundleKey = makeBundleVariantKey(selectionArray);
      addToCart(product.id, bundleKey, clampedQty, selectionArray);
      const summary = formatBundleSummary(clampedQty, selectionArray);
      setAddedNotice(`Ditambahkan ke keranjang (${summary}).`);
      setQuantity(1);
    }

    return (
      <div ref={detailRef} className="bundle-page-v8">
        <div className="bundle-topbar">
          <Link to={backTo} className="v7-back-link" data-testid="detail-back-link">
            <ArrowLeft size={15} strokeWidth={2.3} />
            <span>Kembali</span>
          </Link>
          <span className={`size-guide-badge badge-${product.gender}`}>{product.gender}</span>
        </div>

        <div className="bundle-heading-block">
          <h1 className="bundle-title">{product.name}</h1>
          <p className="bundle-subtitle">
            Pilih ukuran setiap bagian secara terpisah. Wajib dibeli 1 set (atasan + rok).
          </p>
          <div className="bundle-price-note">
            <strong>{formatRupiah(unitPrice)} / paket</strong>
            <span>Harga paket disesuaikan oleh guru &amp; penjahit.</span>
          </div>
          {isDemo && (
            <span className="catalog-demo-pill" style={{ alignSelf: 'flex-start', marginTop: 6 }}>
              Mode Demo — data contoh
            </span>
          )}
        </div>

        <div className="bundle-cards-stack">
          {components.map((comp) => {
            const selectedVarId = bundleSelections[comp.id];
            const canGuide = isComponentGuideDisplayable(comp);

            return (
              <section key={comp.id} className="bundle-card" data-testid={`bundle-card-${comp.id}`}>
                <div className="bundle-card-header">
                  <h2 className="bundle-card-title">{comp.label} Pramuka</h2>
                  {canGuide && (
                    <button
                      type="button"
                      className="bundle-guide-link"
                      data-testid={`bundle-guide-btn-${comp.id}`}
                      onClick={(event) => {
                        guideTriggerRef.current = event.currentTarget;
                        setGuideOrigin(centerOf(event.currentTarget));
                        setActiveComponentGuide(comp);
                      }}
                    >
                      {comp.guideLinkLabel || `Panduan ${comp.label.toLowerCase()}`} ›
                    </button>
                  )}
                </div>

                <div className="detail-size-grid">
                  {comp.variants.map((variant) => {
                    const usedInCart = getComponentUsedQtyInCart(
                      product.id,
                      comp.id,
                      variant.id,
                      cart,
                    );
                    const remaining = Math.max(0, variant.availableStock - usedInCart);
                    const isSelected = selectedVarId === variant.id;
                    const outOfStock = remaining <= 0;

                    return (
                      <button
                        key={variant.id}
                        type="button"
                        disabled={outOfStock}
                        aria-pressed={isSelected}
                        data-testid={`bundle-${comp.id}-btn-${variant.id}`}
                        className={`bundle-size-btn ${isSelected ? 'bundle-size-btn-active' : ''} ${
                          outOfStock ? 'detail-size-btn-disabled' : ''
                        }`}
                        onClick={() => handleSelectBundleVariant(comp.id, variant.id)}
                      >
                        <span>{variant.label}</span>
                        <span className={outOfStock ? 'detail-size-habis' : 'bundle-size-stock'}>
                          {outOfStock ? 'Habis' : `Sisa ${remaining}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>

        <div className="bundle-summary-box">
          <div className="muted" style={{ fontSize: '0.88rem' }}>
            Pilihan Anda
          </div>
          <div className="bundle-summary-text" data-testid="bundle-summary-text">
            {allSelected
              ? formatBundleSummary(clampedQty, selectionArray)
              : 'Pilih ukuran atasan dan rok terlebih dahulu'}
          </div>

          {allSelected && (
            <div className="detail-qty-row" style={{ marginTop: 12 }}>
              <span
                data-testid="bundle-max-text"
                className={maxAddable > 0 ? 'detail-stock-ok' : 'detail-stock-empty'}
              >
                {maxAddable > 0
                  ? `Maksimal ${maxAddable} paket tersedia`
                  : 'Stok kombinasi habis (cek keranjang)'}
              </span>

              <div className="detail-stepper" aria-label="Atur jumlah paket">
                <button
                  type="button"
                  data-testid="qty-dec-btn"
                  disabled={clampedQty <= 1 || maxAddable <= 0}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Kurangi jumlah paket"
                >
                  −
                </button>
                <span data-testid="qty-value">{clampedQty}</span>
                <button
                  type="button"
                  data-testid="qty-inc-btn"
                  disabled={maxAddable <= 0 || clampedQty >= maxAddable}
                  onClick={() => setQuantity((q) => Math.min(maxAddable, q + 1))}
                  aria-label="Tambah jumlah paket"
                >
                  +
                </button>
              </div>
            </div>
          )}

          <button
            type="button"
            className="detail-cta-btn"
            style={{ marginTop: 16 }}
            data-testid="add-to-cart-btn"
            disabled={!allSelected || maxAddable <= 0}
            onClick={handleAddBundle}
          >
            Tambah ke keranjang
          </button>

          {addedNotice && (
            <div className="alert alert-success" style={{ marginTop: 12 }} data-testid="added-notice">
              {addedNotice}{' '}
              <Link to="/keranjang" style={{ fontWeight: 700, textDecoration: 'underline' }}>
                Lihat Keranjang →
              </Link>
            </div>
          )}
        </div>

        <div className="bundle-jilbab-note">
          Butuh jilbab sekolah? Jilbab Putri dapat dibeli satuan tanpa baju/rok dengan harga sesuai
          ukuran.{' '}
          <Link to="/produk/prod-jilbab-pramuka" style={{ fontWeight: 700, color: 'var(--plum)' }}>
            Lihat Jilbab Pramuka →
          </Link>
        </div>

        {activeComponentGuide && activeComponentGuide.sizeGuide && (
          <SizeGuidePanel origin={guideOrigin}
            guide={activeComponentGuide.sizeGuide}
            selectedVariantId={bundleSelections[activeComponentGuide.id] || ''}
            onClose={closeGuidePanel}
          />
        )}
      </div>
    );
  }

  // === Mode Produk Standar / Set Satu Ukuran / Jilbab Satuan ===
  const orderedImages = [...product.images].sort((a, b) => {
    if (a.isPrimary && !b.isPrimary) return -1;
    if (!a.isPrimary && b.isPrimary) return 1;
    return (a.order ?? 0) - (b.order ?? 0);
  });

  const activeImage = orderedImages[selectedImageIdx] || orderedImages[0] || null;
  const activeVariant =
    product.variants.find((v) => v.id === selectedVariantId) || product.variants[0];
  const canShowSizeGuide = isSizeGuideDisplayable(product);

  function handleSelectVariant(variantId: string, nextStock: number) {
    setSelectedVariantId(variantId);
    setAddedNotice('');
    setQuantity((prev) => {
      if (nextStock <= 0) return 1;
      return Math.min(Math.max(1, prev), nextStock);
    });
  }

  function handleAdd() {
    if (!product || !activeVariant || activeVariant.availableStock <= 0) return;
    addToCart(product.id, activeVariant.id, quantity);
    setAddedNotice(`Ditambahkan ke keranjang (${quantity} × ${activeVariant.label}).`);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setAddedNotice('');
      noticeTimerRef.current = null;
    }, 3000);
  }

  const relatedJilbabId = product.id.includes('merah-putih')
    ? 'prod-jilbab-merah-putih'
    : product.id.includes('hijau')
      ? 'prod-jilbab-hijau'
      : 'prod-jilbab-pramuka';

  return (
    <div ref={detailRef} className="detail-v6">
      <div ref={heroMediaRef} className="detail-hero">
        <Link
          to={backTo}
          className="detail-back-fab"
          data-testid="detail-back-link"
          aria-label="Kembali ke katalog"
        >
          <ArrowLeft size={20} strokeWidth={2.2} />
        </Link>

        <span className={`detail-gender-pill gender-pill gender-${product.gender}`}>
          {product.gender}
        </span>

        {isDemo && (
          <span className="detail-demo-pill" title="Data contoh lokal">
            Mode Demo
          </span>
        )}

        {activeImage ? (
          <img
            src={resolveAssetUrl(activeImage.url, base, { width: 900, crop: 'limit' })}
            alt={activeImage.alt || product.name}
            className="detail-hero-img"
          />
        ) : (
          <div className="detail-hero-empty">Foto produk belum diunggah</div>
        )}
      </div>

      <div className="detail-sheet">
        <div className="detail-glass-intro-card">
          <div className="detail-title-row">
            <h1 className="detail-title font-montserrat">{product.name}</h1>
            {activeVariant && (
              <span className="detail-price" data-testid="detail-active-price">
                {formatRupiah(activeVariant.price)}
              </span>
            )}
          </div>

          <p className="detail-desc">{product.description}</p>
        </div>

        {orderedImages.length > 1 && (
          <div className="detail-thumbs">
            {orderedImages.map((img, idx) => (
              <button
                key={img.public_id}
                type="button"
                onClick={() => setSelectedImageIdx(idx)}
                className={`detail-thumb-btn ${
                  idx === selectedImageIdx ? 'detail-thumb-btn-active' : ''
                }`}
              >
                <img
                  src={resolveAssetUrl(img.url, base, { width: 140, crop: 'fill' })}
                  alt={img.alt}
                />
              </button>
            ))}
          </div>
        )}

        {product.isSetSingleSize && (
          <div className="detail-set-note">
            {product.isSports ? (
              <>
                Wajib dibeli <strong>1 set dengan ukuran yang sama</strong> (unisex untuk Putra &amp;
                Putri).
              </>
            ) : (
              <>
                Wajib dibeli <strong>1 set (atasan + rok) dengan ukuran yang sama</strong>. Harga
                paket disesuaikan oleh guru &amp; penjahit.{' '}
                {product.gender === 'Putri' && !product.id.includes('jilbab') && (
                  <Link
                    to={`/produk/${relatedJilbabId}`}
                    style={{ fontWeight: 700, color: 'var(--plum)', textDecoration: 'underline' }}
                  >
                    Beli jilbab satuan →
                  </Link>
                )}
              </>
            )}
          </div>
        )}

        <div className="detail-size-header">
          <span className="detail-size-label">Pilih ukuran</span>
          {canShowSizeGuide && (
            <button
              type="button"
              className="detail-guide-link"
              data-testid="open-size-guide-btn"
              onClick={(event) => {
                guideTriggerRef.current = event.currentTarget;
                setGuideOrigin(centerOf(event.currentTarget));
                setShowSizeGuide(true);
              }}
            >
              Panduan ukuran
            </button>
          )}
        </div>

        <div className="detail-size-grid">
          {product.variants.map((variant) => {
            const isSelected = activeVariant?.id === variant.id;
            const outOfStock = variant.availableStock <= 0;
            return (
              <button
                key={variant.id}
                type="button"
                disabled={outOfStock}
                data-testid={`variant-btn-${variant.id}`}
                aria-pressed={isSelected}
                className={`detail-size-btn ${isSelected ? 'detail-size-btn-active' : ''} ${
                  outOfStock ? 'detail-size-btn-disabled' : ''
                }`}
                onClick={() => handleSelectVariant(variant.id, variant.availableStock)}
              >
                <span>{variant.label}</span>
                {outOfStock && <span className="detail-size-habis">Habis</span>}
              </button>
            );
          })}
        </div>

        {activeVariant && (
          <div className="detail-qty-row">
            <span
              data-testid="detail-stock-text"
              className={
                activeVariant.availableStock > 0
                  ? 'detail-stock-ok'
                  : 'detail-stock-empty'
              }
            >
              {activeVariant.availableStock > 0
                ? `${activeVariant.availableStock} tersedia · Ukuran ${activeVariant.label}`
                : `Stok habis · Ukuran ${activeVariant.label}`}
            </span>

            <div className="detail-stepper" aria-label="Atur jumlah">
              <button
                type="button"
                data-testid="qty-dec-btn"
                disabled={quantity <= 1 || activeVariant.availableStock <= 0}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Kurangi jumlah"
              >
                −
              </button>
              <span data-testid="qty-value">{quantity}</span>
              <button
                type="button"
                data-testid="qty-inc-btn"
                disabled={
                  activeVariant.availableStock <= 0 ||
                  quantity >= activeVariant.availableStock
                }
                onClick={() =>
                  setQuantity((q) => Math.min(activeVariant.availableStock, q + 1))
                }
                aria-label="Tambah jumlah"
              >
                +
              </button>
            </div>
          </div>
        )}

        <div className="detail-action-row">
          <Link
            to="/keranjang"
            className="detail-cart-icon-btn"
            data-testid="detail-cart-link"
            aria-label="Lihat keranjang"
          >
            <ShoppingCart size={21} strokeWidth={2} aria-hidden="true" />
            {totalCartItems > 0 && (
              <span className="detail-cart-icon-badge">{totalCartItems}</span>
            )}
          </Link>

          <button
            type="button"
            className="detail-cta-btn"
            data-testid="add-to-cart-btn"
            disabled={!activeVariant || activeVariant.availableStock <= 0}
            onClick={handleAdd}
          >
            Tambah ke keranjang
          </button>
        </div>

        {addedNotice && (
          <div className="alert alert-success" style={{ marginTop: 12 }} data-testid="added-notice">
            {addedNotice}{' '}
            <Link to="/keranjang" style={{ fontWeight: 700, textDecoration: 'underline' }}>
              Lihat Keranjang →
            </Link>
          </div>
        )}
      </div>

      {showSizeGuide && canShowSizeGuide && product.sizeGuide && activeVariant && (
        <SizeGuidePanel origin={guideOrigin}
          guide={product.sizeGuide}
          selectedVariantId={activeVariant.id}
          onClose={closeGuidePanel}
        />
      )}
    </div>
  );
}
