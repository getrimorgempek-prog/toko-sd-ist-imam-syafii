import { Component, createRef, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import {
  FADE_DURATION_MS,
  MOTION_EASE,
  PAGE_SLIDE_DURATION_MS,
  prefersReducedMotion,
  resolveRouteTransition,
  type PageTransitionDirection,
  type TransitionScope,
} from '../utils/motion';

interface SlideSnapshot {
  direction: PageTransitionDirection;
  fromPath: string;
  toPath: string;
  ghost: HTMLElement | null;
  prevScrollY: number;
}

interface SlideStageProps {
  scope: TransitionScope;
  pathname: string;
  className?: string;
  testId?: string;
  children: ReactNode;
}

function sanitizeGhostNode(node: HTMLElement): HTMLElement {
  const clone = node.cloneNode(true) as HTMLElement;
  clone.removeAttribute('id');
  clone.removeAttribute('data-testid');
  clone.setAttribute('aria-hidden', 'true');
  (clone as HTMLElement & { inert: boolean }).inert = true;
  clone.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
  clone.querySelectorAll('[data-testid]').forEach((el) => el.removeAttribute('data-testid'));
  return clone;
}

/**
 * Menggeser halaman keluar (DOM ghost inert) dan halaman masuk secara serentak
 * tanpa pernah memicu ulang effect React, penyimpanan transaksi, atau perubahan stok.
 */
class SlideStage extends Component<SlideStageProps> {
  private viewportRef = createRef<HTMLDivElement>();
  private currentRef = createRef<HTMLDivElement>();
  private ghostHostRef = createRef<HTMLDivElement>();
  private activeAnims: Animation[] = [];
  private cleanupTimer: number | null = null;

  private stopActiveAnimations() {
    if (this.cleanupTimer !== null) {
      window.clearTimeout(this.cleanupTimer);
      this.cleanupTimer = null;
    }
    for (const anim of this.activeAnims) {
      try {
        anim.cancel();
      } catch {
        // Abaikan jika animasi sudah dibersihkan browser
      }
    }
    this.activeAnims = [];
    const ghostHost = this.ghostHostRef.current;
    if (ghostHost) {
      ghostHost.innerHTML = '';
    }
    const viewport = this.viewportRef.current;
    if (viewport) {
      viewport.classList.remove('is-sliding');
    }
  }

  override getSnapshotBeforeUpdate(prevProps: SlideStageProps): SlideSnapshot | null {
    if (prevProps.pathname === this.props.pathname) return null;

    const direction = resolveRouteTransition(
      prevProps.pathname,
      this.props.pathname,
      this.props.scope,
    );

    if (direction === 'none' || prefersReducedMotion()) {
      return {
        direction: 'none',
        fromPath: prevProps.pathname,
        toPath: this.props.pathname,
        ghost: null,
        prevScrollY: 0,
      };
    }

    let ghost: HTMLElement | null = null;
    if (
      (direction === 'slide-forward' || direction === 'slide-backward') &&
      this.currentRef.current
    ) {
      ghost = sanitizeGhostNode(this.currentRef.current);
    }

    return {
      direction,
      fromPath: prevProps.pathname,
      toPath: this.props.pathname,
      ghost,
      prevScrollY: typeof window !== 'undefined' ? window.scrollY : 0,
    };
  }

  override componentDidUpdate(_prevProps: SlideStageProps, _prevState: unknown, snapshot: SlideSnapshot | null) {
    if (!snapshot) return;

    const viewport = this.viewportRef.current;
    const current = this.currentRef.current;
    const ghostHost = this.ghostHostRef.current;

    // Pastikan navigasi cepat 3+ menu membatalkan animasi & ghost sebelumnya seketika
    this.stopActiveAnimations();

    if (viewport) {
      viewport.dataset.lastTransitionDir = snapshot.direction;
      viewport.dataset.lastTransitionFrom = snapshot.fromPath;
      viewport.dataset.lastTransitionTo = snapshot.toPath;
    }

    if (snapshot.direction === 'none' || !current || typeof current.animate !== 'function') {
      if (snapshot.direction !== 'none' && typeof window !== 'undefined') {
        window.scrollTo(0, 0);
      }
      return;
    }

    if (snapshot.direction === 'fade') {
      window.scrollTo(0, 0);
      const fadeAnim = current.animate(
        [{ opacity: 0 }, { opacity: 1 }],
        { duration: FADE_DURATION_MS, easing: MOTION_EASE },
      );
      this.activeAnims = [fadeAnim];
      fadeAnim.onfinish = () => {
        if (this.activeAnims.includes(fadeAnim)) {
          this.stopActiveAnimations();
        }
      };
      return;
    }

    // Slide penuh sesuai arah menu (maju: 100% -> 0 / 0 -> -100%; mundur: sebaliknya)
    if (!viewport || !ghostHost || !snapshot.ghost) {
      window.scrollTo(0, 0);
      return;
    }

    const forward = snapshot.direction === 'slide-forward';
    const incomingStart = forward ? 'translate3d(100%, 0, 0)' : 'translate3d(-100%, 0, 0)';
    const outgoingEnd = forward ? 'translate3d(-100%, 0, 0)' : 'translate3d(100%, 0, 0)';

    if (snapshot.prevScrollY > 0) {
      snapshot.ghost.style.marginTop = `-${snapshot.prevScrollY}px`;
    }
    ghostHost.appendChild(snapshot.ghost);
    viewport.classList.add('is-sliding');
    window.scrollTo(0, 0);

    const inAnim = current.animate(
      [{ transform: incomingStart }, { transform: 'translate3d(0, 0, 0)' }],
      { duration: PAGE_SLIDE_DURATION_MS, easing: MOTION_EASE },
    );
    const outAnim = snapshot.ghost.animate(
      [{ transform: 'translate3d(0, 0, 0)' }, { transform: outgoingEnd }],
      { duration: PAGE_SLIDE_DURATION_MS, easing: MOTION_EASE },
    );

    this.activeAnims = [inAnim, outAnim];
    inAnim.onfinish = () => {
      if (this.activeAnims.includes(inAnim)) {
        this.stopActiveAnimations();
      }
    };
    this.cleanupTimer = window.setTimeout(() => {
      this.stopActiveAnimations();
    }, PAGE_SLIDE_DURATION_MS + 120);
  }

  override componentWillUnmount() {
    this.stopActiveAnimations();
  }

  override render() {
    const { className, testId, children } = this.props;
    return (
      <div
        ref={this.viewportRef}
        className={['page-slide-viewport', className].filter(Boolean).join(' ')}
        data-testid={testId}
        data-transition-scope={this.props.scope}
      >
        <div ref={this.ghostHostRef} className="page-slide-ghost-host" aria-hidden="true" />
        <div ref={this.currentRef} className="page-slide-current">
          {children}
        </div>
      </div>
    );
  }
}

export interface PageSlideTransitionProps {
  scope: TransitionScope;
  className?: string;
  testId?: string;
  children: ReactNode;
}

export function PageSlideTransition({
  scope,
  className,
  testId,
  children,
}: PageSlideTransitionProps) {
  const location = useLocation();
  return (
    <SlideStage
      scope={scope}
      pathname={location.pathname}
      className={className}
      testId={testId}
    >
      {children}
    </SlideStage>
  );
}
