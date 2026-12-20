import { readFileSync } from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createMediaServerApp } from '../server/app.ts';
import type { MediaServerConfig } from '../server/config.ts';
import {
  executeSafeMediaReplacement,
  MAX_IMAGE_BYTES,
  type CloudinaryUploadTransport,
} from '../src/services/cloudinaryService.ts';
import type { CloudinaryMediaRef, UploadProgressState } from '../src/types/media.ts';

const TEST_CONFIG: MediaServerConfig = {
  port: 8787,
  corsOrigins: ['http://localhost:5173'],
  cloudinary: {
    cloudName: 'demo-sd-ist-cloud',
    apiKey: 'demo_api_key_12345',
    apiSecret: 'server_secret_xyz',
    uploadPreset: 'toko_sd_ist_images',
  },
  allowedTeacherUids: ['teacher-uid-001'],
};

const app = createMediaServerApp({
  config: TEST_CONFIG,
  tokenVerifier: {
    async verifyIdToken(token: string) {
      if (token === 'valid-teacher-token') {
        return { uid: 'teacher-uid-001', email: 'guru@sdist.sch.id' };
      }
      throw new Error('Invalid token');
    },
  },
});

async function signViaTestServer({
  slot,
  idToken,
}: {
  slot: 'products' | 'categories' | 'banners' | 'logo' | 'qris';
  idToken: string;
}) {
  const res = await request(app)
    .post('/api/cloudinary/sign')
    .set('Authorization', `Bearer ${idToken}`)
    .send({ slot });

  if (res.status !== 200) {
    throw new Error(res.body.error || `HTTP ${res.status}`);
  }
  return res.body;
}

function loadSampleProductPhotoFile(): File {
  const samplePath = path.resolve(process.cwd(), 'Seragam-preview.png');
  const buffer = readFileSync(samplePath);
  return new File([buffer], 'Seragam-preview.png', { type: 'image/png' });
}

