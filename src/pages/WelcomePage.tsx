import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../contexts/StoreContext';
import { buildOptimizedCloudinaryUrl } from '../services/cloudinaryService';
import { prefersReducedMotion } from '../utils/motion';

const LOADING_DURATION_MS = 5000;
const DOT_INTERVAL_MS = 350;

export function WelcomePage() {
  const { settings } = useStore();
  const [reducedMotion] = useState(() => prefersReducedMotion());
  const [isReady, setIsReady] = useState(false);
  const [dotStep, setDotStep] = useState(1);

  const base = import.meta.env.BASE_URL || '/';
  const mobileBgUrl = `${base}assets/welcome/layar-pembuka-mobile-clean.jpg`;
  const desktopBgUrl = `${base}assets/welcome/layar-pembuka-desktop-clean.jpg`;
  const defaultLogoUrl = `${base}assets/v8/ab9da33cd4795399e114beb685dbff2b43007f9474a0db827014e9638089e27b.png`;

  const logoUrl = settings.logo?.url
    ? buildOptimizedCloudinaryUrl(settings.logo.url, { width: 192, crop: 'fit' })
    : defaultLogoUrl;

  // Timer tunggal 5.000 ms (dependency kosong agar tidak reset saat komponen dirender ulang)
  useEffect(() => {
    const doneTimer = window.setTimeout(() => {
      setIsReady(true);
    }, LOADING_DURATION_MS);

    let dotTimer: number | null = null;
    if (!reducedMotion) {
      dotTimer = window.setInterval(() => {
        setDotStep((prev) => (prev >= 3 ? 1 : prev + 1));
      }, DOT_INTERVAL_MS);
    }

    return () => {
      window.clearTimeout(doneTimer);
      if (dotTimer !== null) {
        window.clearInterval(dotTimer);
      }
    };
  }, [reducedMotion]);

  return (
    <div className="welcome-sage-page">
      <div className="welcome-sage-shell" data-welcome-ready={isReady ? 'true' : 'false'}>
        {/* Lapisan 1: Latar fotografi bersih responsif (HP & desktop) */}
        <picture className="welcome-bg-picture welcome-anim-bg" aria-hidden="true">
          <source media="(min-width: 768px)" srcSet={desktopBgUrl} />
          <img
            src={mobileBgUrl}
            alt=""
            className="welcome-bg-img"
            decoding="async"
          />
        </picture>

        {/* Lapisan 2: Motif lengkung Islami transparan */}
        <svg
          className="welcome-arch-svg welcome-anim-bg"
          viewBox="0 0 390 844"
          preserveAspectRatio="xMidYMin slice"
          aria-hidden="true"
        >
          <path
            d="M 195 36 C 170 76, 128 84, 120 118 C 72 130, 56 172, 56 214 C 24 236, 14 274, 14 328 L 14 844 L 376 844 L 376 328 C 376 274, 366 236, 334 214 C 334 172, 318 130, 270 118 C 262 84, 220 76, 195 36 Z"
            fill="none"
            stroke="rgba(255, 255, 255, 0.22)"
            strokeWidth="12"
            strokeLinejoin="round"
          />
        </svg>

        {/* Gradasi lembut bagian atas & bawah agar teks & indikator selalu terbaca */}
        <div className="welcome-sage-scrim" aria-hidden="true" />

        {/* Lapisan 3: Logo, teks kecil, kaligrafi Arab, dan nama sekolah besar */}
        <div className="welcome-sage-header">
          <div className="welcome-sage-brand welcome-anim-logo">
            <img
              src={logoUrl}
              alt="Logo SD IST Imam Syafi'i"
              className="welcome-sage-logo"
              data-testid="welcome-logo"
            />
            <div className="welcome-sage-logo-caption">
              <div>SD IST Imam Syafi&apos;i</div>
              <div>Tulungagung</div>
            </div>
          </div>

          <div
            className="welcome-sage-arabic welcome-anim-arabic"
            dir="rtl"
            lang="ar"
            data-testid="welcome-arabic"
          >
            أَهْلًا وَسَهْلًا
          </div>

          <h1 className="welcome-sage-title welcome-anim-title" data-testid="welcome-title">
            <span>SD IST Imam Syafi&apos;i</span>
            <span>Tulungagung</span>
          </h1>
        </div>

        {/* Lapisan 4: Indikator loading 5 detik / Tombol Jelajahi toko */}
        <div className="welcome-sage-footer">
          {!isReady ? (
            <div className="welcome-loading-block" data-testid="welcome-loading-block">
              <div
                className="welcome-loading-label"
                role="status"
                aria-live="polite"
                data-testid="welcome-loading"
              >
                <span>Sedang memuat</span>
                {!reducedMotion && (
                  <span className="welcome-dots" aria-hidden="true">
                    <span className={dotStep >= 1 ? 'is-on' : ''}>.</span>
                    <span className={dotStep >= 2 ? 'is-on' : ''}>.</span>
                    <span className={dotStep >= 3 ? 'is-on' : ''}>.</span>
                  </span>
                )}
              </div>

              <div
                className="welcome-progress-track"
                role="progressbar"
                aria-label="Memuat toko sekolah"
                aria-valuemin={0}
                aria-valuemax={100}
                data-testid="welcome-progress"
              >
                <div className="welcome-progress-fill" />
              </div>
            </div>
          ) : (
            <Link
              to="/beranda"
              className="welcome-cta-sage"
              data-testid="welcome-explore-btn"
            >
              <span>Jelajahi toko</span>
              <span aria-hidden="true">→</span>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
