import { Database, Download, LogOut } from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { MediaUploader } from '../components/MediaUploader';
import { useAuth } from '../contexts/AuthContext';
import { useStore } from '../contexts/StoreContext';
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
    toggleProductFeatured,
    registerUploadedMedia,
    detachMediaReference,
    exportBackupSnapshot,
    restoreBackupSnapshot,
  } = useStore();

  const [storeForm, setStoreForm] = useState(settings);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setStoreForm(settings);
  }, [settings]);

  async function handleSaveStoreInfo(e: FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    await saveSettings(storeForm);
    setStatusMsg('Identitas toko, kontak WA, alamat, jam layanan & metode bayar tersimpan.');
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
        <h2 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--navy)' }}>
          1. Logo &amp; Identitas Toko
        </h2>
        <MediaUploader
          slot="logo"
          label="Logo Sekolah / Toko"
          currentMedia={settings.logo || null}
          defaultAlt={`Logo ${settings.storeName}`}
          onSaveReference={async (nextMedia) => {
            const old = settings.logo;
            const nextSettings = { ...storeForm, logo: nextMedia };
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
          <button type="submit" className="btn btn-primary btn-sm" data-testid="save-settings-btn">
            Simpan Identitas &amp; Pembayaran
          </button>
        </form>
      </section>

      <section className="admin-v8-card">
        <h2 style={{ marginTop: 0, fontSize: '1.15rem', color: 'var(--navy)' }}>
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
            const nextSettings = { ...storeForm, qrisImage: nextMedia };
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

      <section className="admin-v8-card" style={{ display: 'grid', gap: 14 }}>
        <h2 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--navy)' }}>
          3. Banner Beranda
        </h2>
        {banners.map((banner) => (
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

      <section className="admin-v8-card" style={{ display: 'grid', gap: 12 }}>
        <h2 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--navy)' }}>
          4. Produk Unggulan (Pilihan sekolah)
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
        <h2 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--navy)' }}>
          5. Kategori Produk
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
          <h2 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--navy)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Database size={18} /> 6. Cadangan data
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
