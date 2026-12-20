export type MediaSlot = 'products' | 'categories' | 'banners' | 'logo' | 'qris';

export const ALLOWED_MEDIA_SLOTS: readonly MediaSlot[] = [
  'products',
  'categories',
  'banners',
  'logo',
  'qris',
] as const;

export const SLOT_FOLDER_MAP: Record<MediaSlot, string> = {
  products: 'toko-sd-ist/produk',
  categories: 'toko-sd-ist/kategori',
  banners: 'toko-sd-ist/banner',
  logo: 'toko-sd-ist/logo',
  qris: 'toko-sd-ist/qris',
};

export const CLOUDINARY_FOLDER_PREFIX = 'toko-sd-ist/';
export const DEFAULT_UPLOAD_PRESET = 'toko_sd_ist_images';
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB (sesuai PRD 7.1)
export const ALLOWED_IMAGE_FORMATS = ['jpg', 'jpeg', 'png', 'webp'] as const;

export interface ServerCloudinaryConfig {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
  uploadPreset: string;
}

export interface MediaServerConfig {
  port: number;
  corsOrigins: string[];
  cloudinary: ServerCloudinaryConfig;
  allowedTeacherUids: string[];
}

export function isValidMediaSlot(value: unknown): value is MediaSlot {
  return typeof value === 'string' && (ALLOWED_MEDIA_SLOTS as readonly string[]).includes(value);
}

export function loadServerConfig(env: NodeJS.ProcessEnv = process.env): MediaServerConfig {
  const port = Number(env.PORT || 8787);
  const corsOrigins = (env.CORS_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  const allowedTeacherUids = (env.ALLOWED_TEACHER_UIDS || '')
    .split(',')
    .map((uid) => uid.trim())
    .filter(Boolean);

  return {
    port: Number.isFinite(port) ? port : 8787,
    corsOrigins,
    cloudinary: {
      cloudName: (env.CLOUDINARY_CLOUD_NAME || '').trim(),
      apiKey: (env.CLOUDINARY_API_KEY || '').trim(),
      apiSecret: (env.CLOUDINARY_API_SECRET || '').trim(),
      uploadPreset: (env.CLOUDINARY_UPLOAD_PRESET || DEFAULT_UPLOAD_PRESET).trim(),
    },
    allowedTeacherUids,
  };
}

export function isCloudinaryServerConfigured(config: ServerCloudinaryConfig): boolean {
  return Boolean(config.cloudName && config.apiKey && config.apiSecret && config.uploadPreset);
}
