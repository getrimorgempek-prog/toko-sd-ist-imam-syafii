import {
  ArrowRight,
  Banknote,
  ChevronLeft,
  ChevronRight,
  MessageCircle,
  ShoppingCart,
} from 'lucide-react';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '../contexts/StoreContext';
import { DEFAULT_ACTIVITY_BANNERS, isActivityBanner } from '../data/demoData';
import { buildOptimizedCloudinaryUrl } from '../services/cloudinaryService';
import {
  centerOf,
  getStaggerStyle,
  prefersReducedMotion,
  rectOf,
  shouldStagger,
} from '../utils/motion';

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
  const [activityIndex, setActivityIndex] = useState(0);
  const [dragOffsetPx, setDragOffsetPx] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isFeaturedPaused, setIsFeaturedPaused] = useState(false);
  const featuredGridRef = useRef<HTMLDivElement | null>(null);
  const dragStartXRef = useRef<number | null>(null);
  const dragPointerIdRef = useRef<number | null>(null);

  const base = import.meta.env.BASE_URL || '/';
  const heroFallbackUrl = `${base}assets/welcome/v9-beranda-hero.jpg`;
  const activityFallbackUrl = `${base}assets/welcome/v9-beranda-kegiatan.jpg`;
  const logoFallbackUrl = `${base}assets/welcome/logo-welcome-circle.png`;

  const heroBanners = useMemo(() => banners.filter((b) => !isActivityBanner(b)), [banners]);
  const storedActivityBanners = useMemo(
    () => banners.filter((b) => isActivityBanner(b)).sort((a, b) => a.order - b.order),
    [banners],
  );
  const activitySlides = useMemo(() => {
    const source =
      storedActivityBanners.length > 0
        ? storedActivityBanners.filter((b) => b.active)
        : DEFAULT_ACTIVITY_BANNERS;
    return source.map((slide, idx) => ({
      id: slide.id,
      imageUrl: slide.image?.url
        ? resolveAssetUrl(slide.image.url, base, { width: 1280, crop: 'limit' })
        : idx % 2 === 1
          ? heroFallbackUrl
          : activityFallbackUrl,
      alt: slide.image?.alt || slide.title || "Foto kegiatan SD IST Imam Syafi'i",
      title: slide.title,
      description: slide.description,
    }));
  }, [storedActivityBanners, base, heroFallbackUrl, activityFallbackUrl]);

  useEffect(() => {
    if (activityIndex >= activitySlides.length && activitySlides.length > 0) {
      setActivityIndex(0);
    }
  }, [activityIndex, activitySlides.length]);

  useEffect(() => {
    if (
      activitySlides.length <= 1 ||
      isPaused ||
      isDragging ||
      prefersReducedMotion()
    ) {
      return undefined;
    }
    const timer = window.setInterval(() => {
      setActivityIndex((prev) => (prev + 1) % activitySlides.length);
    }, 4200);
    return () => window.clearInterval(timer);
  }, [activitySlides.length, isPaused, isDragging]);

  useEffect(() => {
    if (isFeaturedPaused || prefersReducedMotion()) {
      return undefined;
    }
    const timer = window.setInterval(() => {
      const grid = featuredGridRef.current;
      if (!grid || grid.scrollWidth <= grid.clientWidth + 8) return;
      const firstCard = grid.querySelector('.home-product-card') as HTMLElement | null;
      const step = firstCard ? firstCard.getBoundingClientRect().width + 20 : Math.max(280, grid.clientWidth * 0.6);
      if (grid.scrollLeft + grid.clientWidth >= grid.scrollWidth - 8) {
        grid.scrollTo({ left: 0, behavior: 'smooth' });
      } else {
        grid.scrollBy({ left: step, behavior: 'smooth' });
      }
    }, 4800);
    return () => window.clearInterval(timer);
  }, [isFeaturedPaused]);

  function goToPrevActivity() {
    if (activitySlides.length <= 1) return;
    setActivityIndex((prev) => (prev - 1 + activitySlides.length) % activitySlides.length);
  }

  function goToNextActivity() {
    if (activitySlides.length <= 1) return;
    setActivityIndex((prev) => (prev + 1) % activitySlides.length);
  }

  function handleActivityPointerDown(event: ReactPointerEvent<HTMLElement>) {
    if (activitySlides.length <= 1) return;
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest('button')) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    dragStartXRef.current = event.clientX;
    dragPointerIdRef.current = event.pointerId;
    setIsDragging(true);
    setDragOffsetPx(0);
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Ignore if pointer capture is unsupported
    }
  }

  function handleActivityPointerMove(event: ReactPointerEvent<HTMLElement>) {
    if (dragStartXRef.current === null || dragPointerIdRef.current !== event.pointerId) return;
    const delta = event.clientX - dragStartXRef.current;
    setDragOffsetPx(delta);
  }

  function finishActivityDrag(event: ReactPointerEvent<HTMLElement>) {
    if (dragStartXRef.current === null || dragPointerIdRef.current !== event.pointerId) return;
    const delta = event.clientX - dragStartXRef.current;
    dragStartXRef.current = null;
    dragPointerIdRef.current = null;
    setIsDragging(false);
    setDragOffsetPx(0);
    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Ignore
    }
    if (Math.abs(delta) >= 40) {
      if (delta < 0) goToNextActivity();
      else goToPrevActivity();
    }
  }

  function handleFeaturedNext() {
    const grid = featuredGridRef.current;
    if (grid && grid.scrollWidth > grid.clientWidth + 8) {
      grid.scrollBy({ left: Math.max(320, grid.clientWidth * 0.75), behavior: 'smooth' });
      return;
    }
    navigate('/katalog');
  }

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

  const activeBanner = heroBanners.find((b) => b.active) || heroBanners[0];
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
          <div
            className="home-featured-carousel-wrap"
            onMouseEnter={() => setIsFeaturedPaused(true)}
            onMouseLeave={() => setIsFeaturedPaused(false)}
            onPointerDown={() => setIsFeaturedPaused(true)}
            onPointerUp={() => setIsFeaturedPaused(false)}
            onFocus={() => setIsFeaturedPaused(true)}
            onBlur={() => setIsFeaturedPaused(false)}
          >
            <div className="home-product-grid" ref={featuredGridRef}>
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
            <button
              type="button"
              className="home-carousel-next"
              aria-label="Lihat produk pilihan berikutnya"
              onClick={handleFeaturedNext}
            >
              <ChevronRight className="slider-nav-icon" strokeWidth={2.3} aria-hidden="true" />
            </button>
          </div>
        )}
      </section>

      {activitySlides.length > 0 && (
        <section className="home-activity-section" aria-labelledby="foto-kegiatan-heading">
          <h2 id="foto-kegiatan-heading" className="home-section-title font-montserrat">
            Foto Kegiatan
          </h2>
          <article
            className="home-activity-card"
            data-testid="home-activity-slider"
            onMouseEnter={() => setIsPaused(true)}
            onMouseLeave={() => setIsPaused(false)}
            onFocus={() => setIsPaused(true)}
            onBlur={() => setIsPaused(false)}
            onPointerDown={handleActivityPointerDown}
            onPointerMove={handleActivityPointerMove}
            onPointerUp={finishActivityDrag}
            onPointerCancel={finishActivityDrag}
          >
            <div
              className={`home-activity-track ${isDragging ? '' : 'is-animating'}`}
              style={{
                transform: `translate3d(calc(-${activityIndex * 100}% + ${dragOffsetPx}px), 0, 0)`,
              }}
            >
              {activitySlides.map((slide, idx) => (
                <div key={slide.id} className="home-activity-slide">
                  <img
                    src={slide.imageUrl}
                    alt=""
                    aria-hidden="true"
                    className="home-activity-backdrop"
                    draggable={false}
                  />
                  <img
                    src={slide.imageUrl}
                    alt={slide.alt}
                    className="home-activity-img"
                    loading={idx === 0 ? 'eager' : 'lazy'}
                    draggable={false}
                  />
                  <div className="home-activity-scrim" aria-hidden="true" />
                  <div className={`home-activity-copy ${idx === activityIndex ? 'is-active' : ''}`}>
                    <h3 className="home-activity-title font-montserrat">{slide.title}</h3>
                    {slide.description && (
                      <p className="home-activity-desc font-montserrat">{slide.description}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {activitySlides.length > 1 && (
              <>
                <button
                  type="button"
                  className="home-activity-nav home-activity-nav-prev"
                  data-testid="activity-prev-btn"
                  aria-label="Foto kegiatan sebelumnya"
                  onClick={goToPrevActivity}
                >
                  <ChevronLeft className="slider-nav-icon" strokeWidth={2.3} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="home-activity-nav home-activity-nav-next"
                  data-testid="activity-next-btn"
                  aria-label="Foto kegiatan berikutnya"
                  onClick={goToNextActivity}
                >
                  <ChevronRight className="slider-nav-icon" strokeWidth={2.3} aria-hidden="true" />
                </button>
                <div className="home-activity-dots" role="tablist" aria-label="Pilih foto kegiatan">
                  {activitySlides.map((slide, idx) => (
                    <button
                      key={`${slide.id}-${idx === activityIndex ? 'on' : 'off'}`}
                      type="button"
                      role="tab"
                      aria-selected={idx === activityIndex}
                      aria-label={`Slide ${idx + 1}: ${slide.title}`}
                      className={`home-activity-dot ${
                        idx === activityIndex
                          ? isPaused || isDragging
                            ? 'is-active is-paused'
                            : 'is-active is-auto-running'
                          : ''
                      }`}
                      onClick={() => setActivityIndex(idx)}
                    />
                  ))}
                </div>
              </>
            )}
          </article>
        </section>
      )}
    </div>
  );
}
