import { useMemo, useState, type FormEvent } from 'react';
import { useStore } from '../contexts/StoreContext';
import type { SupplierPaymentStatus } from '../types/store';
import { formatRupiah } from '../utils/cartCheckout';

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function makeActionId(): string {
  return `act-rcp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

const PAYMENT_STATUS_LABEL: Record<SupplierPaymentStatus, string> = {
  unpaid: 'Belum dibayar',
  partial: 'Dibayar sebagian',
  paid: 'Lunas pemasok',
};

export function AdminPurchasesPage() {
  const {
    products,
    inventory,
    purchases,
    receipts,
    createPurchaseOrder,
    updatePurchasePaymentStatus,
    recordPurchaseReceipt,
  } = useStore();

  // Form PO baru
  const [supplier, setSupplier] = useState('Penjahit A');
  const [reference, setReference] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(todayIso());
  const [paymentStatus, setPaymentStatus] = useState<SupplierPaymentStatus>('unpaid');
  const [poProductId, setPoProductId] = useState(products[0]?.id || '');
  const selectedPoProduct = products.find((p) => p.id === poProductId) || products[0];
  const [poVariantId, setPoVariantId] = useState(selectedPoProduct?.variants[0]?.id || '');
  const [orderedQty, setOrderedQty] = useState('20');
  const [unitCost, setUnitCost] = useState('70000');

  // Penerimaan barang
  const [selectedPoId, setSelectedPoId] = useState<string>('');
  const activePo =
    purchases.find((p) => p.id === selectedPoId) ||
    purchases.find((p) => p.status !== 'completed') ||
    purchases[0] ||
    null;

  const [receiveInputs, setReceiveInputs] = useState<Record<string, string>>({});
  const [receiveDate, setReceiveDate] = useState(todayIso());
  const [pendingActionId, setPendingActionId] = useState<string>(makeActionId);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const poTotals = useMemo(() => {
    if (!activePo) return { ordered: 0, received: 0, remaining: 0 };
    const ordered = activePo.items.reduce((s, i) => s + i.orderedQty, 0);
    const received = activePo.items.reduce((s, i) => s + i.receivedQty, 0);
    return { ordered, received, remaining: ordered - received };
  }, [activePo]);

  async function handleCreatePo(e: FormEvent) {
    e.preventDefault();
    setNotice(null);
    if (!selectedPoProduct) return;
    const variant =
      selectedPoProduct.variants.find((v) => v.id === poVariantId) ||
      selectedPoProduct.variants[0];
    if (!variant) return;

    try {
      const created = await createPurchaseOrder({
        reference: reference.trim() || `PO-${String(purchases.length + 1).padStart(3, '0')}`,
        supplier,
        purchaseDate,
        paymentStatus,
        items: [
          {
            productId: selectedPoProduct.id,
            variantId: variant.id,
            productName: selectedPoProduct.name,
            variantLabel: variant.label,
            orderedQty: Number(orderedQty),
            unitCost: Number(unitCost),
          },
        ],
      });
      setSelectedPoId(created.id);
      setReference('');
      setReceiveInputs({});
      setPendingActionId(makeActionId());
      setNotice({
        type: 'success',
        text: `Pesanan ${created.reference} ke ${created.supplier} dibuat. Stok belum bertambah sampai barang diterima.`,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal membuat pesanan pembelian.',
      });
    }
  }

  async function handleSaveReceipt(e: FormEvent) {
    e.preventDefault();
    if (!activePo || submitting) return;
    setNotice(null);
    setSubmitting(true);

    const qtyMap: Record<string, number> = {};
    for (const item of activePo.items) {
      const key = `${item.productId}__${item.variantId}`;
      const raw = receiveInputs[key];
      if (raw !== undefined && raw.trim() !== '') {
        qtyMap[key] = Number(raw);
      }
    }

    try {
      const saved = await recordPurchaseReceipt({
        purchaseId: activePo.id,
        receiptQuantities: qtyMap,
        actionId: pendingActionId,
        receivedDate: receiveDate,
      });
      setReceiveInputs({});
      setPendingActionId(makeActionId());
      setNotice({
        type: 'success',
        text: `Penerimaan ${saved.id} tersimpan (+${saved.totalReceivedQty} unit). Stok fisik, stok tersedia, dan modal rata-rata telah diperbarui.`,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menyimpan penerimaan.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  const totalIncomingValue = activePo
    ? activePo.items.reduce((sum, item) => {
        const key = `${item.productId}__${item.variantId}`;
        const qty = Math.max(0, Number(receiveInputs[key] || 0) || 0);
        return sum + qty * item.unitCost;
      }, 0)
    : 0;

  return (
    <div className="admin-v8-page">
      <h1 className="admin-v8-title">Pembelian</h1>

      {notice && (
        <div
          className={`alert ${notice.type === 'success' ? 'alert-success' : 'alert-error'}`}
          data-testid="purchase-notice"
        >
          {notice.text}
        </div>
      )}

      {activePo && (
        <section className="admin-v8-card" style={{ display: 'grid', gap: 14 }}>
          {purchases.length > 1 && (
            <div className="field" style={{ marginBottom: 0 }}>
              <label htmlFor="select-po">Pilih Pesanan (PO)</label>
              <select
                id="select-po"
                value={activePo.id}
                onChange={(e) => {
                  setSelectedPoId(e.target.value);
                  setReceiveInputs({});
                  setPendingActionId(makeActionId());
                }}
              >
                {purchases.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.reference} / {p.supplier} ({p.status === 'completed' ? 'Selesai' : 'Berjalan'})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="po-header-banner">
            <div className="admin-kicker" style={{ color: '#9cd7c2' }}>
              {activePo.reference} / {activePo.supplier}
            </div>
            <div className="po-progress-title" data-testid="po-progress-text">
              {poTotals.received} dari {poTotals.ordered} diterima
            </div>
            <div className="po-progress-sub" data-testid="po-remaining-text">
              {poTotals.remaining > 0
                ? `Sisa ${poTotals.remaining} dalam pengerjaan`
                : 'Selesai diterima'}
            </div>
            <div className="po-pay-row">
              <span>Bayar pemasok:</span>
              <select
                value={activePo.paymentStatus}
                onChange={(e) =>
                  updatePurchasePaymentStatus(
                    activePo.id,
                    e.target.value as SupplierPaymentStatus,
                  )
                }
                className="po-pay-select"
              >
                {Object.entries(PAYMENT_STATUS_LABEL).map(([val, label]) => (
                  <option key={val} value={val}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {poTotals.remaining > 0 && (
            <form onSubmit={handleSaveReceipt} style={{ display: 'grid', gap: 12 }}>
              <div className="admin-v8-card-head" style={{ marginBottom: 0 }}>
                <strong>Penerimaan berikutnya</strong>
                <input
                  type="date"
                  value={receiveDate}
                  onChange={(e) => setReceiveDate(e.target.value)}
                  className="admin-inline-input"
                  style={{ minWidth: 140 }}
                />
              </div>

              {activePo.items
                .filter((item) => item.orderedQty - item.receivedQty > 0)
                .map((item) => {
                  const key = `${item.productId}__${item.variantId}`;
                  const remaining = item.orderedQty - item.receivedQty;
                  const inputVal = receiveInputs[key] ?? '';
                  const numericQty = Math.max(0, Number(inputVal) || 0);
                  const inv = inventory.find((i) => i.id === key);

                  return (
                    <div key={key} className="admin-subcard">
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                        <strong>
                          {item.productName} · {item.variantLabel}
                        </strong>
                        <span className="muted">Biaya {formatRupiah(item.unitCost)}</span>
                      </div>
                      <div className="muted" style={{ fontSize: '0.8rem' }}>
                        Stok saat ini: {inv?.availableStock ?? 0} tersedia · Modal rata-rata:{' '}
                        {formatRupiah(Math.round(inv?.averageCost ?? 0))}
                      </div>

                      <div className="field" style={{ marginBottom: 0 }}>
                        <label htmlFor={`rcp-${key}`}>
                          Diterima hari ini (Maksimum {remaining} unit)
                        </label>
                        <input
                          id={`rcp-${key}`}
                          type="number"
                          inputMode="numeric"
                          data-testid="receipt-qty-input"
                          value={inputVal}
                          onChange={(e) =>
                            setReceiveInputs((prev) => ({ ...prev, [key]: e.target.value }))
                          }
                          placeholder={`0 – ${remaining}`}
                        />
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem' }}>
                        <span className="muted">
                          Nilai: {numericQty} × {formatRupiah(item.unitCost)}
                        </span>
                        <strong style={{ color: 'var(--green-dark)' }}>
                          {formatRupiah(numericQty * item.unitCost)}
                        </strong>
                      </div>
                    </div>
                  );
                })}

              <div className="muted" style={{ fontSize: '0.84rem' }}>
                Stok bertambah saat penerimaan disimpan. Total nilai penerimaan:{' '}
                <strong>{formatRupiah(totalIncomingValue)}</strong>
              </div>

              <button
                type="submit"
                className="admin-v8-cta"
                style={{ border: 'none', cursor: 'pointer' }}
                data-testid="submit-receipt-btn"
                disabled={submitting}
              >
                <span>{submitting ? 'Menyimpan...' : 'Simpan penerimaan'}</span>
                <span aria-hidden="true">→</span>
              </button>
            </form>
          )}
        </section>
      )}

      <form onSubmit={handleCreatePo} className="admin-v8-card" style={{ display: 'grid', gap: 10 }}>
        <h2 style={{ margin: 0, fontSize: '1.1rem', color: 'var(--navy)' }}>
          Buat Pesanan Pembelian Baru (PO)
        </h2>
        <div className="admin-form-grid">
          <div className="field">
            <label htmlFor="po-supplier">Pemasok / Penjahit</label>
            <input
              id="po-supplier"
              data-testid="po-supplier-input"
              required
              value={supplier}
              onChange={(e) => setSupplier(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="po-ref">Nomor Referensi (opsional)</label>
            <input
              id="po-ref"
              data-testid="po-ref-input"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder={`PO-${String(purchases.length + 1).padStart(3, '0')}`}
            />
          </div>
          <div className="field">
            <label htmlFor="po-date">Tanggal Pesan</label>
            <input
              id="po-date"
              type="date"
              value={purchaseDate}
              onChange={(e) => setPurchaseDate(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="po-pay-status">Status Bayar Pemasok</label>
            <select
              id="po-pay-status"
              value={paymentStatus}
              onChange={(e) => setPaymentStatus(e.target.value as SupplierPaymentStatus)}
            >
              {Object.entries(PAYMENT_STATUS_LABEL).map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="admin-form-grid">
          <div className="field">
            <label htmlFor="po-product">Produk</label>
            <select
              id="po-product"
              data-testid="po-product-select"
              value={poProductId}
              onChange={(e) => {
                const nextProd = products.find((p) => p.id === e.target.value);
                setPoProductId(e.target.value);
                setPoVariantId(nextProd?.variants[0]?.id || '');
              }}
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="po-variant">Varian / Ukuran</label>
            <select
              id="po-variant"
              data-testid="po-variant-select"
              value={poVariantId}
              onChange={(e) => setPoVariantId(e.target.value)}
            >
              {(selectedPoProduct?.variants || []).map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label} (Stok: {v.availableStock})
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="po-qty">Jumlah dipesan</label>
            <input
              id="po-qty"
              type="number"
              min={1}
              required
              data-testid="po-qty-input"
              value={orderedQty}
              onChange={(e) => setOrderedQty(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="po-cost">Biaya per unit (Rp)</label>
            <input
              id="po-cost"
              type="number"
              min={0}
              required
              data-testid="po-cost-input"
              value={unitCost}
              onChange={(e) => setUnitCost(e.target.value)}
            />
          </div>
        </div>

        <button type="submit" className="btn btn-primary btn-sm" data-testid="create-po-btn">
          Simpan Pesanan Pembelian
        </button>
      </form>

      <section className="admin-v8-card">
        <h2 style={{ marginTop: 0, fontSize: '1.1rem', color: 'var(--navy)' }}>
          Riwayat Penerimaan ({receipts.length})
        </h2>
        {receipts.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>
            Belum ada penerimaan barang yang dicatat.
          </p>
        ) : (
          <div style={{ display: 'grid', gap: 10 }}>
            {receipts.map((rcp) => (
              <div key={rcp.id} className="admin-subcard" data-testid="receipt-history-row">
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <strong>
                    {rcp.id} · {rcp.purchaseReference}
                  </strong>
                  <span className="muted">{rcp.receivedDate}</span>
                </div>
                {rcp.items.map((item) => (
                  <div key={`${item.productId}-${item.variantId}`} style={{ fontSize: '0.86rem' }}>
                    {item.productName} · {item.variantLabel}: <strong>+{item.receivedQty}</strong> ×{' '}
                    {formatRupiah(item.unitCost)} = {formatRupiah(item.lineTotalCost)} · Modal
                    rata-rata baru: <strong>{formatRupiah(Math.round(item.newAverageCost))}</strong>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
