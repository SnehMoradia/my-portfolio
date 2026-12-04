declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

const GA_MEASUREMENT_ID_PATTERN = /^G-[A-Z0-9]+$/i;
const PLACEHOLDER_ID = 'G-XXXXXXXXXX';

let initializedMeasurementId: string | null = null;
let lastTrackedPath: string | null = null;
let pendingPageView: { pagePath: string; pageTitle?: string } | null = null;

function normalizeMeasurementId(candidate?: string | null): string | null {
  if (typeof candidate !== 'string') {
    return null;
  }
  const trimmed = candidate.trim();
  if (
    !trimmed ||
    trimmed.toUpperCase() === PLACEHOLDER_ID ||
    !GA_MEASUREMENT_ID_PATTERN.test(trimmed)
  ) {
    return null;
  }
  return trimmed;
}

function sendGtagPageView(
  measurementId: string,
  pagePath: string,
  pageTitle?: string,
): void {
  if (!window.gtag || lastTrackedPath === pagePath) {
    return;
  }
  lastTrackedPath = pagePath;
  window.gtag('event', 'page_view', {
    send_to: measurementId,
    page_path: pagePath,
    page_title: pageTitle || document.title,
    page_location: window.location.href,
  });
}

/**
 * Loads Google Analytics 4 (`gtag.js`) once if a valid Measurement ID is configured
 * at build time (`VITE_GA_MEASUREMENT_ID`) or provided at runtime by `/api/visitors`.
 */
export function initGoogleAnalytics(
  runtimeMeasurementId?: string | null,
): string | null {
  const measurementId =
    normalizeMeasurementId(runtimeMeasurementId) ??
    normalizeMeasurementId(import.meta.env.VITE_GA_MEASUREMENT_ID);

  if (!measurementId || typeof window === 'undefined') {
    return initializedMeasurementId;
  }

  if (initializedMeasurementId === measurementId) {
    return initializedMeasurementId;
  }

  initializedMeasurementId = measurementId;
  window.dataLayer = window.dataLayer || [];
  if (!window.gtag) {
    window.gtag = function gtag() {
      window.dataLayer?.push(arguments);
    };
  }

  const existingScript = document.querySelector<HTMLScriptElement>(
    `script[data-ga-measurement-id="${measurementId}"]`,
  );
  if (!existingScript) {
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
    script.dataset.gaMeasurementId = measurementId;
    document.head.appendChild(script);
  }

  window.gtag('js', new Date());
  window.gtag('config', measurementId, { send_page_view: false });

  if (pendingPageView) {
    const queued = pendingPageView;
    pendingPageView = null;
    sendGtagPageView(measurementId, queued.pagePath, queued.pageTitle);
  }

  return measurementId;
}

/**
 * Records an SPA page view in GA4, queuing the initial navigation if runtime
 * Measurement ID configuration has not loaded yet.
 */
export function trackPageView(pagePath: string, pageTitle?: string): void {
  const activeId = initGoogleAnalytics();
  if (!activeId) {
    pendingPageView = { pagePath, pageTitle };
    return;
  }
  pendingPageView = null;
  sendGtagPageView(activeId, pagePath, pageTitle);
}
