import { appEnv, getMediaApiBaseUrl } from '../config/env';
import type {
  CloudinaryMediaRef,
  MediaSlot,
  SignedUploadResponse,
  UploadProgressState,
} from '../types/media';

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB (sesuai PRD 7.1)
export const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function validateImageFile(file: File): string | null {
  if (!ALLOWED_MIME_TYPES.includes(file.type as (typeof ALLOWED_MIME_TYPES)[number])) {
    return 'Format gambar harus JPEG, PNG, atau WebP.';
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return `Ukuran berkas (${formatFileSize(file.size)}) melebihi batas maksimal 5 MB.`;
  }
  if (file.size === 0) {
    return 'Berkas gambar kosong dan tidak dapat diunggah.';
  }
  return null;
}

export function buildOptimizedCloudinaryUrl(
  url: string,
  options: { width?: number; height?: number; crop?: 'fill' | 'fit' | 'limit' } = {},
): string {
  if (!url || !url.includes('res.cloudinary.com') || !url.includes('/upload/')) {
    return url;
  }
  const transforms = ['f_auto', 'q_auto'];
  if (options.width) transforms.push(`w_${options.width}`);
  if (options.height) transforms.push(`h_${options.height}`);
  if (options.crop) transforms.push(`c_${options.crop}`);

  return url.replace('/upload/', `/upload/${transforms.join(',')}/`);
}

export async function requestUploadSignature(options: {
  slot: MediaSlot;
  idToken: string;
  serverBaseUrl?: string;
  fetchImpl?: typeof fetch;
}): Promise<SignedUploadResponse> {
  const baseUrl = options.serverBaseUrl ?? getMediaApiBaseUrl();
  const fetchFn = options.fetchImpl ?? fetch;

  const response = await fetchFn(`${baseUrl}/api/cloudinary/sign`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${options.idToken}`,
    },
    body: JSON.stringify({ slot: options.slot }),
  });

  const payload = (await response.json().catch(() => ({}))) as Partial<SignedUploadResponse> & {
    error?: string;
  };

  if (!response.ok) {
    throw new Error(payload.error || `Gagal mendapatkan tanda tangan unggah (${response.status}).`);
  }

  if (!payload.signature || !payload.cloudName || !payload.apiKey || !payload.uploadPreset) {
    throw new Error('Respons tanda tangan dari server tidak lengkap.');
  }

  return payload as SignedUploadResponse;
}

export interface CloudinaryUploadTransport {
  upload(options: {
    file: File;
    signed: SignedUploadResponse;
    alt: string;
    onProgress?: (percent: number) => void;
  }): Promise<CloudinaryMediaRef>;
}

export const defaultXhrCloudinaryTransport: CloudinaryUploadTransport = {
  upload({ file, signed, alt, onProgress }) {
    return new Promise<CloudinaryMediaRef>((resolve, reject) => {
      const cloudName = signed.cloudName || appEnv.cloudinary.cloudName;
      const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`;

      const formData = new FormData();
      formData.append('file', file);
      formData.append('api_key', signed.apiKey || appEnv.cloudinary.apiKey);
      formData.append('timestamp', String(signed.timestamp));
      formData.append('signature', signed.signature);
      formData.append('upload_preset', signed.uploadPreset);
      formData.append('folder', signed.folder);

      const xhr = new XMLHttpRequest();
      xhr.open('POST', endpoint);

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && onProgress) {
          const pct = Math.min(100, Math.round((event.loaded / event.total) * 100));
          onProgress(pct);
        }
      };

      xhr.onerror = () => {
        reject(new Error('Koneksi ke Cloudinary terputus saat mengunggah gambar.'));
      };

      xhr.onload = () => {
        try {
          const data = JSON.parse(xhr.responseText || '{}') as {
            secure_url?: string;
            public_id?: string;
            resource_type?: 'image' | 'raw' | 'video';
            version?: number;
            width?: number;
            height?: number;
            bytes?: number;
            format?: string;
            error?: { message?: string };
          };

          if (xhr.status < 200 || xhr.status >= 300 || !data.secure_url || !data.public_id) {
            reject(
              new Error(
                data.error?.message || `Unggah ke Cloudinary gagal (HTTP ${xhr.status}).`,
              ),
            );
            return;
          }

          resolve({
            url: data.secure_url,
            public_id: data.public_id,
            resource_type: data.resource_type || 'image',
            version: data.version || 0,
            width: data.width || 0,
            height: data.height || 0,
            bytes: data.bytes ?? file.size,
            format: data.format || '',
            alt: alt.trim() || file.name,
            uploadedAt: new Date().toISOString(),
          });
        } catch {
          reject(new Error('Respons Cloudinary tidak dapat dibaca.'));
        }
      };

      xhr.send(formData);
    });
  },
};

