import { useEffect, useId, useRef, useState } from 'react';
import { RefreshCw, Upload } from 'lucide-react';
import { isCloudinaryPublicConfigured } from '../config/env';
import { isDemoMode } from '../config/firebase';
import { useAuth } from '../contexts/AuthContext';
import {
  buildOptimizedCloudinaryUrl,
  executeSafeMediaReplacement,
  formatFileSize,
  validateImageFile,
} from '../services/cloudinaryService';
import type { CloudinaryMediaRef, MediaSlot, UploadProgressState } from '../types/media';

export interface MediaUploaderProps {
  slot: MediaSlot;
  label: string;
  currentMedia: CloudinaryMediaRef | null;
  defaultAlt: string;
  onSaveReference: (nextMedia: CloudinaryMediaRef) => Promise<void>;
  helperText?: string;
}

export function MediaUploader({
  slot,
  label,
  currentMedia,
  defaultAlt,
  onSaveReference,
  helperText,
}: MediaUploaderProps) {
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { getIdToken } = useAuth();

  const [altText, setAltText] = useState(currentMedia?.alt || defaultAlt);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [pendingUploadedMedia, setPendingUploadedMedia] = useState<CloudinaryMediaRef | null>(null);
  const [progress, setProgress] = useState<UploadProgressState>({
    phase: 'idle',
    percent: 0,
    message: '',
  });

  useEffect(() => {
    setAltText(currentMedia?.alt || defaultAlt);
  }, [currentMedia?.alt, defaultAlt]);

  useEffect(() => {
    return () => {
      if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    };
  }, [localPreviewUrl]);

  const isBusy =
    progress.phase === 'signing' ||
    progress.phase === 'uploading' ||
    progress.phase === 'saving';

  const cloudinaryReady = isCloudinaryPublicConfigured() && !isDemoMode;

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    const validationError = validateImageFile(file);
    if (validationError) {
      setSelectedFile(null);
      setProgress({
        phase: 'error',
        percent: 0,
        message: 'Berkas ditolak sebelum diunggah.',
        error: validationError,
        failedStep: 'validation',
      });
      return;
    }

    if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    setLocalPreviewUrl(URL.createObjectURL(file));
    setSelectedFile(file);
    setPendingUploadedMedia(null);
    setProgress({
      phase: 'idle',
      percent: 0,
      message: `Siap diunggah: ${file.name} (${formatFileSize(file.size)})`,
    });
  }

  async function handleStartUpload() {
    if (!selectedFile) return;

    // Jika sebelumnya unggah ke Cloudinary sudah berhasil tetapi simpan Firestore gagal,
    // cukup ulangi langkah penyimpanan referensi tanpa mengunggah ulang berkas.
    if (pendingUploadedMedia && progress.failedStep === 'firestore') {
      try {
        setProgress({
          phase: 'saving',
          percent: 95,
          message: 'Mencoba ulang penyimpanan referensi ke Firestore...',
        });
        await onSaveReference({
          ...pendingUploadedMedia,
          alt: altText.trim() || defaultAlt,
        });
        setPendingUploadedMedia(null);
        setSelectedFile(null);
        setProgress({
          phase: 'done',
          percent: 100,
          message: 'Referensi gambar berhasil disimpan ke Firestore.',
        });
      } catch (error) {
        setProgress({
          phase: 'error',
          percent: 90,
          message: 'Simpan Firestore masih gagal. Gambar lama tetap dipertahankan.',
          error: error instanceof Error ? error.message : 'Gagal menyimpan referensi.',
          failedStep: 'firestore',
        });
      }
      return;
    }

    const result = await executeSafeMediaReplacement({
      file: selectedFile,
      slot,
      alt: altText.trim() || defaultAlt,
      previousMedia: currentMedia,
      getIdToken,
      saveReference: onSaveReference,
      onProgress: setProgress,
    });

    if (result.ok) {
      setPendingUploadedMedia(null);
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } else if (result.failedStep === 'firestore' && result.uploadedMedia) {
      setPendingUploadedMedia(result.uploadedMedia);
    }
  }

  const displayedPreview =
    localPreviewUrl ||
    (currentMedia?.url
      ? buildOptimizedCloudinaryUrl(currentMedia.url, { width: 320, crop: 'limit' })
      : null);

  return (
    <div className="uploader-box">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <strong>{label}</strong>
        <span className={`status-chip ${cloudinaryReady ? 'chip-ok' : 'chip-warn'}`}>
          {cloudinaryReady ? 'Cloudinary Siap' : 'Belum Terhubung (Mode Demo)'}
        </span>
      </div>

      {helperText && <div className="muted">{helperText}</div>}

      <div className="uploader-preview-row">
        <div className="uploader-preview-frame">
          {displayedPreview ? (
            <img src={displayedPreview} alt={altText || label} />
          ) : (
            <span>Belum ada gambar</span>
          )}
        </div>

        <div style={{ flex: 1, minWidth: 220 }}>
          <div className="field">
            <label htmlFor={`${inputId}-alt`} className="muted">
              Teks alternatif (alt)
            </label>
            <input
              id={`${inputId}-alt`}
              type="text"
              value={altText}
              onChange={(e) => setAltText(e.target.value)}
              placeholder="Contoh: Seragam Putih Merah Putra ukuran M"
              disabled={isBusy}
            />
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            <input
              ref={fileInputRef}
              id={inputId}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              style={{ display: 'none' }}
              disabled={isBusy}
            />
            <label htmlFor={inputId} className="btn btn-secondary btn-sm">
              <Upload size={16} />
              {currentMedia ? 'Pilih Gambar Pengganti' : 'Pilih Gambar'}
            </label>

            {selectedFile && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleStartUpload}
                disabled={isBusy}
              >
                {progress.phase === 'error' ? (
                  <>
                    <RefreshCw size={16} /> Coba Lagi
                  </>
                ) : currentMedia ? (
                  'Unggah & Ganti Gambar'
                ) : (
                  'Unggah ke Cloudinary'
                )}
              </button>
            )}
          </div>

          <div className="muted" style={{ marginTop: 6, fontSize: '0.8rem' }}>
            Format: JPEG, PNG, atau WebP · Maksimal 5 MB · Preset: <code>toko_sd_ist_images</code>
          </div>

          {currentMedia && (
            <div className="muted" style={{ marginTop: 4, fontSize: '0.78rem' }}>
              Aktif: <code>{currentMedia.public_id}</code> ({currentMedia.width}×
              {currentMedia.height}px
              {currentMedia.bytes ? `, ${formatFileSize(currentMedia.bytes)}` : ''})
            </div>
          )}
        </div>
      </div>

      {(isBusy || progress.percent > 0) && (
        <div>
          <div className="progress-track" aria-label="Kemajuan unggah">
            <div className="progress-bar" style={{ width: `${progress.percent}%` }} />
          </div>
          <div className="muted" style={{ marginTop: 4 }}>
            {progress.message} ({progress.percent}%)
          </div>
        </div>
      )}

      {progress.phase === 'done' && (
        <div className="alert alert-success">{progress.message}</div>
      )}

      {progress.phase === 'error' && (
        <div className="alert alert-error">
          <strong>{progress.message}</strong>
          {progress.error ? <div>{progress.error}</div> : null}
        </div>
      )}
    </div>
  );
}
