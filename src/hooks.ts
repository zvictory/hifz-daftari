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

export type Route = 'bosh' | 'mushaf' | 'mashq' | 'hisobot' | 'sozlamalar';
const ROUTES: readonly Route[] = ['bosh', 'mushaf', 'mashq', 'hisobot', 'sozlamalar'];

const readRoute = (): Route => {
  const h = window.location.hash.slice(1);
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

export const go = (r: Route): void => {
  window.location.hash = r;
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
