import { Banknote, MessageCircle, ShoppingCart } from 'lucide-react';
import type { MouseEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '../contexts/StoreContext';
import { buildOptimizedCloudinaryUrl } from '../services/cloudinaryService';
import { centerOf, getStaggerStyle, shouldStagger } from '../utils/motion';

const V8_HERO_IMAGE =
  '/assets/v8/7106d2267f0fa7f60605733bf95fd028bd8ff3419dee1b3fb005c5073a14ddbc.png';
const V8_SCHOOL_LOGO =
  '/assets/v8/ab9da33cd4795399e114beb685dbff2b43007f9474a0db827014e9638089e27b.png';

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function HomePage() {
  const { banners, products, settings, isDemo } = useStore();
  const navigate = useNavigate();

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
    navigate(`/produk/${productId}`, {
      state: { backTo: '/beranda', motionOrigin: centerOf(event.currentTarget) },
    });
  }
  const activeBanner = banners.find((b) => b.active) || banners[0];
  const featuredProducts = products.filter((p) => p.active && p.featured);

  const heroImageUrl = activeBanner?.image?.url
    ? buildOptimizedCloudinaryUrl(activeBanner.image.url, { width: 1200, crop: 'limit' })
    : V8_HERO_IMAGE;

  const logoUrl = settings.logo?.url
    ? buildOptimizedCloudinaryUrl(settings.logo.url, { width: 120, crop: 'fit' })
    : V8_SCHOOL_LOGO;

  const bannerTitle = activeBanner?.title?.trim() || "SD IST Imam Syafi'i";
  const bannerSubtitle = activeBanner?.description?.trim() || 'Tulungagung';
  const bannerCtaLabel = activeBanner?.buttonLabel?.trim() || 'Lihat Produk';
  const bannerCtaTarget = activeBanner?.buttonTarget?.trim() || '/katalog';

  return (
    <div className="home-v8">
      <section className="home-hero-v8" aria-label="Banner beranda toko sekolah">
        <img
          src={heroImageUrl}
          alt={activeBanner?.image?.alt || "Siswa SD IST Imam Syafi'i mengenakan seragam sekolah"}
          className="home-hero-v8-img"
        />
        <div className="home-hero-v8-scrim" aria-hidden="true" />

        <div className="home-hero-brand">
          <img
            src={logoUrl}
            alt={settings.logo?.alt || "Logo SD IST Imam Syafi'i"}
            className="home-hero-logo"
          />
          <div className="home-hero-school">
            <div>SD IST Imam Syafi&apos;i</div>
            <div>Tulungagung</div>
          </div>
          {isDemo && (
            <span
              className="home-hero-demo-pill"
              title="Data contoh lokal — belum terhubung Firebase"
            >
              Mode Demo
            </span>
          )}
        </div>

        <div className="home-hero-copy">
          <div className="home-hero-arabic" dir="rtl" lang="ar">
            أَهْلًا وَسَهْلًا
          </div>
          <h1 className="home-hero-title">
            <span>{bannerTitle}</span>
            <span className="home-hero-subtitle">{bannerSubtitle}</span>
          </h1>
          <Link
            to={bannerCtaTarget}
            className="home-hero-cta"
            data-testid="home-lihat-produk-btn"
          >
            <ShoppingCart size={13} strokeWidth={2.2} aria-hidden="true" />
            <span>{bannerCtaLabel}</span>
          </Link>
        </div>
      </section>

      <section className="home-info-cards" aria-label="Informasi pembelian">
        <div className="home-info-card">
          <ShoppingCart size={28} strokeWidth={1.8} className="home-info-icon" aria-hidden="true" />
          <div className="home-info-text">Beli Produk Lewat Online</div>
        </div>
        <div className="home-info-card">
          <Banknote size={28} strokeWidth={1.8} className="home-info-icon" aria-hidden="true" />
          <div className="home-info-text">Pembayaran di Lokasi</div>
        </div>
        <div className="home-info-card">
          <MessageCircle size={28} strokeWidth={1.8} className="home-info-icon" aria-hidden="true" />
          <div className="home-info-text">Konfirmasi via WhatsApp</div>
        </div>
      </section>

      <section className="home-featured-section" aria-labelledby="pilihan-sekolah-heading">
        <div className="home-section-header">
          <h2 id="pilihan-sekolah-heading" className="home-section-title">
            Pilihan sekolah
          </h2>
          <Link to="/katalog" className="home-section-link">
            Lihat semua
          </Link>
        </div>

        {featuredProducts.length === 0 ? (
          <div className="card" style={{ textAlign: 'center' }}>
            <p className="muted" style={{ margin: '0 0 10px' }}>
              Belum ada produk pilihan yang ditandai oleh guru.
            </p>
            <Link to="/katalog" className="btn btn-primary btn-sm">
              Buka Katalog Produk
            </Link>
          </div>
        ) : (
          <div className="home-product-grid">
            {featuredProducts.map((product, index) => {
              const primaryImage =
                product.images.find((img) => img.isPrimary) || product.images[0] || null;
              const prices = product.variants.map((v) => v.price);
              const minPrice = Math.min(...prices);
              const maxPrice = Math.max(...prices);
              const totalStock = product.variants.reduce((sum, v) => sum + v.availableStock, 0);
              const stagger = shouldStagger(index);

              return (
                <Link
                  key={product.id}
                  to={`/produk/${product.id}`}
                  state={{ backTo: '/beranda' }}
                  onClick={(event) => handleOpenProduct(event, product.id)}
                  className={`home-product-card ${stagger ? 'motion-item' : ''}`}
                  style={getStaggerStyle(index)}
                  data-testid="featured-product-card"
                >
                  <div className="home-product-thumb">
                    {primaryImage ? (
                      <img
                        src={buildOptimizedCloudinaryUrl(primaryImage.url, {
                          width: 480,
                          crop: 'fill',
                        })}
                        alt={primaryImage.alt || product.name}
                      />
                    ) : (
                      <span className="muted">Belum ada foto</span>
                    )}
                  </div>
                  <div className="home-product-name">{product.name}</div>
                  <div className="home-product-meta">
                    <span className="home-product-price">
                      {minPrice !== maxPrice
                        ? `Mulai ${formatRupiah(minPrice)}`
                        : formatRupiah(minPrice)}
                    </span>
                    <span
                      className={`home-product-stock ${
                        totalStock <= 0 ? 'home-product-stock-empty' : ''
                      }`}
                    >
                      {totalStock > 0 ? `${totalStock} stok` : 'Habis'}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
