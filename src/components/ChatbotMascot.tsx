import { useEffect, useRef } from 'react';

export interface ChatbotMascotProps {
  /** Pixel/CSS size preset for launcher vs. header avatar */
  size?: 'launcher' | 'header';
  /** Forces the winking eye expression (e.g. while typing) */
  winking?: boolean;
  /** Enables global pointer tracking for the eyes and smile */
  trackCursor?: boolean;
  /** Maximum SVG-unit translation of the face toward the cursor */
  maxOffsetPx?: number;
  className?: string;
}

/**
 * Playful round portfolio mascot inspired by Webyansh's interactive corner
 * character: tracks the visitor's cursor in real time and winks on hover.
 */
export default function ChatbotMascot({
  size = 'launcher',
  winking = false,
  trackCursor = true,
  maxOffsetPx = 5.5,
  className = '',
}: ChatbotMascotProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const faceRef = useRef<SVGGElement | null>(null);

  useEffect(() => {
    if (!trackCursor) {
      if (faceRef.current) {
        faceRef.current.style.transform = 'translate3d(0px, 0px, 0px)';
      }
      return;
    }

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    if (prefersReducedMotion) return;

    let rafId = 0;
    let lastX = 0;
    let lastY = 0;

    const updateFacePosition = () => {
      rafId = 0;
      const rootEl = rootRef.current;
      const faceEl = faceRef.current;
      if (!rootEl || !faceEl) return;

      const rect = rootEl.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const rx = rect.width / 2;
      const ry = rect.height / 2;

      let nx = (lastX - cx) / rx;
      let ny = (lastY - cy) / ry;

      const mag = Math.hypot(nx, ny);
      if (mag > 1) {
        nx /= mag;
        ny /= mag;
      }

      const offsetX = +(nx * maxOffsetPx).toFixed(2);
      const offsetY = +(ny * maxOffsetPx).toFixed(2);
      faceEl.style.transform = `translate3d(${offsetX}px, ${offsetY}px, 0px)`;
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      lastX = event.clientX;
      lastY = event.clientY;
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateFacePosition);
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [trackCursor, maxOffsetPx]);

  const sizeClass =
    size === 'header'
      ? 'w-10 h-10'
      : 'w-[88px] h-[88px] max-[640px]:w-[70px] max-[640px]:h-[70px]';

  return (
    <div
      ref={rootRef}
      className={`relative inline-flex items-center justify-center select-none ${sizeClass} ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 120 120"
        fill="none"
        className={
          size === 'header'
            ? 'w-full h-full overflow-visible'
            : 'w-full h-full overflow-visible [filter:drop-shadow(0_0_2px_rgba(19,19,19,0.95))_drop-shadow(0_14px_28px_rgba(0,0,0,0.65))]'
        }
      >
        {/* Plump round character body with crisp stem & calyx cutout */}
        <path
          d="M63.7 10.13 A52 52 0 1 1 56.3 10.13 L56.3 14.3 C53.2 13.3 48.2 13.3 46.2 15.6 C45.4 16.5 45.8 17.5 47.4 17.6 C50.4 17.7 53.5 17.5 55.6 18.7 C57.2 19.6 58.6 19.8 60 19.7 C61.4 19.8 62.8 19.6 64.4 18.7 C66.5 17.5 69.6 17.7 72.6 17.6 C74.2 17.5 74.6 16.5 73.8 15.6 C71.8 13.3 66.8 13.3 63.7 14.3 Z"
          fill="#d5ff3f"
        />

        <g
          ref={faceRef}
          className="transition-transform duration-200 ease-out will-change-transform motion-reduce:transition-none"
        >
          {/* Left eye */}
          <ellipse
            cx="45.5"
            cy="44.5"
            rx="5.4"
            ry="9"
            transform="rotate(-6 45.5 44.5)"
            fill="#161b22"
          />

          {/* Right eye (open state, fades out on hover or while winking) */}
          <ellipse
            cx="68.5"
            cy="42.5"
            rx="5.4"
            ry="9"
            transform="rotate(-4 68.5 42.5)"
            fill="#161b22"
            className={`transition-opacity duration-150 ${
              winking ? 'opacity-0' : 'opacity-100 group-hover:opacity-0'
            }`}
          />

          {/* Right eye (happy winking arch, fades in on hover or while winking) */}
          <path
            d="M60.5 44.5 C64 34.5 73.5 34.5 76.5 43.7"
            stroke="#161b22"
            strokeWidth="4.8"
            strokeLinecap="round"
            fill="none"
            className={`transition-opacity duration-150 ${
              winking ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
            }`}
          />

          {/* Smooth cheerful smile */}
          <path
            d="M35.5 60 C45 74 69 72.5 78.5 56"
            stroke="#161b22"
            strokeWidth="5.2"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M33.2 61.8 C34.5 59.2 36.8 58.6 38.6 59.8"
            stroke="#161b22"
            strokeWidth="3.8"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M75.5 55.3 C77.4 54.3 79.6 55.1 80.8 57.7"
            stroke="#161b22"
            strokeWidth="3.8"
            strokeLinecap="round"
            fill="none"
          />
        </g>
      </svg>
    </div>
  );
}
