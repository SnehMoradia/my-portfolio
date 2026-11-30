import { useEffect, useState } from 'react';

interface LoadingScreenProps {
  onComplete?: () => void;
}

export default function LoadingScreen({ onComplete }: LoadingScreenProps) {
  const [progress, setProgress] = useState(() =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 100 : 0,
  );
  const [isFading, setIsFading] = useState(() =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;

    if (prefersReducedMotion) {
      const doneTimer = window.setTimeout(() => {
        onComplete?.();
      }, 150);
      return () => window.clearTimeout(doneTimer);
    }

    const startTime = performance.now();
    const duration = 900;
    let rafId = 0;
    let fadeTimer = 0;
    let fontsReady = !('fonts' in document);

    if ('fonts' in document) {
      void document.fonts.ready.then(() => {
        fontsReady = true;
      });
    }

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const ratio = Math.min(elapsed / duration, 1);
      // Ease-out cubic for smooth deceleration
      const eased = 1 - Math.pow(1 - ratio, 3);
      setProgress(Math.round(eased * 100));

      if (ratio < 1 || (!fontsReady && elapsed < 2500)) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        setIsFading(true);
        fadeTimer = window.setTimeout(() => {
          onComplete?.();
        }, 400);
      }
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(fadeTimer);
    };
  }, [onComplete]);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading portfolio"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-canvas px-6 transition-opacity duration-400 ${
        isFading ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      <div className="flex flex-col items-center gap-6">
        <div className="relative flex h-16 w-16 items-center justify-center">
          <span className="absolute inset-0 rounded-full border-2 border-white/10" />
          <span className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-neon-green" />
          <span className="font-ui text-xs font-semibold tracking-widest text-neon-green">
            {progress}%
          </span>
        </div>

        <div className="flex flex-col items-center gap-2.5">
          <p className="font-ui text-xs uppercase tracking-[0.3em] text-grey">
            Loading
          </p>
          <div className="h-0.5 w-44 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-neon-green transition-[width] duration-75 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
