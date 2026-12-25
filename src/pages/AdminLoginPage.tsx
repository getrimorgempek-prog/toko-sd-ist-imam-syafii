import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useStore } from '../contexts/StoreContext';
import { buildOptimizedCloudinaryUrl } from '../services/cloudinaryService';
import { mapFirebaseAuthError } from '../utils/accessControl';

export function AdminLoginPage() {
  const {
    user,
    accessStatus,
    login,
    loginDemoTeacher,
    loginDemoNonTeacher,
    logout,
    isDemoAuth,
  } = useAuth();
  const { settings } = useStore();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [useFallbackLogo, setUseFallbackLogo] = useState(false);

  const base = import.meta.env.BASE_URL || '/';
  const mobileBgUrl = `${base}assets/welcome/v9-welcome-bg-mobile.jpg`;
  const desktopBgUrl = `${base}assets/welcome/layar-pembuka-desktop-clean.jpg`;
  const defaultLogoUrl = `${base}assets/welcome/logo-welcome-circle.png`;

  const trimmedSettingsLogoUrl = settings.logo?.url
    ? settings.logo.url.includes('res.cloudinary.com') && settings.logo.url.includes('/upload/')
      ? settings.logo.url.replace('/upload/', '/upload/e_trim/f_auto,q_auto,w_120,h_120,c_fit/')
      : buildOptimizedCloudinaryUrl(settings.logo.url, { width: 120, crop: 'fit' })
    : null;

  const logoUrl = !useFallbackLogo && trimmedSettingsLogoUrl ? trimmedSettingsLogoUrl : defaultLogoUrl;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      navigate('/admin');
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="login-v8-page">
      <picture className="login-v8-bg" aria-hidden="true">
        <source media="(min-width: 768px)" srcSet={desktopBgUrl} />
        <img src={mobileBgUrl} alt="" decoding="async" />
      </picture>
      <div className="login-v8-scrim" aria-hidden="true" />

      <div className="login-v8-shell">
        <div className="login-v8-logo-wrap">
          <img
            src={logoUrl}
            alt="Logo SD IST Imam Syafi'i"
            className="login-v8-logo"
            onError={() => setUseFallbackLogo(true)}
          />
        </div>

        <div className="admin-kicker">RUANG GURU</div>
        <h1 className="login-v8-heading font-montserrat">Masuk guru</h1>

        <div className="login-v8-welcome">
          <p className="login-v8-welcome-sub">Masuk untuk mengelola toko sekolah.</p>
          <div className="login-v8-accent-bar" aria-hidden="true" />
        </div>

        {isDemoAuth && (
          <div className="login-v8-demo-notice" style={{ marginBottom: 14 }}>
            <strong>Mode Demo Lokal</strong> — Konfigurasi Firebase belum diisi. Anda dapat menguji
            peran <strong>Guru</strong> maupun simulasi <strong>Akun Bukan Guru</strong> di bawah.
          </div>
        )}

        {user && accessStatus === 'forbidden_non_teacher' && (
          <div className="alert alert-error" style={{ marginBottom: 14 }}>
            Akun <strong>{user.email || user.uid}</strong> bukan UID guru yang diizinkan untuk
            mengakses ruang admin.
            <div style={{ marginTop: 8 }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => logout()}>
                Keluar dari akun ini
              </button>
            </div>
          </div>
        )}

        {user && accessStatus === 'missing_teacher_config' && (
          <div className="alert alert-error" style={{ marginBottom: 14 }}>
            <code>VITE_TEACHER_UID</code> belum diisi. Akses admin ditolak otomatis demi keamanan.
          </div>
        )}

        <form onSubmit={handleSubmit} className="login-v8-form">
          <div className="login-v8-field">
            <label htmlFor="admin-email">Email guru</label>
            <input
              id="admin-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Masukkan alamat email"
              className="login-v8-input"
            />
          </div>

          <div className="login-v8-field">
            <label htmlFor="admin-password">Kata sandi</label>
            <div className="login-v8-password-wrap">
              <input
                id="admin-password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="login-v8-input"
              />
              <button
                type="button"
                className="login-v8-toggle-btn"
                data-testid="toggle-password-btn"
                onClick={() => setShowPassword((v) => !v)}
              >
                {showPassword ? 'Sembunyikan' : 'Lihat'}
              </button>
            </div>
          </div>

          {error && (
            <div className="alert alert-error" data-testid="login-error-box">
              {error}
            </div>
          )}

          <button type="submit" className="login-v8-btn-primary" disabled={submitting}>
            <span>{submitting ? 'Memproses...' : 'Masuk'}</span>
            <span aria-hidden="true">→</span>
          </button>

          <Link to="/beranda" className="login-v8-btn-secondary">
            <span>← Kembali ke toko</span>
          </Link>
        </form>

        {isDemoAuth && (
          <div className="login-v8-demo-box">
            <div className="login-v8-demo-label">Pengujian Peran (Mode Demo Lokal)</div>
            <div style={{ display: 'grid', gap: 8 }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                data-testid="demo-login-teacher-btn"
                onClick={() => {
                  loginDemoTeacher();
                  navigate('/admin');
                }}
              >
                Masuk sebagai Guru (Demo)
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                data-testid="demo-login-non-teacher-btn"
                onClick={() => {
                  loginDemoNonTeacher();
                  navigate('/admin');
                }}
              >
                Uji Akun Bukan Guru (Ditolak)
              </button>
            </div>
          </div>
        )}

        <p className="login-v8-footnote">
          Tidak ada pendaftaran publik. Akun guru dibuat melalui Firebase Authentication oleh
          pengelola sekolah.
        </p>
      </div>
    </div>
  );
}
