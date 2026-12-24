import { Database, Download, FileSpreadsheet, FileText } from 'lucide-react';
import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { AnimatedNumber } from '../components/AnimatedNumber';
import { useStore } from '../contexts/StoreContext';
import { formatRupiah } from '../utils/cartCheckout';
import { downloadReportPdf } from '../utils/exportPdf';
import { downloadReportXlsx } from '../utils/exportXlsx';
import {
  buildStoreReport,
  formatJakartaDateTime,
  getDefaultReportRange,
  getMonthStartDateKey,
  parseAndValidateStoreBackup,
  toJakartaDateKey,
  triggerBrowserDownload,
} from '../utils/reporting';

type ReportTab = 'penjualan' | 'pembelian' | 'stok' | 'pergerakan';

const METHOD_LABEL: Record<string, string> = {
  cash: 'Tunai',
  transfer: 'Transfer Bank',
  qris: 'QRIS',
};

export function AdminReportsPage() {
  const {
    settings,
    inventory,
    movements,
    purchases,
    receipts,
    sales,
    reversals,
    exportBackupSnapshot,
    restoreBackupSnapshot,
  } = useStore();

  const initialRange = useMemo(() => getDefaultReportRange(7), []);
  const [fromDate, setFromDate] = useState(initialRange.fromDate);
  const [toDate, setToDate] = useState(initialRange.toDate);
  const [activePreset, setActivePreset] = useState<'today' | '7d' | '30d' | 'month' | 'all' | 'custom'>('7d');
  const [activeTab, setActiveTab] = useState<ReportTab>('penjualan');
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  const report = useMemo(
    () =>
      buildStoreReport({
        fromDate,
        toDate,
        sales,
        reversals,
        purchases,
        receipts,
        inventory,
        movements,
        storeName: settings.storeName,
      }),
    [fromDate, toDate, sales, reversals, purchases, receipts, inventory, movements, settings.storeName],
  );

  function applyPreset(preset: 'today' | '7d' | '30d' | 'month' | 'all') {
    const today = toJakartaDateKey(new Date());
    setActivePreset(preset);
    if (preset === 'today') {
      setFromDate(today);
      setToDate(today);
      return;
    }
    if (preset === '7d') {
      const r = getDefaultReportRange(7);
      setFromDate(r.fromDate);
      setToDate(r.toDate);
      return;
    }
    if (preset === '30d') {
      const r = getDefaultReportRange(30);
      setFromDate(r.fromDate);
      setToDate(r.toDate);
      return;
    }
    if (preset === 'month') {
      setFromDate(getMonthStartDateKey());
      setToDate(today);
      return;
    }
    setFromDate('2024-01-01');
    setToDate(today);
  }

  function handleExportXlsx() {
    try {
      const filename = downloadReportXlsx(report);
      setNotice({
        type: 'success',
        text: `Excel berhasil diunduh: ${filename} (${report.exportedAtLabel}). Total sesuai layar.`,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal membuat berkas Excel.',
      });
    }
  }

  function handleExportPdf() {
    try {
      const filename = downloadReportPdf(report);
      setNotice({
        type: 'success',
        text: `PDF berhasil diunduh: ${filename} (${report.exportedAtLabel}). Total sesuai layar.`,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal membuat berkas PDF.',
      });
    }
  }

  function handleExportJson() {
    try {
      const snapshot = exportBackupSnapshot();
      const jsonText = JSON.stringify(snapshot, null, 2);
      const bytes = new TextEncoder().encode(jsonText);
      const stamp = toJakartaDateKey(new Date());
      const filename = `cadangan-toko-sd-ist-${stamp}.json`;
      triggerBrowserDownload(bytes, filename, 'application/json');
      setNotice({
        type: 'success',
        text: `Cadangan JSON berhasil diunduh: ${filename}.`,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal mengunduh cadangan JSON.',
      });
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
      setNotice({
        type: 'success',
        text: `Data dipulihkan dari "${file.name}" (${validated.data.products.length} produk, ${validated.data.sales.length} penjualan, ${validated.data.purchases.length} pembelian).`,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Berkas cadangan JSON tidak valid.',
      });
    }
  }

  const maxDailySales = Math.max(
    1,
    ...report.dailySeries.map((pt) => Math.max(0, pt.netSales)),
  );
  const hasAnyDailySales = report.dailySeries.some(
    (pt) => pt.transactionCount > 0 || pt.netSales !== 0,
  );

  return (
    <div className="admin-v8-page">
      <h1 className="admin-v8-title">Laporan</h1>

      {notice && (
        <div
          className={`alert ${notice.type === 'success' ? 'alert-success' : 'alert-error'}`}
          data-testid="report-notice"
        >
          {notice.text}
        </div>
      )}

      <section className="admin-v8-card" style={{ display: 'grid', gap: 10 }}>
        <div className="report-preset-row" role="group" aria-label="Preset rentang tanggal">
          {(
            [
              { id: 'today', label: 'Hari ini' },
              { id: '7d', label: '7 hari' },
              { id: '30d', label: '30 hari' },
              { id: 'month', label: 'Bulan ini' },
              { id: 'all', label: 'Semua' },
            ] as const
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              className={`report-preset-chip ${activePreset === p.id ? 'active' : ''}`}
              onClick={() => applyPreset(p.id)}
              data-testid={`report-preset-${p.id}`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="admin-form-grid">
          <div className="field" style={{ marginBottom: 0 }}>
            <label htmlFor="report-from">Dari tanggal (WIB)</label>
            <input
              id="report-from"
              type="date"
              data-testid="report-from-date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setActivePreset('custom');
              }}
            />
          </div>
          <div className="field" style={{ marginBottom: 0 }}>
            <label htmlFor="report-to">Sampai tanggal (WIB)</label>
            <input
              id="report-to"
              type="date"
              data-testid="report-to-date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setActivePreset('custom');
              }}
            />
          </div>
        </div>
      </section>

      <section className="admin-summary-hero" aria-label="Ringkasan laporan periode">
        <div className="admin-summary-hero-top">
          <span>Omzet / {report.periodLabel}</span>
          <span className="admin-summary-chip">WIB</span>
        </div>
        <div className="admin-summary-amount" data-testid="report-omzet">
          <AnimatedNumber value={report.netSales} format={formatRupiah} />
        </div>
        <div className="admin-summary-profit" data-testid="report-profit">
          Laba kotor{' '}
          <strong>
            <AnimatedNumber value={report.grossProfit} format={formatRupiah} />
          </strong>
        </div>
        {report.totalRefunded > 0 && (
          <div style={{ fontSize: '0.8rem', opacity: 0.9 }}>
            Omzet kotor {formatRupiah(report.grossSales)} · Refund -{formatRupiah(report.totalRefunded)}
          </div>
        )}
      </section>

      <div className="report-export-grid">
        <button
          type="button"
          className="btn btn-primary"
          data-testid="export-xlsx-btn"
          onClick={handleExportXlsx}
        >
          <FileSpreadsheet size={18} />
          <span>Unduh Excel</span>
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          data-testid="export-pdf-btn"
          onClick={handleExportPdf}
        >
          <FileText size={18} />
          <span>Unduh PDF</span>
        </button>
      </div>

      <section className="admin-v8-card" aria-label="Grafik penjualan harian laporan">
        <div className="admin-v8-card-head">
          <strong>Penjualan harian</strong>
          <span className="admin-v8-link-muted">{report.periodLabel}</span>
        </div>
        {hasAnyDailySales ? (
          <div className="v8-bar-chart" data-testid="report-daily-chart">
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
            Belum ada penjualan lunas pada rentang tanggal ini.
          </div>
        )}
      </section>

      <div className="admin-v8-list-cards">
        <div className="admin-v8-row-card">
          <div>
            <strong>Harga pokok terjual (HPP)</strong>
            <div className="muted">Tersimpan saat lunas</div>
          </div>
          <span className="admin-v8-row-badge" data-testid="report-cogs">
            <AnimatedNumber value={report.netCogs} format={formatRupiah} />
          </span>
        </div>

        <div className="admin-v8-row-card">
          <div>
            <strong>Pembelian stok</strong>
            <div className="muted">
              Barang diterima (<AnimatedNumber value={report.totalPurchasedReceivedQty} format={(v) => `${Math.round(v)} unit`} />)
            </div>
          </div>
          <span className="admin-v8-row-badge" data-testid="report-purchases">
            <AnimatedNumber value={report.totalPurchasedReceivedCost} format={formatRupiah} />
          </span>
        </div>
      </div>

      <section className="admin-v8-card" aria-label="Rincian metode pembayaran">
        <div className="admin-v8-card-head">
          <strong>Rincian metode bayar</strong>
          <span className="admin-v8-link-muted">
            Total = <AnimatedNumber value={report.netSales} format={formatRupiah} />
          </span>
        </div>
        <div className="report-method-grid">
          <div className="report-method-box">
            <span className="muted">Tunai</span>
            <strong><AnimatedNumber value={report.paymentBreakdown.cash} format={formatRupiah} /></strong>
          </div>
          <div className="report-method-box">
            <span className="muted">Transfer</span>
            <strong><AnimatedNumber value={report.paymentBreakdown.transfer} format={formatRupiah} /></strong>
          </div>
          <div className="report-method-box">
            <span className="muted">QRIS</span>
            <strong><AnimatedNumber value={report.paymentBreakdown.qris} format={formatRupiah} /></strong>
          </div>
        </div>
      </section>

      <section className="admin-v8-card" style={{ display: 'grid', gap: 12 }}>
        <div className="report-preset-row" role="tablist" aria-label="Tabel rincian laporan">
          {(
            [
              { id: 'penjualan', label: `Penjualan (${report.recognizedSales.length + report.periodReversals.length})` },
              { id: 'pembelian', label: `Pembelian (${report.periodReceipts.length})` },
              { id: 'stok', label: `Stok (${report.stockRows.length})` },
              { id: 'pergerakan', label: `Pergerakan (${report.periodMovements.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              className={`report-preset-chip ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="report-table-wrap">
          {activeTab === 'penjualan' && (
            <table className="report-table">
              <thead>
                <tr>
                  <th>No.</th>
                  <th>Waktu (WIB)</th>
                  <th>Metode</th>
                  <th>Omzet</th>
                  <th>HPP</th>
                  <th>Laba</th>
                </tr>
              </thead>
              <tbody>
                {report.recognizedSales.length === 0 && report.periodReversals.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="muted" style={{ textAlign: 'center', padding: 14 }}>
                      Belum ada transaksi penjualan pada periode ini.
                    </td>
                  </tr>
                ) : (
                  <>
                    {report.recognizedSales.map((s) => (
                      <tr key={s.id}>
                        <td>{s.orderNumber}</td>
                        <td>{formatJakartaDateTime(s.paidAt || s.createdAt)}</td>
                        <td>{METHOD_LABEL[s.paymentMethod]}</td>
                        <td>{formatRupiah(s.totalAmount)}</td>
                        <td>{formatRupiah(s.totalCogs)}</td>
                        <td>{formatRupiah(s.totalAmount - s.totalCogs)}</td>
                      </tr>
                    ))}
                    {report.periodReversals.map((r) => (
                      <tr key={r.id} className="report-row-reversal">
                        <td>{r.id}</td>
                        <td>{formatJakartaDateTime(r.reversedAt || r.createdAt)}</td>
                        <td>{r.type === 'cancel_paid_unpicked' ? 'Batal' : 'Retur'}</td>
                        <td>-{formatRupiah(r.refundAmount)}</td>
                        <td>-{formatRupiah(r.cogsReversed)}</td>
                        <td>-{formatRupiah(r.refundAmount - r.cogsReversed)}</td>
                      </tr>
                    ))}
                  </>
                )}
              </tbody>
              <tfoot>
                <tr>
                  <th colSpan={3}>TOTAL (sama dengan ekspor)</th>
                  <th>{formatRupiah(report.netSales)}</th>
                  <th>{formatRupiah(report.netCogs)}</th>
                  <th>{formatRupiah(report.grossProfit)}</th>
                </tr>
              </tfoot>
            </table>
          )}

          {activeTab === 'pembelian' && (
            <table className="report-table">
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Ref PO</th>
                  <th>Unit</th>
                  <th>Nilai Diterima</th>
                </tr>
              </thead>
              <tbody>
                {report.periodReceipts.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="muted" style={{ textAlign: 'center', padding: 14 }}>
                      Belum ada penerimaan barang pada periode ini.
                    </td>
                  </tr>
                ) : (
                  report.periodReceipts.map((rcp) => (
                    <tr key={rcp.id}>
                      <td>{rcp.receivedDate}</td>
                      <td>{rcp.purchaseReference}</td>
                      <td>{rcp.totalReceivedQty}</td>
                      <td>{formatRupiah(rcp.totalReceivedCost)}</td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot>
                <tr>
                  <th colSpan={2}>TOTAL</th>
                  <th>{report.totalPurchasedReceivedQty}</th>
                  <th>{formatRupiah(report.totalPurchasedReceivedCost)}</th>
                </tr>
              </tfoot>
            </table>
          )}

          {activeTab === 'stok' && (
            <table className="report-table">
              <thead>
                <tr>
                  <th>Produk &amp; Varian</th>
                  <th>Fisik</th>
                  <th>Tersedia</th>
                  <th>Rusak</th>
                  <th>Modal Rata²</th>
                  <th>Nilai</th>
                </tr>
              </thead>
              <tbody>
                {report.stockRows.map((row) => (
                  <tr key={row.id}>
                    <td>
                      {row.productName} · {row.variantLabel}
                      {row.isLowStock && (
                        <span className="status-chip chip-warn" style={{ marginLeft: 6 }}>
                          Menipis
                        </span>
                      )}
                    </td>
                    <td>{row.physicalStock}</td>
                    <td>{row.availableStock}</td>
                    <td>{row.damagedStock}</td>
                    <td>{formatRupiah(row.averageCost)}</td>
                    <td>{formatRupiah(row.inventoryValue)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th colSpan={5}>TOTAL NILAI PERSEDIAAN</th>
                  <th>{formatRupiah(report.totalInventoryValue)}</th>
                </tr>
              </tfoot>
            </table>
          )}

          {activeTab === 'pergerakan' && (
            <table className="report-table">
              <thead>
                <tr>
                  <th>Waktu (WIB)</th>
                  <th>Jenis</th>
                  <th>Qty</th>
                  <th>Alasan</th>
                </tr>
              </thead>
              <tbody>
                {report.periodMovements.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="muted" style={{ textAlign: 'center', padding: 14 }}>
                      Belum ada pergerakan stok tercatat pada periode ini.
                    </td>
                  </tr>
                ) : (
                  report.periodMovements.map((m) => (
                    <tr key={m.id}>
                      <td>{formatJakartaDateTime(m.createdAt)}</td>
                      <td>{m.type}</td>
                      <td>{m.quantity}</td>
                      <td>{m.reason}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </section>

      <section className="admin-v8-card" style={{ display: 'grid', gap: 10 }}>
        <div className="admin-v8-card-head">
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Database size={16} /> Cadangan &amp; Pemulihan Data (JSON)
          </strong>
          <span className="admin-v8-link-muted">Format JSON</span>
        </div>
        <p className="muted" style={{ margin: 0, fontSize: '0.84rem' }}>
          Simpan salinan cadangan produk, stok, pembelian, penjualan, dan pengaturan toko dalam satu
          berkas JSON.
        </p>
        <div className="report-export-grid">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            data-testid="export-json-btn"
            onClick={handleExportJson}
          >
            <Download size={16} />
            <span>Unduh Cadangan JSON</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => restoreInputRef.current?.click()}
          >
            <span>Pulihkan dari JSON</span>
          </button>
          <input
            ref={restoreInputRef}
            type="file"
            accept="application/json,.json"
            data-testid="restore-json-input"
            style={{ display: 'none' }}
            onChange={handleRestoreJson}
          />
        </div>
      </section>
    </div>
  );
}
