import { ArrowLeft, Bell, Menu, Search, X } from 'lucide-react';
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent,
} from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useStore } from '../contexts/StoreContext';
import { buildOptimizedCloudinaryUrl } from '../services/cloudinaryService';
import type { GenderGroup, ProductCategoryKey, UniformDayGroup } from '../types/store';
import { parseBellNotice } from '../utils/bellNotice';
import {
  EXIT_DURATION_MS,
  captureFlipRects,
  centerOf,
  getStaggerStyle,
  playLayoutFlip,
  prefersReducedMotion,
  rectOf,
  shouldStagger,
  type MotionRect,
} from '../utils/motion';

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

const MAIN_CATEGORY_ORDER: readonly ProductCategoryKey[] = ['seragam', 'tas', 'songkok', 'buku'];

const CATEGORY_FALLBACK_IMAGE: Partial<Record<ProductCategoryKey, string>> = {
  seragam: '/assets/v8/cat-seragam.png',
  tas: '/assets/v8/cat-tas.png',
  songkok: '/assets/v8/cat-songkok.png',
  buku: '/assets/v8/cat-buku.png',
};

const DAY_OPTIONS: readonly { value: UniformDayGroup; label: string }[] = [
  { value: 'Senin-Selasa', label: 'Senin–Selasa' },
  { value: 'Rabu-Kamis', label: 'Rabu–Kamis' },
  { value: 'Jumat-Sabtu', label: 'Jumat–Sabtu' },
];

