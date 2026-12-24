import { ArrowRight, Banknote, MessageCircle, ShoppingCart } from 'lucide-react';
import { useState, type MouseEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '../contexts/StoreContext';
import { buildOptimizedCloudinaryUrl } from '../services/cloudinaryService';
import { centerOf, getStaggerStyle, rectOf, shouldStagger } from '../utils/motion';

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

function resolveAssetUrl(url: string, base: string, options: { width: number; crop: 'fill' | 'fit' | 'limit' }): string {
  if (url.includes('res.cloudinary.com') && url.includes('/upload/')) {
    return buildOptimizedCloudinaryUrl(url, options);
  }
  if (url.startsWith('/') && !url.startsWith('//')) {
    return `${base}${url.slice(1)}`;
  }
  return url;
}

export function HomePage() {
  const { banners, products, settings, isDemo } = useStore();
  const navigate = useNavigate();
  const [useFallbackLogo, setUseFallbackLogo] = useState(false);

  const base = import.meta.env.BASE_URL || '/';
  const heroFallbackUrl = `${base}assets/welcome/v9-beranda-hero.jpg`;
  const logoFallbackUrl = `${base}assets/welcome/logo-welcome-circle.png`;
  const activityImageUrl = `${base}assets/welcome/v9-beranda-kegiatan.jpg`;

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
    const thumb = event.currentTarget.querySelector('.home-product-thumb') || event.currentTarget;
    navigate(`/produk/${productId}`, {
      state: {
        backTo: '/beranda',
        motionOrigin: centerOf(event.currentTarget),
        sharedRect: rectOf(thumb),
      },
    });
  }

  const activeBanner = banners.find((b) => b.active) || banners[0];
  const featuredProducts = products.filter((p) => p.active && p.featured);

  const heroImageUrl = activeBanner?.image?.url
    ? resolveAssetUrl(activeBanner.image.url, base, { width: 1200, crop: 'limit' })
    : heroFallbackUrl;

  const trimmedSettingsLogoUrl = settings.logo?.url
    ? settings.logo.url.includes('res.cloudinary.com') && settings.logo.url.includes('/upload/')
      ? settings.logo.url.replace('/upload/', '/upload/e_trim/f_auto,q_auto,w_120,h_120,c_fit/')
      : resolveAssetUrl(settings.logo.url, base, { width: 120, crop: 'fit' })
    : null;

  const logoUrl = !useFallbackLogo && trimmedSettingsLogoUrl ? trimmedSettingsLogoUrl : logoFallbackUrl;

  const bannerTitle = activeBanner?.title?.trim() || "SD IST Imam Syafi'i";
  const bannerSubtitle = activeBanner?.description?.trim() || 'Tulungagung';
  const bannerCtaLabel = activeBanner?.buttonLabel?.trim() || 'Beli Sekarang';
  const bannerCtaTarget = activeBanner?.buttonTarget?.trim() || '/katalog';

  return (
    <div className="home-v8">
      <section className="home-hero-v8" aria-label="Banner beranda toko sekolah">
        <img
          src={heroImageUrl}
          alt={activeBanner?.image?.alt || "Perlengkapan sekolah SD IST Imam Syafi'i"}
          className="home-hero-v8-img"
        />
        <div className="home-hero-v8-scrim" aria-hidden="true" />

        <div className="home-hero-brand">
          <div className="home-hero-logo-wrap">
            <img
              src={logoUrl}
              alt={settings.logo?.alt || "Logo SD IST Imam Syafi'i"}
              className="home-hero-logo"
              onError={() => setUseFallbackLogo(true)}
            />
          </div>
          <div className="home-hero-school font-segoe-bold">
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
          <div className="home-hero-arabic font-farsi-bold" dir="rtl" lang="ar">
            أَهْلًا وَسَهْلًا
          </div>
          <h1 className="home-hero-title font-aldhabi">
            <span>{bannerTitle}</span>
            <span className="home-hero-subtitle">{bannerSubtitle}</span>
          </h1>
          <Link
            to={bannerCtaTarget}
            className="home-hero-cta font-montserrat"
            data-testid="home-lihat-produk-btn"
          >
            <span>{bannerCtaLabel}</span>
            <ArrowRight size={13} strokeWidth={2.5} aria-hidden="true" />
          </Link>
        </div>
      </section>

      <section className="home-info-cards" aria-label="Informasi pembelian">
        <div className="home-info-card">
          <ShoppingCart size={20} strokeWidth={2} className="home-info-icon" aria-hidden="true" />
          <div className="home-info-text">Belanja online</div>
        </div>
        <div className="home-info-card">
          <Banknote size={20} strokeWidth={2} className="home-info-icon" aria-hidden="true" />
          <div className="home-info-text">Bayar di lokasi</div>
        </div>
        <div className="home-info-card">
          <MessageCircle size={20} strokeWidth={2} className="home-info-icon" aria-hidden="true" />
          <div className="home-info-text">Konfirmasi WA</div>
        </div>
      </section>

      <section className="home-featured-section" aria-labelledby="pilihan-sekolah-heading">
        <div className="home-section-header">
          <h2 id="pilihan-sekolah-heading" className="home-section-title font-montserrat">
            Pilihan Sekolah
          </h2>
          <Link to="/katalog" className="home-section-link">
            Lihat semua
          </Link>
        </div>

        {featuredProducts.length === 0 ? (
          <div className="home-empty-card">
            <p style={{ margin: '0 0 10px' }}>
              Belum ada produk pilihan yang ditandai oleh guru.
            </p>
            <Link to="/katalog" className="home-hero-cta font-montserrat" style={{ margin: 0 }}>
              <span>Buka Katalog Produk</span>
            </Link>
          </div>
        ) : (
          <div className="home-product-grid">
            {featuredProducts.map((product, index) => {
              const primaryImage =
                product.images.find((img) => img.isPrimary) || product.images[0] || null;
              const prices = product.variants.map((v) => v.price);
              const minPrice = Math.min(...prices);
              const totalStock = product.variants.reduce((sum, v) => sum + v.availableStock, 0);
              const stagger = shouldStagger(index);
              const subtitle = product.dayGroups?.length
                ? `Seragam ${product.dayGroups[0].replace('-', '–')}`
                : product.description;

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
                    {product.discountPercent && product.discountPercent > 0 && (
                      <span className="home-product-discount-badge font-montserrat">
                        {product.discountPercent}% OFF
                      </span>
                    )}
                    {primaryImage ? (
                      <img
                        src={resolveAssetUrl(primaryImage.url, base, {
                          width: 480,
                          crop: 'fill',
                        })}
                        alt={primaryImage.alt || product.name}
                      />
                    ) : (
                      <span className="muted">Belum ada foto</span>
                    )}
                  </div>
                  <div className="home-product-body">
                    <div className="home-product-name font-montserrat">{product.name}</div>
                    <div className="home-product-sub font-montserrat">{subtitle}</div>
                    <div className="home-product-meta">
                      <span className="home-product-price">{formatRupiah(minPrice)}</span>
                      <span
                        className={`home-product-stock ${
                          totalStock <= 0 ? 'home-product-stock-empty' : ''
                        }`}
                      >
                        {totalStock > 0 ? `${totalStock} stok` : 'Habis'}
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      <section className="home-activity-section" aria-labelledby="foto-kegiatan-heading">
        <h2 id="foto-kegiatan-heading" className="home-section-title font-montserrat">
          Foto Kegiatan
        </h2>
        <article className="home-activity-card">
          <img
            src={activityImageUrl}
            alt="Upacara bendera SD IST Imam Syafi'i"
            className="home-activity-img"
            loading="lazy"
          />
          <div className="home-activity-scrim" aria-hidden="true" />
          <div className="home-activity-copy">
            <h3 className="home-activity-title font-montserrat">Upacara bendera</h3>
            <p className="home-activity-desc font-montserrat">
              Setiap Senin sebelum pelajaran dimulai.
            </p>
          </div>
          <div className="home-activity-dots" aria-hidden="true">
            <span className="home-activity-dot is-active" />
            <span className="home-activity-dot" />
            <span className="home-activity-dot" />
            <span className="home-activity-dot" />
          </div>
        </article>
      </section>
    </div>
  );
}
