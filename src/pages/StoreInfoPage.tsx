import { Link } from 'react-router-dom';
import { useStore } from '../contexts/StoreContext';
import { buildOptimizedCloudinaryUrl } from '../services/cloudinaryService';

export function StoreInfoPage() {
  const { settings, isDemo } = useStore();

  return (
    <div className="info-v8">
      <div className="catalog-header-row">
        <h1 className="info-title font-montserrat">Akses admin</h1>
        {isDemo && (
          <span className="catalog-demo-pill" title="Data contoh lokal — belum terhubung Firebase">
            Mode Demo
          </span>
        )}
      </div>

      <div className="info-v8-grid">
        <div className="info-access-col">
          <section className="admin-access-card" aria-labelledby="admin-access-heading">
            <h2 id="admin-access-heading" className="admin-access-card-title font-montserrat">
              Pengelola toko sekolah
            </h2>
            <p className="admin-access-card-desc">
              Masuk dengan akun guru untuk mengelola produk, pesanan, dan laporan toko.
            </p>
          </section>

          <div className="info-cta-group">
            <Link
              to="/admin/login"
              className="info-cta-primary"
              data-testid="info-teacher-login-btn"
            >
              <span>Masuk sebagai admin</span>
              <span aria-hidden="true">→</span>
            </Link>
            <Link to="/katalog" className="info-cta-teacher">
              <span>Kembali ke katalog</span>
              <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>

        <section className="info-detail-card" aria-label="Kontak dan metode pembayaran">
        <h2 className="info-detail-heading font-montserrat">{settings.storeName}</h2>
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
              <li className="info-muted">QRIS belum diaktifkan</li>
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
              style={{ borderRadius: 12, border: '1px solid rgba(244, 226, 200, 0.32)' }}
            />
          </div>
        )}
      </section>
      </div>
    </div>
  );
}