const GENDER_OPTIONS: readonly ('Semua' | 'Putra' | 'Putri')[] = ['Semua', 'Putra', 'Putri'];

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function CatalogPage() {
  const { products, categories, settings, isDemo } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [isBellOpen, setIsBellOpen] = useState(false);
  const [isBellClosing, setIsBellClosing] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isMenuClosing, setIsMenuClosing] = useState(false);
  const [useFallbackLogo, setUseFallbackLogo] = useState(false);
  const productGridRef = useRef<HTMLDivElement | null>(null);
  const prevGridRectsRef = useRef<Map<string, MotionRect>>(new Map());

  function closeBellPanel() {
    if (!isBellOpen || isBellClosing) return;
    if (prefersReducedMotion()) {
      setIsBellOpen(false);
      return;
    }
    setIsBellClosing(true);
    window.setTimeout(() => {
      setIsBellOpen(false);
      setIsBellClosing(false);
    }, EXIT_DURATION_MS);
  }

  function closeMenuDrawer() {
    if (!isMenuOpen || isMenuClosing) return;
    if (prefersReducedMotion()) {
      setIsMenuOpen(false);
      return;
    }
    setIsMenuClosing(true);
    window.setTimeout(() => {
      setIsMenuOpen(false);
      setIsMenuClosing(false);
    }, EXIT_DURATION_MS);
  }

  const base = import.meta.env.BASE_URL || '/';
  const defaultLogoUrl = `${base}assets/welcome/logo-welcome-circle.png`;
  const trimmedSettingsLogoUrl = settings.logo?.url
    ? settings.logo.url.includes('res.cloudinary.com') && settings.logo.url.includes('/upload/')
      ? settings.logo.url.replace('/upload/', '/upload/e_trim/f_auto,q_auto,w_128,h_128,c_fit/')
      : resolveAssetUrl(settings.logo.url, base, { width: 128, crop: 'fit' })
    : null;
  const logoUrl = !useFallbackLogo && trimmedSettingsLogoUrl ? trimmedSettingsLogoUrl : defaultLogoUrl;

  const rawCategory = searchParams.get('kategori');
  const selectedCategory =
    rawCategory && rawCategory !== 'semua' ? (rawCategory as ProductCategoryKey) : null;

  const isUniformPage = selectedCategory === 'seragam';
  const rawDay = searchParams.get('hari');
  const selectedDay = DAY_OPTIONS.some((d) => d.value === rawDay)
    ? (rawDay as UniformDayGroup)
    : null;

  const rawGender = searchParams.get('gender');
  const genderFilter: 'Semua' | GenderGroup =
    rawGender === 'Putra' || rawGender === 'Putri' || rawGender === 'Umum' ? rawGender : 'Semua';

  const isSportsMode = isUniformPage && searchParams.get('koleksi') === 'olahraga';
  const search = searchParams.get('q') || '';
  const trimmedSearch = search.trim();
  const isCategoryLanding = !selectedCategory && !trimmedSearch;
  const [drawerSearch, setDrawerSearch] = useState(search);

  useEffect(() => {
    setDrawerSearch(search);
  }, [search]);

  useEffect(() => {
    if (!isCategoryLanding) {
      setIsBellOpen(false);
      setIsMenuOpen(false);
    }
  }, [isCategoryLanding]);

  useEffect(() => {
    if (!isBellOpen && !isMenuOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        closeBellPanel();
        closeMenuDrawer();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isBellOpen, isMenuOpen]);

  function handleDrawerSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const q = drawerSearch.trim();
    setIsMenuOpen(false);
    updateParam({ q: q || null });
  }

  const currentUrl = `${location.pathname}${location.search}`;
  const filterMotionKey = `${selectedCategory || 'all'}|${selectedDay || 'all'}|${genderFilter}|${isSportsMode ? 'sports' : 'normal'}|${trimmedSearch}`;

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
    const thumb = event.currentTarget.querySelector('.v7-product-thumb') || event.currentTarget;
    navigate(`/produk/${productId}`, {
      state: {
        backTo: currentUrl,
        motionOrigin: centerOf(event.currentTarget),
        sharedRect: rectOf(thumb),
      },
    });
  }

  function updateParam(updates: Record<string, string | null>) {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(updates)) {
      if (!value) {
        next.delete(key);
      } else {
        next.set(key, value);
      }
    }
    setSearchParams(next, { replace: true });
  }

  function handleDayToggle(day: UniformDayGroup) {
    if (!isSportsMode && selectedDay === day) {
      updateParam({ hari: null });
    } else {
      updateParam({ hari: day, koleksi: null });
    }
  }

  function handleSportsToggle() {
    if (isSportsMode) {
      updateParam({ koleksi: null });
    } else {
      updateParam({ koleksi: 'olahraga', hari: null });
    }
  }

  function handleResetFilters() {
    if (isUniformPage) {
      setSearchParams({ kategori: 'seragam' }, { replace: true });
    } else {
      setSearchParams({}, { replace: true });
    }
  }

  const mainCategories = useMemo(() => {
    const ordered = [...categories].sort((a, b) => a.order - b.order);
    const activeCategoryIds = new Set(products.filter((p) => p.active).map((p) => p.category));
    const visible = ordered.filter(
      (cat) =>
        MAIN_CATEGORY_ORDER.includes(cat.id) ||
        cat.id !== 'lainnya' ||
        activeCategoryIds.has('lainnya'),
    );
    return visible.length > 0 ? visible : ordered;
  }, [categories, products]);

  const activeCategoryObj = selectedCategory
    ? categories.find((c) => c.id === selectedCategory) || null
    : null;

  const filteredProducts = useMemo(() => {
    const query = trimmedSearch.toLowerCase();
    return products.filter((p) => {
      if (!p.active) return false;
      if (selectedCategory && p.category !== selectedCategory) return false;

      if (isUniformPage) {
        if (isSportsMode) {
          if (!p.isSports) return false;
        } else if (selectedDay) {
          if (!p.dayGroups || !p.dayGroups.includes(selectedDay)) return false;
        }
      }

      if (query) {
        const hay = `${p.name} ${p.description} ${p.category} ${p.gender}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }

      if (genderFilter === 'Putra' && p.gender !== 'Putra' && p.gender !== 'Umum') return false;
      if (genderFilter === 'Putri' && p.gender !== 'Putri' && p.gender !== 'Umum') return false;
      if (genderFilter === 'Umum' && p.gender !== 'Umum') return false;

      return true;
    });
  }, [genderFilter, isSportsMode, isUniformPage, products, selectedCategory, selectedDay, trimmedSearch]);

  const gridIdsKey = filteredProducts.map((p) => p.id).join('|');

  useLayoutEffect(() => {
    if (prevGridRectsRef.current.size > 0) {
      playLayoutFlip(productGridRef.current, prevGridRectsRef.current);
    }
    prevGridRectsRef.current = captureFlipRects(productGridRef.current);
  }, [gridIdsKey, filterMotionKey]);

  const bellNotice = useMemo(
    () => parseBellNotice(settings.orderGuide),
    [settings.orderGuide],
  );

  const pageTitle = isSportsMode
    ? 'Seragam olahraga'
    : activeCategoryObj
      ? activeCategoryObj.title
      : 'Produk';

  return (
    <div
      className={
        isUniformPage
          ? 'catalog-v8 uniform-v7'
          : isCategoryLanding
            ? 'catalog-v8 catalog-glass-landing'
            : 'catalog-v8'
      }
    >
      {isCategoryLanding && (
        <div className="catalog-glass-topbar">
          <button
            type="button"
            className="catalog-glass-icon-btn"
            aria-label="Buka menu cepat"
            aria-expanded={isMenuOpen}
            data-testid="catalog-menu-btn"
            onClick={() => {
              setIsBellOpen(false);
              setIsMenuOpen(true);
            }}
          >
            <Menu size={24} strokeWidth={2.2} aria-hidden="true" />
          </button>

          <div className="catalog-glass-logo-wrap">
            <img
              src={logoUrl}
              alt="Logo SD IST Imam Syafi'i"
              className="catalog-glass-logo"
              onError={() => setUseFallbackLogo(true)}
            />
          </div>

          <button
            type="button"
            className="catalog-glass-icon-btn"
            aria-label="Buka pemberitahuan layanan toko"
            aria-expanded={isBellOpen}
            data-testid="catalog-bell-btn"
            onClick={() => {
              setIsMenuOpen(false);
              setIsBellOpen(true);
            }}
          >
            <Bell size={23} strokeWidth={2.2} aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="catalog-header-row">
        <div>
          {selectedCategory && (
            <button
              type="button"
              className="v7-back-link"
              onClick={() => setSearchParams({})}
            >
              <ArrowLeft size={14} strokeWidth={2.3} />
              <span>Semua kategori</span>
            </button>
          )}
          <h1 className={isCategoryLanding ? 'catalog-title font-montserrat' : 'catalog-title'}>
            {pageTitle}
          </h1>
        </div>

        <div className="catalog-header-actions">
          {isCategoryLanding && (
            <button
              type="button"
              className="catalog-desktop-bell-btn"
              aria-label="Buka pemberitahuan layanan toko"
              aria-expanded={isBellOpen}
              data-testid="catalog-desktop-bell-btn"
              onClick={() => {
                setIsMenuOpen(false);
                setIsBellOpen(true);
              }}
            >
              <Bell size={18} strokeWidth={2.2} aria-hidden="true" />
              <span>Info Toko</span>
            </button>
          )}
          {isDemo && (
            <span
              className={isCategoryLanding ? 'home-hero-demo-pill' : 'catalog-demo-pill'}
              title="Data contoh lokal — belum terhubung Firebase"
            >
              Mode Demo
            </span>
          )}
        </div>
      </div>

      {!isUniformPage && !isCategoryLanding && (
        <div className="catalog-search-box" role="search">
          <Search size={18} className="catalog-search-icon" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => updateParam({ q: e.target.value || null })}
            placeholder="Cari perlengkapan sekolah"
            aria-label="Cari perlengkapan sekolah"
            data-testid="catalog-search-input"
            className="catalog-search-input"
          />
          {search && (
            <button
              type="button"
              className="catalog-search-clear"
              onClick={() => updateParam({ q: null })}
              aria-label="Hapus pencarian"
            >
              <X size={16} />
            </button>
          )}
        </div>
      )}

      {isUniformPage && (
        <section className="uniform-filter-panel" aria-label="Filter seragam">
          <div className="uniform-filter-header">
            <span className="uniform-filter-label">Hari</span>
            <button
              type="button"
              className="uniform-reset-btn"
              data-testid="filter-reset-btn"
              onClick={handleResetFilters}
            >
              Atur ulang
            </button>
          </div>

          <div className="day-btn-grid">
            {DAY_OPTIONS.map((opt) => {
              const active = !isSportsMode && selectedDay === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  data-testid={`day-${opt.value}`}
                  aria-pressed={active}
                  className={`day-btn ${active ? 'day-btn-active' : ''}`}
                  onClick={() => handleDayToggle(opt.value)}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="gender-segment-row">
            <span className="uniform-filter-label">Untuk</span>
            <div className="gender-segment" role="group" aria-label="Filter gender">
              {GENDER_OPTIONS.map((g) => {
                const active = genderFilter === g;
                return (
                  <button
                    key={g}
                    type="button"
                    data-testid={`gender-${g}`}
                    aria-pressed={active}
                    className={`gender-segment-btn ${active ? 'gender-segment-btn-active' : ''}`}
                    onClick={() => updateParam({ gender: g === 'Semua' ? null : g })}
                  >
                    {g}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            data-testid="sports-collection-btn"
            aria-pressed={isSportsMode}
            className={`sports-banner-btn ${isSportsMode ? 'sports-banner-btn-active' : ''}`}
            onClick={handleSportsToggle}
          >
            <div>
              <strong>Seragam olahraga</strong>
              <span className="sports-banner-sub">Wajib 1 set ukuran sama · Unisex</span>
            </div>
            <span className="sports-banner-action">
              {isSportsMode ? 'Tutup koleksi ×' : 'Lihat →'}
            </span>
          </button>

          <div className="catalog-search-box" role="search">
            <Search size={16} className="catalog-search-icon" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => updateParam({ q: e.target.value || null })}
              placeholder="Cari nama seragam..."
              aria-label="Cari nama seragam"
              data-testid="catalog-search-input"
              className="catalog-search-input"
            />
            {search && (
              <button
                type="button"
                className="catalog-search-clear"
                onClick={() => updateParam({ q: null })}
                aria-label="Hapus pencarian"
              >
                <X size={15} />
              </button>
            )}
          </div>
        </section>
      )}

      {isCategoryLanding ? (
        <section
          key="category-landing"
          className="category-card-list"
          aria-label="Kategori produk"
        >
          {mainCategories.map((cat, index) => {
            const rawImgUrl = cat.image?.url || CATEGORY_FALLBACK_IMAGE[cat.id] || null;
            const imgUrl = rawImgUrl
              ? resolveAssetUrl(rawImgUrl, base, { width: 900, crop: 'limit' })
              : null;
            const stagger = shouldStagger(index);

            return (
              <Link
                key={cat.id}
                to={`/katalog?kategori=${cat.id}`}
                className={`category-hero-card ${stagger ? 'motion-item' : ''}`}
                style={getStaggerStyle(index)}
                data-testid={`category-card-${cat.id}`}
              >
                {imgUrl && (
                  <img
                    src={imgUrl}
                    alt={cat.image?.alt || cat.title}
                    className="category-hero-img"
                  />
                )}
                <div className="category-hero-gradient" aria-hidden="true" />
                <div className="category-hero-body">
                  <div className="category-hero-title">{cat.title}</div>
                  <div className="category-hero-desc">{cat.description}</div>
                  <div className="category-hero-cta">
                    <span>Lihat koleksi</span>
                    <span aria-hidden="true">→</span>
                  </div>
                </div>
              </Link>
            );
          })}
        </section>
      ) : (
        <section aria-label="Daftar produk">
          {!isUniformPage && (
            <div className="catalog-filter-row">
              <div className="catalog-chip-group">
                {(['Semua', 'Putra', 'Putri', 'Umum'] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    className={`btn btn-sm ${genderFilter === g ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => updateParam({ gender: g === 'Semua' ? null : g })}
                  >
                    {g}
                  </button>
                ))}
              </div>
              <span className="muted">{filteredProducts.length} produk</span>
            </div>
          )}

          {filteredProducts.length === 0 ? (
            <div className="home-empty-card" style={{ marginTop: 8 }}>
              <p style={{ marginTop: 0 }}>
                Tidak ada seragam atau produk yang sesuai filter yang dipilih.
              </p>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                data-testid="empty-reset-btn"
                onClick={handleResetFilters}
              >
                Atur ulang
              </button>
            </div>
          ) : (
            <div className="v7-product-grid" ref={productGridRef}>
              {filteredProducts.map((product, index) => {
                const primaryImage =
                  product.images.find((img) => img.isPrimary) || product.images[0] || null;
                const prices = product.variants.map((v) => v.price);
                const minPrice = Math.min(...prices);
                const totalStock = product.variants.reduce((sum, v) => sum + v.availableStock, 0);
                const stagger = shouldStagger(index);

                return (
                  <Link
                    key={product.id}
                    data-flip-id={product.id}
                    to={`/produk/${product.id}`}
                    state={{ backTo: currentUrl }}
                    onClick={(event) => handleOpenProduct(event, product.id)}
                    className={`v7-product-card ${stagger ? 'motion-item' : ''}`}
                    style={getStaggerStyle(index)}
                    data-testid="catalog-product-card"
                  >
                    <div className="v7-product-thumb">
                      <span className={`gender-pill gender-${product.gender}`}>
                        {product.gender}
                      </span>
                      {product.discountPercent && product.discountPercent > 0 && (
                        <span className="v7-product-discount-badge font-montserrat">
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
                    <div className="v7-product-info-bar">
                      <div className="v7-product-name font-montserrat">{product.name}</div>
                      <div className="v7-product-meta">
                        <span className="v7-product-price">{formatRupiah(minPrice)}</span>
                        <span
                          className={totalStock > 0 ? 'v7-stock-available' : 'v7-stock-empty'}
                        >
                          {totalStock > 0 ? `${totalStock} tersedia` : 'Stok habis'}
                        </span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      )}

      {isCategoryLanding && isBellOpen && (
        <div
          className={`catalog-glass-overlay ${isBellClosing ? 'is-exiting' : ''}`}
          role="presentation"
          onClick={closeBellPanel}
        >
          <div
            className={`catalog-bell-panel ${isBellClosing ? 'is-exiting' : ''}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="bell-panel-title"
            data-testid="catalog-bell-panel"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="catalog-bell-header">
              <h2 id="bell-panel-title" className="catalog-bell-title font-montserrat">
                Pemberitahuan
              </h2>
              <button
                type="button"
                className="catalog-bell-close font-montserrat"
                data-testid="catalog-bell-close"
                onClick={closeBellPanel}
              >
                Tutup
              </button>
            </div>
            <p className="catalog-bell-subtitle">{bellNotice.subtitle}</p>
            <div className="catalog-bell-list">
              {bellNotice.items.map((item, idx) => (
                <div key={`${idx}-${item.title}`} className="catalog-bell-item">
                  {item.title && <h3 className="font-montserrat">{item.title}</h3>}
                  {item.description && <p>{item.description}</p>}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {isCategoryLanding && isMenuOpen && (
        <div
          className={`catalog-glass-overlay catalog-drawer-overlay ${isMenuClosing ? 'is-exiting' : ''}`}
          role="presentation"
          onClick={closeMenuDrawer}
        >
          <aside
            className={`catalog-quick-drawer ${isMenuClosing ? 'is-exiting' : ''}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="quick-drawer-title"
            data-testid="catalog-quick-drawer"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="catalog-bell-header">
              <h2 id="quick-drawer-title" className="catalog-bell-title font-montserrat">
                Menu Cepat
              </h2>
              <button
                type="button"
                className="catalog-bell-close font-montserrat"
                data-testid="catalog-menu-close"
                onClick={closeMenuDrawer}
              >
                Tutup
              </button>
            </div>

            <form className="catalog-drawer-search" onSubmit={handleDrawerSearchSubmit}>
              <Search size={16} aria-hidden="true" />
              <input
                type="search"
                value={drawerSearch}
                onChange={(e) => setDrawerSearch(e.target.value)}
                placeholder="Cari perlengkapan sekolah"
                aria-label="Cari perlengkapan sekolah"
                data-testid="drawer-search-input"
              />
            </form>

            <div className="catalog-drawer-section">
              <div className="catalog-drawer-section-title font-montserrat">Kategori</div>
              <div className="catalog-drawer-links">
                {mainCategories.map((cat) => (
                  <Link
                    key={cat.id}
                    to={`/katalog?kategori=${cat.id}`}
                    className="catalog-drawer-link"
                    onClick={() => setIsMenuOpen(false)}
                  >
                    <span>{cat.title}</span>
                    <span aria-hidden="true">→</span>
                  </Link>
                ))}
              </div>
            </div>

            <div className="catalog-drawer-section">
              <div className="catalog-drawer-section-title font-montserrat">Halaman Lain</div>
              <div className="catalog-drawer-links">
                <Link to="/beranda" className="catalog-drawer-link" onClick={() => setIsMenuOpen(false)}>
                  <span>Beranda</span>
                  <span aria-hidden="true">→</span>
                </Link>
                <Link to="/info-toko" className="catalog-drawer-link" onClick={() => setIsMenuOpen(false)}>
                  <span>Info Toko</span>
                  <span aria-hidden="true">→</span>
                </Link>
                <Link to="/keranjang" className="catalog-drawer-link" onClick={() => setIsMenuOpen(false)}>
                  <span>Keranjang</span>
                  <span aria-hidden="true">→</span>
                </Link>
                <Link to="/admin" className="catalog-drawer-link" onClick={() => setIsMenuOpen(false)}>
                  <span>Admin Guru</span>
                  <span aria-hidden="true">→</span>
                </Link>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
