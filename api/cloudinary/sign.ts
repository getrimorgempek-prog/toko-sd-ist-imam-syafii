import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createRemoteJWKSet, jwtVerify } from 'jose';

const FIREBASE_JWKS = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'),
);

const SLOT_FOLDER: Record<string, string> = {
  products: 'toko-sd-ist/produk',
  categories: 'toko-sd-ist/kategori',
  banners: 'toko-sd-ist/banner',
  logo: 'toko-sd-ist/logo',
  qris: 'toko-sd-ist/qris',
};

function resolveAllowedOrigin(reqOrigin: string | undefined): string | null {
  if (!reqOrigin) return null;
  const raw =
    process.env.CORS_ORIGIN || 'https://getrimorgempek-prog.github.io,http://localhost:5173';
  const allowed = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (allowed.includes('*')) return '*';
  return allowed.includes(reqOrigin) ? reqOrigin : null;
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  return JSON.parse(raw) as Record<string, unknown>;
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
  const allowedOrigin = resolveAllowedOrigin(originHeader);
  if (allowedOrigin) {
    res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Metode tidak diizinkan.' });
    return;
  }

  try {
    const authHeader = req.headers.authorization || '';
    const match = /^Bearer\s+(.+)$/i.exec(authHeader);
    if (!match) {
      sendJson(res, 401, { error: 'Token otorisasi guru tidak ditemukan.' });
      return;
    }

    const projectId = (process.env.FIREBASE_PROJECT_ID || '').trim();
    const allowedUids = (process.env.ALLOWED_TEACHER_UIDS || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (!projectId || allowedUids.length === 0) {
      sendJson(res, 500, { error: 'Konfigurasi otorisasi guru di server belum lengkap.' });
      return;
    }

    const { payload } = await jwtVerify(match[1], FIREBASE_JWKS, {
      issuer: `https://securetoken.google.com/${projectId}`,
      audience: projectId,
    });
    const uid = typeof payload.sub === 'string' ? payload.sub : '';
    if (!uid || !allowedUids.includes(uid)) {
      sendJson(res, 403, { error: 'Akun ini bukan guru yang diizinkan mengelola media.' });
      return;
    }

    const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || '').trim();
    const apiKey = (process.env.CLOUDINARY_API_KEY || '').trim();
    const apiSecret = (process.env.CLOUDINARY_API_SECRET || '').trim();
    const uploadPreset = (process.env.CLOUDINARY_UPLOAD_PRESET || 'toko_sd_ist_images').trim();

    if (!cloudName || !apiKey || !apiSecret) {
      sendJson(res, 500, { error: 'Konfigurasi Cloudinary di server belum lengkap.' });
      return;
    }

    const body = await readJsonBody(req);
    const slot = typeof body.slot === 'string' ? body.slot : '';
    const folder = SLOT_FOLDER[slot];
    if (!folder) {
      sendJson(res, 400, { error: 'Slot media tidak valid.' });
      return;
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const paramsToSign: Record<string, string | number> = {
      folder,
      timestamp,
      upload_preset: uploadPreset,
    };

    const serialized = Object.keys(paramsToSign)
      .sort()
      .map((key) => `${key}=${paramsToSign[key]}`)
      .join('&');

    const signature = crypto
      .createHash('sha1')
      .update(`${serialized}${apiSecret}`)
      .digest('hex');

    sendJson(res, 200, {
      signature,
      timestamp,
      apiKey,
      cloudName,
      uploadPreset,
      folder,
    });
  } catch {
    sendJson(res, 401, { error: 'Sesi login tidak valid atau kedaluwarsa. Silakan login ulang.' });
  }
}
