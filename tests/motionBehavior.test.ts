import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  COUNTER_DURATION_MS,
  DETAIL_DURATION_MS,
  ENTER_DURATION_MS,
  EXIT_DURATION_MS,
  FADE_DURATION_MS,
  MOTION_EASE,
  PAGE_SLIDE_DURATION_MS,
  PANEL_DURATION_MS,
  SPRING_EASE,
  computeRelativeOrigin,
  easeOutCubic,
  exitPanelToOrigin,
  getStaggerStyle,
  observeScrollReveal,
  playLayoutFlip,
  resolveRouteTransition,
  revealDetail,
  revealPanelFromOrigin,
  revealSharedElement,
  shouldStagger,
} from '../src/utils/motion';

function mockWindow(reducedMotion: boolean) {
  const win = {
    innerWidth: 390,
    innerHeight: 810,
    matchMedia: vi.fn((query: string) => ({
      matches: query.includes('prefers-reduced-motion: reduce') ? reducedMotion : !reducedMotion,
    })),
  };
  vi.stubGlobal('window', win);
  return win;
}

function makeFakeElement(rect = { left: 0, top: 0, width: 390, height: 810 }) {
  const animate = vi.fn(() => ({ cancel: vi.fn() }));
  const el = {
    dataset: {} as Record<string, string>,
    getBoundingClientRect: () => rect,
    animate,
  } as unknown as HTMLElement;
  return { el, animate };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Penyempurnaan Motion — Easing, Stagger, Origin, Durasi & Reduced Motion', () => {
  it('revealDetail dari kartu memakai durasi 280 ms, easing cubic-bezier(0.16, 1, 0.3, 1), dan arah kartu', () => {
    mockWindow(false);
    const { el, animate } = makeFakeElement({ left: 0, top: 0, width: 390, height: 810 });

    revealDetail(el, { x: 90, y: 260 });

    expect(animate).toHaveBeenCalledTimes(1);
    const [keyframes, options] = animate.mock.calls[0] as unknown as [
      Array<Record<string, unknown>>,
      KeyframeAnimationOptions,
    ];
    expect(options.duration).toBe(DETAIL_DURATION_MS);
    expect(options.duration).toBe(280);
    expect(options.easing).toBe(MOTION_EASE);
    expect(MOTION_EASE).toBe('cubic-bezier(0.16, 1, 0.3, 1)');
    expect(keyframes[0].opacity).toBe(0);
    expect(keyframes[0].transformOrigin).toBe('90px 260px');
    expect(String(keyframes[0].transform)).toContain('scale(0.96)');
    expect(keyframes[1].opacity).toBe(1);
  });

  it('revealDetail dari URL langsung (tanpa origin) memakai fade-in ringan tanpa geser/scale', () => {
    mockWindow(false);
    const { el, animate } = makeFakeElement();

    revealDetail(el, undefined);

    expect(animate).toHaveBeenCalledTimes(1);
    const [keyframes, options] = animate.mock.calls[0] as unknown as [
      Array<Record<string, unknown>>,
      KeyframeAnimationOptions,
    ];
    expect(options.duration).toBe(FADE_DURATION_MS);
    expect(options.easing).toBe(MOTION_EASE);
    expect(keyframes[0]).toEqual({ opacity: 0 });
    expect(keyframes[1]).toEqual({ opacity: 1 });
  });

  it('stagger berjalan 50 ms antarawal dan hanya diterapkan pada kartu terlihat', () => {
    expect(shouldStagger(0)).toBe(true);
    expect(shouldStagger(7)).toBe(true);
    expect(shouldStagger(8)).toBe(false);
    expect(getStaggerStyle(0)).toEqual({ animationDelay: '0ms' });
    expect(getStaggerStyle(1)).toEqual({ animationDelay: '50ms' });
    expect(getStaggerStyle(7)).toEqual({ animationDelay: '350ms' });
    expect(getStaggerStyle(8)).toBeUndefined();
  });

  it('revealPanelFromOrigin menjaga titik asal ter-clamp untuk panduan ukuran, atasan, dan rok setelah digulir', () => {
    mockWindow(false);
    const { el, animate } = makeFakeElement({ left: 20, top: 40, width: 350, height: 600 });

    // Titik pemicu berada di dalam panel
    revealPanelFromOrigin(el, { x: 300, y: 120 });
    expect(el.dataset.motionOrigin).toBe('280px 80px');
    expect(animate).toHaveBeenCalledTimes(1);
    const [, options] = animate.mock.calls[0] as unknown as [
      Array<Record<string, unknown>>,
      KeyframeAnimationOptions,
    ];
    expect(options.duration).toBe(PANEL_DURATION_MS);
    expect(options.duration).toBe(240);
    expect(options.easing).toBe(MOTION_EASE);

    // Titik pemicu di luar panel setelah scroll ekstrem harus ter-clamp agar panel tidak melompat
    expect(
      computeRelativeOrigin({ left: 20, top: 40, width: 350, height: 600 }, { x: -50, y: 900 }),
    ).toBe('0px 600px');
  });

  it('melewatkan semua animasi gerak/pembesaran saat prefers-reduced-motion aktif', () => {
    mockWindow(true);
    const { el, animate } = makeFakeElement();

    expect(revealDetail(el, { x: 100, y: 200 })).toBeUndefined();
    expect(revealDetail(el)).toBeUndefined();
    expect(revealPanelFromOrigin(el, { x: 100, y: 200 })).toBeUndefined();
    expect(animate).not.toHaveBeenCalled();
  });

  it('global.css memuat easing, scale 0.97, durasi 200ms, tombol disabled, focus-visible, dan reduced-motion', () => {
    const css = fs.readFileSync(
      path.resolve(__dirname, '../src/styles/global.css'),
      'utf8',
    );
    expect(css).toContain('cubic-bezier(0.16, 1, 0.3, 1)');
    expect(css).toContain('scale: 0.97;');
    expect(css).toContain('200ms var(--motion-ease)');
    expect(css).toContain('240ms var(--motion-ease)');
    expect(css).toContain('button:disabled');
    expect(css).toContain(':focus-visible');
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
    expect(css).toContain('filter: brightness(0.92)');
    expect(css).toContain('.page-slide-viewport');
    expect(css).toContain('@keyframes welcome-glass-appear');
  });

  it('resolveRouteTransition menentukan arah maju/mundur/fade/none sesuai urutan menu wali murid & guru', () => {
    expect(PAGE_SLIDE_DURATION_MS).toBe(280);

    // Menu wali murid: Beranda -> Produk -> Keranjang -> Info
    expect(resolveRouteTransition('/beranda', '/katalog', 'store')).toBe('slide-forward');
    expect(resolveRouteTransition('/katalog', '/keranjang', 'store')).toBe('slide-forward');
    expect(resolveRouteTransition('/keranjang', '/katalog', 'store')).toBe('slide-backward');
    expect(resolveRouteTransition('/beranda', '/info-toko', 'store')).toBe('slide-forward');
    expect(resolveRouteTransition('/katalog', '/katalog', 'store')).toBe('none');
    // Masuk/keluar detail tidak boleh memicu animasi ganda di Layout
    expect(resolveRouteTransition('/katalog', '/produk/prod-tas', 'store')).toBe('none');
    expect(resolveRouteTransition('/produk/prod-tas', '/katalog', 'store')).toBe('none');

    // Menu guru: Ringkasan -> Produk -> Pembelian -> Penjualan -> Laporan -> Pengaturan -> Media
    expect(resolveRouteTransition('/admin/pembelian', '/admin/penjualan', 'admin')).toBe(
      'slide-forward',
    );
    expect(resolveRouteTransition('/admin/penjualan', '/admin/pembelian', 'admin')).toBe(
      'slide-backward',
    );
    expect(resolveRouteTransition('/admin/laporan', '/admin/pembelian', 'admin')).toBe(
      'slide-backward',
    );
    expect(resolveRouteTransition('/admin/pengaturan', '/admin/media', 'admin')).toBe(
      'slide-forward',
    );
    expect(resolveRouteTransition('/admin/pembelian', '/admin/pembelian', 'admin')).toBe('none');

    // Lintas area (root)
    expect(resolveRouteTransition('/', '/beranda', 'root')).toBe('slide-forward');
    expect(resolveRouteTransition('/beranda', '/', 'root')).toBe('slide-backward');
    expect(resolveRouteTransition('/info-toko', '/admin/login', 'root')).toBe('fade');
    expect(resolveRouteTransition('/admin/login', '/admin', 'root')).toBe('fade');
    expect(resolveRouteTransition('/beranda', '/katalog', 'root')).toBe('none');
  });

  it('WelcomePage menampilkan desain Glassmorphism v9 dengan loading 2.8 detik, titik dekoratif, dan tombol pelanggan/admin', () => {
    const welcomeSrc = fs.readFileSync(
      path.resolve(__dirname, '../src/pages/WelcomePage.tsx'),
      'utf8',
    );
    const css = fs.readFileSync(
      path.resolve(__dirname, '../src/styles/global.css'),
      'utf8',
    );
    expect(welcomeSrc).toContain('SD IST Imam Syafi');
    expect(welcomeSrc).toContain('Tulungagung');
    expect(welcomeSrc).toContain('أَهْلًا وَسَهْلًا');
    expect(welcomeSrc).toContain('Sedang memuat');
    expect(welcomeSrc).toContain('Masuk sebagai pelanggan');
    expect(welcomeSrc).toContain('Masuk sebagai admin');
    expect(welcomeSrc).toContain('2800');
    expect(welcomeSrc).toContain('aria-hidden="true"');
    expect(css).toContain('rgba(38, 51, 34, 0.63)');
    expect(css).toContain('rgba(38, 51, 34, 0.78)');
    expect(css).toContain('#f1e1cc');
    expect(css).toContain('backdrop-filter: blur(7px)');
    expect(css).toContain('welcome-glass-appear 280ms');
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
  });

  it('global.css dan utilitas mendukung fade-up + blur-to-focus scroll reveal serta counter Ringkasan & Laporan', () => {
    const css = fs.readFileSync(
      path.resolve(__dirname, '../src/styles/global.css'),
      'utf8',
    );
    const dashboardSrc = fs.readFileSync(
      path.resolve(__dirname, '../src/pages/AdminDashboardPage.tsx'),
      'utf8',
    );
    const reportsSrc = fs.readFileSync(
      path.resolve(__dirname, '../src/pages/AdminReportsPage.tsx'),
      'utf8',
    );

    expect(COUNTER_DURATION_MS).toBe(450);
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(1)).toBe(1);
    expect(easeOutCubic(0.5)).toBeGreaterThan(0.8);

    expect(css).toContain('.scroll-reveal-pending');
    expect(css).toContain('.scroll-reveal-visible');
    expect(css).toContain('translate3d(0, 14px, 0)');
    expect(css).toContain('filter: blur(6px)');
    expect(css).toContain('filter: blur(0)');

    expect(dashboardSrc).toContain('AnimatedNumber');
    expect(reportsSrc).toContain('AnimatedNumber');

    mockWindow(true);
    const cleanup = observeScrollReveal(null);
    expect(typeof cleanup).toBe('function');
    cleanup();
  });

  it('mendukung Shared Element, Spring, Morph, Layout FLIP, Rolling Number, dan Exit 150ms', () => {
    mockWindow(false);
    const { el, animate } = makeFakeElement({ left: 0, top: 0, width: 390, height: 320 });

    expect(ENTER_DURATION_MS).toBe(250);
    expect(EXIT_DURATION_MS).toBe(150);
    expect(SPRING_EASE).toContain('linear(');

    revealSharedElement(el, { left: 16, top: 200, width: 160, height: 140 });
    expect(animate).toHaveBeenCalledTimes(1);
    const [, sharedOpts] = animate.mock.calls[0] as unknown as [unknown, KeyframeAnimationOptions];
    expect(sharedOpts.easing).toBe(SPRING_EASE);

    const onDone = vi.fn();
    exitPanelToOrigin(el, { x: 100, y: 200 }, onDone);
    expect(animate).toHaveBeenCalledTimes(2);
    const [, exitOpts] = animate.mock.calls[1] as unknown as [unknown, KeyframeAnimationOptions];
    expect(exitOpts.duration).toBe(150);

    playLayoutFlip(null, new Map());

    const css = fs.readFileSync(
      path.resolve(__dirname, '../src/styles/global.css'),
      'utf8',
    );
    expect(css).toContain('--motion-spring');
    expect(css).toContain('.rolling-digit-strip');
    expect(css).toContain('.welcome-glass-morph-shell');
    expect(css).toContain('.admin-morph-pill');
    expect(css).toContain('150ms');
  });

  it('mendukung indikator navigasi geser mengikuti ikon aktif dan progress auto-slider', () => {
    const css = fs.readFileSync(
      path.resolve(__dirname, '../src/styles/global.css'),
      'utf8',
    );
    const layoutSrc = fs.readFileSync(
      path.resolve(__dirname, '../src/components/Layout.tsx'),
      'utf8',
    );
    const adminLayoutSrc = fs.readFileSync(
      path.resolve(__dirname, '../src/components/AdminLayout.tsx'),
      'utf8',
    );
    const homeSrc = fs.readFileSync(
      path.resolve(__dirname, '../src/pages/HomePage.tsx'),
      'utf8',
    );

    expect(css).toContain('.bottom-nav-indicator');
    expect(css).toContain('.nav-pill-indicator');
    expect(css).toContain('.admin-bottom-nav-indicator');
    expect(css).toContain('.admin-sidebar-indicator');
    expect(css).toContain('activity-dot-progress');

    expect(layoutSrc).toContain('useNavIndicator');
    expect(layoutSrc).toContain('store-bottom-nav-indicator');
    expect(layoutSrc).toContain('desktop-nav-indicator');

    expect(adminLayoutSrc).toContain('useNavIndicator');
    expect(adminLayoutSrc).toContain('admin-bottom-nav-indicator');
    expect(adminLayoutSrc).toContain('admin-sidebar-indicator');

    expect(homeSrc).toContain('4200');
    expect(homeSrc).toContain('4800');
  });
});
