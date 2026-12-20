import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluateAdminAccess, mapFirebaseAuthError } from '../src/utils/accessControl.ts';

describe('Kontrol Akses Guru & Pemetaan Error Auth', () => {
  it('menolak pengunjung belum login (unauthenticated)', () => {
    expect(
      evaluateAdminAccess({
        user: null,
        isDemoMode: false,
        configuredTeacherUid: 'uid-guru-asli',
      }),
    ).toBe('unauthenticated');
  });

  it('menolak akun login yang bukan UID guru (fail-closed)', () => {
    expect(
      evaluateAdminAccess({
        user: { uid: 'uid-pengguna-lain', email: 'ortu@example.com' },
        isDemoMode: false,
        configuredTeacherUid: 'uid-guru-asli',
      }),
    ).toBe('forbidden_non_teacher');

    // Mode demo simulasi akun bukan guru juga ditolak
    expect(
      evaluateAdminAccess({
        user: { uid: 'demo-other-user-uid', email: 'pengguna.lain@contoh.id' },
        isDemoMode: true,
        configuredTeacherUid: '',
        demoRole: 'non_teacher',
      }),
    ).toBe('forbidden_non_teacher');
  });

  it('menolak akses produksi jika VITE_TEACHER_UID belum diisi (fail-closed)', () => {
    expect(
      evaluateAdminAccess({
        user: { uid: 'siapa-saja', email: 'user@example.com' },
        isDemoMode: false,
        configuredTeacherUid: '',
      }),
    ).toBe('missing_teacher_config');
  });

  it('mengizinkan hanya akun dengan UID yang cocok dengan VITE_TEACHER_UID', () => {
    expect(
      evaluateAdminAccess({
        user: { uid: 'uid-guru-asli', email: 'guru@sdist.sch.id' },
        isDemoMode: false,
        configuredTeacherUid: 'uid-guru-asli',
      }),
    ).toBe('allowed');
  });

  it('memetakan kode error Firebase Auth ke pesan bahasa Indonesia', () => {
    expect(mapFirebaseAuthError({ code: 'auth/invalid-credential' })).toContain(
      'Email atau kata sandi guru tidak sesuai',
    );
    expect(mapFirebaseAuthError({ code: 'auth/too-many-requests' })).toContain(
      'Terlalu banyak percobaan',
    );
  });
});

describe('Verifikasi Statis Firestore Security Rules', () => {
  const rulesText = readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');

  it('memiliki default deny all read/write dan fungsi isTeacher()', () => {
    expect(rulesText).toMatch(/match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
    expect(rulesText).toContain('function isTeacher()');
  });

  it('membatasi seluruh koleksi internal hanya untuk isTeacher()', () => {
    const privateCollections = [
      'mediaAssets',
      'inventory',
      'purchases',
      'receipts',
      'sales',
      'movements',
      'reversals',
      'sizeGuideDrafts',
    ];
    for (const col of privateCollections) {
      const pattern = new RegExp(`match \\/${col}\\/\\{[^}]+\\}\\s*\\{[\\s\\S]*?allow read: if isTeacher\\(\\);`);
      expect(rulesText, `Koleksi privat ${col} harus membatasi read ke isTeacher()`).toMatch(
        pattern,
      );
    }
  });

  it('membatasi penulisan koleksi publik hanya untuk isTeacher()', () => {
    const publicCollections = ['products', 'categories', 'banners', 'publicSettings'];
    for (const col of publicCollections) {
      const pattern = new RegExp(`match \\/${col}\\/\\{[^}]+\\}\\s*\\{[\\s\\S]*?allow create: if isTeacher\\(\\)`);
      expect(rulesText, `Koleksi ${col} harus membatasi write ke isTeacher()`).toMatch(pattern);
    }
  });
});