describe('Pengujian Satu Foto Produk (Unggah, Progress, Simpan Firestore & Ganti Aman)', () => {
  it('mengunggah satu foto produk (Seragam-preview.png), melaporkan kemajuan, dan menyimpan referensi ke Firestore', async () => {
    const sampleFile = loadSampleProductPhotoFile();
    const progressLog: UploadProgressState[] = [];
    let storedInFirestore: CloudinaryMediaRef | null = null;

    const transport: CloudinaryUploadTransport = {
      async upload({ file, signed, alt, onProgress }) {
        expect(signed.uploadPreset).toBe('toko_sd_ist_images');
        expect(signed.folder).toBe('toko-sd-ist/produk');
        onProgress?.(40);
        onProgress?.(100);
        return {
          url: `https://res.cloudinary.com/${signed.cloudName}/image/upload/v1734600000/${signed.folder}/seragam_putih_1.png`,
          public_id: `${signed.folder}/seragam_putih_1`,
          resource_type: 'image',
          version: 1734600000,
          width: 800,
          height: 800,
          bytes: file.size,
          format: 'png',
          alt,
        };
      },
    };

    const result = await executeSafeMediaReplacement({
      file: sampleFile,
      slot: 'products',
      alt: 'Seragam Putih Merah Putra',
      previousMedia: null,
      getIdToken: async () => 'valid-teacher-token',
      requestSignatureImpl: signViaTestServer,
      transport,
      saveReference: async (nextMedia) => {
        storedInFirestore = nextMedia;
      },
      onProgress: (state) => progressLog.push(state),
    });

    expect(result.ok).toBe(true);
    expect(storedInFirestore).not.toBeNull();
    expect(storedInFirestore!.public_id).toBe('toko-sd-ist/produk/seragam_putih_1');
    expect(storedInFirestore!.url).toContain('https://res.cloudinary.com/');
    expect(progressLog.map((p) => p.phase)).toContain('signing');
    expect(progressLog.map((p) => p.phase)).toContain('uploading');
    expect(progressLog.map((p) => p.phase)).toContain('saving');
    expect(progressLog.at(-1)?.phase).toBe('done');
    expect(progressLog.at(-1)?.percent).toBe(100);
  });

  it('mempertahankan gambar lama jika unggah ke Cloudinary gagal saat penggantian', async () => {
    const sampleFile = loadSampleProductPhotoFile();
    const oldPhoto: CloudinaryMediaRef = {
      url: 'https://res.cloudinary.com/demo-sd-ist-cloud/image/upload/v1700000000/toko-sd-ist/produk/foto_lama.jpg',
      public_id: 'toko-sd-ist/produk/foto_lama',
      resource_type: 'image',
      version: 1700000000,
      width: 600,
      height: 600,
      alt: 'Foto Lama Seragam',
    };

    let firestoreCurrent: CloudinaryMediaRef = oldPhoto;

    const failingTransport: CloudinaryUploadTransport = {
      async upload() {
        throw new Error('Simulasi koneksi Cloudinary terputus');
      },
    };

    const result = await executeSafeMediaReplacement({
      file: sampleFile,
      slot: 'products',
      alt: 'Foto Baru Seragam',
      previousMedia: oldPhoto,
      getIdToken: async () => 'valid-teacher-token',
      requestSignatureImpl: signViaTestServer,
      transport: failingTransport,
      saveReference: async (nextMedia) => {
        firestoreCurrent = nextMedia;
      },
    });

    expect(result.ok).toBe(false);
    expect(result.failedStep).toBe('upload');
    expect(result.activeMedia?.public_id).toBe('toko-sd-ist/produk/foto_lama');
    expect(firestoreCurrent.public_id).toBe('toko-sd-ist/produk/foto_lama');
  });

  it('mempertahankan gambar lama jika penyimpanan referensi ke Firestore gagal saat penggantian', async () => {
    const sampleFile = loadSampleProductPhotoFile();
    const oldPhoto: CloudinaryMediaRef = {
      url: 'https://res.cloudinary.com/demo-sd-ist-cloud/image/upload/v1700000000/toko-sd-ist/produk/foto_lama.jpg',
      public_id: 'toko-sd-ist/produk/foto_lama',
      resource_type: 'image',
      version: 1700000000,
      width: 600,
      height: 600,
      alt: 'Foto Lama Seragam',
    };

    let firestoreCurrent: CloudinaryMediaRef = oldPhoto;

    const transport: CloudinaryUploadTransport = {
      async upload({ file, signed, alt }) {
        return {
          url: `https://res.cloudinary.com/${signed.cloudName}/image/upload/v1734600001/${signed.folder}/foto_baru.png`,
          public_id: `${signed.folder}/foto_baru`,
          resource_type: 'image',
          version: 1734600001,
          width: 800,
          height: 800,
          bytes: file.size,
          format: 'png',
          alt,
        };
      },
    };

    const result = await executeSafeMediaReplacement({
      file: sampleFile,
      slot: 'products',
      alt: 'Foto Baru Seragam',
      previousMedia: oldPhoto,
      getIdToken: async () => 'valid-teacher-token',
      requestSignatureImpl: signViaTestServer,
      transport,
      saveReference: async () => {
        throw new Error('Simulasi Firestore permission/network error');
      },
    });

    expect(result.ok).toBe(false);
    expect(result.failedStep).toBe('firestore');
    expect(result.activeMedia?.public_id).toBe('toko-sd-ist/produk/foto_lama');
    expect(result.uploadedMedia?.public_id).toBe('toko-sd-ist/produk/foto_baru');
    expect(firestoreCurrent.public_id).toBe('toko-sd-ist/produk/foto_lama');
  });

  it('menolak berkas melebihi batas 5 MB sebelum menghubungi server', async () => {
    const oversized = new File([new Uint8Array(MAX_IMAGE_BYTES + 1024)], 'terlalu-besar.jpg', {
      type: 'image/jpeg',
    });

    const result = await executeSafeMediaReplacement({
      file: oversized,
      slot: 'products',
      alt: 'Foto Oversized',
      previousMedia: null,
      getIdToken: async () => 'valid-teacher-token',
      requestSignatureImpl: signViaTestServer,
      saveReference: async () => undefined,
    });

    expect(result.ok).toBe(false);
    expect(result.failedStep).toBe('validation');
    expect(result.error).toContain('5 MB');
  });
});
