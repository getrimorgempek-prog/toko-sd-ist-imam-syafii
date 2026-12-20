export type MediaSlot = 'products' | 'categories' | 'banners' | 'logo' | 'qris';

export interface CloudinaryMediaRef {
  url: string;
  public_id: string;
  resource_type: 'image' | 'raw' | 'video';
  version: number;
  width: number;
  height: number;
  bytes?: number;
  format?: string;
  alt: string;
  isPrimary?: boolean;
  order?: number;
  uploadedAt?: string;
}

export interface MediaReferenceUsage {
  targetType: MediaSlot;
  targetId: string;
  targetLabel: string;
}

export interface MediaAssetDoc {
  id: string;
  url: string;
  public_id: string;
  resource_type: 'image' | 'raw' | 'video';
  version: number;
  width: number;
  height: number;
  bytes: number;
  format: string;
  alt: string;
  slot: MediaSlot;
  references: MediaReferenceUsage[];
  createdAt: string;
  updatedAt: string;
}

export interface SignedUploadResponse {
  cloudName: string;
  apiKey: string;
  uploadPreset: string;
  folder: string;
  timestamp: number;
  signature: string;
  maxFileSizeBytes: number;
  allowedFormats: string[];
  signedByTeacherUid?: string;
}

export type UploadPhase = 'idle' | 'signing' | 'uploading' | 'saving' | 'done' | 'error';

export interface UploadProgressState {
  phase: UploadPhase;
  percent: number;
  message: string;
  error?: string;
  failedStep?: 'validation' | 'sign' | 'upload' | 'firestore';
}
