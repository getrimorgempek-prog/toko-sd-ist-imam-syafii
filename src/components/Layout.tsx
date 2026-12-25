import { Home, LayoutGrid, Lock, ShoppingCart } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useStore } from '../contexts/StoreContext';
import { buildOptimizedCloudinaryUrl } from '../services/cloudinaryService';
import { observeScrollReveal } from '../utils/motion';
import { useNavIndicator } from '../utils/navIndicator';
import { PageSlideTransition } from './PageSlideTransition';

export function Layout() {
  const { settings, cart, isDemo } = useStore();
  const location = useLocation();
  const mainRef = useRef<HTMLElement | null>(null);
  const desktopNavRef = useRef<HTMLElement | null>(null);
  const bottomNavRef = useRef<HTMLElement | null>(null);
  const totalCartItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const indicatorKey = `${location.pathname}|${totalCartItems}`;
  const desktopIndicator = useNavIndicator(desktopNavRef, indicatorKey);
  const bottomIndicator = useNavIndicator(bottomNavRef, indicatorKey);

  useEffect(() => {
    return observeScrollReveal(mainRef.current);
  }, [location.pathname, location.search]);
  const isHomeRoute = location.pathname === '/beranda';
  const isDetailRoute = location.pathname.startsWith('/produk/');
  const isCatalogGlass =
    location.pathname === '/katalog' ||
    location.pathname === '/keranjang' ||
    location.pathname === '/info-toko' ||
    isDetailRoute;
  const isCleanMobileRoute =
    location.pathname === '/beranda' ||
    location.pathname === '/katalog' ||
    location.pathname === '/keranjang' ||
    location.pathname === '/info-toko' ||
    isDetailRoute;
  const base = import.meta.env.BASE_URL || '/';

  const shellClass = [
    'layout-shell',
    isHomeRoute ? 'layout-home-bleed' : '',
    isCatalogGlass ? 'layout-catalog-glass' : '',
    isCleanMobileRoute ? 'layout-mobile-clean' : '',
    isDetailRoute ? 'layout-detail-mobile' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={shellClass}>
      {isDemo && (
        <div className="demo-banner">
          <strong>Mode Demo Lokal</strong> — Konfigurasi Firebase/Cloudinary belum diisi. Data
          contoh tidak masuk ke data operasional sekolah.
        </div>
      )}

      <header className="site-header">
        <Link to="/beranda" className="brand-wrap">
          {settings.logo?.url ? (
            <img
              src={buildOptimizedCloudinaryUrl(settings.logo.url, { width: 96, crop: 'fit' })}
              alt={settings.logo.alt || settings.storeName}
              className="brand-logo"
            />
          ) : (
            <img
              src={`${base}assets/welcome/logo-welcome-circle.png`}
              alt="Logo SD IST Imam Syafi'i"
              className="brand-logo"
            />
          )}
          <span>{settings.storeName}</span>
        </Link>

        <nav
          ref={desktopNavRef}
          className={`desktop-nav ${desktopIndicator.ready ? 'has-sliding-indicator' : ''}`}
          aria-label="Navigasi utama"
        >
          {desktopIndicator.ready && (
            <span
              className={`nav-pill-indicator ${desktopIndicator.animated ? 'is-animated' : ''}`}
              data-testid="desktop-nav-indicator"
              aria-hidden="true"
              style={{
                width: `${desktopIndicator.width}px`,
                height: `${desktopIndicator.height}px`,
                transform: `translate3d(${desktopIndicator.left}px, ${desktopIndicator.top}px, 0)`,
              }}
            />
          )}
          <NavLink to="/beranda">Beranda</NavLink>
          <NavLink to="/katalog">Katalog</NavLink>
          <NavLink to="/keranjang">
            Keranjang {totalCartItems > 0 && <span className="badge-count">{totalCartItems}</span>}
          </NavLink>
          <NavLink to="/info-toko">Admin</NavLink>
        </nav>
      </header>

      <main className="container" ref={mainRef}>
        <PageSlideTransition scope="store" testId="store-page-transition">
          <Outlet />
        </PageSlideTransition>
      </main>

      <nav
        ref={bottomNavRef}
        className={`bottom-nav ${bottomIndicator.ready ? 'has-sliding-indicator' : ''}`}
        aria-label="Navigasi bawah"
      >
        {bottomIndicator.ready && (
          <span
            className={`bottom-nav-indicator ${bottomIndicator.animated ? 'is-animated' : ''}`}
            data-testid="store-bottom-nav-indicator"
            aria-hidden="true"
            style={{
              transform: `translate3d(${Math.round(bottomIndicator.left + bottomIndicator.width / 2 - 21)}px, 0, 0)`,
            }}
          />
        )}
        <NavLink to="/beranda">
          <Home size={20} strokeWidth={2.1} />
          <span>Beranda</span>
        </NavLink>
        <NavLink to="/katalog">
          <LayoutGrid size={20} strokeWidth={2.1} />
          <span>Produk</span>
        </NavLink>
        <NavLink to="/keranjang">
          <span className="bottom-nav-icon-wrap">
            <ShoppingCart size={20} strokeWidth={2.1} />
            {totalCartItems > 0 && <span className="bottom-nav-badge">{totalCartItems}</span>}
          </span>
          <span>Keranjang</span>
        </NavLink>
        <NavLink to="/info-toko">
          <Lock size={20} strokeWidth={2.1} />
          <span>Admin</span>
        </NavLink>
      </nav>
    </div>
  );
}
