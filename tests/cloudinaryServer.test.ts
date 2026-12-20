import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createMediaServerApp } from '../server/app.ts';
import { generateCloudinarySignature } from '../server/cloudinarySign.ts';
import type { MediaServerConfig } from '../server/config.ts';

const TEST_CONFIG: MediaServerConfig = {
  port: 8787,
  corsOrigins: ['http://localhost:5173'],
  cloudinary: {
    cloudName: 'demo-sd-ist-cloud',
    apiKey: 'demo_api_key_12345',
    apiSecret: 'super_secret_only_on_server',
    uploadPreset: 'toko_sd_ist_images',
  },
  allowedTeacherUids: ['teacher-uid-001'],
};

const mockVerifier = {
  async verifyIdToken(token: string) {
    if (token === 'valid-teacher-token') {
      return { uid: 'teacher-uid-001', email: 'guru@sdist.sch.id' };
    }
    if (token === 'other-user-token') {
      return { uid: 'parent-uid-999', email: 'walimurid@example.com' };
    }
    throw new Error('Firebase ID token has expired');
  },
};

describe('Server Penandatanganan Cloudinary & Otorisasi Guru', () => {
  it('menolak permintaan sign tanpa token Firebase (401)', async () => {
    const app = createMediaServerApp({ config: TEST_CONFIG, tokenVerifier: mockVerifier });
    const res = await request(app).post('/api/cloudinary/sign').send({ slot: 'products' });
    expect(res.status).toBe(401);
  });

  it('menolak token kedaluwarsa atau tidak valid (401)', async () => {
    const app = createMediaServerApp({ config: TEST_CONFIG, tokenVerifier: mockVerifier });
    const res = await request(app)
      .post('/api/cloudinary/sign')
      .set('Authorization', 'Bearer expired-token')
      .send({ slot: 'products' });
    expect(res.status).toBe(401);
  });

  it('menolak pengguna yang login tetapi bukan UID guru (403)', async () => {
    const app = createMediaServerApp({ config: TEST_CONFIG, tokenVerifier: mockVerifier });
    const res = await request(app)
      .post('/api/cloudinary/sign')
      .set('Authorization', 'Bearer other-user-token')
      .send({ slot: 'products' });
    expect(res.status).toBe(403);
  });

  it('menolak slot media di luar daftar yang diizinkan (400)', async () => {
    const app = createMediaServerApp({ config: TEST_CONFIG, tokenVerifier: mockVerifier });
    const res = await request(app)
      .post('/api/cloudinary/sign')
      .set('Authorization', 'Bearer valid-teacher-token')
      .send({ slot: 'arbitrary-folder' });
    expect(res.status).toBe(400);
  });

  it('menghasilkan tanda tangan valid untuk UID guru dengan preset toko_sd_ist_images tanpa membocorkan API secret', async () => {
    const app = createMediaServerApp({ config: TEST_CONFIG, tokenVerifier: mockVerifier });
    const res = await request(app)
      .post('/api/cloudinary/sign')
      .set('Authorization', 'Bearer valid-teacher-token')
      .send({ slot: 'products' });

    expect(res.status).toBe(200);
    expect(res.body.cloudName).toBe('demo-sd-ist-cloud');
    expect(res.body.apiKey).toBe('demo_api_key_12345');
    expect(res.body.uploadPreset).toBe('toko_sd_ist_images');
    expect(res.body.folder).toBe('toko-sd-ist/produk');
    expect(JSON.stringify(res.body)).not.toContain('super_secret_only_on_server');

    const expectedSig = generateCloudinarySignature(
      {
        folder: res.body.folder,
        timestamp: res.body.timestamp,
        upload_preset: 'toko_sd_ist_images',
      },
      TEST_CONFIG.cloudinary.apiSecret,
    );
    expect(res.body.signature).toBe(expectedSig);
  });

  it('menolak penghapusan permanen jika aset masih direferensikan (409)', async () => {
    const app = createMediaServerApp({
      config: TEST_CONFIG,
      tokenVerifier: mockVerifier,
      checkReferenceInUse: async () => true,
    });
    const res = await request(app)
      .post('/api/cloudinary/delete')
      .set('Authorization', 'Bearer valid-teacher-token')
      .send({ publicId: 'toko-sd-ist/produk/seragam-putih' });

    expect(res.status).toBe(409);
  });

  it('menghapus aset yang sudah tidak dipakai setelah verifikasi guru (200)', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ result: 'ok' }),
    });

    const app = createMediaServerApp({
      config: TEST_CONFIG,
      tokenVerifier: mockVerifier,
      checkReferenceInUse: async () => false,
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    const res = await request(app)
      .post('/api/cloudinary/delete')
      .set('Authorization', 'Bearer valid-teacher-token')
      .send({ publicId: 'toko-sd-ist/produk/seragam-lama', resourceType: 'image' });

    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.result).toBe('ok');
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });
});
