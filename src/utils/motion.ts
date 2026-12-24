import type { CSSProperties } from 'react';

export interface MotionPoint {
  x: number;
  y: number;
}

export interface MotionRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export const MOTION_EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';
export const SPRING_EASE =
  'linear(0, 0.009, 0.035 2.1%, 0.141 4.4%, 0.723 12.9%, 0.938 16.7%, 1.017, 1.077, 1.107, 1.114 27%, 1.104 29.7%, 1.018 40.3%, 0.996 46%, 0.989 52.3%, 1)';
export const DETAIL_DURATION_MS = 280;
export const FADE_DURATION_MS = 220;
export const PANEL_DURATION_MS = 240;
export const ENTER_DURATION_MS = 250;
export const EXIT_DURATION_MS = 150;
export const SHARED_ELEMENT_DURATION_MS = 320;
export const LAYOUT_FLIP_DURATION_MS = 280;
export const PAGE_SLIDE_DURATION_MS = 280;
export const STAGGER_DURATION_MS = 240;
export const STAGGER_STEP_MS = 50;
export const MAX_VISIBLE_STAGGER = 8;
export const COUNTER_DURATION_MS = 450;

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

export function rectOf(element: Element): MotionRect {
  const bounds = element.getBoundingClientRect();
  return {
    left: bounds.left,
    top: bounds.top,
    width: bounds.width,
    height: bounds.height,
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

/**
 * Shared element FLIP: foto/kartu produk membesar halus dari posisi asalnya
 * ke area hero halaman detail produk dengan kurva spring.
 */
export function revealSharedElement(
  element: HTMLElement,
  sourceRect?: MotionRect,
): (() => void) | undefined {
  if (
    !sourceRect ||
    sourceRect.width <= 0 ||
    sourceRect.height <= 0 ||
    prefersReducedMotion() ||
    typeof element.animate !== 'function'
  ) {
    return undefined;
  }

  const targetRect = element.getBoundingClientRect();
  if (targetRect.width <= 0 || targetRect.height <= 0) {
    return undefined;
  }

  const dx = sourceRect.left - targetRect.left;
  const dy = sourceRect.top - targetRect.top;
  const sx = clamp(sourceRect.width / targetRect.width, 0.2, 2);
  const sy = clamp(sourceRect.height / targetRect.height, 0.2, 2);

  const animation = element.animate(
    [
      {
        transformOrigin: 'top left',
        transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`,
        borderRadius: '18px',
        opacity: 0.92,
      },
      {
        transformOrigin: 'top left',
        transform: 'translate3d(0px, 0px, 0) scale(1, 1)',
        borderRadius: '0px',
        opacity: 1,
      },
    ],
    {
      duration: SHARED_ELEMENT_DURATION_MS,
      easing: SPRING_EASE,
    },
  );
  return () => animation.cancel();
}

/**
 * Exit animation (150ms, lebih cepat dari enter 250ms) ke titik asal pemicu.
 */
export function exitPanelToOrigin(
  element: HTMLElement,
  origin?: MotionPoint,
  onDone?: () => void,
): (() => void) | undefined {
  if (prefersReducedMotion() || typeof element.animate !== 'function') {
    onDone?.();
    return undefined;
  }

  const bounds = element.getBoundingClientRect();
  const transformOrigin = computeRelativeOrigin(bounds, origin);
  const animation = element.animate(
    [
      { opacity: 1, transformOrigin, transform: 'scale(1)' },
      { opacity: 0, transformOrigin, transform: 'scale(0.94)' },
    ],
    {
      duration: EXIT_DURATION_MS,
      easing: MOTION_EASE,
      fill: 'forwards',
    },
  );
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    onDone?.();
  };
  animation.onfinish = finish;
  const fallbackTimer = globalThis.setTimeout(finish, EXIT_DURATION_MS + 20);
  return () => {
    globalThis.clearTimeout(fallbackTimer);
    animation.cancel();
  };
}

export function captureFlipRects(container: HTMLElement | null): Map<string, MotionRect> {
  const map = new Map<string, MotionRect>();
  if (!container) return map;
  const nodes = container.querySelectorAll('[data-flip-id]');
  nodes.forEach((node) => {
    const id = node.getAttribute('data-flip-id');
    if (id) {
      map.set(id, rectOf(node));
    }
  });
  return map;
}

/**
 * Layout animation FLIP: item yang bertahan bergeser halus ke posisi barunya
 * saat daftar difilter atau ada item yang dihapus.
 */
export function playLayoutFlip(
  container: HTMLElement | null,
  prevRects: Map<string, MotionRect>,
): void {
  if (
    !container ||
    prevRects.size === 0 ||
    prefersReducedMotion() ||
    typeof HTMLElement === 'undefined'
  ) {
    return;
  }
  const nodes = container.querySelectorAll('[data-flip-id]');
  nodes.forEach((node) => {
    if (!(node instanceof HTMLElement) || typeof node.animate !== 'function') return;
    const id = node.getAttribute('data-flip-id');
    if (!id) return;
    const prev = prevRects.get(id);
    if (!prev) return;
    const next = node.getBoundingClientRect();
    const dx = prev.left - next.left;
    const dy = prev.top - next.top;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
    node.animate(
      [
        { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)` },
        { transform: 'translate3d(0px, 0px, 0)' },
      ],
      {
        duration: LAYOUT_FLIP_DURATION_MS,
        easing: SPRING_EASE,
      },
    );
  });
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

export function easeOutCubic(progress: number): number {
  const t = clamp(progress, 0, 1);
  return 1 - Math.pow(1 - t, 3);
}

const SCROLL_REVEAL_SELECTOR = [
  '.admin-summary-hero',
  '.admin-v8-card',
  '.admin-v8-row-card',
  '.admin-v8-cta',
  '.home-featured-section',
  '.home-activity-section',
  '.home-product-card',
  '.category-hero-card',
  '.cart-v8-card',
  '.info-v8-card',
].join(', ');

/**
 * Mengamati kartu & seksi di dalam container agar melakukan fade-up + blur-to-focus
 * saat bergeser masuk ke viewport (baik saat menggulir ke bawah maupun ke atas).
 */
export function observeScrollReveal(container: HTMLElement | null): () => void {
  if (
    !container ||
    prefersReducedMotion() ||
    typeof IntersectionObserver === 'undefined'
  ) {
    return () => {};
  }

  const observed = new WeakSet<HTMLElement>();
  let rafId = 0;

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const el = entry.target;
        if (!(el instanceof HTMLElement)) continue;
        if (entry.isIntersecting) {
          el.classList.remove('scroll-reveal-pending');
          el.classList.add('scroll-reveal-visible');
        } else {
          el.classList.remove('scroll-reveal-visible');
          el.classList.add('scroll-reveal-pending');
        }
      }
    },
    { threshold: 0.04, rootMargin: '0px 0px -10px 0px' },
  );

  function scanTargets() {
    if (!container) return;
    const nodes = container.querySelectorAll(SCROLL_REVEAL_SELECTOR);
    const viewportH = window.innerHeight || 810;

    nodes.forEach((node) => {
      if (!(node instanceof HTMLElement) || observed.has(node)) return;
      if (
        node.classList.contains('motion-item') ||
        node.closest('[role="dialog"], .catalog-glass-overlay')
      ) {
        return;
      }
      observed.add(node);
      const rect = node.getBoundingClientRect();
      const inView = rect.top < viewportH && rect.bottom > 0;
      node.classList.add('scroll-reveal-pending');
      if (inView) {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            node.classList.remove('scroll-reveal-pending');
            node.classList.add('scroll-reveal-visible');
          });
        });
      }
      observer.observe(node);
    });
  }

  scanTargets();

  const mutationObserver =
    typeof MutationObserver !== 'undefined'
      ? new MutationObserver(() => {
          if (rafId) cancelAnimationFrame(rafId);
          rafId = requestAnimationFrame(scanTargets);
        })
      : null;

  mutationObserver?.observe(container, { childList: true, subtree: true });

  return () => {
    if (rafId) cancelAnimationFrame(rafId);
    observer.disconnect();
    mutationObserver?.disconnect();
  };
}
