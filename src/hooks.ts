import { useEffect, useState, useSyncExternalStore } from 'react';
import { todayKey } from './lib/dates';

/** Today's key; changes at midnight and when the app comes back to the foreground on a new day. */
export function useToday(): string {
  const [today, setToday] = useState(todayKey);
  useEffect(() => {
    const check = () => setToday(todayKey());
    const timer = window.setInterval(check, 60_000);
    document.addEventListener('visibilitychange', check);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);
  return today;
}

/** Re-renders every second while `active`, for running clocks. */
export function useTick(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [active]);
  return now;
}

export type Route = 'bosh' | 'mushaf' | 'lugat' | 'mashq' | 'hisobot' | 'sozlamalar';
const ROUTES: readonly Route[] = ['bosh', 'mushaf', 'lugat', 'mashq', 'hisobot', 'sozlamalar'];

// A tab can carry a path after its name: #lugat/r/ktb opens one root inside the dictionary tab.
const readHash = (): string => window.location.hash.slice(1);
const readRoute = (): Route => {
  const h = readHash().split('/')[0]!;
  return (ROUTES as readonly string[]).includes(h) ? (h as Route) : 'bosh';
};
const subscribeHash = (cb: () => void) => {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
};

/** Tabs live in the URL hash so the back button and installed-app links work. */
export function useRoute(): Route {
  return useSyncExternalStore(subscribeHash, readRoute, () => 'bosh');
}

/** The part of the hash after the tab name, URL-decoded piece by piece: ['r', 'ktb'] for #lugat/r/ktb. */
export function useRoutePath(): readonly string[] {
  const hash = useSyncExternalStore(subscribeHash, readHash, () => '');
  return hash.split('/').slice(1).map(safeDecode);
}

const safeDecode = (s: string): string => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s; // a hand-edited hash with a stray % is shown as typed
  }
};

export const go = (r: Route, ...path: string[]): void => {
  window.location.hash = [r, ...path.map(encodeURIComponent)].join('/');
};

export function useWide(): boolean {
  const query = '(min-width: 900px)';
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(query);
      m.addEventListener('change', cb);
      return () => m.removeEventListener('change', cb);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}
