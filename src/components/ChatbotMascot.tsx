import { useEffect, useId, useRef } from 'react';

export interface ChatbotMascotProps {
  /** Pixel/CSS size preset for launcher vs. header avatar */
  size?: 'launcher' | 'header';
  /** Forces the winking eye expression (e.g. while typing) */
  winking?: boolean;
  /** Enables global pointer tracking for the visor eyes and smile */
  trackCursor?: boolean;
  /** Maximum SVG-unit translation of the visor face toward the cursor */
  maxOffsetPx?: number;
  className?: string;
}

/**
 * Cute AI robot portfolio mascot in dark slate (#161b22) and neon green (#d5ff3f)
 * with real-time cursor-following visor eyes and a playful hover/typing wink.
 */
export default function ChatbotMascot({
  size = 'launcher',
  winking = false,
  trackCursor = true,
  maxOffsetPx = 5.5,
  className = '',
}: ChatbotMascotProps) {
  const uid = useId().replace(/:/g, '');
  const visorClipId = `robot-visor-${uid}`;
  const headGradId = `robot-head-${uid}`;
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
      const offsetY = +(ny * (maxOffsetPx * 0.72)).toFixed(2);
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
      : 'w-[84px] h-[84px] max-[640px]:w-[68px] max-[640px]:h-[68px]';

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
            : 'w-full h-full overflow-visible [filter:drop-shadow(0_14px_28px_rgba(0,0,0,0.68))]'
        }
      >
        <defs>
          <linearGradient id={headGradId} x1="60" y1="25" x2="60" y2="108" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#242938" />
            <stop offset="100%" stopColor="#161b22" />
          </linearGradient>
          <clipPath id={visorClipId}>
            <rect x="24" y="39" width="72" height="53" rx="19" />
          </clipPath>
        </defs>

        {/* Antenna stem & glowing neon-green bulb */}
        <line
          x1="60"
          y1="26"
          x2="60"
          y2="14"
          stroke="#131313"
          strokeWidth="7.2"
          strokeLinecap="round"
        />
        <line
          x1="60"
          y1="26"
          x2="60"
          y2="14"
          stroke="#d5ff3f"
          strokeWidth="4.2"
          strokeLinecap="round"
        />
        <circle
          cx="60"
          cy="11.5"
          r="6"
          fill="#d5ff3f"
          stroke="#131313"
          strokeWidth="2"
          className={size === 'launcher' ? 'animate-pulse motion-reduce:animate-none' : ''}
        />

        {/* Side ear pods */}
        <rect
          x="7.5"
          y="50"
          width="11"
          height="28"
          rx="5.5"
          fill="#242938"
          stroke="#d5ff3f"
          strokeWidth="2.8"
        />
        <rect
          x="101.5"
          y="50"
          width="11"
          height="28"
          rx="5.5"
          fill="#242938"
          stroke="#d5ff3f"
          strokeWidth="2.8"
        />

        {/* Robot head shell */}
        <rect
          x="15"
          y="26"
          width="90"
          height="80"
          rx="29"
          fill={`url(#${headGradId})`}
          stroke="#d5ff3f"
          strokeWidth={size === 'header' ? 3.8 : 3.4}
        />

        {/* Recessed dark visor screen */}
        <rect
          x="24"
          y="39"
          width="72"
          height="53"
          rx="19"
          fill="#0d1117"
          stroke="#2f374b"
          strokeWidth="1.8"
        />

        {/* Visor eyes & smile (clipped cleanly inside visor, tracks cursor) */}
        <g clipPath={`url(#${visorClipId})`}>
          <g
            ref={faceRef}
            className="transition-transform duration-200 ease-out will-change-transform motion-reduce:transition-none"
          >
            {/* Left glowing eye */}
            <rect
              x="40.5"
              y="50"
              width="10.5"
              height="16.5"
              rx="5.25"
              fill="#d5ff3f"
            />

            {/* Right glowing eye (open state) */}
            <rect
              x="69"
              y="50"
              width="10.5"
              height="16.5"
              rx="5.25"
              fill="#d5ff3f"
              className={`transition-opacity duration-150 ${
                winking ? 'opacity-0' : 'opacity-100 group-hover:opacity-0'
              }`}
            />

            {/* Right glowing eye (happy wink arch on hover or while thinking) */}
            <path
              d="M67.5 60.5 C70.5 52 78.5 52 81.5 60.5"
              stroke="#d5ff3f"
              strokeWidth="4.4"
              strokeLinecap="round"
              fill="none"
              className={`transition-opacity duration-150 ${
                winking ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
              }`}
            />

            {/* Friendly subtle smile */}
            <path
              d="M50 74.5 Q60 81.5 70 74.5"
              stroke="#d5ff3f"
              strokeWidth="3.8"
              strokeLinecap="round"
              fill="none"
            />
          </g>
        </g>
      </svg>
    </div>
  );
}
