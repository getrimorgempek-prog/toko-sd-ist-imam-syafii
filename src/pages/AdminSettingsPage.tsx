import { Bell, Database, Download, LogOut, Plus, Ruler, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { AdminSizeGuideEditor } from '../components/AdminSizeGuideEditor';
import { MediaUploader } from '../components/MediaUploader';
import { useAuth } from '../contexts/AuthContext';
import { useStore } from '../contexts/StoreContext';
import {
  ACTIVITY_BANNER_PREFIX,
  DEFAULT_ACTIVITY_BANNERS,
  isActivityBanner,
} from '../data/demoData';
import type { BannerItem, BellNoticeConfig } from '../types/store';
import {
  DEFAULT_BELL_NOTICE,
  MAX_BELL_NOTICE_ITEMS,
  parseBellNotice,
  serializeBellNotice,
} from '../utils/bellNotice';
import {
  parseAndValidateStoreBackup,
  toJakartaDateKey,
  triggerBrowserDownload,
} from '../utils/reporting';

export function AdminSettingsPage() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const {
    settings,
    categories,
    banners,
    products,
    saveSettings,
    saveCategory,
    saveBanner,
    deleteBanner,
    toggleProductFeatured,
    registerUploadedMedia,
    detachMediaReference,
    exportBackupSnapshot,
    restoreBackupSnapshot,
  } = useStore();

  const [storeForm, setStoreForm] = useState(settings);
  const [bellForm, setBellForm] = useState<BellNoticeConfig>(() =>
    parseBellNotice(settings.orderGuide),
  );
  const [selectedGuideProductId, setSelectedGuideProductId] = useState<string>(
    () => products.find((p) => p.category === 'seragam')?.id || products[0]?.id || '',
  );
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [savingStore, setSavingStore] = useState(false);
  const [storeNotice, setStoreNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );
  const [savingBell, setSavingBell] = useState(false);
  const [bellNoticeFeedback, setBellNoticeFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [activityDrafts, setActivityDrafts] = useState<BannerItem[]>(() => {
    const stored = banners.filter(isActivityBanner).sort((a, b) => a.order - b.order);
    return stored.length > 0 ? stored : DEFAULT_ACTIVITY_BANNERS.map((b) => ({ ...b }));
  });
  const [savingActivityId, setSavingActivityId] = useState<string | null>(null);
  const [activityNotice, setActivityNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  const heroBanners = banners.filter((b) => !isActivityBanner(b));
  const storedActivitySignature = banners
    .filter(isActivityBanner)
    .sort((a, b) => a.order - b.order)
    .map((b) => `${b.id}:${b.updatedAt || ''}:${b.image?.public_id || ''}:${b.active ? 1 : 0}`)
    .join('|');

  useEffect(() => {
    const stored = banners.filter(isActivityBanner).sort((a, b) => a.order - b.order);
    if (stored.length > 0) {
      setActivityDrafts(stored.map((b) => ({ ...b })));
    }
  }, [storedActivitySignature]);

  function handleActivityFieldChange(
    slideId: string,
    patch: Partial<Pick<BannerItem, 'title' | 'description' | 'active'>>,
  ) {
    setActivityDrafts((prev) =>
      prev.map((slide) => (slide.id === slideId ? { ...slide, ...patch } : slide)),
    );
  }

  function handleAddActivitySlide() {
    if (activityDrafts.length >= 8) return;
    const nextOrder =
      activityDrafts.reduce((max, s) => Math.max(max, s.order || 100), 100) + 1;
    const nextSlide: BannerItem = {
      id: `${ACTIVITY_BANNER_PREFIX}${Date.now().toString(36)}`,
      title: `Kegiatan Sekolah #${activityDrafts.length + 1}`,
      description: 'Tulis deskripsi singkat kegiatan sekolah di sini.',
      buttonLabel: '',
      buttonTarget: '',
      active: true,
      order: nextOrder,
      image: null,
    };
    setActivityDrafts((prev) => [...prev, nextSlide]);
    setActivityNotice({
      type: 'success',
      text: 'Slide baru ditambahkan. Silakan ubah teks/foto lalu klik "Simpan Teks Slide".',
    });
  }

  async function handleSaveActivitySlide(slide: BannerItem) {
    if (savingActivityId) return;
    const trimmedTitle = slide.title.trim();
    if (!trimmedTitle) {
      setActivityNotice({ type: 'error', text: 'Judul kegiatan wajib diisi sebelum menyimpan.' });
      return;
    }
    setSavingActivityId(slide.id);
    setActivityNotice(null);
    try {
      const normalized: BannerItem = {
        ...slide,
        title: trimmedTitle,
        description: slide.description.trim(),
        buttonLabel: '',
        buttonTarget: '',
      };
      await saveBanner(normalized);
      const okMsg = `Slide kegiatan "${trimmedTitle}" tersimpan dan langsung tampil di Beranda.`;
      setActivityNotice({ type: 'success', text: okMsg });
      setStatusMsg(okMsg);
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Gagal menyimpan slide foto kegiatan.';
      setActivityNotice({ type: 'error', text: errMsg });
      setErrorMsg(errMsg);
    } finally {
      setSavingActivityId(null);
    }
  }

  async function handleDeleteActivitySlide(slide: BannerItem) {
    if (activityDrafts.length <= 1 || savingActivityId) return;
    setSavingActivityId(slide.id);
    setActivityNotice(null);
    try {
      const existsInStore = banners.some((b) => b.id === slide.id);
      if (existsInStore) {
        await deleteBanner(slide.id);
      }
      if (slide.image?.public_id) {
        await detachMediaReference(slide.image.public_id, 'banners', slide.id);
      }
      setActivityDrafts((prev) => prev.filter((item) => item.id !== slide.id));
      setActivityNotice({ type: 'success', text: `Slide "${slide.title}" dihapus.` });
    } catch (err) {
      setActivityNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menghapus slide kegiatan.',
      });
    } finally {
      setSavingActivityId(null);
    }
  }

  useEffect(() => {
    setStoreForm(settings);
    setBellForm(parseBellNotice(settings.orderGuide));
  }, [settings]);

  useEffect(() => {
    if (!products.some((p) => p.id === selectedGuideProductId)) {
      setSelectedGuideProductId(
        products.find((p) => p.category === 'seragam')?.id || products[0]?.id || '',
      );
    }
  }, [products, selectedGuideProductId]);

  const selectedGuideProduct =
    products.find((p) => p.id === selectedGuideProductId) || products[0] || null;

  async function handleSaveStoreInfo(e: FormEvent) {
    e.preventDefault();
    if (savingStore) return;
    setErrorMsg('');
    setStoreNotice(null);

    const trimmedName = storeForm.storeName.trim();
    if (!trimmedName) {
      const msg = 'Nama Toko wajib diisi sebelum menyimpan.';
      setErrorMsg(msg);
      setStoreNotice({ type: 'error', text: msg });
      return;
    }

    setSavingStore(true);
    try {
      const nextSettings = {
        ...storeForm,
        storeName: trimmedName,
        whatsappNumber: storeForm.whatsappNumber.trim(),
        address: storeForm.address.trim(),
        serviceHours: storeForm.serviceHours.trim(),
        bankAccountInfo: storeForm.bankAccountInfo.trim(),
        ...(settings.orderGuide !== undefined ? { orderGuide: settings.orderGuide } : {}),
      };
      await saveSettings(nextSettings);
      setStoreForm(nextSettings);
      const okMsg = 'Identitas toko, kontak WA, alamat, jam layanan & metode bayar tersimpan.';
      setStatusMsg(okMsg);
      setStoreNotice({ type: 'success', text: okMsg });
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Gagal menyimpan pengaturan toko.';
      setStatusMsg('');
      setErrorMsg(errMsg);
      setStoreNotice({ type: 'error', text: errMsg });
    } finally {
      setSavingStore(false);
    }
  }

  async function handleSaveBellNotice(e: FormEvent) {
    e.preventDefault();
    if (savingBell) return;
    setErrorMsg('');
    setBellNoticeFeedback(null);
    setSavingBell(true);
    try {
      const serialized = serializeBellNotice(bellForm);
      const nextSettings = { ...settings, ...storeForm, orderGuide: serialized };
      await saveSettings(nextSettings);
      setStoreForm(nextSettings);
      setBellForm(parseBellNotice(serialized));
      const okMsg = 'Teks pemberitahuan lonceng berhasil diperbarui di menu Produk.';
      setStatusMsg(okMsg);
      setBellNoticeFeedback({ type: 'success', text: okMsg });
    } catch (err) {
      const errMsg =
        err instanceof Error ? err.message : 'Gagal menyimpan pemberitahuan lonceng.';
      setStatusMsg('');
      setErrorMsg(errMsg);
      setBellNoticeFeedback({ type: 'error', text: errMsg });
    } finally {
      setSavingBell(false);
    }
  }

  function handleBellItemChange(index: number, field: 'title' | 'description', value: string) {
    setBellForm((prev) => ({
      ...prev,
      items: prev.items.map((item, idx) => (idx === index ? { ...item, [field]: value } : item)),
    }));
  }

  function handleAddBellItem() {
    setBellForm((prev) => {
      if (prev.items.length >= MAX_BELL_NOTICE_ITEMS) return prev;
      return { ...prev, items: [...prev.items, { title: '', description: '' }] };
    });
  }

  function handleRemoveBellItem(index: number) {
    setBellForm((prev) => {
      if (prev.items.length <= 1) return prev;
      return { ...prev, items: prev.items.filter((_, idx) => idx !== index) };
    });
  }

  function handleResetBellDefault() {
    setBellForm({
      subtitle: DEFAULT_BELL_NOTICE.subtitle,
      items: DEFAULT_BELL_NOTICE.items.map((item) => ({ ...item })),
    });
    setStatusMsg('Form pemberitahuan dikembalikan ke teks bawaan. Klik Simpan untuk menerapkan.');
    setErrorMsg('');
  }

  function handleDownloadJson() {
    try {
      const snapshot = exportBackupSnapshot();
      const bytes = new TextEncoder().encode(JSON.stringify(snapshot, null, 2));
      const filename = `cadangan-toko-sd-ist-${toJakartaDateKey(new Date())}.json`;
      triggerBrowserDownload(bytes, filename, 'application/json');
      setErrorMsg('');
      setStatusMsg(`Cadangan JSON berhasil diunduh: ${filename}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat cadangan JSON.');
    }
  }

  async function handleRestoreJson(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const validated = parseAndValidateStoreBackup(text);
      await restoreBackupSnapshot(validated);
      setErrorMsg('');
      setStatusMsg(
        `Berhasil memulihkan data dari "${file.name}" (${validated.data.products.length} produk, ${validated.data.sales.length} transaksi).`,
      );
    } catch (err) {
      setStatusMsg('');
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memulihkan cadangan JSON.');
    }
  }

  async function handleLogout() {
    await logout();
    navigate('/admin/login');
  }

  return (
    <div className="admin-v8-page">
      <h1 className="admin-v8-title">Pengaturan</h1>

      {statusMsg && (
        <div className="alert alert-success" data-testid="settings-status">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="alert alert-error" data-testid="settings-error">
          {errorMsg}
        </div>
      )}

      <section className="admin-v8-list-cards" aria-label="Ringkasan status pengaturan">
        <div className="admin-v8-row-card">
          <div>
            <strong>Profil toko</strong>
            <div className="muted">{settings.storeName}</div>
          </div>
          <span className="admin-v8-row-badge">Aktif</span>
        </div>
        <div className="admin-v8-row-card">
          <div>
            <strong>WhatsApp toko</strong>
            <div className="muted">{settings.whatsappNumber || 'Belum diisi'}</div>
          </div>
          <span className={`status-chip ${settings.whatsappNumber ? 'chip-ok' : 'chip-warn'}`}>
            {settings.whatsappNumber ? 'Terhubung' : 'Kosong'}
          </span>
        </div>
        <div className="admin-v8-row-card">
          <div>
            <strong>Pengambilan</strong>
            <div className="muted">{settings.serviceHours}</div>
          </div>
          <span className="admin-v8-row-badge">Sekolah</span>
        </div>
        <div className="admin-v8-row-card">
          <div>
            <strong>Tunai &amp; transfer</strong>
            <div className="muted">{settings.bankAccountInfo || 'Rekening belum diisi'}</div>
          </div>
          <span
            className={`status-chip ${
              settings.cashEnabled || settings.transferEnabled ? 'chip-ok' : 'chip-warn'
            }`}
          >
            {[settings.cashEnabled ? 'Tunai' : '', settings.transferEnabled ? 'Transfer' : '']
              .filter(Boolean)
              .join(', ') || 'Nonaktif'}
          </span>
        </div>
        <div className="admin-v8-row-card">
          <div>
            <strong>QRIS</strong>
            <div className="muted">
              {settings.qrisEnabled ? 'Tampil di Info Toko & Penjualan' : 'Disembunyikan'}
            </div>
          </div>
          <span className={`status-chip ${settings.qrisEnabled ? 'chip-ok' : 'chip-warn'}`}>
            {settings.qrisEnabled ? 'Aktif' : 'Nonaktif'}
          </span>
        </div>
      </section>

      <section className="admin-v8-card" style={{ display: 'grid', gap: 14 }}>
        <h2 style={{ margin: 0, fontSize: '1.15rem' }}>
          1. Logo &amp; Identitas Toko
        </h2>
        <MediaUploader
          slot="logo"
          label="Logo Sekolah / Toko"
          currentMedia={settings.logo || null}
          defaultAlt={`Logo ${settings.storeName}`}
          onSaveReference={async (nextMedia) => {
            const old = settings.logo;
            const nextSettings = { ...storeForm, orderGuide: settings.orderGuide, logo: nextMedia };
            await saveSettings(nextSettings);
            setStoreForm(nextSettings);
            await registerUploadedMedia(nextMedia, 'logo', 'store-logo', 'Logo Toko');
            if (old && old.public_id !== nextMedia.public_id) {
              await detachMediaReference(old.public_id, 'logo', 'store-logo');
            }
            setStatusMsg('Logo toko diperbarui.');
          }}
        />

        <form onSubmit={handleSaveStoreInfo}>
          <div className="field">
            <label htmlFor="store-name">Nama Toko</label>
            <input
              id="store-name"
              data-testid="settings-store-name"
              value={storeForm.storeName}
              onChange={(e) => setStoreForm({ ...storeForm, storeName: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="store-wa">Nomor WhatsApp (format internasional, mis. 62812...)</label>
            <input
              id="store-wa"
              data-testid="settings-wa"
              value={storeForm.whatsappNumber}
              onChange={(e) => setStoreForm({ ...storeForm, whatsappNumber: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="store-address">Alamat Sekolah</label>
            <input
              id="store-address"
              data-testid="settings-address"
              value={storeForm.address}
              onChange={(e) => setStoreForm({ ...storeForm, address: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="store-hours">Jam Layanan Pengambilan</label>
            <input
              id="store-hours"
              data-testid="settings-hours"
              value={storeForm.serviceHours}
              onChange={(e) => setStoreForm({ ...storeForm, serviceHours: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="store-bank">Info Rekening Transfer</label>
            <input
              id="store-bank"
              data-testid="settings-bank"
              value={storeForm.bankAccountInfo}
              onChange={(e) => setStoreForm({ ...storeForm, bankAccountInfo: e.target.value })}
            />
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, marginBottom: 12 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <input
                type="checkbox"
                checked={storeForm.cashEnabled}
                onChange={(e) => setStoreForm({ ...storeForm, cashEnabled: e.target.checked })}
              />
              Tunai aktif
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <input
                type="checkbox"
                checked={storeForm.transferEnabled}
                onChange={(e) => setStoreForm({ ...storeForm, transferEnabled: e.target.checked })}
              />
              Transfer aktif
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <input
                type="checkbox"
                checked={storeForm.qrisEnabled}
                onChange={(e) => setStoreForm({ ...storeForm, qrisEnabled: e.target.checked })}
              />
              QRIS aktif
            </label>
          </div>
          <button
            type="submit"
            className="btn btn-primary btn-sm"
            data-testid="save-settings-btn"
            disabled={savingStore}
          >
            {savingStore ? 'Menyimpan...' : 'Simpan Identitas & Pembayaran'}
          </button>
          {storeNotice && (
            <div
              className={`alert ${storeNotice.type === 'success' ? 'alert-success' : 'alert-error'}`}
              style={{ marginTop: 10 }}
              data-testid="settings-store-inline-notice"
            >
              {storeNotice.text}
            </div>
          )}
        </form>
      </section>

      <section className="admin-v8-card">
        <h2 style={{ marginTop: 0, fontSize: '1.15rem' }}>
          2. Gambar QRIS Pembayaran
        </h2>
        <MediaUploader
          slot="qris"
          label="Gambar QRIS Toko"
          currentMedia={settings.qrisImage || null}
          defaultAlt="QRIS Pembayaran Toko SD IST Imam Syafi'i"
          helperText="QRIS tampil di halaman Info Toko hanya jika kotak 'QRIS aktif' dicentang."
          onSaveReference={async (nextMedia) => {
            const old = settings.qrisImage;
            const nextSettings = { ...storeForm, orderGuide: settings.orderGuide, qrisImage: nextMedia };
            await saveSettings(nextSettings);
            setStoreForm(nextSettings);
            await registerUploadedMedia(nextMedia, 'qris', 'store-qris', 'QRIS Toko');
            if (old && old.public_id !== nextMedia.public_id) {
              await detachMediaReference(old.public_id, 'qris', 'store-qris');
            }
            setStatusMsg('Gambar QRIS diperbarui.');
          }}
        />
      </section>

      <section
        className="admin-v8-card"
        style={{ display: 'grid', gap: 14 }}
        data-testid="settings-bell-section"
      >
        <div className="admin-v8-card-head" style={{ marginBottom: 0 }}>
          <h2
            style={{
              margin: 0,
              fontSize: '1.15rem',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <Bell size={18} /> 3. Pemberitahuan Lonceng (Menu Produk)
          </h2>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleResetBellDefault}
          >
            Reset Default
          </button>
        </div>
        <p className="muted" style={{ margin: 0, fontSize: '0.86rem' }}>
          Atur teks yang muncul saat wali murid menekan ikon lonceng pada halaman Produk.
        </p>

        <form onSubmit={handleSaveBellNotice} style={{ display: 'grid', gap: 12 }}>
          <div className="field" style={{ marginBottom: 0 }}>
            <label htmlFor="bell-subtitle">Subjudul panel pemberitahuan</label>
            <input
              id="bell-subtitle"
              data-testid="settings-bell-subtitle"
              value={bellForm.subtitle}
              onChange={(e) => setBellForm({ ...bellForm, subtitle: e.target.value })}
              placeholder="Contoh: Informasi layanan toko"
            />
          </div>

          <div style={{ display: 'grid', gap: 10 }}>
            {bellForm.items.map((item, idx) => (
              <div key={idx} className="admin-subcard">
                <div className="admin-v8-card-head" style={{ marginBottom: 0 }}>
                  <strong style={{ fontSize: '0.9rem' }}>Poin #{idx + 1}</strong>
                  {bellForm.items.length > 1 && (
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      aria-label={`Hapus poin pemberitahuan ${idx + 1}`}
                      onClick={() => handleRemoveBellItem(idx)}
                      style={{ padding: '4px 10px', fontSize: '0.78rem' }}
                    >
                      <Trash2 size={14} /> Hapus
                    </button>
                  )}
                </div>
                <div className="field" style={{ marginBottom: 0 }}>
                  <label htmlFor={`bell-title-${idx}`}>Judul poin</label>
                  <input
                    id={`bell-title-${idx}`}
                    data-testid={`settings-bell-title-${idx}`}
                    value={item.title}
                    onChange={(e) => handleBellItemChange(idx, 'title', e.target.value)}
                    placeholder="Contoh: Pemesanan lewat WhatsApp"
                  />
                </div>
                <div className="field" style={{ marginBottom: 0 }}>
                  <label htmlFor={`bell-desc-${idx}`}>Isi / keterangan</label>
                  <textarea
                    id={`bell-desc-${idx}`}
                    rows={2}
                    data-testid={`settings-bell-desc-${idx}`}
                    value={item.description}
                    onChange={(e) => handleBellItemChange(idx, 'description', e.target.value)}
                    placeholder="Contoh: Kirim daftar belanja dari Keranjang."
                  />
                </div>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            {bellForm.items.length < MAX_BELL_NOTICE_ITEMS && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleAddBellItem}
              >
                <Plus size={15} /> Tambah Poin
              </button>
            )}
            <button
              type="submit"
              className="btn btn-primary btn-sm"
              data-testid="save-bell-notice-btn"
              disabled={savingBell}
            >
              {savingBell ? 'Menyimpan...' : 'Simpan Pemberitahuan Lonceng'}
            </button>
          </div>
          {bellNoticeFeedback && (
            <div
              className={`alert ${bellNoticeFeedback.type === 'success' ? 'alert-success' : 'alert-error'}`}
              data-testid="settings-bell-inline-notice"
            >
              {bellNoticeFeedback.text}
            </div>
          )}
        </form>
      </section>

      <section
        className="admin-v8-card"
        style={{ display: 'grid', gap: 14 }}
        data-testid="settings-size-guide-section"
      >
        <h2
          style={{
            margin: 0,
            fontSize: '1.15rem',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <Ruler size={18} /> 4. Edit Panduan Ukuran
        </h2>
        <p className="muted" style={{ margin: 0, fontSize: '0.86rem' }}>
          Pilih produk untuk menyunting ukuran dalam satuan cm, menyimpan draf privat, atau
          menerbitkan panduan langsung ke halaman detail produk.
        </p>

        {products.length > 0 ? (
          <>
            <div className="field" style={{ marginBottom: 0 }}>
              <label htmlFor="settings-guide-product">Pilih produk</label>
              <select
                id="settings-guide-product"
                data-testid="settings-guide-product-select"
                value={selectedGuideProduct?.id || ''}
                onChange={(e) => setSelectedGuideProductId(e.target.value)}
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.category})
                  </option>
                ))}
              </select>
            </div>
            {selectedGuideProduct && <AdminSizeGuideEditor product={selectedGuideProduct} />}
          </>
        ) : (
          <div className="muted">Belum ada produk yang tersedia untuk diedit panduannya.</div>
        )}
      </section>

      <section className="admin-v8-card" style={{ display: 'grid', gap: 14 }}>
        <h2 style={{ margin: 0, fontSize: '1.15rem' }}>
          5. Banner Beranda
        </h2>
        {heroBanners.map((banner) => (
          <div key={banner.id} className="admin-subcard">
            <div className="admin-form-grid">
              <div className="field">
                <label>Judul banner</label>
                <input
                  value={banner.title}
                  onChange={(e) => saveBanner({ ...banner, title: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Subjudul / deskripsi</label>
                <input
                  value={banner.description}
                  onChange={(e) => saveBanner({ ...banner, description: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Label tombol</label>
                <input
                  value={banner.buttonLabel}
                  onChange={(e) => saveBanner({ ...banner, buttonLabel: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Tujuan tombol</label>
                <input
                  value={banner.buttonTarget}
                  onChange={(e) => saveBanner({ ...banner, buttonTarget: e.target.value })}
                />
              </div>
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10 }}>
              <input
                type="checkbox"
                checked={banner.active}
                onChange={(e) => saveBanner({ ...banner, active: e.target.checked })}
              />
              Aktif (tampil di Beranda)
            </label>
            <MediaUploader
              slot="banners"
              label={`Foto Banner #${banner.order}`}
              currentMedia={banner.image || null}
              defaultAlt={banner.title}
              onSaveReference={async (nextMedia) => {
                const old = banner.image;
                await saveBanner({ ...banner, image: nextMedia });
                await registerUploadedMedia(nextMedia, 'banners', banner.id, banner.title);
                if (old && old.public_id !== nextMedia.public_id) {
                  await detachMediaReference(old.public_id, 'banners', banner.id);
                }
                setStatusMsg(`Banner "${banner.title}" diperbarui tanpa perlu deploy ulang.`);
              }}
            />
          </div>
        ))}
      </section>

      <section
        className="admin-v8-card"
        style={{ display: 'grid', gap: 14 }}
        data-testid="settings-activity-section"
      >
        <div className="admin-v8-card-head" style={{ marginBottom: 0 }}>
          <h2 style={{ margin: 0, fontSize: '1.15rem' }}>
            6. Foto Kegiatan (Slider Beranda)
          </h2>
          {activityDrafts.length < 8 && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              data-testid="add-activity-slide-btn"
              onClick={handleAddActivitySlide}
            >
              <Plus size={15} /> Tambah Slide
            </button>
          )}
        </div>
        <p className="muted" style={{ margin: 0, fontSize: '0.86rem' }}>
          Atur foto dan teks pada slider Foto Kegiatan di Beranda (mobile, tablet, dan desktop).
          Foto lanskap ditampilkan utuh (rasio 16:9) tanpa terpotong.
        </p>

        {activityNotice && (
          <div
            className={`alert ${activityNotice.type === 'success' ? 'alert-success' : 'alert-error'}`}
            data-testid="settings-activity-notice"
          >
            {activityNotice.text}
          </div>
        )}

        {activityDrafts.map((slide, idx) => (
          <div key={slide.id} className="admin-subcard">
            <div className="admin-v8-card-head" style={{ marginBottom: 0 }}>
              <strong>Slide Kegiatan #{idx + 1}</strong>
              {activityDrafts.length > 1 && (
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  disabled={savingActivityId === slide.id}
                  onClick={() => handleDeleteActivitySlide(slide)}
                  style={{ padding: '4px 10px', fontSize: '0.78rem' }}
                >
                  <Trash2 size={14} /> Hapus Slide
                </button>
              )}
            </div>
            <div className="admin-form-grid">
              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor={`activity-title-${idx}`}>Judul kegiatan</label>
                <input
                  id={`activity-title-${idx}`}
                  data-testid={`activity-title-${idx}`}
                  value={slide.title}
                  onChange={(e) => handleActivityFieldChange(slide.id, { title: e.target.value })}
                  placeholder="Contoh: Upacara bendera"
                />
              </div>
              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor={`activity-desc-${idx}`}>Deskripsi singkat</label>
                <input
                  id={`activity-desc-${idx}`}
                  data-testid={`activity-desc-${idx}`}
                  value={slide.description}
                  onChange={(e) =>
                    handleActivityFieldChange(slide.id, { description: e.target.value })
                  }
                  placeholder="Contoh: Setiap Senin sebelum pelajaran dimulai."
                />
              </div>
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <input
                type="checkbox"
                checked={slide.active}
                onChange={(e) =>
                  handleActivityFieldChange(slide.id, { active: e.target.checked })
                }
              />
              Aktif (tampil di slider Beranda)
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                data-testid={`save-activity-slide-${idx}`}
                disabled={savingActivityId === slide.id}
                onClick={() => handleSaveActivitySlide(slide)}
              >
                {savingActivityId === slide.id ? 'Menyimpan...' : 'Simpan Teks Slide'}
              </button>
            </div>
            <MediaUploader
              slot="banners"
              label={`Foto Kegiatan #${idx + 1}`}
              currentMedia={slide.image || null}
              defaultAlt={slide.title || 'Foto kegiatan sekolah'}
              helperText="Disarankan foto lanskap (16:9 atau 4:3) — foto akan tampil utuh tanpa terpotong."
              onSaveReference={async (nextMedia) => {
                const old = slide.image;
                const nextSlide: BannerItem = {
                  ...slide,
                  title: slide.title.trim() || `Kegiatan Sekolah #${idx + 1}`,
                  description: slide.description.trim(),
                  buttonLabel: '',
                  buttonTarget: '',
                  image: nextMedia,
                };
                await saveBanner(nextSlide);
                handleActivityFieldChange(slide.id, {
                  title: nextSlide.title,
                  description: nextSlide.description,
                });
                await registerUploadedMedia(nextMedia, 'banners', slide.id, nextSlide.title);
                if (old && old.public_id !== nextMedia.public_id) {
                  await detachMediaReference(old.public_id, 'banners', slide.id);
                }
                setActivityNotice({
                  type: 'success',
                  text: `Foto slide "${nextSlide.title}" diperbarui tanpa perlu deploy ulang.`,
                });
              }}
            />
          </div>
        ))}
      </section>

      <section className="admin-v8-card" style={{ display: 'grid', gap: 12 }}>
        <h2 style={{ margin: 0, fontSize: '1.15rem' }}>
          7. Produk Unggulan (Pilihan sekolah)
        </h2>
        <div style={{ display: 'grid', gap: 6 }}>
          {products.map((p) => (
            <label key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input
                type="checkbox"
                checked={Boolean(p.featured)}
                onChange={(e) => toggleProductFeatured(p.id, e.target.checked)}
              />
              <span>{p.name}</span>
            </label>
          ))}
        </div>
      </section>

      <section className="admin-v8-card" style={{ display: 'grid', gap: 14 }}>
        <h2 style={{ margin: 0, fontSize: '1.15rem' }}>
          8. Kategori Produk
        </h2>
        {categories.map((cat) => (
          <div key={cat.id} className="admin-subcard">
            <div className="admin-form-grid">
              <div className="field">
                <label>Judul kategori</label>
                <input
                  value={cat.title}
                  onChange={(e) => saveCategory({ ...cat, title: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Deskripsi singkat</label>
                <input
                  value={cat.description}
                  onChange={(e) => saveCategory({ ...cat, description: e.target.value })}
                />
              </div>
            </div>
            <MediaUploader
              slot="categories"
              label={`Foto Kategori: ${cat.title}`}
              currentMedia={cat.image || null}
              defaultAlt={`Kategori ${cat.title}`}
              onSaveReference={async (nextMedia) => {
                const old = cat.image;
                await saveCategory({ ...cat, image: nextMedia });
                await registerUploadedMedia(nextMedia, 'categories', cat.id, cat.title);
                if (old && old.public_id !== nextMedia.public_id) {
                  await detachMediaReference(old.public_id, 'categories', cat.id);
                }
                setStatusMsg(`Foto kategori "${cat.title}" diperbarui.`);
              }}
            />
          </div>
        ))}
      </section>

      <section className="admin-v8-card" style={{ display: 'grid', gap: 10 }}>
        <div className="admin-v8-card-head">
          <h2 style={{ margin: 0, fontSize: '1.15rem', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Database size={18} /> 9. Cadangan data
          </h2>
          <span className="admin-v8-link-muted">Format JSON</span>
        </div>
        <p className="muted" style={{ margin: 0, fontSize: '0.86rem' }}>
          Unduh seluruh data toko dalam format JSON sebagai cadangan berkala, atau pulihkan dari
          berkas cadangan yang sudah pernah diunduh.
        </p>
        <div className="report-export-grid">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            data-testid="settings-export-json-btn"
            onClick={handleDownloadJson}
          >
            <Download size={16} />
            <span>Unduh JSON</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => restoreInputRef.current?.click()}
          >
            <span>Pulihkan JSON</span>
          </button>
          <input
            ref={restoreInputRef}
            type="file"
            accept="application/json,.json"
            style={{ display: 'none' }}
            onChange={handleRestoreJson}
          />
        </div>
      </section>

      <button
        type="button"
        className="btn btn-danger"
        style={{ width: '100%', justifyContent: 'space-between' }}
        onClick={handleLogout}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <LogOut size={16} /> Keluar dari akun
        </span>
        <span aria-hidden="true">→</span>
      </button>
    </div>
  );
}
