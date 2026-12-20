import { useEffect, useState } from 'react';
import { SizeGuidePanel } from './SizeGuidePanel';
import { useStore } from '../contexts/StoreContext';
import type { Product, SizeGuideDraft, SizeGuideTemplate } from '../types/store';
import {
  createEmptySizeGuideDraft,
  SIZE_GUIDE_TEMPLATES,
  validateSizeGuideForPublish,
} from '../utils/sizeGuide';

export interface AdminSizeGuideEditorProps {
  product: Product;
}

export function AdminSizeGuideEditor({ product }: AdminSizeGuideEditorProps) {
  const { sizeGuideDrafts, saveSizeGuideDraft, publishSizeGuide, unpublishSizeGuide } =
    useStore();

  const existingDraft = sizeGuideDrafts[product.id];
  const [draft, setDraft] = useState<SizeGuideDraft>(() => {
    if (existingDraft) {
      return {
        ...existingDraft,
        rows: product.variants
          .filter((v) => v.active !== false)
          .map((variant) => {
            const match = existingDraft.rows.find((r) => r.variantId === variant.id);
            if (match) return { ...match, sizeLabel: variant.label, values: { ...match.values } };
            return {
              variantId: variant.id,
              sizeLabel: variant.label,
              values: Object.fromEntries(existingDraft.columns.map((c) => [c.key, ''])),
            };
          }),
      };
    }
    return createEmptySizeGuideDraft(product, product.isSetSingleSize ? 'set' : 'baju');
  });

  const [showPreview, setShowPreview] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [newColumnLabel, setNewColumnLabel] = useState('');

  useEffect(() => {
    const saved = sizeGuideDrafts[product.id];
    const activeVars = product.variants.filter((v) => v.active !== false);
    if (saved) {
      setDraft({
        ...saved,
        rows: activeVars.map((variant) => {
          const match = saved.rows.find((r) => r.variantId === variant.id);
          if (match) return { ...match, sizeLabel: variant.label, values: { ...match.values } };
          return {
            variantId: variant.id,
            sizeLabel: variant.label,
            values: Object.fromEntries(saved.columns.map((c) => [c.key, ''])),
          };
        }),
      });
    } else {
      setDraft(createEmptySizeGuideDraft(product, product.isSetSingleSize ? 'set' : 'baju'));
    }
    setNotice(null);
    setShowPreview(false);
  }, [product.id]);

  const activeVariants = product.variants.filter((v) => v.active !== false);
  const validation = validateSizeGuideForPublish(draft, activeVariants);
  const isCurrentlyPublished = Boolean(product.sizeGuide?.published);

  function handleApplyTemplate(template: SizeGuideTemplate) {
    setDraft(createEmptySizeGuideDraft(product, template));
    setNotice({
      type: 'success',
      text: `Templat "${SIZE_GUIDE_TEMPLATES[template].label}" diterapkan (draf kosong, silakan isi ukuran nyata dari penjahit).`,
    });
  }

  function handleCellChange(variantId: string, colKey: string, value: string) {
    setDraft((prev) => ({
      ...prev,
      rows: prev.rows.map((row) =>
        row.variantId === variantId
          ? { ...row, values: { ...row.values, [colKey]: value } }
          : row,
      ),
    }));
  }

  function handleAddColumn() {
    const label = newColumnLabel.trim();
    if (!label) return;
    const key = `col_${Date.now().toString(36)}`;
    setDraft((prev) => ({
      ...prev,
      columns: [...prev.columns, { key, label }],
      rows: prev.rows.map((r) => ({ ...r, values: { ...r.values, [key]: '' } })),
    }));
    setNewColumnLabel('');
  }

  function handleRemoveColumn(colKey: string) {
    if (draft.columns.length <= 1) return;
    setDraft((prev) => ({
      ...prev,
      columns: prev.columns.filter((c) => c.key !== colKey),
    }));
  }

  async function handleSaveDraft() {
    try {
      await saveSizeGuideDraft(product.id, { ...draft, published: isCurrentlyPublished });
      setNotice({
        type: 'success',
        text: 'Draf panduan ukuran tersimpan privat di sizeGuideDrafts (tidak tampil ke pengunjung sebelum diterbitkan).',
      });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menyimpan draf panduan.',
      });
    }
  }

  async function handlePublish() {
    try {
      await publishSizeGuide(product.id, draft);
      setDraft((prev) => ({ ...prev, published: true }));
      setNotice({
        type: 'success',
        text: 'Panduan ukuran diterbitkan! Tombol "Panduan ukuran" kini tampil pada halaman detail produk.',
      });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menerbitkan panduan.',
      });
    }
  }

  async function handleUnpublish() {
    try {
      await unpublishSizeGuide(product.id);
      setDraft((prev) => ({ ...prev, published: false }));
      setNotice({
        type: 'success',
        text: 'Panduan ukuran disembunyikan dari halaman publik. Draf privat tetap tersimpan.',
      });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menyembunyikan panduan.',
      });
    }
  }

  return (
    <div className="admin-v8-card" style={{ display: 'grid', gap: 14 }}>
      <div className="admin-v8-card-head" style={{ marginBottom: 0 }}>
        <div>
          <div className="admin-kicker">EDIT PANDUAN</div>
          <h2 style={{ margin: '2px 0 0', color: 'var(--navy)' }}>
            {product.name} · Satuan cm
          </h2>
        </div>
        <span
          className={`status-chip ${isCurrentlyPublished ? 'chip-ok' : 'chip-warn'}`}
          data-testid="guide-publish-status"
        >
          {isCurrentlyPublished ? 'Terbit di Toko' : 'Draf Privat'}
        </span>
      </div>

      <div className="guide-status-banner">
        <strong>Tampilkan di toko:</strong>{' '}
        {validation.valid
          ? 'Semua varian aktif sudah terisi angka positif dalam cm dan siap diterbitkan.'
          : 'Lengkapi seluruh sel ukuran dengan angka positif (cm, koma desimal didukung) untuk mengaktifkan penerbitan.'}
      </div>

      <div className="admin-form-grid">
        <div className="field">
          <label htmlFor="guide-template">Templat kosong</label>
          <select
            id="guide-template"
            value={draft.template}
            onChange={(e) => handleApplyTemplate(e.target.value as SizeGuideTemplate)}
          >
            {Object.values(SIZE_GUIDE_TEMPLATES).map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {tpl.label}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="guide-title">Judul panduan</label>
          <input
            id="guide-title"
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            placeholder="Contoh: Atasan putra"
          />
        </div>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
        <input
          type="text"
          value={newColumnLabel}
          onChange={(e) => setNewColumnLabel(e.target.value)}
          placeholder="Nama kolom baru (mis. Bahu)"
          className="admin-inline-input"
        />
        <button type="button" className="btn btn-secondary btn-sm" onClick={handleAddColumn}>
          + Kolom
        </button>
      </div>

      <div className="admin-guide-table-wrap">
        <table className="admin-guide-table">
          <thead>
            <tr>
              <th>Varian</th>
              {draft.columns.map((col) => (
                <th key={col.key}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <span>{col.label}</span>
                    {draft.columns.length > 1 && (
                      <button
                        type="button"
                        className="admin-col-del"
                        onClick={() => handleRemoveColumn(col.key)}
                        aria-label={`Hapus kolom ${col.label}`}
                      >
                        ×
                      </button>
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {draft.rows.map((row) => (
              <tr key={row.variantId}>
                <td>
                  <strong>{row.sizeLabel}</strong>
                </td>
                {draft.columns.map((col) => (
                  <td key={col.key}>
                    <input
                      type="text"
                      inputMode="decimal"
                      data-testid={`guide-input-${row.variantId}-${col.key}`}
                      value={row.values[col.key] || ''}
                      placeholder="cm"
                      onChange={(e) => handleCellChange(row.variantId, col.key, e.target.value)}
                      className="admin-guide-cell-input"
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="field">
        <label htmlFor="guide-tolerance">Petunjuk dan toleransi</label>
        <textarea
          id="guide-tolerance"
          rows={2}
          value={draft.toleranceNote || ''}
          onChange={(e) => setDraft({ ...draft, toleranceNote: e.target.value })}
          placeholder="Masukkan petunjuk dari penjahit (mis. toleransi jahitan ±1 cm)…"
        />
      </div>

      {notice && (
        <div
          className={`alert ${notice.type === 'success' ? 'alert-success' : 'alert-error'}`}
          data-testid="guide-editor-notice"
        >
          {notice.text}
        </div>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          data-testid="guide-save-draft-btn"
          onClick={handleSaveDraft}
        >
          Simpan draf
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          data-testid="guide-preview-btn"
          onClick={() => setShowPreview(true)}
        >
          Pratinjau
        </button>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          data-testid="guide-publish-btn"
          disabled={!validation.valid}
          onClick={handlePublish}
        >
          Terbitkan
        </button>
        {isCurrentlyPublished && (
          <button
            type="button"
            className="btn btn-danger btn-sm"
            data-testid="guide-unpublish-btn"
            onClick={handleUnpublish}
          >
            Sembunyikan
          </button>
        )}
      </div>

      {showPreview && (
        <SizeGuidePanel
          guide={{ ...draft, published: true }}
          selectedVariantId={activeVariants[0]?.id || ''}
          onClose={() => setShowPreview(false)}
        />
      )}
    </div>
  );
}
