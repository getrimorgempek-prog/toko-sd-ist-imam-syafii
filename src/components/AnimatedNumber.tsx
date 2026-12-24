import { useEffect, useRef, useState } from 'react';
import {
  COUNTER_DURATION_MS,
  prefersReducedMotion,
} from '../utils/motion';

export interface AnimatedNumberProps {
  value: number;
  format?: (val: number) => string;
  durationMs?: number;
}

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

export function AnimatedNumber({
  value,
  format = (v) => String(Math.round(v)),
  durationMs = COUNTER_DURATION_MS,
}: AnimatedNumberProps) {
  const reduced = prefersReducedMotion();
  const targetText = format(value);
  const [rolling, setRolling] = useState<boolean>(() => !reduced);
  const [rolledIn, setRolledIn] = useState<boolean>(() => reduced);
  const prevValueRef = useRef<number | null>(null);

  useEffect(() => {
    if (prefersReducedMotion()) {
      setRolling(false);
      setRolledIn(true);
      prevValueRef.current = value;
      return;
    }

    if (prevValueRef.current === value && !rolling) {
      return;
    }
    prevValueRef.current = value;

    setRolling(true);
    setRolledIn(false);

    let raf1 = 0;
    let raf2 = 0;
    let settleTimer = 0;

    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        setRolledIn(true);
      });
    });

    settleTimer = window.setTimeout(() => {
      setRolling(false);
    }, durationMs + 70);

    return () => {
      if (raf1) cancelAnimationFrame(raf1);
      if (raf2) cancelAnimationFrame(raf2);
      if (settleTimer) window.clearTimeout(settleTimer);
    };
  }, [value, durationMs]);

  if (!rolling || reduced) {
    return <span className="rolling-number">{targetText}</span>;
  }

  return (
    <span className="rolling-number" aria-label={targetText}>
      {Array.from(targetText).map((char, idx) => {
        if (char < '0' || char > '9') {
          return (
            <span key={`sep-${idx}`} aria-hidden="true">
              {char}
            </span>
          );
        }
        const digit = Number(char);
        const shiftPercent = rolledIn ? -(digit * 10) : 0;
        return (
          <span key={`dig-${idx}`} className="rolling-digit-window" aria-hidden="true">
            <span
              className="rolling-digit-strip"
              style={{
                transform: `translate3d(0, ${shiftPercent}%, 0)`,
                transitionDuration: `${durationMs}ms`,
                transitionDelay: `${Math.min(idx * 22, 120)}ms`,
              }}
            >
              {DIGITS.map((d) => (
                <span key={d} className="rolling-digit-cell">
                  {d}
                </span>
              ))}
            </span>
          </span>
        );
      })}
    </span>
  );
}
