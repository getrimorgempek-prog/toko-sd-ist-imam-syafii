import { ArrowLeft } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { exitPanelToOrigin, revealPanelFromOrigin, type MotionPoint } from '../utils/motion';
import { SizeGuideIllustration } from './SizeGuideIllustration';
import type { SizeGuide } from '../types/store';

export interface SizeGuidePanelProps {
  origin?: MotionPoint;
  guide: SizeGuide;
  selectedVariantId: string;
  onClose: () => void;
}

export function SizeGuidePanel({ guide, selectedVariantId, onClose, origin }: SizeGuidePanelProps) {
  const panel = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const isClosingRef = useRef(false);

  const requestClose = useCallback(() => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;
    if (panel.current) {
      exitPanelToOrigin(panel.current, origin, onClose);
    } else {
      onClose();
    }
  }, [onClose, origin]);

  useLayoutEffect(() => {
    isClosingRef.current = false;
    if (panel.current) return revealPanelFromOrigin(panel.current, origin);
  }, [origin]);

  useEffect(() => {
    closeBtn.current?.focus({ preventScroll: true });
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        requestClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [requestClose]);

  const accentClass = `size-guide-accent-${guide.accent}`;

  return (
    <div
      className="size-guide-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="size-guide-title"
      data-testid="size-guide-panel"
      onClick={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
    >
      <div ref={panel} className={`size-guide-panel ${accentClass}`}>
        <div className="size-guide-topbar">
          <button
            ref={closeBtn}
            type="button"
            className="size-guide-back-btn"
            data-testid="close-size-guide-btn"
            onClick={requestClose}
          >
            <ArrowLeft size={16} strokeWidth={2.3} />
            <span>Kembali</span>
          </button>
          <span className={`size-guide-badge badge-${guide.accent}`}>{guide.accent}</span>
        </div>

        <h2 id="size-guide-title" className="size-guide-title font-montserrat">
          {guide.title}
        </h2>
        <div className="size-guide-subtitle">
          {guide.subtitle || 'Panduan ukuran / Sentimeter'}
        </div>

        {guide.isDemoData && (
          <div className="size-guide-demo-note">
            Data contoh demo — angka bukan ukuran resmi. Konfirmasikan titik ukur dengan penjahit
            sebelum penerbitan.
          </div>
        )}

        <div className="size-guide-points-card">
          <div className="size-guide-card-heading font-montserrat">Cara mengukur (dalam cm)</div>
          <SizeGuideIllustration template={guide.template} accent={guide.accent} />
          <div className="size-guide-points-list">
            {guide.points.map((point) => (
              <div key={point.code} className="size-guide-point-item">
                <span className={`size-guide-point-code code-${guide.accent}`}>
                  {point.code}
                </span>
                <div>
                  <strong>{point.label}</strong>
                  <div className="size-guide-point-desc">{point.description}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="size-guide-table-card">
          <div className="size-guide-table-header">
            <span className="size-guide-card-heading font-montserrat">Tabel ukuran</span>
            <span className="size-guide-unit">
              {guide.isDemoData ? 'Data contoh · cm' : 'cm'}
            </span>
          </div>

          <div className="size-guide-table-wrap">
            <table className="size-guide-table">
              <thead>
                <tr>
                  <th>Ukuran</th>
                  {guide.columns.map((col) => (
                    <th key={col.key}>{col.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {guide.rows.map((row) => {
                  const isActive = row.variantId === selectedVariantId;
                  return (
                    <tr
                      key={row.variantId}
                      data-active={isActive ? 'true' : 'false'}
                      className={isActive ? 'size-guide-row-active' : ''}
                    >
                      <td>
                        <strong>{row.sizeLabel}</strong>
                        {isActive && <span className="size-guide-active-tag"> Dipilih</span>}
                      </td>
                      {guide.columns.map((col) => (
                        <td key={col.key}>{row.values[col.key] || '—'}</td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {guide.toleranceNote && (
            <p className="size-guide-note">{guide.toleranceNote}</p>
          )}
        </div>

        <button
          type="button"
          className="detail-cta-btn"
          style={{ marginTop: 18 }}
          onClick={onClose}
        >
          Tutup &amp; lanjut pilih ukuran
        </button>
      </div>
    </div>
  );
}
