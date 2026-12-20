import { ArrowDown, ArrowUp, Search, Star, Unlink } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AdminSizeGuideEditor } from '../components/AdminSizeGuideEditor';
import { MediaUploader } from '../components/MediaUploader';
import { useStore } from '../contexts/StoreContext';
import { buildOptimizedCloudinaryUrl, formatFileSize } from '../services/cloudinaryService';
import type { CloudinaryMediaRef } from '../types/media';
import type {
  GenderGroup,
  Product,
  ProductCategoryKey,
  UniformDayGroup,
} from '../types/store';

type ProductTab = 'detail' | 'foto' | 'panduan';

const DAY_GROUPS: readonly { value: UniformDayGroup; label: string }[] = [
  { value: 'Senin-Selasa', label: 'Senin–Selasa' },
  { value: 'Rabu-Kamis', label: 'Rabu–Kamis' },
  { value: 'Jumat-Sabtu', label: 'Jumat–Sabtu' },
];

const DEMO_SAMPLE_PHOTOS = [
  { label: 'Kemeja Putih', url: '/assets/v8/demo-kemeja-putih.png', public_id: 'demo/kemeja-putih' },
  { label: 'Seragam Putih', url: '/assets/v8/demo-seragam-putih.png', public_id: 'demo/seragam-putih-alt' },
  { label: 'Blus Putri', url: '/assets/v8/demo-blus-putih.png', public_id: 'demo/blus-putih' },
  { label: 'Celana Panjang', url: '/assets/v8/demo-celana-panjang.png', public_id: 'demo/celana-panjang' },
  { label: 'Rok Lipit', url: '/assets/v8/demo-rok-lipit.png', public_id: 'demo/rok-lipit' },
  { label: 'Tas Sekolah', url: '/assets/v8/demo-tas-sekolah.png', public_id: 'demo/tas-sekolah' },
] as const;

