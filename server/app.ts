import cors from 'cors';
import express, { type Express, type Response } from 'express';
import {
  createFirebaseTokenVerifier,
  createTeacherAuthMiddleware,
  isFirebaseAuthVerifierReady,
  isPublicIdReferencedInFirestore,
  type AuthenticatedRequest,
  type TokenVerifier,
} from './authMiddleware.ts';
import { buildSignedUploadPayload, destroyCloudinaryAsset } from './cloudinarySign.ts';
import {
  ALLOWED_MEDIA_SLOTS,
  isCloudinaryServerConfigured,
  isValidMediaSlot,
  type MediaServerConfig,
} from './config.ts';

export interface CreateMediaServerOptions {
  config: MediaServerConfig;
  tokenVerifier?: TokenVerifier;
  checkReferenceInUse?: (publicId: string) => Promise<boolean>;
  fetchImpl?: typeof fetch;
}

export function createMediaServerApp(options: CreateMediaServerOptions): Express {
  const app = express();
  const { config } = options;

  app.use(
    cors({
      origin: config.corsOrigins,
      methods: ['GET', 'POST', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    }),
  );
  app.use(express.json({ limit: '64kb' }));

  const verifier = options.tokenVerifier ?? createFirebaseTokenVerifier();
  const checkReferenceInUse = options.checkReferenceInUse ?? isPublicIdReferencedInFirestore;
  const teacherAuth = createTeacherAuthMiddleware({
    verifier,
    allowedTeacherUids: config.allowedTeacherUids,
  });

  app.get('/api/health', (_req, res: Response) => {
    res.json({
      ok: true,
      service: 'toko-sd-ist-media-server',
      cloudinaryConfigured: isCloudinaryServerConfigured(config.cloudinary),
      uploadPreset: config.cloudinary.uploadPreset,
      firebaseAdminConfigured: Boolean(options.tokenVerifier) || isFirebaseAuthVerifierReady(),
      teacherUidsConfigured: config.allowedTeacherUids.length > 0,
      allowedSlots: ALLOWED_MEDIA_SLOTS,
    });
  });

  app.post('/api/cloudinary/sign', teacherAuth, (req: AuthenticatedRequest, res: Response) => {
    if (!isCloudinaryServerConfigured(config.cloudinary)) {
      res.status(503).json({
        error:
          'Konfigurasi Cloudinary server (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET) belum lengkap.',
      });
      return;
    }

    const { slot } = (req.body || {}) as { slot?: unknown };
    if (!isValidMediaSlot(slot)) {
      res.status(400).json({
        error: `Slot media tidak valid. Gunakan salah satu: ${ALLOWED_MEDIA_SLOTS.join(', ')}.`,
      });
      return;
    }

    const signed = buildSignedUploadPayload({
      slot,
      config: config.cloudinary,
    });

    res.json({
      ...signed,
      signedByTeacherUid: req.teacher?.uid,
    });
  });

  app.post(
    '/api/cloudinary/delete',
    teacherAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!isCloudinaryServerConfigured(config.cloudinary)) {
        res.status(503).json({
          error: 'Konfigurasi Cloudinary server belum lengkap.',
        });
        return;
      }

      const { publicId, resourceType } = (req.body || {}) as {
        publicId?: unknown;
        resourceType?: unknown;
      };

      if (typeof publicId !== 'string' || !publicId.trim()) {
        res.status(400).json({
          error: 'publicId wajib diisi untuk menghapus aset.',
        });
        return;
      }

      const inUse = await checkReferenceInUse(publicId.trim());
      if (inUse) {
        res.status(409).json({
          error:
            'Aset masih digunakan pada produk, kategori, banner, logo, atau QRIS. Lepaskan referensinya terlebih dahulu sebelum menghapus permanen.',
        });
        return;
      }

      try {
        const result = await destroyCloudinaryAsset({
          publicId: publicId.trim(),
          resourceType:
            resourceType === 'raw' || resourceType === 'video' ? resourceType : 'image',
          config: config.cloudinary,
          fetchImpl: options.fetchImpl,
        });
        res.json({
          ok: true,
          ...result,
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : 'UNKNOWN_ERROR';
        if (message === 'PUBLIC_ID_OUT_OF_SCOPE') {
          res.status(400).json({
            error: 'publicId berada di luar folder toko yang diizinkan.',
          });
          return;
        }
        res.status(502).json({
          error: 'Gagal menghapus aset di Cloudinary. Coba lagi beberapa saat.',
        });
      }
    },
  );

  return app;
}
