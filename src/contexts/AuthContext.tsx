import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { appEnv } from '../config/env';
import { firebaseAuth, isDemoMode } from '../config/firebase';
import { evaluateAdminAccess, type AdminAccessStatus } from '../utils/accessControl';

export type DemoRole = 'none' | 'teacher' | 'non_teacher';

export interface AuthContextValue {
  user: { uid: string; email: string | null } | null;
  loading: boolean;
  isTeacher: boolean;
  accessStatus: AdminAccessStatus;
  isDemoAuth: boolean;
  login: (email: string, password: string) => Promise<void>;
  loginDemoTeacher: () => void;
  loginDemoNonTeacher: () => void;
  logout: () => Promise<void>;
  getIdToken: () => Promise<string>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const DEMO_ROLE_KEY = 'toko_sd_ist_demo_role';
const LEGACY_DEMO_AUTH_KEY = 'toko_sd_ist_demo_teacher_session';

function readInitialDemoRole(): DemoRole {
  if (!isDemoMode) return 'none';
  const stored = localStorage.getItem(DEMO_ROLE_KEY);
  if (stored === 'teacher' || stored === 'non_teacher') return stored;
  if (localStorage.getItem(LEGACY_DEMO_AUTH_KEY) === 'true') return 'teacher';
  return 'none';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [demoRole, setDemoRole] = useState<DemoRole>(readInitialDemoRole);
  const [loading, setLoading] = useState<boolean>(!isDemoMode);

  useEffect(() => {
    if (!firebaseAuth) {
      setLoading(false);
      return;
    }
    const unsubscribe = onAuthStateChanged(firebaseAuth, (nextUser) => {
      setFirebaseUser(nextUser);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const value = useMemo<AuthContextValue>(() => {
    const activeUser = isDemoMode
      ? demoRole === 'teacher'
        ? { uid: appEnv.teacherUid || 'demo-teacher-uid', email: 'guru.demo@sdist.sch.id' }
        : demoRole === 'non_teacher'
          ? { uid: 'demo-other-user-uid', email: 'pengguna.lain@contoh.id' }
          : null
      : firebaseUser
        ? { uid: firebaseUser.uid, email: firebaseUser.email }
        : null;

    const accessStatus = evaluateAdminAccess({
      user: activeUser,
      isDemoMode,
      configuredTeacherUid: appEnv.teacherUid,
      demoRole,
    });

    const isTeacher = accessStatus === 'allowed';

    return {
      user: activeUser,
      loading,
      isTeacher,
      accessStatus,
      isDemoAuth: isDemoMode,
      async login(email: string, password: string) {
        if (isDemoMode || !firebaseAuth) {
          if (!email.trim() || !password.trim()) {
            throw new Error('Email dan kata sandi wajib diisi.');
          }
          localStorage.setItem(DEMO_ROLE_KEY, 'teacher');
          localStorage.removeItem(LEGACY_DEMO_AUTH_KEY);
          setDemoRole('teacher');
          return;
        }
        await signInWithEmailAndPassword(firebaseAuth, email.trim(), password);
      },
      loginDemoTeacher() {
        if (!isDemoMode) return;
        localStorage.setItem(DEMO_ROLE_KEY, 'teacher');
        localStorage.removeItem(LEGACY_DEMO_AUTH_KEY);
        setDemoRole('teacher');
      },
      loginDemoNonTeacher() {
        if (!isDemoMode) return;
        localStorage.setItem(DEMO_ROLE_KEY, 'non_teacher');
        localStorage.removeItem(LEGACY_DEMO_AUTH_KEY);
        setDemoRole('non_teacher');
      },
      async logout() {
        if (isDemoMode || !firebaseAuth) {
          localStorage.removeItem(DEMO_ROLE_KEY);
          localStorage.removeItem(LEGACY_DEMO_AUTH_KEY);
          setDemoRole('none');
          return;
        }
        await signOut(firebaseAuth);
      },
      async getIdToken() {
        if (isDemoMode || !firebaseAuth) {
          throw new Error(
            'Mode demo lokal tidak memiliki Firebase ID token asli. Konfigurasikan Firebase dan server penandatanganan untuk mengunggah langsung ke Cloudinary.',
          );
        }
        if (!firebaseAuth.currentUser) {
          throw new Error('Sesi guru belum aktif. Silakan masuk terlebih dahulu.');
        }
        return firebaseAuth.currentUser.getIdToken(true);
      },
    };
  }, [demoRole, firebaseUser, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider.');
  }
  return ctx;
}
