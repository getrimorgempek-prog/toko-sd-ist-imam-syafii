import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  Home,
  LayoutGrid,
  LogOut,
  Settings,
} from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useStore } from '../contexts/StoreContext';
import { observeScrollReveal } from '../utils/motion';
import { useNavIndicator } from '../utils/navIndicator';
import { PageSlideTransition } from './PageSlideTransition';

export function AdminLayout() {
  const { user, loading, accessStatus, logout } = useAuth();
  const { isDemo } = useStore();
  const navigate = useNavigate();
  const location = useLocation();
  const mainRef = useRef<HTMLElement | null>(null);
  const sidebarNavRef = useRef<HTMLElement | null>(null);
  const adminBottomNavRef = useRef<HTMLElement | null>(null);
  const sidebarIndicator = useNavIndicator(sidebarNavRef, `${location.pathname}|${accessStatus}`);
  const adminBottomIndicator = useNavIndicator(
    adminBottomNavRef,
    `${location.pathname}|${accessStatus}`,
  );

  useEffect(() => {
    return observeScrollReveal(mainRef.current);
  }, [location.pathname, location.search]);

  if (loading) {
    return (
      <div className="login-v8-page">
        <div className="login-v8-shell">
          <div className="admin-morph-pill" role="status" aria-live="polite">
            <span className="admin-morph-dot" aria-hidden="true" />
            <span>Memeriksa sesi admin guru...</span>
          </div>
        </div>
      </div>
    );
  }

  if (accessStatus === 'unauthenticated' || !user) {
    return <Navigate to="/admin/login" replace />;
  }

  if (accessStatus !== 'allowed') {
    return (
      <div className="login-v8-page">
        <div className="login-v8-shell" data-testid="admin-forbidden-screen">
          <div className="card" style={{ display: 'grid', gap: 12 }}>
            <div className="admin-kicker" style={{ color: 'var(--danger)' }}>
              AKSES DITOLAK
            </div>
            <h1 style={{ margin: 0, fontSize: '1.5rem', color: 'var(--navy)' }}>
              {accessStatus === 'missing_teacher_config'
                ? 'Konfigurasi UID guru belum diisi'
                : 'Halaman ini khusus guru pengelola'}
            </h1>
            <p className="muted" style={{ margin: 0 }}>
              {accessStatus === 'missing_teacher_config' ? (
                <>
                  Variabel lingkungan <code>VITE_TEACHER_UID</code> belum diatur, sehingga akses
                  admin ditutup otomatis demi keamanan.
                </>
              ) : (
                <>
                  Akun Anda (<strong>{user.email || user.uid}</strong>, UID:{' '}
                  <code>{user.uid}</code>) tidak terdaftar sebagai UID guru yang diizinkan.
                  Pembacaan data internal dan seluruh penulisan juga ditolak oleh Firestore
                  Security Rules.
                </>
              )}
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                data-testid="forbidden-logout-btn"
                onClick={async () => {
                  await logout();
                  navigate('/admin/login');
                }}
              >
                Keluar &amp; Ganti Akun
              </button>
              <Link to="/beranda" className="btn btn-secondary btn-sm">
                Kembali ke Toko
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  async function handleLogout() {
    await logout();
    navigate('/admin/login');
  }

  return (
    <div className="admin-shell-v8">
      <aside className="admin-sidebar-v8">
        <div className="admin-sidebar-brand">
          <div className="admin-kicker">
            RUANG ADMIN
          </div>
          <div style={{ fontWeight: 700, fontSize: '1.08rem' }}>Toko SD IST</div>
          <div style={{ fontSize: '0.78rem', opacity: 0.85 }}>{user.email || user.uid}</div>
          {isDemo && (
            <div className="admin-sidebar-demo">Mode Demo Lokal aktif</div>
          )}
        </div>

        <nav
          ref={sidebarNavRef}
          className={`admin-sidebar-nav ${sidebarIndicator.ready ? 'has-sliding-indicator' : ''}`}
          aria-label="Menu Admin Desktop"
        >
          {sidebarIndicator.ready && (
            <span
              className={`admin-sidebar-indicator ${sidebarIndicator.animated ? 'is-animated' : ''}`}
              data-testid="admin-sidebar-indicator"
              aria-hidden="true"
              style={{
                width: `${sidebarIndicator.width}px`,
                height: `${sidebarIndicator.height}px`,
                transform: `translate3d(${sidebarIndicator.left}px, ${sidebarIndicator.top}px, 0)`,
              }}
            />
          )}
          <NavLink to="/admin" end>
            <Home size={17} /> Ringkasan
          </NavLink>
          <NavLink to="/admin/produk">
            <LayoutGrid size={17} /> Produk
          </NavLink>
          <NavLink to="/admin/pembelian">
            <ArrowDownLeft size={17} /> Pembelian
          </NavLink>
          <NavLink to="/admin/penjualan">
            <ArrowUpRight size={17} /> Penjualan
          </NavLink>
          <NavLink to="/admin/laporan">
            <BarChart3 size={17} /> Laporan
          </NavLink>
          <NavLink to="/admin/pengaturan">
            <Settings size={17} /> Pengaturan
          </NavLink>
          <NavLink to="/admin/media">Media Cloudinary</NavLink>
          <Link to="/beranda" className="admin-sidebar-store-link">
            Lihat Website Toko →
          </Link>
        </nav>

        <button
          type="button"
          className="btn btn-secondary btn-sm admin-sidebar-logout"
          onClick={handleLogout}
        >
          <LogOut size={16} /> Keluar
        </button>
      </aside>

      <div className="admin-content-wrap">
        <div className="admin-mobile-topbar">
          <div>
            <span className="admin-kicker">RUANG ADMIN</span>
            {isDemo && <span className="admin-mobile-demo"> · Demo</span>}
          </div>
          <button
            type="button"
            className="admin-mobile-logout"
            onClick={handleLogout}
            aria-label="Keluar dari akun guru"
          >
            <LogOut size={15} /> Keluar
          </button>
        </div>

        <main className="admin-main-v8" ref={mainRef}>
          <PageSlideTransition scope="admin" testId="admin-page-transition">
            <Outlet />
          </PageSlideTransition>
        </main>
      </div>

      <nav
        ref={adminBottomNavRef}
        className={`admin-bottom-nav ${adminBottomIndicator.ready ? 'has-sliding-indicator' : ''}`}
        aria-label="Navigasi admin"
        data-testid="admin-bottom-nav"
      >
        {adminBottomIndicator.ready && (
          <span
            className={`admin-bottom-nav-indicator ${adminBottomIndicator.animated ? 'is-animated' : ''}`}
            data-testid="admin-bottom-nav-indicator"
            aria-hidden="true"
            style={{
              transform: `translate3d(${Math.round(adminBottomIndicator.left + adminBottomIndicator.width / 2 - 15)}px, 0, 0)`,
            }}
          />
        )}
        <NavLink to="/admin" end>
          <Home size={19} strokeWidth={2.1} />
          <span>Utama</span>
        </NavLink>
        <NavLink to="/admin/produk">
          <LayoutGrid size={19} strokeWidth={2.1} />
          <span>Produk</span>
        </NavLink>
        <NavLink to="/admin/pembelian">
          <ArrowDownLeft size={19} strokeWidth={2.1} />
          <span>Beli</span>
        </NavLink>
        <NavLink to="/admin/penjualan">
          <ArrowUpRight size={19} strokeWidth={2.1} />
          <span>Jual</span>
        </NavLink>
        <NavLink to="/admin/laporan">
          <BarChart3 size={19} strokeWidth={2.1} />
          <span>Laporan</span>
        </NavLink>
        <NavLink to="/admin/pengaturan">
          <Settings size={19} strokeWidth={2.1} />
          <span>Atur</span>
        </NavLink>
      </nav>
    </div>
  );
}
