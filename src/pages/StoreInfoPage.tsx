import { Link } from 'react-router-dom';
import { useStore } from '../contexts/StoreContext';
import { buildOptimizedCloudinaryUrl } from '../services/cloudinaryService';

const ORDER_STEPS = [
  {
    number: '01',
    title: 'Pilih barang',
    description: 'Cek stok dan ukuran di katalog.',
  },
  {
    number: '02',
    title: 'Kirim pesanan',
    description: 'Kirim isi keranjang melalui WhatsApp.',
  },
  {
    number: '03',
    title: 'Bayar setelah dikonfirmasi',
    description: 'Transfer atau tunai saat mengambil.',
  },
  {
    number: '04',
    title: 'Ambil di sekolah',
    description: 'Sepakati waktu dengan guru melalui WA.',
  },
] as const;

export function StoreInfoPage() {
  const { settings, isDemo } = useStore();

  return (
    <div className="info-v8">
      <div className="catalog-header-row">
        <h1 className="info-title">Info toko</h1>
        {isDemo && (
          <span className="catalog-demo-pill" title="Data contoh lokal — belum terhubung Firebase">
            Mode Demo
          </span>
        )}
      </div>

      <section className="info-steps-list" aria-label="Cara memesan">
        {ORDER_STEPS.map((step) => (
          <div key={step.number} className="info-step-card">
            <div className="info-step-heading">
              <span className="info-step-num">{step.number}</span>
              <strong className="info-step-title">{step.title}</strong>
            </div>
            <p className="info-step-desc">{step.description}</p>
          </div>
        ))}
      </section>

      <section className="info-detail-card" aria-label="Kontak dan metode pembayaran">
        <h2 className="info-detail-heading">{settings.storeName}</h2>
        <div className="info-detail-row">
          <span className="info-detail-label">Alamat pengambilan</span>
          <span>{settings.address}</span>
        </div>
        <div className="info-detail-row">
          <span className="info-detail-label">Jam layanan</span>
          <span>{settings.serviceHours}</span>
        </div>
        <div className="info-detail-row">
          <span className="info-detail-label">Kontak WhatsApp</span>
          <span>{settings.whatsappNumber || 'Belum dikonfigurasi'}</span>
        </div>
        <div className="info-detail-row">
          <span className="info-detail-label">Metode pembayaran aktif</span>
          <ul className="info-pay-list">
            {settings.cashEnabled && <li>Tunai saat pengambilan di sekolah</li>}
            {settings.transferEnabled && <li>Transfer Bank: {settings.bankAccountInfo}</li>}
            {settings.qrisEnabled ? (
              <li>QRIS Sekolah (Aktif)</li>
            ) : (
              <li className="muted">QRIS belum diaktifkan</li>
            )}
          </ul>
        </div>

        {settings.qrisEnabled && settings.qrisImage?.url && (
          <div style={{ marginTop: 12, maxWidth: 240 }}>
            <img
              src={buildOptimizedCloudinaryUrl(settings.qrisImage.url, {
                width: 480,
                crop: 'limit',
              })}
              alt={settings.qrisImage.alt || "QRIS Toko SD IST Imam Syafi'i"}
              style={{ borderRadius: 12, border: '1px solid var(--border)' }}
            />
          </div>
        )}
      </section>

      <div className="info-cta-group">
        <Link to="/katalog" className="info-cta-primary">
          <span>Lihat katalog</span>
          <span aria-hidden="true">→</span>
        </Link>
        <Link
          to="/admin/login"
          className="info-cta-teacher"
          data-testid="info-teacher-login-btn"
        >
          <span>Masuk sebagai guru</span>
          <span aria-hidden="true">→</span>
        </Link>
      </div>
    </div>
  );
}
