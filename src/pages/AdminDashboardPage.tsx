import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatedNumber } from '../components/AnimatedNumber';
import {
  appEnv,
  getMediaApiBaseUrl,
  isCloudinaryPublicConfigured,
  isFirebaseConfigured,
} from '../config/env';
import { useStore } from '../contexts/StoreContext';
import { formatRupiah } from '../utils/cartCheckout';
import {
  buildStoreReport,
  formatJakartaDateTime,
  getDefaultReportRange,
} from '../utils/reporting';

interface ServerHealth {
  ok: boolean;
  cloudinaryConfigured: boolean;
  uploadPreset: string;
  firebaseAdminConfigured: boolean;
  teacherUidsConfigured: boolean;
}

export function AdminDashboardPage() {
  const {
    settings,
    mediaAssets,
    inventory,
    movements,
    purchases,
    receipts,
    sales,
    reversals,
  } = useStore();
  const [serverHealth, setServerHealth] = useState<ServerHealth | null>(null);
  const [serverError, setServerError] = useState('');

  useEffect(() => {
    let active = true;
    fetch(`${getMediaApiBaseUrl()}/api/health`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((data: ServerHealth) => {
        if (active) setServerHealth(data);
      })
      .catch(() => {
        if (active) {
          setServerError('Belum terhubung');
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const report = useMemo(() => {
    const { fromDate, toDate } = getDefaultReportRange(7);
    return buildStoreReport({
      fromDate,
      toDate,
      sales,
      reversals,
      purchases,
      receipts,
      inventory,
      movements,
      storeName: settings.storeName,
    });
  }, [sales, reversals, purchases, receipts, inventory, movements, settings.storeName]);

  const lowStockRows = report.stockRows.filter((row) => row.isLowStock);
  const maxDailySales = Math.max(
    1,
    ...report.dailySeries.map((pt) => Math.max(0, pt.netSales)),
  );
  const hasAnyDailySales = report.dailySeries.some((pt) => pt.transactionCount > 0 || pt.netSales !== 0);

  const recentTransactions = useMemo(() => {
    const items: Array<{
      id: string;
      title: string;
      subtitle: string;
      amountLabel: string;
      tone: 'sale' | 'receipt' | 'reversal';
      sortKey: string;
    }> = [];

    for (const s of sales) {
      if (s.paymentStatus === 'cancelled_unpaid') continue;
      items.push({
        id: s.id,
        title: `${s.orderNumber} · ${s.buyerName || 'Penjualan'}`,
        subtitle: `${
          s.paymentStatus === 'unpaid'
            ? 'Belum lunas'
            : s.paymentStatus === 'refunded'
              ? 'Refund'
              : s.pickupStatus === 'pending'
                ? 'Lunas · Belum diambil'
                : 'Lunas · Diambil'
        } · ${formatJakartaDateTime(s.paidAt || s.createdAt)}`,
        amountLabel: formatRupiah(s.totalAmount),
        tone: 'sale',
        sortKey: s.updatedAt || s.createdAt,
      });
    }
    for (const rcp of receipts) {
      items.push({
        id: rcp.id,
        title: `Terima ${rcp.purchaseReference}`,
        subtitle: `${rcp.totalReceivedQty} unit · ${rcp.receivedDate}`,
        amountLabel: `-${formatRupiah(rcp.totalReceivedCost)}`,
        tone: 'receipt',
        sortKey: rcp.createdAt,
      });
    }
    for (const rev of reversals) {
      items.push({
        id: rev.id,
        title: `${rev.type === 'cancel_paid_unpicked' ? 'Batal' : 'Retur'} ${rev.orderNumber}`,
        subtitle: `${rev.reason} · ${formatJakartaDateTime(rev.reversedAt || rev.createdAt)}`,
        amountLabel: `-${formatRupiah(rev.refundAmount)}`,
        tone: 'reversal',
        sortKey: rev.reversedAt || rev.createdAt,
      });
    }

    return items.sort((a, b) => b.sortKey.localeCompare(a.sortKey)).slice(0, 5);
  }, [sales, receipts, reversals]);

  return (
    <div className="admin-v8-page">
      <div className="admin-v8-card-head" style={{ marginBottom: -4 }}>
        <h1 className="admin-v8-title">Ringkasan</h1>
        <Link to="/admin/laporan" className="admin-v8-link-emerald">
          Lihat laporan →
        </Link>
      </div>

      <section className="admin-summary-hero" aria-label="Ringkasan omzet dan laba kotor">
        <div className="admin-summary-hero-top">
          <span>Omzet / {report.periodLabel}</span>
          <span className="admin-summary-chip">7 hari WIB</span>
        </div>
        <div className="admin-summary-amount" data-testid="dashboard-omzet">
          <AnimatedNumber value={report.netSales} format={formatRupiah} />
        </div>
        <div className="admin-summary-profit" data-testid="dashboard-profit">
          Laba kotor{' '}
          <strong>
            <AnimatedNumber value={report.grossProfit} format={formatRupiah} />
          </strong>
        </div>
      </section>

      <section className="admin-v8-card" aria-label="Grafik penjualan harian">
        <div className="admin-v8-card-head">
          <strong>Penjualan harian</strong>
          <span className="admin-v8-link-muted">
            {hasAnyDailySales ? `${report.recognizedSales.length} transaksi` : 'Belum ada transaksi'}
          </span>
        </div>
        {hasAnyDailySales ? (
          <div className="v8-bar-chart" data-testid="dashboard-daily-chart">
            {report.dailySeries.map((pt) => {
              const heightPct =
                pt.netSales > 0 ? Math.max(10, Math.round((pt.netSales / maxDailySales) * 100)) : 4;
              return (
                <div
                  key={pt.dateKey}
                  className="v8-bar-col"
                  title={`${pt.label}: Omzet ${formatRupiah(pt.netSales)} · Laba ${formatRupiah(pt.grossProfit)}`}
                >
                  <div className="v8-bar-track">
                    <div
                      className={`v8-bar-fill ${pt.netSales > 0 ? '' : 'v8-bar-empty'}`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span className="v8-bar-label">{pt.label}</span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="admin-empty-chart">
            Grafik penjualan harian akan terisi otomatis setelah transaksi penjualan lunas dicatat
            di menu <strong>Jual</strong>.
          </div>
        )}
      </section>

      <div className="admin-v8-list-cards">
        <Link to="/admin/pembelian" className="admin-v8-row-card">
          <div>
            <strong>Pembelian stok</strong>
            <div className="muted">Barang diterima 7 hari terakhir</div>
          </div>
          <span className="admin-v8-row-badge" data-testid="dashboard-purchases">
            <AnimatedNumber value={report.totalPurchasedReceivedCost} format={formatRupiah} />
          </span>
        </Link>

        <Link to="/admin/penjualan" className="admin-v8-row-card">
          <div>
            <strong>Menunggu pengambilan</strong>
            <div className="muted">Sudah lunas, belum diambil</div>
          </div>
          <span className="admin-v8-row-badge" data-testid="dashboard-waiting-pickup">
            <AnimatedNumber value={report.waitingPickupCount} format={(v) => `${Math.round(v)} pesanan`} />
          </span>
        </Link>

        <Link to="/admin/produk" className="admin-v8-row-card">
          <div>
            <strong>Stok menipis</strong>
            <div className="muted">
              {lowStockRows.length > 0
                ? `${lowStockRows[0].productName} · ${lowStockRows[0].variantLabel}`
                : 'Semua varian aman'}
            </div>
          </div>
          <span className="admin-v8-row-badge" data-testid="dashboard-low-stock">
            <AnimatedNumber value={lowStockRows.length} format={(v) => `${Math.round(v)} varian`} />
          </span>
        </Link>

        <Link to="/admin/laporan" className="admin-v8-row-card">
          <div>
            <strong>HPP terjual (7 hari)</strong>
            <div className="muted">Harga pokok tersimpan saat lunas</div>
          </div>
          <span className="admin-v8-row-badge" data-testid="dashboard-cogs">
            <AnimatedNumber value={report.netCogs} format={formatRupiah} />
          </span>
        </Link>
      </div>

      <Link to="/admin/penjualan" className="admin-v8-cta">
        <span>Catat penjualan</span>
        <span aria-hidden="true">→</span>
      </Link>

      <section className="admin-v8-card" aria-label="Transaksi terbaru">
        <div className="admin-v8-card-head">
          <strong>Transaksi terbaru</strong>
          <Link to="/admin/laporan" className="admin-v8-link-emerald">
            Semua laporan →
          </Link>
        </div>
        {recentTransactions.length === 0 ? (
          <div className="muted" style={{ fontSize: '0.88rem' }}>
            Belum ada transaksi penjualan atau penerimaan pembelian pada sesi ini.
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 8 }}>
            {recentTransactions.map((tx) => (
              <div key={tx.id} className="report-mini-row">
                <div style={{ minWidth: 0 }}>
                  <strong style={{ fontSize: '0.9rem' }}>{tx.title}</strong>
                  <div className="muted" style={{ fontSize: '0.78rem' }}>
                    {tx.subtitle}
                  </div>
                </div>
                <span
                  className={`report-mini-amount ${
                    tx.tone === 'sale' ? 'amount-pos' : 'amount-neg'
                  }`}
                >
                  {tx.amountLabel}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="admin-v8-card" aria-label="Status koneksi layanan">
        <div className="admin-v8-card-head">
          <strong>Status Integrasi</strong>
          <Link to="/admin/media" className="admin-v8-link-emerald">
            Media ({mediaAssets.length}) →
          </Link>
        </div>
        <div style={{ display: 'grid', gap: 8, fontSize: '0.86rem' }}>
          <div>
            Firebase Auth &amp; Firestore:{' '}
            <span className={`status-chip ${isFirebaseConfigured() ? 'chip-ok' : 'chip-warn'}`}>
              {isFirebaseConfigured() ? 'Terhubung' : 'Mode Demo Lokal'}
            </span>
          </div>
          <div>
            Cloudinary Publik:{' '}
            <span
              className={`status-chip ${isCloudinaryPublicConfigured() ? 'chip-ok' : 'chip-warn'}`}
            >
              {isCloudinaryPublicConfigured()
                ? `${appEnv.cloudinary.cloudName} · ${appEnv.cloudinary.uploadPreset}`
                : 'Belum diisi'}
            </span>
          </div>
          <div>
            Server Penandatanganan:{' '}
            {serverHealth ? (
              <span
                className={`status-chip admin-status-morph ${
                  serverHealth.cloudinaryConfigured &&
                  serverHealth.firebaseAdminConfigured &&
                  serverHealth.teacherUidsConfigured
                    ? 'chip-ok'
                    : 'chip-warn'
                }`}
              >
                Online · Secret {serverHealth.cloudinaryConfigured ? 'Siap' : 'Belum'}
              </span>
            ) : (
              <span className="status-chip chip-warn admin-status-morph">
                {serverError || 'Memeriksa...'}
              </span>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
