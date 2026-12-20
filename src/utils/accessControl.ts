export type AdminAccessStatus =
  | 'unauthenticated'
  | 'missing_teacher_config'
  | 'forbidden_non_teacher'
  | 'allowed';

export interface EvaluateAdminAccessInput {
  user: { uid: string; email: string | null } | null;
  isDemoMode: boolean;
  configuredTeacherUid: string;
  demoRole?: 'none' | 'teacher' | 'non_teacher';
}

/**
 * Evaluasi otorisasi halaman admin guru secara ketat (fail-closed).
 * - Di mode produksi Firebase: jika VITE_TEACHER_UID kosong, akses DITOLAK.
 * - Akun login selain UID guru DITOLAK.
 */
export function evaluateAdminAccess(input: EvaluateAdminAccessInput): AdminAccessStatus {
  if (!input.user) {
    return 'unauthenticated';
  }

  if (input.isDemoMode) {
    if (input.demoRole === 'non_teacher') {
      return 'forbidden_non_teacher';
    }
    return input.demoRole === 'teacher' ? 'allowed' : 'unauthenticated';
  }

  const expectedUid = input.configuredTeacherUid.trim();
  if (!expectedUid) {
    return 'missing_teacher_config';
  }

  return input.user.uid === expectedUid ? 'allowed' : 'forbidden_non_teacher';
}

export function mapFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email atau kata sandi guru tidak sesuai.';
    case 'auth/invalid-email':
      return 'Format alamat email tidak valid.';
    case 'auth/user-disabled':
      return 'Akun guru ini sedang dinonaktifkan.';
    case 'auth/too-many-requests':
      return 'Terlalu banyak percobaan masuk. Tunggu beberapa saat lalu coba lagi.';
    case 'auth/network-request-failed':
      return 'Gagal terhubung ke server Firebase Authentication. Periksa koneksi internet Anda.';
    default:
      if (error instanceof Error && error.message.trim()) {
        return error.message;
      }
      return 'Gagal masuk. Periksa kembali email dan kata sandi guru.';
  }
}
