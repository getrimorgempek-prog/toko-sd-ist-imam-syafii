import { useEffect, useState } from 'react';
import { useStore } from '../contexts/StoreContext';
import type { PaymentMethod, SaleRecord, SaleSource } from '../types/store';
import { formatRupiah } from '../utils/cartCheckout';

function makeActionId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

const METHOD_LABEL: Record<PaymentMethod, string> = {
  cash: 'Tunai',
  transfer: 'Transfer',
  qris: 'QRIS',
};

function getSaleStatusLabel(sale: SaleRecord): string {
  if (sale.paymentStatus === 'unpaid') return 'Belum lunas • Menunggu bayar';
  if (sale.paymentStatus === 'cancelled_unpaid') return 'Dibatalkan sebelum lunas';
  if (sale.paymentStatus === 'refunded') return 'Dibatalkan lunas (Refund)';
  if (sale.pickupStatus === 'pending') return 'Lunas • Menunggu pengambilan';
  return 'Lunas • Selesai diambil';
}

export function AdminSalesPage() {
  const {
    products,
    inventory,
    settings,
    sales,
    reversals,
    createSale,
    confirmSalePayment,
    confirmSalePickup,
    cancelSale,
    recordSaleReturn,
  } = useStore();

  // Form transaksi baru
  const activePaymentMethods: PaymentMethod[] = [
    ...(settings.cashEnabled ? (['cash'] as const) : []),
    ...(settings.transferEnabled ? (['transfer'] as const) : []),
    ...(settings.qrisEnabled ? (['qris'] as const) : []),
  ];
  const [source, setSource] = useState<SaleSource>('whatsapp');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    activePaymentMethods[0] || 'transfer',
  );

  useEffect(() => {
    if (activePaymentMethods.length > 0 && !activePaymentMethods.includes(paymentMethod)) {
      setPaymentMethod(activePaymentMethods[0]);
    }
  }, [settings.cashEnabled, settings.transferEnabled, settings.qrisEnabled, paymentMethod]);
  const [buyerName, setBuyerName] = useState('');
  const [pickProductId, setPickProductId] = useState(products[0]?.id || '');
  const pickProduct = products.find((p) => p.id === pickProductId) || products[0];
  const [pickVariantId, setPickVariantId] = useState(pickProduct?.variants[0]?.id || '');
  const [pickQty, setPickQty] = useState('1');
  const [draftItems, setDraftItems] = useState<
    Array<{
      productId: string;
      variantId: string;
      productName: string;
      variantLabel: string;
      quantity: number;
      unitPrice: number;
    }>
  >([]);

  // Transaksi terpilih untuk detail/aksi
  const [selectedSaleId, setSelectedSaleId] = useState('');
  const activeSale =
    sales.find((s) => s.id === selectedSaleId) ||
    sales.find((s) => s.paymentStatus === 'paid' && s.pickupStatus === 'pending') ||
    sales[0] ||
    null;

  // Pembatalan & Retur
  const [cancelReason, setCancelReason] = useState('');
  const [returnQtyInputs, setReturnQtyInputs] = useState<Record<string, string>>({});
  const [returnResellable, setReturnResellable] = useState(true);
  const [returnReason, setReturnReason] = useState('');

  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  function handleAddDraftItem() {
    if (!pickProduct) return;
    const variant =
      pickProduct.variants.find((v) => v.id === pickVariantId) || pickProduct.variants[0];
    if (!variant) return;
    const qty = Math.max(1, Number(pickQty) || 1);

    setDraftItems((prev) => {
      const existing = prev.find(
        (i) => i.productId === pickProduct.id && i.variantId === variant.id,
      );
      if (existing) {
        return prev.map((i) =>
          i.productId === pickProduct.id && i.variantId === variant.id
            ? { ...i, quantity: i.quantity + qty }
            : i,
        );
      }
      return [
        ...prev,
        {
          productId: pickProduct.id,
          variantId: variant.id,
          productName: pickProduct.name,
          variantLabel: variant.label,
          quantity: qty,
          unitPrice: variant.price,
        },
      ];
    });
    setPickQty('1');
  }

  async function handleSaveNewSale(mode: 'unpaid' | 'paid_pending' | 'paid_and_picked') {
    if (busy) return;
    setNotice(null);
    setBusy(true);
    try {
      const created = await createSale({
        source,
        paymentMethod,
        buyerName,
        mode,
        actionId: makeActionId('act-sale'),
        items: draftItems,
      });
      setSelectedSaleId(created.id);
      setDraftItems([]);
      setBuyerName('');
      setNotice({
        type: 'success',
        text: `Transaksi ${created.orderNumber} tersimpan (${getSaleStatusLabel(created)}).`,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menyimpan transaksi penjualan.',
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmPaid(payAndPickupNow: boolean) {
    if (!activeSale || busy) return;
    setNotice(null);
    setBusy(true);
    try {
      await confirmSalePayment({
        saleId: activeSale.id,
        actionId: makeActionId('act-pay'),
        payAndPickupNow,
      });
      setNotice({
        type: 'success',
        text: payAndPickupNow
          ? `${activeSale.orderNumber} ditandai lunas dan sudah diambil.`
          : `${activeSale.orderNumber} dikonfirmasi lunas (menunggu pengambilan).`,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal mengonfirmasi pembayaran.',
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleMarkPickedUp() {
    if (!activeSale || busy) return;
    setNotice(null);
    setBusy(true);
    try {
      await confirmSalePickup({
        saleId: activeSale.id,
        actionId: makeActionId('act-pick'),
      });
      setNotice({
        type: 'success',
        text: `${activeSale.orderNumber} ditandai sudah diambil. Stok fisik dan menunggu pengambilan berkurang.`,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menandai barang diambil.',
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleCancelActiveSale() {
    if (!activeSale || busy) return;
    setNotice(null);
    setBusy(true);
    try {
      await cancelSale({
        saleId: activeSale.id,
        reason: cancelReason,
        actionId: makeActionId('act-can'),
      });
      setCancelReason('');
      setNotice({
        type: 'success',
        text: `${activeSale.orderNumber} berhasil dibatalkan.`,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal membatalkan transaksi.',
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmitReturn() {
    if (!activeSale || busy) return;
    setNotice(null);
    setBusy(true);
    const qtyMap: Record<string, number> = {};
    for (const item of activeSale.items) {
      const key = `${item.productId}__${item.variantId}`;
      const raw = returnQtyInputs[key];
      if (raw && Number(raw) > 0) qtyMap[key] = Number(raw);
    }

    try {
      const rev = await recordSaleReturn({
        saleId: activeSale.id,
        returnQtyByKey: qtyMap,
        resellable: returnResellable,
        reason: returnReason,
        actionId: makeActionId('act-ret'),
      });
      setReturnQtyInputs({});
      setReturnReason('');
      setNotice({
        type: 'success',
        text: `Retur ${rev.id} tersimpan (Refund ${formatRupiah(rev.refundAmount)}). ${
          rev.resellable
            ? 'Stok layak jual pulih.'
            : 'Dicatat sebagai barang rusak (terpisah dari stok layak jual).'
        }`,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal mencatat retur.',
      });
    } finally {
      setBusy(false);
    }
  }

  const draftTotal = draftItems.reduce((s, i) => s + i.quantity * i.unitPrice, 0);

  return (
    <div className="admin-v8-page">
      <h1 className="admin-v8-title">Penjualan</h1>

      {notice && (
        <div
          className={`alert ${notice.type === 'success' ? 'alert-success' : 'alert-error'}`}
          data-testid="sales-notice"
        >
          {notice.text}
        </div>
      )}

      {activeSale && (
        <section className="admin-v8-card" style={{ display: 'grid', gap: 14 }}>
          {sales.length > 1 && (
            <div className="field" style={{ marginBottom: 0 }}>
              <label htmlFor="select-sale">Pilih Transaksi</label>
              <select
                id="select-sale"
                value={activeSale.id}
                onChange={(e) => {
                  setSelectedSaleId(e.target.value);
                  setReturnQtyInputs({});
                  setCancelReason('');
                  setReturnReason('');
                }}
              >
                {sales.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.orderNumber} / {METHOD_LABEL[s.paymentMethod]} · {formatRupiah(s.totalAmount)} ({getSaleStatusLabel(s)})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="po-header-banner">
            <div className="admin-kicker" style={{ color: '#9cd7c2' }}>
              {activeSale.orderNumber} / {METHOD_LABEL[activeSale.paymentMethod]}
            </div>
            <div className="po-progress-title" data-testid="active-sale-amount">
              {formatRupiah(activeSale.totalAmount)}
            </div>
            <div className="po-progress-sub" data-testid="active-sale-status">
              {getSaleStatusLabel(activeSale)}
            </div>
            {activeSale.paymentStatus === 'paid' && (
              <div style={{ fontSize: '0.8rem', opacity: 0.9 }}>
                HPP tersimpan: {formatRupiah(Math.round(activeSale.totalCogs))} · Laba kotor:{' '}
                {formatRupiah(Math.round(activeSale.grossProfit))}
              </div>
            )}
          </div>

          <div className="admin-subcard">
            <strong style={{ color: 'var(--navy)' }}>Rincian pesanan</strong>
            {activeSale.items.map((item) => {
              const inv = inventory.find(
                (i) => i.productId === item.productId && i.variantId === item.variantId,
              );
              return (
                <div
                  key={`${item.productId}-${item.variantId}`}
                  style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: '0.9rem' }}
                >
                  <div>
                    <strong>
                      {item.productName} · {item.variantLabel}
                    </strong>
                    <div className="muted" style={{ fontSize: '0.8rem' }}>
                      {item.quantity} × {formatRupiah(item.unitPrice)}
                      {(item.returnedQty || 0) > 0 ? ` · Diretur: ${item.returnedQty}` : ''}
                      {inv ? ` · Sisa tersedia: ${inv.availableStock}` : ''}
                    </div>
                  </div>
                  <strong>{formatRupiah(item.lineTotal)}</strong>
                </div>
              );
            })}
          </div>

          <div className="admin-form-grid">
            <div className="admin-subcard">
              <div className="muted" style={{ fontSize: '0.78rem' }}>Pembayaran</div>
              <strong style={{ color: 'var(--navy)' }}>
                {activeSale.paymentStatus === 'paid'
                  ? 'Lunas (dikonfirmasi guru)'
                  : activeSale.paymentStatus === 'refunded'
                    ? 'Refund'
                    : activeSale.paymentStatus === 'cancelled_unpaid'
                      ? 'Batal'
                      : 'Belum lunas'}
              </strong>
            </div>
            <div className="admin-subcard">
              <div className="muted" style={{ fontSize: '0.78rem' }}>Pengambilan</div>
              <strong style={{ color: 'var(--navy)' }}>
                {activeSale.pickupStatus === 'picked_up'
                  ? 'Sudah diambil'
                  : activeSale.pickupStatus === 'cancelled'
                    ? 'Dibatalkan'
                    : 'Tertunda (lokasi sekolah)'}
              </strong>
            </div>
          </div>

          {activeSale.paymentStatus === 'unpaid' && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={busy}
                onClick={() => handleConfirmPaid(false)}
              >
                Konfirmasi Lunas (Ambil Nanti)
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={busy}
                onClick={() => handleConfirmPaid(true)}
              >
                Lunas &amp; Ambil Sekaligus
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                disabled={busy}
                onClick={handleCancelActiveSale}
              >
                Batalkan Pesanan
              </button>
            </div>
          )}

          {activeSale.paymentStatus === 'paid' && activeSale.pickupStatus === 'pending' && (
            <>
              <button
                type="button"
                className="admin-v8-cta"
                style={{ border: 'none', cursor: 'pointer' }}
                data-testid="mark-picked-up-btn"
                disabled={busy}
                onClick={handleMarkPickedUp}
              >
                <span>Tandai sudah diambil</span>
                <span aria-hidden="true">→</span>
              </button>

              <div className="admin-subcard">
                <strong style={{ fontSize: '0.9rem', color: 'var(--danger)' }}>
                  Batalkan Transaksi Lunas &amp; Refund
                </strong>
                <input
                  type="text"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Alasan pembatalan (wajib)"
                  className="admin-inline-input"
                />
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  data-testid="cancel-paid-btn"
                  disabled={busy}
                  onClick={handleCancelActiveSale}
                >
                  Batalkan &amp; Kembalikan Dana
                </button>
              </div>
            </>
          )}

          {activeSale.paymentStatus === 'paid' && activeSale.pickupStatus === 'picked_up' && (
            <div className="admin-subcard">
              <strong style={{ fontSize: '0.92rem', color: 'var(--navy)' }}>
                Retur Setelah Pengambilan
              </strong>
              {activeSale.items.map((item) => {
                const key = `${item.productId}__${item.variantId}`;
                const returnable = item.quantity - (item.returnedQty || 0);
                return (
                  <div key={key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: '0.85rem' }}>
                      {item.productName} · {item.variantLabel} (maks. {returnable})
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={returnable}
                      disabled={returnable <= 0}
                      data-testid={`return-qty-${item.variantId}`}
                      value={returnQtyInputs[key] || ''}
                      onChange={(e) =>
                        setReturnQtyInputs((prev) => ({ ...prev, [key]: e.target.value }))
                      }
                      placeholder="0"
                      className="admin-guide-cell-input"
                    />
                  </div>
                );
              })}
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.85rem' }}>
                <input
                  type="checkbox"
                  checked={returnResellable}
                  onChange={(e) => setReturnResellable(e.target.checked)}
                />
                Barang layak jual (kembalikan ke stok tersedia; jika tidak, pisahkan sebagai rusak)
              </label>
              <input
                type="text"
                data-testid="return-reason-input"
                value={returnReason}
                onChange={(e) => setReturnReason(e.target.value)}
                placeholder="Alasan retur (wajib)"
                className="admin-inline-input"
              />
              <button
                type="button"
                className="btn btn-danger btn-sm"
                data-testid="submit-return-btn"
                disabled={busy}
                onClick={handleSubmitReturn}
              >
                Simpan Retur
              </button>
            </div>
          )}
        </section>
      )}

      <section className="admin-v8-card" style={{ display: 'grid', gap: 10 }}>
        <h2 style={{ margin: 0, fontSize: '1.1rem', color: 'var(--navy)' }}>
          Catat Penjualan Baru (WA / Sekolah)
        </h2>

        <div className="admin-form-grid">
          <div className="field">
            <label htmlFor="sale-source">Sumber pesanan</label>
            <select
              id="sale-source"
              value={source}
              onChange={(e) => setSource(e.target.value as SaleSource)}
            >
              <option value="whatsapp">Pesanan WhatsApp</option>
              <option value="store">Langsung di sekolah</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="sale-method">Metode bayar</label>
            <select
              id="sale-method"
              data-testid="sale-method-select"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
            >
              {settings.cashEnabled && <option value="cash">Tunai</option>}
              {settings.transferEnabled && <option value="transfer">Transfer Bank</option>}
              {settings.qrisEnabled && <option value="qris">QRIS</option>}
              {activePaymentMethods.length === 0 && (
                <option value="transfer" disabled>
                  Belum ada metode bayar aktif
                </option>
              )}
            </select>
          </div>
          <div className="field">
            <label htmlFor="sale-buyer">Nama wali / catatan (opsional)</label>
            <input
              id="sale-buyer"
              value={buyerName}
              onChange={(e) => setBuyerName(e.target.value)}
              placeholder="Contoh: Wali Aisyah 3A"
            />
          </div>
        </div>

        {!settings.qrisEnabled && (
          <div className="muted" style={{ fontSize: '0.8rem' }}>
            QRIS dinonaktifkan sampai diaktifkan guru di menu <strong>Atur (Pengaturan)</strong>.
          </div>
        )}

        <div className="admin-subcard">
          <div className="admin-form-grid">
            <div className="field" style={{ marginBottom: 0 }}>
              <label htmlFor="sale-prod">Produk</label>
              <select
                id="sale-prod"
                data-testid="sale-product-select"
                value={pickProductId}
                onChange={(e) => {
                  const p = products.find((x) => x.id === e.target.value);
                  setPickProductId(e.target.value);
                  setPickVariantId(p?.variants[0]?.id || '');
                }}
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field" style={{ marginBottom: 0 }}>
              <label htmlFor="sale-var">Varian</label>
              <select
                id="sale-var"
                data-testid="sale-variant-select"
                value={pickVariantId}
                onChange={(e) => setPickVariantId(e.target.value)}
              >
                {(pickProduct?.variants || []).map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label} (Tersedia: {v.availableStock})
                  </option>
                ))}
              </select>
            </div>
            <div className="field" style={{ marginBottom: 0 }}>
              <label htmlFor="sale-qty">Jumlah</label>
              <input
                id="sale-qty"
                type="number"
                min={1}
                data-testid="sale-qty-input"
                value={pickQty}
                onChange={(e) => setPickQty(e.target.value)}
              />
            </div>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            data-testid="sale-add-item-btn"
            onClick={handleAddDraftItem}
          >
            + Tambah Item ke Transaksi
          </button>

          {draftItems.length > 0 && (
            <div style={{ display: 'grid', gap: 6, marginTop: 6 }}>
              {draftItems.map((d) => (
                <div
                  key={`${d.productId}-${d.variantId}`}
                  style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.86rem' }}
                >
                  <span>
                    {d.productName} · {d.variantLabel} ({d.quantity} × {formatRupiah(d.unitPrice)})
                  </span>
                  <button
                    type="button"
                    className="cart-remove-btn"
                    onClick={() =>
                      setDraftItems((prev) =>
                        prev.filter(
                          (x) => !(x.productId === d.productId && x.variantId === d.variantId),
                        ),
                      )
                    }
                  >
                    Hapus
                  </button>
                </div>
              ))}
              <strong>Total: {formatRupiah(draftTotal)}</strong>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={busy || draftItems.length === 0}
            onClick={() => handleSaveNewSale('unpaid')}
          >
            Simpan Belum Lunas
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            data-testid="create-sale-paid-btn"
            disabled={busy || draftItems.length === 0}
            onClick={() => handleSaveNewSale('paid_pending')}
          >
            Lunas (Ambil Nanti)
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            data-testid="create-sale-instant-btn"
            disabled={busy || draftItems.length === 0}
            onClick={() => handleSaveNewSale('paid_and_picked')}
          >
            Bayar &amp; Ambil Sekaligus
          </button>
        </div>
      </section>

      {reversals.length > 0 && (
        <section className="admin-v8-card">
          <h2 style={{ marginTop: 0, fontSize: '1.05rem', color: 'var(--navy)' }}>
            Riwayat Pembalikan / Retur ({reversals.length})
          </h2>
          <div style={{ display: 'grid', gap: 8 }}>
            {reversals.map((rev) => (
              <div key={rev.id} className="admin-subcard" data-testid="reversal-row">
                <strong>
                  {rev.id} · {rev.orderNumber} ({rev.type === 'cancel_paid_unpicked' ? 'Batal Lunas' : 'Retur'})
                </strong>
                <div className="muted" style={{ fontSize: '0.82rem' }}>
                  Refund {formatRupiah(rev.refundAmount)} · HPP dibalik{' '}
                  {formatRupiah(Math.round(rev.cogsReversed))} ·{' '}
                  {rev.resellable ? 'Layak jual' : 'Rusak'} — {rev.reason}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
