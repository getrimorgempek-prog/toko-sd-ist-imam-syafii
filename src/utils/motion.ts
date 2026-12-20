import type { CSSProperties } from 'react';

export interface MotionPoint {
  x: number;
  y: number;
}

export const MOTION_EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';
export const DETAIL_DURATION_MS = 280;
export const FADE_DURATION_MS = 220;
export const PANEL_DURATION_MS = 240;
export const PAGE_SLIDE_DURATION_MS = 280;
export const STAGGER_DURATION_MS = 240;
export const STAGGER_STEP_MS = 50;
export const MAX_VISIBLE_STAGGER = 8;

export const STORE_TAB_ORDER = ['/beranda', '/katalog', '/keranjang', '/info-toko'] as const;
export const ADMIN_TAB_ORDER = [
  '/admin',
  '/admin/produk',
  '/admin/pembelian',
  '/admin/penjualan',
  '/admin/laporan',
  '/admin/pengaturan',
  '/admin/media',
] as const;

export type RouteArea = 'welcome' | 'store' | 'login' | 'admin';
export type TransitionScope = 'root' | 'store' | 'admin';
export type PageTransitionDirection = 'slide-forward' | 'slide-backward' | 'fade' | 'none';

export function normalizePathname(pathname: string): string {
  const clean = pathname.split('?')[0].split('#')[0];
  if (clean.length > 1 && clean.endsWith('/')) {
    return clean.slice(0, -1);
  }
  return clean || '/';
}

export function classifyRouteArea(pathname: string): RouteArea {
  const clean = normalizePathname(pathname);
  if (clean === '/') return 'welcome';
  if (clean === '/admin/login') return 'login';
  if (clean === '/admin' || clean.startsWith('/admin/')) return 'admin';
  return 'store';
}

export function resolveRouteTransition(
  fromPath: string,
  toPath: string,
  scope: TransitionScope,
): PageTransitionDirection {
  const from = normalizePathname(fromPath);
  const to = normalizePathname(toPath);
  if (from === to) return 'none';

  if (scope === 'store') {
    // Biarkan transisi detail produk dari kartu (revealDetail) & stagger katalog berjalan tunggal
    if (from.startsWith('/produk/') || to.startsWith('/produk/')) {
      return 'none';
    }
    const fromIdx = STORE_TAB_ORDER.indexOf(from as (typeof STORE_TAB_ORDER)[number]);
    const toIdx = STORE_TAB_ORDER.indexOf(to as (typeof STORE_TAB_ORDER)[number]);
    if (fromIdx === -1 || toIdx === -1) return 'none';
    return toIdx > fromIdx ? 'slide-forward' : 'slide-backward';
  }

  if (scope === 'admin') {
    const fromIdx = ADMIN_TAB_ORDER.indexOf(from as (typeof ADMIN_TAB_ORDER)[number]);
    const toIdx = ADMIN_TAB_ORDER.indexOf(to as (typeof ADMIN_TAB_ORDER)[number]);
    if (fromIdx === -1 || toIdx === -1) return 'none';
    return toIdx > fromIdx ? 'slide-forward' : 'slide-backward';
  }

  // scope === 'root': hanya tangani perpindahan lintas area
  const fromArea = classifyRouteArea(from);
  const toArea = classifyRouteArea(to);
  if (fromArea === toArea) return 'none';
  if (fromArea === 'welcome' && toArea === 'store') return 'slide-forward';
  if (fromArea === 'store' && toArea === 'welcome') return 'slide-backward';
  return 'fade';
}

const INTERACTIVE_PRESS_SELECTOR = [
  'button',
  'a.btn',
  '.bottom-nav a',
  '.admin-bottom-nav a',
  'a.category-hero-card',
  'a.v7-product-card',
  'a.home-product-card',
  'a[class*="cta"]',
  '.detail-back-fab',
  '.v7-back-link',
  '.bundle-guide-link',
  '.detail-guide-link',
].join(', ');

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function centerOf(element: Element): MotionPoint {
  const bounds = element.getBoundingClientRect();
  return {
    x: bounds.left + bounds.width / 2,
    y: bounds.top + bounds.height / 2,
  };
}

