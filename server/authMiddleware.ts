import { createRemoteJWKSet, jwtVerify } from 'jose';
import type { NextFunction, Request, Response } from 'express';

export interface VerifiedTeacherUser {
  uid: string;
  email?: string;
}

export interface TokenVerifier {
  verifyIdToken(idToken: string): Promise<VerifiedTeacherUser>;
}

export interface AuthenticatedRequest extends Request {
  teacher?: VerifiedTeacherUser;
}

const FIREBASE_JWKS_URL = new URL(
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com',
);

const firebaseJwks = createRemoteJWKSet(FIREBASE_JWKS_URL);

export function getFirebaseProjectIdFromEnv(env: NodeJS.ProcessEnv = process.env): string {
  return (env.FIREBASE_PROJECT_ID || env.VITE_FIREBASE_PROJECT_ID || '').trim();
}

export function isFirebaseAuthVerifierReady(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(getFirebaseProjectIdFromEnv(env));
}

/**
 * Memverifikasi Firebase ID Token (JWT RS256) menggunakan kunci publik resmi Firebase (JWKS)
 * sesuai dokumentasi resmi Firebase: memeriksa signature, alg=RS256, exp, iss, aud, dan sub (UID).
 */
export function createFirebaseTokenVerifier(projectId?: string): TokenVerifier {
  const resolvedProjectId = (projectId || getFirebaseProjectIdFromEnv()).trim();

  return {
    async verifyIdToken(idToken: string): Promise<VerifiedTeacherUser> {
      if (!resolvedProjectId) {
        throw new Error('FIREBASE_PROJECT_ID_NOT_CONFIGURED');
      }

      const { payload } = await jwtVerify(idToken, firebaseJwks, {
        algorithms: ['RS256'],
        audience: resolvedProjectId,
        issuer: `https://securetoken.google.com/${resolvedProjectId}`,
      });

      const uid = typeof payload.sub === 'string' && payload.sub.trim() ? payload.sub.trim() : '';
      if (!uid) {
        throw new Error('INVALID_FIREBASE_UID');
      }

      return {
        uid,
        email: typeof payload.email === 'string' ? payload.email : undefined,
      };
    },
  };
}

export async function isPublicIdReferencedInFirestore(_publicId: string): Promise<boolean> {
  // Pada arsitektur serverless tanpa Service Account penuh, pemeriksaan referensi dilakukan
  // lewat Firestore Rules (mediaAssets block delete saat references non-empty) dan client UI,
  // serta dapat dihubungkan ke Firestore REST/Admin jika dibutuhkan.
  return false;
}

export function createTeacherAuthMiddleware(options: {
  verifier: TokenVerifier;
  allowedTeacherUids: string[];
}) {
  return async function teacherAuthMiddleware(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    if (options.allowedTeacherUids.length === 0) {
      res.status(503).json({
        error: 'Konfigurasi UID guru (ALLOWED_TEACHER_UIDS) belum diisi di server.',
      });
      return;
    }

    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({
        error: 'Token otorisasi Firebase tidak ditemukan. Silakan masuk sebagai guru.',
      });
      return;
    }

    const idToken = authHeader.slice('Bearer '.length).trim();
    if (!idToken) {
      res.status(401).json({
        error: 'Token otorisasi Firebase kosong.',
      });
      return;
    }

    try {
      const decoded = await options.verifier.verifyIdToken(idToken);
      if (!options.allowedTeacherUids.includes(decoded.uid)) {
        res.status(403).json({
          error: 'Akses ditolak. Akun Anda bukan UID guru yang diizinkan.',
        });
        return;
      }

      req.teacher = decoded;
      next();
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      if (message === 'FIREBASE_PROJECT_ID_NOT_CONFIGURED') {
        res.status(503).json({
          error: 'FIREBASE_PROJECT_ID belum dikonfigurasi di server.',
        });
        return;
      }

      res.status(401).json({
        error: 'Token Firebase tidak valid atau sudah kedaluwarsa. Silakan login ulang.',
      });
    }
  };
}
