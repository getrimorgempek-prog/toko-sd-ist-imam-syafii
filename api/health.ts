import type { IncomingMessage, ServerResponse } from 'node:http';

function resolveAllowedOrigin(reqOrigin: string | undefined): string | null {
  if (!reqOrigin) return null;
  const raw = process.env.CORS_ORIGIN || 'https://getrimorgempek-prog.github.io,http://localhost:5173';
  const allowed = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (allowed.includes('*')) return '*';
  return allowed.includes(reqOrigin) ? reqOrigin : null;
}

export default function handler(req: IncomingMessage, res: ServerResponse): void {
  const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
  const allowedOrigin = resolveAllowedOrigin(originHeader);
  if (allowedOrigin) {
    res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  const body = JSON.stringify({
    ok: true,
    cloudinaryConfigured: Boolean(
      process.env.CLOUDINARY_CLOUD_NAME &&
        process.env.CLOUDINARY_API_KEY &&
        process.env.CLOUDINARY_API_SECRET,
    ),
    uploadPreset: process.env.CLOUDINARY_UPLOAD_PRESET || 'toko_sd_ist_images',
    firebaseAdminConfigured: Boolean(process.env.FIREBASE_PROJECT_ID),
    teacherUidsConfigured: Boolean(process.env.ALLOWED_TEACHER_UIDS),
  });

  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(body);
}