function clamp(value: number, min: number, max: number): number {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function computeRelativeOrigin(
  bounds: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>,
  point?: MotionPoint,
): string {
  if (!point || bounds.width <= 0 || bounds.height <= 0) {
    return '50% 15%';
  }
  const relX = clamp(point.x - bounds.left, 0, bounds.width);
  const relY = clamp(point.y - bounds.top, 0, bounds.height);
  return `${Math.round(relX)}px ${Math.round(relY)}px`;
}

export function shouldStagger(index: number): boolean {
  return index >= 0 && index < MAX_VISIBLE_STAGGER;
}

export function getStaggerStyle(index: number): CSSProperties | undefined {
  if (!shouldStagger(index)) return undefined;
  return { animationDelay: `${index * STAGGER_STEP_MS}ms` };
}

/**
 * Menampilkan detail produk:
 * - Dari kartu (origin tersedia): 280 ms dari arah kartu dengan cubic-bezier(0.16, 1, 0.3, 1).
 * - Dari URL langsung (origin tidak ada): fade-in ringan tanpa geser/scale.
 */
export function revealDetail(
  element: HTMLElement,
  origin?: MotionPoint,
): (() => void) | undefined {
  if (prefersReducedMotion() || typeof element.animate !== 'function') {
    return undefined;
  }

  if (!origin) {
    const fadeAnim = element.animate(
      [{ opacity: 0 }, { opacity: 1 }],
      {
        duration: FADE_DURATION_MS,
        easing: MOTION_EASE,
      },
    );
    return () => fadeAnim.cancel();
  }

  const bounds = element.getBoundingClientRect();
  const transformOrigin = computeRelativeOrigin(bounds, origin);
  const viewCenterX = (typeof window !== 'undefined' ? window.innerWidth : bounds.width || 390) / 2;
  const viewCenterY = (typeof window !== 'undefined' ? window.innerHeight : bounds.height || 810) / 2;
  const dx = clamp((origin.x - viewCenterX) * 0.08, -20, 20);
  const dy = clamp((origin.y - viewCenterY) * 0.08, -20, 20);

  const animation = element.animate(
    [
      {
        opacity: 0,
        transformOrigin,
        transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(0.96)`,
      },
      {
        opacity: 1,
        transformOrigin,
        transform: 'translate3d(0px, 0px, 0) scale(1)',
      },
    ],
    {
      duration: DETAIL_DURATION_MS,
      easing: MOTION_EASE,
    },
  );
  return () => animation.cancel();
}

/**
 * Menampilkan panel modal/panduan ukuran dari pusat tombol pemicu.
 */
export function revealPanelFromOrigin(
  element: HTMLElement,
  origin?: MotionPoint,
): (() => void) | undefined {
  if (prefersReducedMotion() || typeof element.animate !== 'function') {
    return undefined;
  }

  const bounds = element.getBoundingClientRect();
  const transformOrigin = computeRelativeOrigin(bounds, origin);
  element.dataset.motionOrigin = transformOrigin;

  const animation = element.animate(
    [
      { opacity: 0, transformOrigin, transform: 'scale(0.92)' },
      { opacity: 1, transformOrigin, transform: 'scale(1)' },
    ],
    {
      duration: PANEL_DURATION_MS,
      easing: MOTION_EASE,
    },
  );
  return () => animation.cancel();
}

export function revealFrom(
  element: HTMLElement,
  point?: MotionPoint,
  panel = false,
): (() => void) | undefined {
  return panel ? revealPanelFromOrigin(element, point) : revealDetail(element, point);
}

function isDisabledControl(el: Element): boolean {
  if (el instanceof HTMLButtonElement && el.disabled) return true;
  if (el.getAttribute('aria-disabled') === 'true') return true;
  if (el.hasAttribute('disabled')) return true;
  return false;
}

/**
 * Feedback tekan instan (scale 0.97 + sedikit menggelap) berbasis pointer events
 * agar respons mulai tepat saat jari menyentuh dan langsung kembali saat dilepas/dibatalkan.
 */
export function installPressFeedback(root: Document = document): () => void {
  let pressedEl: HTMLElement | null = null;

  function clearPressed() {
    if (pressedEl) {
      delete pressedEl.dataset.pressed;
      pressedEl = null;
    }
  }

  function handlePointerDown(event: PointerEvent) {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const candidate = target.closest(INTERACTIVE_PRESS_SELECTOR);
    if (!(candidate instanceof HTMLElement) || isDisabledControl(candidate)) {
      clearPressed();
      return;
    }
    if (pressedEl && pressedEl !== candidate) {
      delete pressedEl.dataset.pressed;
    }
    pressedEl = candidate;
    candidate.dataset.pressed = 'true';
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const candidate = target.closest(INTERACTIVE_PRESS_SELECTOR);
    if (!(candidate instanceof HTMLElement) || isDisabledControl(candidate)) return;
    pressedEl = candidate;
    candidate.dataset.pressed = 'true';
  }

  root.addEventListener('pointerdown', handlePointerDown, { passive: true });
  root.addEventListener('pointerup', clearPressed, { passive: true });
  root.addEventListener('pointercancel', clearPressed, { passive: true });
  root.addEventListener('dragstart', clearPressed, { passive: true });
  root.addEventListener('scroll', clearPressed, { passive: true, capture: true });
  root.addEventListener('keydown', handleKeyDown, { passive: true });
  root.addEventListener('keyup', clearPressed, { passive: true });
  root.addEventListener('blur', clearPressed, { passive: true });
  window.addEventListener('blur', clearPressed);

  return () => {
    clearPressed();
    root.removeEventListener('pointerdown', handlePointerDown);
    root.removeEventListener('pointerup', clearPressed);
    root.removeEventListener('pointercancel', clearPressed);
    root.removeEventListener('dragstart', clearPressed);
    root.removeEventListener('scroll', clearPressed, { capture: true });
    root.removeEventListener('keydown', handleKeyDown);
    root.removeEventListener('keyup', clearPressed);
    root.removeEventListener('blur', clearPressed);
    window.removeEventListener('blur', clearPressed);
  };
}