export async function deleteAssetViaServer(options: {
  publicId: string;
  resourceType?: 'image' | 'raw' | 'video';
  idToken: string;
  serverBaseUrl?: string;
  fetchImpl?: typeof fetch;
}): Promise<void> {
  const baseUrl = options.serverBaseUrl ?? getMediaApiBaseUrl();
  const fetchFn = options.fetchImpl ?? fetch;

  const response = await fetchFn(`${baseUrl}/api/cloudinary/delete`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${options.idToken}`,
    },
    body: JSON.stringify({
      publicId: options.publicId,
      resourceType: options.resourceType || 'image',
    }),
  });

  const payload = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) {
    throw new Error(payload.error || `Gagal menghapus aset Cloudinary (${response.status}).`);
  }
}

export interface SafeReplaceMediaOptions {
  file: File;
  slot: MediaSlot;
  alt: string;
  previousMedia: CloudinaryMediaRef | null;
  getIdToken: () => Promise<string>;
  saveReference: (nextMedia: CloudinaryMediaRef) => Promise<void>;
  onProgress?: (state: UploadProgressState) => void;
  requestSignatureImpl?: typeof requestUploadSignature;
  transport?: CloudinaryUploadTransport;
  serverBaseUrl?: string;
}

export interface SafeReplaceMediaResult {
  ok: boolean;
  activeMedia: CloudinaryMediaRef | null;
  uploadedMedia?: CloudinaryMediaRef;
  error?: string;
  failedStep?: 'validation' | 'sign' | 'upload' | 'firestore';
}

/**
 * Alur penggantian gambar aman sesuai PRD 7.1:
 * 1. Validasi berkas (<= 5 MB, JPEG/PNG/WebP).
 * 2. Minta tanda tangan server (verifikasi Firebase ID token + UID guru).
 * 3. Unggah aset baru ke Cloudinary terlebih dahulu.
 * 4. Simpan referensi baru ke Firestore.
 * 5. Jika langkah mana pun gagal, pertahankan `previousMedia` dan JANGAN hapus gambar lama.
 */
export async function executeSafeMediaReplacement(
  options: SafeReplaceMediaOptions,
): Promise<SafeReplaceMediaResult> {
  const report = (state: UploadProgressState) => options.onProgress?.(state);

  const validationError = validateImageFile(options.file);
  if (validationError) {
    report({
      phase: 'error',
      percent: 0,
      message: 'Validasi berkas gagal.',
      error: validationError,
      failedStep: 'validation',
    });
    return {
      ok: false,
      activeMedia: options.previousMedia,
      error: validationError,
      failedStep: 'validation',
    };
  }

  let signed: SignedUploadResponse;
  try {
    report({
      phase: 'signing',
      percent: 10,
      message: 'Memverifikasi akun guru dan menandatangani unggahan...',
    });
    const idToken = await options.getIdToken();
    const signFn = options.requestSignatureImpl ?? requestUploadSignature;
    signed = await signFn({
      slot: options.slot,
      idToken,
      serverBaseUrl: options.serverBaseUrl,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Gagal meminta tanda tangan server.';
    report({
      phase: 'error',
      percent: 0,
      message: 'Gagal otorisasi unggah. Gambar lama tetap dipertahankan.',
      error: message,
      failedStep: 'sign',
    });
    return {
      ok: false,
      activeMedia: options.previousMedia,
      error: message,
      failedStep: 'sign',
    };
  }

  let uploadedMedia: CloudinaryMediaRef;
  try {
    report({
      phase: 'uploading',
      percent: 15,
      message: 'Mengunggah gambar ke Cloudinary...',
    });
    const transport = options.transport ?? defaultXhrCloudinaryTransport;
    uploadedMedia = await transport.upload({
      file: options.file,
      signed,
      alt: options.alt,
      onProgress: (uploadPct) => {
        const mapped = 15 + Math.round(uploadPct * 0.75);
        report({
          phase: 'uploading',
          percent: mapped,
          message: `Mengunggah ke Cloudinary (${uploadPct}%)...`,
        });
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Gagal mengunggah ke Cloudinary.';
    report({
      phase: 'error',
      percent: 0,
      message: 'Unggah ke Cloudinary gagal. Gambar lama tetap dipertahankan.',
      error: message,
      failedStep: 'upload',
    });
    return {
      ok: false,
      activeMedia: options.previousMedia,
      error: message,
      failedStep: 'upload',
    };
  }

  try {
    report({
      phase: 'saving',
      percent: 95,
      message: 'Menyimpan referensi gambar ke Firestore...',
    });
    await options.saveReference(uploadedMedia);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Gagal menyimpan referensi ke Firestore.';
    report({
      phase: 'error',
      percent: 90,
      message: 'Penyimpanan ke Firestore gagal. Gambar lama tetap dipertahankan.',
      error: message,
      failedStep: 'firestore',
    });
    return {
      ok: false,
      activeMedia: options.previousMedia,
      uploadedMedia,
      error: message,
      failedStep: 'firestore',
    };
  }

  report({
    phase: 'done',
    percent: 100,
    message: 'Gambar berhasil diunggah dan referensi tersimpan.',
  });

  return {
    ok: true,
    activeMedia: uploadedMedia,
    uploadedMedia,
  };
}
