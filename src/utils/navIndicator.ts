import { useLayoutEffect, useRef, useState, type RefObject } from 'react';

export interface NavIndicatorState {
  left: number;
  top: number;
  width: number;
  height: number;
  ready: boolean;
  animated: boolean;
}

const INITIAL_STATE: NavIndicatorState = {
  left: 0,
  top: 0,
  width: 0,
  height: 0,
  ready: false,
  animated: false,
};

/**
 * Mengukur posisi tab/menu aktif (`a.active`) relatif terhadap container `<nav>`
 * sehingga indikator aktif dapat bergeser mulus mengikuti ikon menu tanpa
 * meluncur dari posisi (0, 0) pada render pertama.
 */
export function useNavIndicator(
  navRef: RefObject<HTMLElement | null>,
  activeKey: string,
): NavIndicatorState {
  const [state, setState] = useState<NavIndicatorState>(INITIAL_STATE);
  const hasPlacedRef = useRef(false);

  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) return;

    function measure() {
      const container = navRef.current;
      if (!container) return;
      const activeEl = container.querySelector('a.active') as HTMLElement | null;
      if (!activeEl) {
        setState((prev) => (prev.ready ? { ...prev, ready: false } : prev));
        return;
      }

      const navRect = container.getBoundingClientRect();
      const itemRect = activeEl.getBoundingClientRect();
      if (navRect.width === 0 && navRect.height === 0) {
        return;
      }

      const left = itemRect.left - navRect.left;
      const top = itemRect.top - navRect.top;
      const width = itemRect.width;
      const height = itemRect.height;
      const shouldAnimate = hasPlacedRef.current;
      hasPlacedRef.current = true;

      setState({
        left,
        top,
        width,
        height,
        ready: true,
        animated: shouldAnimate,
      });
    }

    measure();
    const rafId = requestAnimationFrame(measure);
    window.addEventListener('resize', measure);

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    resizeObserver?.observe(nav);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', measure);
      resizeObserver?.disconnect();
    };
  }, [navRef, activeKey]);

  return state;
}
