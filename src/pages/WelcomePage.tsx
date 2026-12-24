import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../contexts/StoreContext';
import { buildOptimizedCloudinaryUrl } from '../services/cloudinaryService';
import { prefersReducedMotion } from '../utils/motion';

const LOADING_DURATION_MS = 2800;
const DOT_INTERVAL_MS = 350;

export function WelcomePage() {
  const { settings } = useStore();
  const [reducedMotion] = useState(() => prefersReducedMotion());
  const [isReady, setIsReady] = useState(false);
  const [progress, setProgress] = useState(() => (prefersReducedMotion() ? 1 : 0));
  const [dotCount, setDotCount] = useState<1 | 2 | 3>(1);
  const [useFallbackLogo, setUseFallbackLogo] = useState(false);

  const base = import.meta.env.BASE_URL || '/';
  const mobileBgUrl = `${base}assets/welcome/v9-welcome-bg-mobile.jpg`;
  const desktopBgUrl = `${base}assets/welcome/layar-pembuka-desktop-clean.jpg`;
  const defaultLogoUrl = `${base}assets/welcome/logo-welcome-circle.png`;

  const trimmedSettingsLogoUrl = settings.logo?.url
    ? settings.logo.url.includes('res.cloudinary.com') && settings.logo.url.includes('/upload/')
      ? settings.logo.url.replace('/upload/', '/upload/e_trim/f_auto,q_auto,w_264,h_264,c_fit/')
      : buildOptimizedCloudinaryUrl(settings.logo.url, { width: 264, crop: 'fit' })
    : null;

  const logoUrl = !useFallbackLogo && trimmedSettingsLogoUrl ? trimmedSettingsLogoUrl : defaultLogoUrl;

  useEffect(() => {
    let rafId = 0;
    let startTime: number | null = null;

    if (reducedMotion) {
      setProgress(1);
      const timerId = window.setTimeout(() => {
        setIsReady(true);
      }, LOADING_DURATION_MS);

      return () => {
        window.clearTimeout(timerId);
      };
    }

    const tick = (now: number) => {
      if (startTime === null) {
        startTime = now;
      }
      const elapsed = now - startTime;
      const ratio = Math.min(elapsed / LOADING_DURATION_MS, 1);
      setProgress(ratio);

      if (ratio < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        setIsReady(true);
      }
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [reducedMotion]);

  useEffect(() => {
    if (isReady || reducedMotion) return;

    const intervalId = window.setInterval(() => {
      setDotCount((prev) => (prev === 3 ? 1 : ((prev + 1) as 1 | 2 | 3)));
    }, DOT_INTERVAL_MS);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [isReady, reducedMotion]);

  const enterClass = reducedMotion ? '' : 'welcome-glass-enter';

  return (
    <div className="welcome-glass-page">
      <main className="welcome-glass-shell" aria-label="Sambutan Toko SD IST Imam Syafi'i">
        <picture className="welcome-glass-bg" aria-hidden="true">
          <source media="(min-width: 768px)" srcSet={desktopBgUrl} />
          <img
            className="welcome-glass-bg-img"
            src={mobileBgUrl}
            alt=""
            decoding="async"
            fetchPriority="high"
          />
        </picture>

        <header className="welcome-glass-header">
          <div
            className={`welcome-glass-brand ${enterClass}`}
            style={{ '--delay': '50ms' } as CSSProperties}
          >
            <div className="welcome-glass-logo-wrap">
              <img
                className="welcome-glass-logo"
                src={logoUrl}
                alt="Logo SD IST Imam Syafi'i"
                onError={() => setUseFallbackLogo(true)}
              />
            </div>
            <p className="welcome-glass-caption font-segoe-bold">
              SD IST Imam Syafi&apos;i
              <br />
              Tulungagung
            </p>
          </div>

          <p
            className={`welcome-glass-arabic font-farsi-bold ${enterClass}`}
            style={{ '--delay': '120ms' } as CSSProperties}
            lang="ar"
            dir="rtl"
          >
            أَهْلًا وَسَهْلًا
          </p>

          <h1
            className={`welcome-glass-title font-aldhabi ${enterClass}`}
            style={{ '--delay': '190ms' } as CSSProperties}
          >
            SD IST Imam Syafi&apos;i
            <br />
            Tulungagung
          </h1>
        </header>

        <footer className="welcome-glass-footer">
          <div
            className="welcome-glass-morph-shell"
            data-state={isReady ? 'ready' : 'loading'}
          >
            {!isReady ? (
              <div
                id="loading"
                className="welcome-glass-loading-card"
                role="status"
                aria-live="polite"
                aria-label="Sedang memuat"
              >
                <div className="welcome-glass-loading-label font-montserrat">
                  <span>Sedang memuat</span>
                  <span className="welcome-glass-dots" aria-hidden="true">
                    <span className={reducedMotion || dotCount >= 1 ? 'is-on' : ''}>.</span>
                    <span className={reducedMotion || dotCount >= 2 ? 'is-on' : ''}>.</span>
                    <span className={reducedMotion || dotCount >= 3 ? 'is-on' : ''}>.</span>
                  </span>
                </div>
                <div className="welcome-glass-track" aria-hidden="true">
                  <div
                    className="welcome-glass-fill"
                    style={{ transform: `scaleX(${progress})` }}
                  />
                </div>
              </div>
            ) : (
              <div className="welcome-glass-actions">
                <Link
                  to="/beranda"
                  className="welcome-glass-btn welcome-glass-btn-customer font-montserrat"
                  data-testid="welcome-explore-btn"
                >
                  Masuk sebagai pelanggan
                </Link>
                <Link
                  to="/admin"
                  className="welcome-glass-btn welcome-glass-btn-admin font-montserrat"
                  data-testid="welcome-admin-btn"
                >
                  Masuk sebagai admin
                </Link>
              </div>
            )}
          </div>
        </footer>
      </main>
    </div>
  );
}
