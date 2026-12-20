import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../contexts/StoreContext';
import { buildOptimizedCloudinaryUrl } from '../services/cloudinaryService';
import { prefersReducedMotion } from '../utils/motion';

const V8_WELCOME_HERO =
  '/assets/v8/7106d2267f0fa7f60605733bf95fd028bd8ff3419dee1b3fb005c5073a14ddbc.png';
const V8_SCHOOL_LOGO =
  '/assets/v8/ab9da33cd4795399e114beb685dbff2b43007f9474a0db827014e9638089e27b.png';

type WelcomePhase = 'intro' | 'exiting' | 'main';

export function WelcomePage() {
  const { settings, banners, isDemo } = useStore();
  const heroImgRef = useRef<HTMLImageElement>(null);
  const [photoReady, setPhotoReady] = useState(false);
  const [phase, setPhase] = useState<WelcomePhase>('intro');

  const activeBanner = banners.find((b) => b.active) || banners[0];
  const heroImageUrl = activeBanner?.image?.url
    ? buildOptimizedCloudinaryUrl(activeBanner.image.url, { width: 1080, crop: 'limit' })
    : V8_WELCOME_HERO;

  const logoUrl = settings.logo?.url
    ? buildOptimizedCloudinaryUrl(settings.logo.url, { width: 192, crop: 'fit' })
    : V8_SCHOOL_LOGO;

  useEffect(() => {
    setPhotoReady(false);
    if (heroImgRef.current?.complete && heroImgRef.current.naturalWidth > 0) {
      setPhotoReady(true);
    }
  }, [heroImageUrl]);

  useEffect(() => {
    if (prefersReducedMotion()) {
      const reducedTimer = window.setTimeout(() => setPhase('main'), 1200);
      return () => window.clearTimeout(reducedTimer);
    }
    const exitTimer = window.setTimeout(() => setPhase('exiting'), 1490);
    const mainTimer = window.setTimeout(() => setPhase('main'), 1750);
    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(mainTimer);
    };
  }, []);

  const showHero = phase === 'main' && photoReady;

  return (
    <div className="welcome-page">
      <div className="welcome-shell" data-welcome-phase={phase}>
        {/* Layer intro: logo sekolah + ucapan di latar navy solid; fade-out bersih sebelum foto tampil */}
        {phase !== 'main' && (
          <div
            className={`welcome-intro-stage ${phase === 'exiting' ? 'is-exiting' : ''}`}
            data-testid="welcome-intro-stage"
            data-phase={phase}
          >
            <img
              src={logoUrl}
              alt="Logo SD IST Imam Syafi'i"
              className="welcome-center-logo welcome-seq-1"
              data-testid="welcome-logo"
            />
            <p className="welcome-greeting welcome-seq-2" data-testid="welcome-greeting">
              AHLAN WASAHLAN DI SD IST IMAM SYAFI&apos;I
            </p>
          </div>
        )}

        <div className="welcome-hero">
          <img
            ref={heroImgRef}
            src={heroImageUrl}
            alt="Siswa SD IST Imam Syafi'i mengenakan seragam sekolah"
            className={`welcome-hero-img ${showHero ? 'is-visible' : ''}`}
            onLoad={() => setPhotoReady(true)}
            onError={() => setPhotoReady(true)}
          />
          <div className="welcome-hero-scrim" aria-hidden="true" />

          {isDemo && (
            <span
              className="welcome-demo-pill welcome-demo-corner"
              title="Data contoh lokal — belum terhubung Firebase"
            >
              Mode Demo
            </span>
          )}
        </div>

        <div className="welcome-content">
          {phase === 'main' && (
            <>
              <div className="welcome-brand-copy welcome-main-copy">
                <h1 className="welcome-title">
                  <span>Toko SD IST</span>
                  <span>Imam Syafi’i</span>
                </h1>
                <p className="welcome-subtitle">Pilih dari rumah, ambil di sekolah.</p>
              </div>

              <Link
                to="/beranda"
                className="welcome-cta welcome-main-cta"
                data-testid="welcome-explore-btn"
              >
                <span>Jelajahi toko</span>
                <span aria-hidden="true">→</span>
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
