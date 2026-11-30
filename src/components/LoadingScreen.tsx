import { useEffect, useState } from 'react';

interface LoadingScreenProps {
  duration?: number;
  onComplete?: () => void;
}

export default function LoadingScreen({
  duration = 900,
  onComplete,
}: LoadingScreenProps) {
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
  }, [duration, onComplete]);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading portfolio"
      className={`fixed inset-0 z-50 flex min-h-dvh flex-col items-center justify-center bg-canvas px-4 transition-opacity duration-400 sm:px-6 ${
        isFading ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      <div className="flex flex-col items-center gap-4 sm:gap-6">
        <div className="relative flex h-12 w-12 items-center justify-center sm:h-16 sm:w-16">
          <span className="absolute inset-0 rounded-full border-2 border-white/10" />
          <span className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-neon-green" />
          <span className="font-ui text-[11px] font-semibold tracking-widest text-neon-green sm:text-xs">
            {progress}%
          </span>
        </div>

        <div className="flex flex-col items-center gap-2 sm:gap-2.5">
          <p className="font-ui text-[11px] uppercase tracking-[0.25em] text-grey sm:text-xs sm:tracking-[0.3em]">
            Loading
          </p>
          <div className="h-0.5 w-36 overflow-hidden rounded-full bg-white/10 sm:w-44 md:w-48">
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
