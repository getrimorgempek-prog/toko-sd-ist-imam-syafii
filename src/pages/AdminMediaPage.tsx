import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useStore } from '../contexts/StoreContext';
import {
  buildOptimizedCloudinaryUrl,
  deleteAssetViaServer,
  formatFileSize,
} from '../services/cloudinaryService';
import type { MediaAssetDoc } from '../types/media';

export function AdminMediaPage() {
  const { mediaAssets, removeMediaAssetRecord } = useStore();
  const { getIdToken } = useAuth();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  async function handlePermanentDelete(asset: MediaAssetDoc) {
    if (asset.references.length > 0) {
      setFeedback({
        type: 'error',
        text: `Aset "${asset.public_id}" masih digunakan pada ${asset.references.length} referensi. Lepaskan dulu sebelum menghapus permanen.`,
      });
      return;
    }

    const confirmed = window.confirm(
      `Hapus permanen aset "${asset.public_id}" dari Cloudinary dan Firestore? Tindakan ini tidak bisa dibatalkan.`,
    );
    if (!confirmed) return;

    setBusyId(asset.id);
    setFeedback(null);
    try {
      const idToken = await getIdToken();
      await deleteAssetViaServer({
        publicId: asset.public_id,
        resourceType: asset.resource_type,
        idToken,
      });
      await removeMediaAssetRecord(asset.id);
      setFeedback({
        type: 'success',
        text: `Aset "${asset.public_id}" berhasil dihapus permanen.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menghapus aset.',
      });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <h1 style={{ margin: 0 }}>Media Cloudinary</h1>
      <p className="muted" style={{ margin: 0 }}>
        Semua aset yang diunggah tercatat di sini. Aset yang masih digunakan oleh produk, kategori,
        banner, logo, atau QRIS dilindungi dari penghapusan permanen.
      </p>

      {feedback && (
        <div className={`alert ${feedback.type === 'success' ? 'alert-success' : 'alert-error'}`}>
          {feedback.text}
        </div>
      )}

      {mediaAssets.length === 0 ? (
        <div className="card">
          Belum ada aset Cloudinary yang tersimpan. Unggah foto melalui halaman{' '}
          <strong>Produk &amp; Foto</strong> atau <strong>Pengaturan &amp; Banner</strong>.
        </div>
      ) : (
        <div className="grid-auto">
          {mediaAssets.map((asset) => {
            const inUse = asset.references.length > 0;
            return (
              <div key={asset.id} className="product-card">
                <div className="product-thumb">
                  <img
                    src={buildOptimizedCloudinaryUrl(asset.url, { width: 400, crop: 'fill' })}
                    alt={asset.alt}
                  />
                </div>
                <div className="product-body">
                  <strong>{asset.alt}</strong>
                  <div className="muted" style={{ fontSize: '0.78rem', wordBreak: 'break-all' }}>
                    <code>{asset.public_id}</code>
                  </div>
                  <div className="muted" style={{ fontSize: '0.8rem' }}>
                    Slot: {asset.slot} · {formatFileSize(asset.bytes)} · {asset.width}×
                    {asset.height}px
                  </div>
                  <div style={{ fontSize: '0.82rem' }}>
                    Status:{' '}
                    <span className={`status-chip ${inUse ? 'chip-ok' : 'chip-warn'}`}>
                      {inUse ? `Dipakai (${asset.references.length})` : 'Tidak terpakai'}
                    </span>
                  </div>
                  {inUse && (
                    <ul style={{ margin: '4px 0', paddingLeft: 18, fontSize: '0.78rem' }}>
                      {asset.references.map((ref) => (
                        <li key={`${ref.targetType}-${ref.targetId}`}>
                          {ref.targetType}: {ref.targetLabel}
                        </li>
                      ))}
                    </ul>
                  )}
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    disabled={inUse || busyId === asset.id}
                    onClick={() => handlePermanentDelete(asset)}
                    title={
                      inUse
                        ? 'Lepaskan referensi terlebih dahulu sebelum menghapus permanen'
                        : 'Hapus permanen dari Cloudinary'
                    }
                  >
                    <Trash2 size={14} />{' '}
                    {busyId === asset.id ? 'Menghapus...' : 'Hapus Permanen'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