export function slugifyCategoryId(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export function AdminProductsPage() {
  const {
    products,
    categories,
    inventory,
    movements,
    isDemo,
    saveProduct,
    saveCategory,
    adjustVariantStock,
    saveProductImages,
    registerUploadedMedia,
    detachMediaReference,
  } = useStore();

  const [query, setQuery] = useState('');
  const [selectedProductId, setSelectedProductId] = useState(products[0]?.id || '');
  const [activeTab, setActiveTab] = useState<ProductTab>('detail');
  const [replacingIndex, setReplacingIndex] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Form produk
  const [formProduct, setFormProduct] = useState<Product | null>(null);
  // Koreksi stok beralasan
  const [adjustVariantId, setAdjustVariantId] = useState('');
  const [adjustPhysical, setAdjustPhysical] = useState('');
  const [adjustReason, setAdjustReason] = useState('');
  // Ganti foto demo
  const [demoPhotoUrl, setDemoPhotoUrl] = useState<string>(DEMO_SAMPLE_PHOTOS[1].url);
  // Kategori kustom opsional
  const [showCustomCatForm, setShowCustomCatForm] = useState(false);
  const [customCatTitle, setCustomCatTitle] = useState('');
  const [customCatDesc, setCustomCatDesc] = useState('');

  const selectedProduct = products.find((p) => p.id === selectedProductId) || products[0] || null;

  useEffect(() => {
    if (selectedProduct) {
      setFormProduct(structuredClone(selectedProduct));
      const firstVar = selectedProduct.variants[0];
      setAdjustVariantId(firstVar?.id || '');
      const inv = inventory.find(
        (i) => i.productId === selectedProduct.id && i.variantId === firstVar?.id,
      );
      setAdjustPhysical(String(inv ? inv.physicalStock : firstVar?.availableStock ?? 0));
      setAdjustReason('');
      setReplacingIndex(null);
    }
  }, [selectedProductId]);

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => {
      const varText = p.variants.map((v) => v.label).join(' ');
      return `${p.name} ${p.category} ${p.gender} ${varText}`.toLowerCase().includes(q);
    });
  }, [products, query]);

  if (!selectedProduct || !formProduct) {
    return <div className="card">Belum ada produk.</div>;
  }

  function handleCreateNewProduct() {
    const id = `prod-baru-${Date.now().toString(36)}`;
    const newProd: Product = {
      id,
      name: 'Produk Baru (Draf)',
      category: 'seragam',
      gender: 'Umum',
      dayGroups: [],
      description: '',
      featured: false,
      active: true,
      images: [],
      variants: [{ id: 'v-standar', label: 'Standar', price: 0, availableStock: 0, active: true }],
    };
    saveProduct(newProd).then(() => {
      setSelectedProductId(id);
      setFormProduct(newProd);
      setActiveTab('detail');
      setNotice({ type: 'success', text: 'Produk baru dibuat. Lengkapi detail lalu simpan.' });
    });
  }

  async function handleSaveProductForm(e: FormEvent) {
    e.preventDefault();
    if (!formProduct) return;
    if (!formProduct.name.trim()) {
      setNotice({ type: 'error', text: 'Nama produk wajib diisi.' });
      return;
    }
    await saveProduct(formProduct);
    setNotice({
      type: 'success',
      text: `Produk "${formProduct.name}" tersimpan (data publik terpisah dari modal privat).`,
    });
  }

  async function handleAddCustomCategory() {
    const title = customCatTitle.trim();
    const id = slugifyCategoryId(title);
    if (!title || !id) {
      setNotice({ type: 'error', text: 'Nama kategori baru wajib diisi.' });
      return;
    }

    const existing = categories.find(
      (c) => c.id === id || c.title.toLowerCase() === title.toLowerCase(),
    );
    if (existing) {
      setFormProduct((prev) => (prev ? { ...prev, category: existing.id } : prev));
      setShowCustomCatForm(false);
      setCustomCatTitle('');
      setCustomCatDesc('');
      setNotice({
        type: 'success',
        text: `Kategori "${existing.title}" sudah ada dan langsung dipilih.`,
      });
      return;
    }

    const nextOrder = categories.reduce((max, c) => Math.max(max, c.order), 0) + 1;
    await saveCategory({
      id,
      title,
      description: customCatDesc.trim() || `Koleksi ${title}`,
      order: nextOrder,
      image: null,
    });
    setFormProduct((prev) => (prev ? { ...prev, category: id } : prev));
    setShowCustomCatForm(false);
    setCustomCatTitle('');
    setCustomCatDesc('');
    setNotice({
      type: 'success',
      text: `Kategori baru "${title}" ditambahkan dan tampil di Katalog wali murid & Pengaturan.`,
    });
  }

  function handleToggleDay(day: UniformDayGroup) {
    setFormProduct((prev) => {
      if (!prev) return prev;
      const current = prev.dayGroups || [];
      const next = current.includes(day) ? current.filter((d) => d !== day) : [...current, day];
      return { ...prev, dayGroups: next };
    });
  }

  async function handleAdjustStock(e: FormEvent) {
    e.preventDefault();
    if (!selectedProduct) return;
    try {
      await adjustVariantStock({
        productId: selectedProduct.id,
        variantId: adjustVariantId,
        newPhysicalStock: Number(adjustPhysical),
        reason: adjustReason,
      });
      setAdjustReason('');
      setNotice({
        type: 'success',
        text: 'Koreksi stok beralasan berhasil dicatat ke inventory dan movements.',
      });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Koreksi stok gagal.',
      });
    }
  }

  async function handleAddNewPhoto(media: CloudinaryMediaRef) {
    if (!selectedProduct) return;
    const nextMedia: CloudinaryMediaRef = {
      ...media,
      isPrimary: selectedProduct.images.length === 0,
      order: selectedProduct.images.length,
    };
    const nextImages = [...selectedProduct.images, nextMedia];
    await saveProductImages(selectedProduct.id, nextImages);
    await registerUploadedMedia(nextMedia, 'products', selectedProduct.id, selectedProduct.name);
    setNotice({ type: 'success', text: 'Foto produk baru berhasil disimpan ke Firestore.' });
  }

  async function handleReplacePhoto(index: number, nextMedia: CloudinaryMediaRef) {
    if (!selectedProduct) return;
    const oldMedia = selectedProduct.images[index];
    const updatedMedia: CloudinaryMediaRef = {
      ...nextMedia,
      isPrimary: oldMedia?.isPrimary ?? index === 0,
      order: oldMedia?.order ?? index,
    };
    const nextImages = selectedProduct.images.map((img, i) => (i === index ? updatedMedia : img));
    await saveProductImages(selectedProduct.id, nextImages);
    await registerUploadedMedia(updatedMedia, 'products', selectedProduct.id, selectedProduct.name);
    if (oldMedia && oldMedia.public_id !== updatedMedia.public_id) {
      await detachMediaReference(oldMedia.public_id, 'products', selectedProduct.id);
    }
    setReplacingIndex(null);
    setNotice({
      type: 'success',
      text: 'Foto produk berhasil diganti. Aset lama tidak otomatis dihapus dari Cloudinary.',
    });
  }

  async function handleDemoReplace(simulateFail: boolean) {
    if (!selectedProduct) return;
    if (simulateFail) {
      setNotice({
        type: 'error',
        text: 'Simulasi unggah gagal — foto lama tetap dipertahankan dan tidak berubah di katalog.',
      });
      return;
    }
    const chosen =
      DEMO_SAMPLE_PHOTOS.find((p) => p.url === demoPhotoUrl) || DEMO_SAMPLE_PHOTOS[0];
    const nextMedia: CloudinaryMediaRef = {
      url: chosen.url,
      public_id: `${chosen.public_id}-${Date.now().toString(36)}`,
      resource_type: 'image',
      version: 1,
      width: 627,
      height: 627,
      format: 'png',
      alt: `${selectedProduct.name} (${chosen.label})`,
      isPrimary: true,
      order: 0,
    };
    const nextImages =
      selectedProduct.images.length > 0
        ? [nextMedia, ...selectedProduct.images.slice(1)]
        : [nextMedia];
    await saveProductImages(selectedProduct.id, nextImages);
    setNotice({
      type: 'success',
      text: `Foto utama "${selectedProduct.name}" diganti ke "${chosen.label}" dan langsung tampil di katalog tanpa build ulang.`,
    });
  }

  async function handleSetPrimary(index: number) {
    if (!selectedProduct) return;
    const nextImages = selectedProduct.images.map((img, i) => ({
      ...img,
      isPrimary: i === index,
    }));
    await saveProductImages(selectedProduct.id, nextImages);
    setNotice({ type: 'success', text: 'Foto utama produk diperbarui.' });
  }

  async function handleMove(index: number, direction: -1 | 1) {
    if (!selectedProduct) return;
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= selectedProduct.images.length) return;
    const copy = [...selectedProduct.images];
    [copy[index], copy[targetIdx]] = [copy[targetIdx], copy[index]];
    await saveProductImages(
      selectedProduct.id,
      copy.map((img, i) => ({ ...img, order: i })),
    );
    setNotice({ type: 'success', text: 'Urutan galeri produk diperbarui.' });
  }

  async function handleDetach(index: number) {
    if (!selectedProduct) return;
    const target = selectedProduct.images[index];
    if (!target) return;
    const remaining = selectedProduct.images
      .filter((_, i) => i !== index)
      .map((img, i) => ({
        ...img,
        order: i,
        isPrimary: target.isPrimary ? i === 0 : img.isPrimary,
      }));
    await saveProductImages(selectedProduct.id, remaining);
    await detachMediaReference(target.public_id, 'products', selectedProduct.id);
    setNotice({
      type: 'success',
      text: 'Foto dilepas dari produk. Aset Cloudinary tetap aman di halaman Media.',
    });
  }

  const productMovements = movements.filter((m) => m.productId === selectedProduct.id).slice(0, 5);

  return (
    <div className="admin-v8-page">
      <div className="catalog-header-row">
        <h1 className="admin-v8-title">Kelola produk</h1>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          data-testid="add-product-btn"
          onClick={handleCreateNewProduct}
        >
          + Tambah produk
        </button>
      </div>

      <div className="catalog-search-box" role="search">
        <Search size={17} className="catalog-search-icon" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari produk atau ukuran…"
          className="catalog-search-input"
        />
      </div>

      <div className="admin-v8-card" style={{ display: 'grid', gap: 10 }}>
        <div className="field" style={{ marginBottom: 0 }}>
          <label htmlFor="select-product">Pilih produk yang dikelola ({filteredProducts.length})</label>
          <select
            id="select-product"
            data-testid="admin-product-select"
            value={selectedProduct.id}
            onChange={(e) => {
              setSelectedProductId(e.target.value);
              setNotice(null);
            }}
          >
            {filteredProducts.map((p) => {
              const total = p.variants.reduce((sum, v) => sum + v.availableStock, 0);
              return (
                <option key={p.id} value={p.id}>
                  {p.name} · {total} tersedia
                </option>
              );
            })}
          </select>
        </div>

        <div className="admin-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'detail'}
            data-testid="tab-detail"
            className={`admin-tab-btn ${activeTab === 'detail' ? 'admin-tab-btn-active' : ''}`}
            onClick={() => setActiveTab('detail')}
          >
            Detail &amp; Stok
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'foto'}
            data-testid="tab-foto"
            className={`admin-tab-btn ${activeTab === 'foto' ? 'admin-tab-btn-active' : ''}`}
            onClick={() => setActiveTab('foto')}
          >
            Foto &amp; Galeri
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'panduan'}
            data-testid="tab-panduan"
            className={`admin-tab-btn ${activeTab === 'panduan' ? 'admin-tab-btn-active' : ''}`}
            onClick={() => setActiveTab('panduan')}
          >
            Panduan Ukuran
          </button>
        </div>
      </div>

      {notice && (
        <div
          className={`alert ${notice.type === 'success' ? 'alert-success' : 'alert-error'}`}
          data-testid="admin-product-notice"
        >
          {notice.text}
        </div>
      )}

      {activeTab === 'detail' && (
        <div style={{ display: 'grid', gap: 14 }}>
          <form onSubmit={handleSaveProductForm} className="admin-v8-card">
            <h2 style={{ marginTop: 0, fontSize: '1.1rem', color: 'var(--navy)' }}>
              Detail Produk &amp; Klasifikasi
            </h2>
            <div className="field">
              <label htmlFor="prod-name">Nama Produk</label>
              <input
                id="prod-name"
                value={formProduct.name}
                onChange={(e) => setFormProduct({ ...formProduct, name: e.target.value })}
              />
            </div>
            <div className="admin-form-grid">
              <div className="field">
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    marginBottom: 4,
                  }}
                >
                  <label htmlFor="prod-cat" style={{ marginBottom: 0 }}>
                    Kategori
                  </label>
                  <button
                    type="button"
                    className="btn-link-inline"
                    data-testid="toggle-custom-category-btn"
                    onClick={() => setShowCustomCatForm((v) => !v)}
                    style={{
                      background: 'none',
                      border: 'none',
                      padding: 0,
                      color: '#00664e',
                      fontWeight: 600,
                      fontSize: '0.8rem',
                      cursor: 'pointer',
                    }}
                  >
                    {showCustomCatForm ? 'Tutup' : '+ Kategori sendiri'}
                  </button>
                </div>
                <select
                  id="prod-cat"
                  data-testid="prod-category-select"
                  value={formProduct.category}
                  onChange={(e) =>
                    setFormProduct({
                      ...formProduct,
                      category: e.target.value as ProductCategoryKey,
                    })
                  }
                >
                  {[...categories]
                    .sort((a, b) => a.order - b.order)
                    .map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.title}
                      </option>
                    ))}
                </select>
                {showCustomCatForm && (
                  <div
                    className="admin-subcard"
                    style={{ marginTop: 8, display: 'grid', gap: 8, padding: 10 }}
                  >
                    <input
                      type="text"
                      data-testid="custom-category-name-input"
                      value={customCatTitle}
                      onChange={(e) => setCustomCatTitle(e.target.value)}
                      placeholder="Ketik nama kategori baru, mis. Alat Tulis"
                    />
                    <input
                      type="text"
                      data-testid="custom-category-desc-input"
                      value={customCatDesc}
                      onChange={(e) => setCustomCatDesc(e.target.value)}
                      placeholder="Deskripsi singkat (opsional)"
                    />
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        data-testid="save-custom-category-btn"
                        onClick={handleAddCustomCategory}
                      >
                        Tambah &amp; Pilih
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          setShowCustomCatForm(false);
                          setCustomCatTitle('');
                          setCustomCatDesc('');
                        }}
                      >
                        Batal
                      </button>
                    </div>
                  </div>
                )}
              </div>
              <div className="field">
                <label htmlFor="prod-gender">Kelompok Gender</label>
                <select
                  id="prod-gender"
                  value={formProduct.gender}
                  onChange={(e) =>
                    setFormProduct({ ...formProduct, gender: e.target.value as GenderGroup })
                  }
                >
                  <option value="Putra">Putra</option>
                  <option value="Putri">Putri</option>
                  <option value="Umum">Umum</option>
                </select>
              </div>
            </div>

            {formProduct.category === 'seragam' && (
              <div className="field">
                <span className="muted">Jadwal hari pemakaian (boleh lebih dari satu)</span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 4 }}>
                  {DAY_GROUPS.map((d) => (
                    <label key={d.value} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <input
                        type="checkbox"
                        checked={(formProduct.dayGroups || []).includes(d.value)}
                        onChange={() => handleToggleDay(d.value)}
                      />
                      {d.label}
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, marginBottom: 12 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <input
                  type="checkbox"
                  checked={Boolean(formProduct.isSports)}
                  onChange={(e) => setFormProduct({ ...formProduct, isSports: e.target.checked })}
                />
                Seragam olahraga
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <input
                  type="checkbox"
                  checked={Boolean(formProduct.isSetSingleSize)}
                  onChange={(e) =>
                    setFormProduct({ ...formProduct, isSetSingleSize: e.target.checked })
                  }
                />
                1 set ukuran sama
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <input
                  type="checkbox"
                  checked={Boolean(formProduct.featured)}
                  onChange={(e) => setFormProduct({ ...formProduct, featured: e.target.checked })}
                />
                Produk unggulan
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <input
                  type="checkbox"
                  checked={formProduct.active}
                  onChange={(e) => setFormProduct({ ...formProduct, active: e.target.checked })}
                />
                Aktif di toko
              </label>
            </div>

            <div className="field">
              <label htmlFor="prod-desc">Deskripsi</label>
              <textarea
                id="prod-desc"
                rows={2}
                value={formProduct.description}
                onChange={(e) => setFormProduct({ ...formProduct, description: e.target.value })}
              />
            </div>

            <button type="submit" className="btn btn-primary btn-sm">
              Simpan Perubahan Produk
            </button>
          </form>

          <section className="admin-v8-card">
            <h2 style={{ marginTop: 0, fontSize: '1.1rem', color: 'var(--navy)' }}>
              Stok per varian
            </h2>
            <div style={{ display: 'grid', gap: 8 }}>
              {selectedProduct.variants.map((v) => {
                const inv = inventory.find(
                  (i) => i.productId === selectedProduct.id && i.variantId === v.id,
                );
                const physical = inv?.physicalStock ?? v.availableStock;
                const waiting = inv?.paidUnpicked ?? 0;
                return (
                  <div
                    key={v.id}
                    className="admin-variant-row"
                    data-testid={`variant-stock-row-${v.id}`}
                  >
                    <div>
                      <strong>
                        {selectedProduct.name} · {v.label}
                      </strong>
                      <div className="muted" style={{ fontSize: '0.82rem' }}>
                        {physical} fisik / {waiting} belum diambil · Harga Rp
                        {v.price.toLocaleString('id-ID')}
                      </div>
                    </div>
                    <span className="admin-v8-row-badge">{v.availableStock} tersedia</span>
                  </div>
                );
              })}
            </div>
          </section>

          <form onSubmit={handleAdjustStock} className="admin-v8-card">
            <h2 style={{ marginTop: 0, fontSize: '1.1rem', color: 'var(--navy)' }}>
              Koreksi Stok Beralasan
            </h2>
            <div className="admin-form-grid">
              <div className="field">
                <label htmlFor="adj-var">Varian</label>
                <select
                  id="adj-var"
                  data-testid="adjust-variant-select"
                  value={adjustVariantId}
                  onChange={(e) => {
                    const vid = e.target.value;
                    setAdjustVariantId(vid);
                    const v = selectedProduct.variants.find((x) => x.id === vid);
                    const inv = inventory.find(
                      (i) => i.productId === selectedProduct.id && i.variantId === vid,
                    );
                    setAdjustPhysical(String(inv ? inv.physicalStock : v?.availableStock ?? 0));
                  }}
                >
                  {selectedProduct.variants.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label} (Tersedia: {v.availableStock})
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="adj-physical">Stok fisik baru</label>
                <input
                  id="adj-physical"
                  type="number"
                  min={0}
                  data-testid="adjust-physical-input"
                  value={adjustPhysical}
                  onChange={(e) => setAdjustPhysical(e.target.value)}
                />
              </div>
            </div>
            <div className="field">
              <label htmlFor="adj-reason">Alasan koreksi (wajib)</label>
              <input
                id="adj-reason"
                type="text"
                data-testid="adjust-reason-input"
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
                placeholder="Contoh: Selisih hitung stok rak gudang"
              />
            </div>
            <button type="submit" className="btn btn-primary btn-sm" data-testid="adjust-submit-btn">
              Simpan Koreksi Stok
            </button>

            {productMovements.length > 0 && (
              <div style={{ marginTop: 12, fontSize: '0.82rem' }}>
                <strong>Riwayat koreksi terbaru:</strong>
                <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>
                  {productMovements.map((m) => (
                    <li key={m.id}>
                      {m.variantId}: {m.physicalDelta >= 0 ? `+${m.physicalDelta}` : m.physicalDelta}{' '}
                      (jadi {m.availableAfter} tersedia) — {m.reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </form>
        </div>
      )}

      {activeTab === 'foto' && (
        <div style={{ display: 'grid', gap: 14 }}>
          {isDemo && (
            <section className="admin-v8-card" style={{ display: 'grid', gap: 10 }}>
              <h2 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--navy)' }}>
                Simulasi Ganti Foto (Mode Demo Lokal)
              </h2>
              <p className="muted" style={{ margin: 0 }}>
                Gunakan alat ini untuk menguji penggantian foto utama hingga langsung tampil di{' '}
                <Link to="/katalog?kategori=seragam" style={{ fontWeight: 700, color: 'var(--green-dark)' }}>
                  Katalog →
                </Link>{' '}
                tanpa build ulang, serta simulasi gagal yang mempertahankan foto lama.
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                <select
                  value={demoPhotoUrl}
                  onChange={(e) => setDemoPhotoUrl(e.target.value)}
                  data-testid="demo-photo-select"
                  className="admin-inline-input"
                >
                  {DEMO_SAMPLE_PHOTOS.map((sample) => (
                    <option key={sample.url} value={sample.url}>
                      {sample.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  data-testid="demo-replace-success-btn"
                  onClick={() => handleDemoReplace(false)}
                >
                  Ganti Foto Utama (Demo)
                </button>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  data-testid="demo-replace-fail-btn"
                  onClick={() => handleDemoReplace(true)}
                >
                  Simulasi Ganti Gagal
                </button>
              </div>
            </section>
          )}

          <div className="admin-v8-card">
            <MediaUploader
              slot="products"
              label={`Tambah Foto Cloudinary untuk ${selectedProduct.name}`}
              currentMedia={null}
              defaultAlt={selectedProduct.name}
              helperText="Signed preset toko_sd_ist_images · Verifikasi UID guru di server · Foto lama dipertahankan bila gagal."
              onSaveReference={handleAddNewPhoto}
            />
          </div>

          <div className="admin-v8-card">
            <h2 style={{ marginTop: 0, fontSize: '1.1rem', color: 'var(--navy)' }}>
              Galeri Produk ({selectedProduct.images.length})
            </h2>
            {selectedProduct.images.length === 0 ? (
              <p className="muted">Belum ada foto terpasang pada produk ini.</p>
            ) : (
              <div style={{ display: 'grid', gap: 12 }}>
                {selectedProduct.images.map((img, idx) => (
                  <div
                    key={`${img.public_id}-${idx}`}
                    data-testid={`product-gallery-item-${idx}`}
                    style={{
                      border: '1px solid var(--border)',
                      borderRadius: 12,
                      padding: 12,
                      display: 'grid',
                      gap: 10,
                    }}
                  >
                    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
                      <img
                        src={buildOptimizedCloudinaryUrl(img.url, { width: 160, crop: 'fill' })}
                        alt={img.alt}
                        data-testid={`gallery-img-${idx}`}
                        style={{ width: 84, height: 84, objectFit: 'cover', borderRadius: 10 }}
                      />
                      <div style={{ flex: 1, minWidth: 160 }}>
                        <strong>
                          {img.isPrimary ? '★ Foto Utama · ' : `Foto #${idx + 1} · `}
                          {img.alt}
                        </strong>
                        <div className="muted" style={{ fontSize: '0.78rem', wordBreak: 'break-all' }}>
                          <code>{img.public_id}</code> · {img.width}×{img.height}px ·{' '}
                          {formatFileSize(img.bytes)}
                        </div>
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        {!img.isPrimary && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleSetPrimary(idx)}
                          >
                            <Star size={14} /> Utama
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          disabled={idx === 0}
                          onClick={() => handleMove(idx, -1)}
                        >
                          <ArrowUp size={14} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          disabled={idx === selectedProduct.images.length - 1}
                          onClick={() => handleMove(idx, 1)}
                        >
                          <ArrowDown size={14} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setReplacingIndex(replacingIndex === idx ? null : idx)}
                        >
                          {replacingIndex === idx ? 'Tutup' : 'Ganti'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => handleDetach(idx)}
                        >
                          <Unlink size={14} /> Lepas
                        </button>
                      </div>
                    </div>

                    {replacingIndex === idx && (
                      <MediaUploader
                        slot="products"
                        label={`Ganti Foto #${idx + 1}`}
                        currentMedia={img}
                        defaultAlt={img.alt}
                        onSaveReference={(next) => handleReplacePhoto(idx, next)}
                      />
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'panduan' && <AdminSizeGuideEditor product={selectedProduct} />}
    </div>
  );
}
