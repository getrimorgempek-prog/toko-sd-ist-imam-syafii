import { ArrowLeft, Search, X } from 'lucide-react';
import { useMemo, type MouseEvent } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useStore } from '../contexts/StoreContext';
import { buildOptimizedCloudinaryUrl } from '../services/cloudinaryService';
import type { GenderGroup, ProductCategoryKey, UniformDayGroup } from '../types/store';
import { centerOf, getStaggerStyle, shouldStagger } from '../utils/motion';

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
  const { products, categories, isDemo } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();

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
    navigate(`/produk/${productId}`, {
      state: { backTo: currentUrl, motionOrigin: centerOf(event.currentTarget) },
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

  const pageTitle = isSportsMode
    ? 'Seragam olahraga'
    : activeCategoryObj
      ? activeCategoryObj.title
      : 'Produk';

  return (
    <div className={isUniformPage ? 'catalog-v8 uniform-v7' : 'catalog-v8'}>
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
          <h1 className="catalog-title">{pageTitle}</h1>
        </div>

        {isDemo && (
          <span
            className="catalog-demo-pill"
            title="Data contoh lokal — belum terhubung Firebase"
          >
            Mode Demo
          </span>
        )}
      </div>

      {!isUniformPage && (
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
            <span className="uniform-filter-label">Hari pemakaian</span>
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
            const imgUrl = cat.image?.url
              ? buildOptimizedCloudinaryUrl(cat.image.url, { width: 900, crop: 'limit' })
              : CATEGORY_FALLBACK_IMAGE[cat.id] || null;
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
            <div className="card" style={{ textAlign: 'center', marginTop: 8 }}>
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
            <div key={filterMotionKey} className="v7-product-grid">
              {filteredProducts.map((product, index) => {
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
                    <div className="v7-product-name">{product.name}</div>
                    <div className="v7-product-meta">
                      <span className="v7-product-price">
                        {minPrice !== maxPrice
                          ? `Mulai ${formatRupiah(minPrice)}`
                          : formatRupiah(minPrice)}
                      </span>
                      <span
                        className={totalStock > 0 ? 'v7-stock-available' : 'v7-stock-empty'}
                      >
                        {totalStock > 0 ? `${totalStock} tersedia` : 'Stok habis'}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
