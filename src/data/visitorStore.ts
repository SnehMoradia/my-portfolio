import { useSyncExternalStore } from 'react';
import { initGoogleAnalytics } from './analytics';

const SESSION_RECORDED_KEY = 'sneh_portfolio_visit_recorded';
const SESSION_COUNT_KEY = 'sneh_portfolio_visit_count';

export interface VisitorCounterSnapshot {
  count: number | null;
  loading: boolean;
}

interface VisitorsApiResponse {
  count?: unknown;
  measurementId?: unknown;
}

function normalizeCount(value: unknown): number | null {
  if (typeof value !== 'number' && typeof value !== 'string') {
    return null;
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return null;
  }
  return Math.floor(parsed);
}

function readSessionValue(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeSessionValue(key: string, value: string): void {
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    // Ignore storage errors in restricted browsing contexts
  }
}

function getInitialSnapshot(): VisitorCounterSnapshot {
  const cachedCount = normalizeCount(readSessionValue(SESSION_COUNT_KEY));
  if (cachedCount !== null) {
    return { count: cachedCount, loading: false };
  }
  return { count: null, loading: true };
}

let snapshot: VisitorCounterSnapshot = getInitialSnapshot();
let inflightSync: Promise<number | null> | null = null;
let hasSyncedOnPageLoad = false;
const listeners = new Set<() => void>();

function setSnapshot(next: VisitorCounterSnapshot): void {
  if (snapshot.count === next.count && snapshot.loading === next.loading) {
    return;
  }
  snapshot = next;
  for (const listener of listeners) {
    listener();
  }
}

function subscribeVisitors(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getVisitorsSnapshot(): VisitorCounterSnapshot {
  return snapshot;
}

async function requestVisitorsCount(
  method: 'GET' | 'POST',
): Promise<number | null> {
  const res = await fetch('/api/visitors', {
    method,
    credentials: 'same-origin',
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`Visitor request failed (${res.status})`);
  }
  const data = (await res.json().catch(() => ({}))) as VisitorsApiResponse;
  if (typeof data.measurementId === 'string' && data.measurementId.trim()) {
    initGoogleAnalytics(data.measurementId);
  }
  const count = normalizeCount(data.count);
  if (count === null) {
    throw new Error('Visitor response missing valid count');
  }
  return count;
}

/**
 * Syncs the site visitor counter from `/api/visitors`, incrementing at most once
 * per browser session (ignoring in-app navigation, refreshes, and StrictMode re-runs).
 */
export async function syncVisitorCount(options?: {
  increment?: boolean;
}): Promise<number | null> {
  const shouldIncrement = options?.increment ?? true;
  const alreadyRecorded = readSessionValue(SESSION_RECORDED_KEY) === '1';

  if (alreadyRecorded && hasSyncedOnPageLoad) {
    return snapshot.count;
  }
  if (!shouldIncrement && hasSyncedOnPageLoad) {
    return snapshot.count;
  }
  if (inflightSync) {
    return inflightSync;
  }

  const method: 'GET' | 'POST' =
    shouldIncrement && !alreadyRecorded ? 'POST' : 'GET';

  inflightSync = (async () => {
    try {
      const count = await requestVisitorsCount(method);
      if (count !== null) {
        if (method === 'POST') {
          writeSessionValue(SESSION_RECORDED_KEY, '1');
        }
        writeSessionValue(SESSION_COUNT_KEY, String(count));
        hasSyncedOnPageLoad = true;
        setSnapshot({ count, loading: false });
        return count;
      }
      return snapshot.count;
    } catch {
      setSnapshot({
        count: snapshot.count ?? 0,
        loading: false,
      });
      return snapshot.count;
    } finally {
      inflightSync = null;
    }
  })();

  return inflightSync;
}

/**
 * Subscribes a React component to the live visitor counter state.
 */
export function useVisitorCount(): VisitorCounterSnapshot {
  return useSyncExternalStore(subscribeVisitors, getVisitorsSnapshot);
}
