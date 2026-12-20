import { createHash } from 'node:crypto';
import {
  ALLOWED_IMAGE_FORMATS,
  CLOUDINARY_FOLDER_PREFIX,
  MAX_UPLOAD_BYTES,
  SLOT_FOLDER_MAP,
  type MediaSlot,
  type ServerCloudinaryConfig,
} from './config.ts';

export interface SignedUploadPayload {
  cloudName: string;
  apiKey: string;
  uploadPreset: string;
  folder: string;
  timestamp: number;
  signature: string;
  maxFileSizeBytes: number;
  allowedFormats: readonly string[];
}

export function generateCloudinarySignature(
  params: Record<string, string | number | boolean | undefined>,
  apiSecret: string,
): string {
  const excludedKeys = new Set(['file', 'cloud_name', 'resource_type', 'api_key', 'signature']);

  const serialized = Object.entries(params)
    .filter(([key, value]) => !excludedKeys.has(key) && value !== undefined && value !== '')
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${String(value)}`)
    .join('&');

  return createHash('sha1').update(`${serialized}${apiSecret}`).digest('hex');
}

export function buildSignedUploadPayload(options: {
  slot: MediaSlot;
  config: ServerCloudinaryConfig;
  timestamp?: number;
}): SignedUploadPayload {
  const timestamp = options.timestamp ?? Math.floor(Date.now() / 1000);
  const folder = SLOT_FOLDER_MAP[options.slot];

  // Hanya parameter yang dikendalikan server yang ditandatangani.
  // Preset signed "toko_sd_ist_images" di Cloudinary juga membatasi format & folder.
  const paramsToSign = {
    folder,
    timestamp,
    upload_preset: options.config.uploadPreset,
  };

  const signature = generateCloudinarySignature(paramsToSign, options.config.apiSecret);

  return {
    cloudName: options.config.cloudName,
    apiKey: options.config.apiKey,
    uploadPreset: options.config.uploadPreset,
    folder,
    timestamp,
    signature,
    maxFileSizeBytes: MAX_UPLOAD_BYTES,
    allowedFormats: ALLOWED_IMAGE_FORMATS,
  };
}

export interface DestroyAssetResult {
  result: string;
  publicId: string;
}

export async function destroyCloudinaryAsset(options: {
  publicId: string;
  resourceType?: 'image' | 'raw' | 'video';
  config: ServerCloudinaryConfig;
  fetchImpl?: typeof fetch;
}): Promise<DestroyAssetResult> {
  const publicId = options.publicId.trim();
  if (!publicId || !publicId.startsWith(CLOUDINARY_FOLDER_PREFIX)) {
    throw new Error('PUBLIC_ID_OUT_OF_SCOPE');
  }

  const resourceType = options.resourceType || 'image';
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = generateCloudinarySignature(
    {
      invalidate: 'true',
      public_id: publicId,
      timestamp,
    },
    options.config.apiSecret,
  );

  const form = new URLSearchParams();
  form.set('public_id', publicId);
  form.set('timestamp', String(timestamp));
  form.set('invalidate', 'true');
  form.set('api_key', options.config.apiKey);
  form.set('signature', signature);

  const fetchFn = options.fetchImpl ?? fetch;
  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(
    options.config.cloudName,
  )}/${encodeURIComponent(resourceType)}/destroy`;

  const response = await fetchFn(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: form.toString(),
  });

  if (!response.ok) {
    throw new Error(`CLOUDINARY_DESTROY_FAILED_${response.status}`);
  }

  const data = (await response.json()) as { result?: string };
  return {
    result: data.result || 'unknown',
    publicId,
  };
}
