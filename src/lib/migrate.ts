import { isDayKey } from './dates';
import {
  DEFAULT_SETTINGS,
  LIMITS,
  SECTIONS,
  emptyData,
  type Data,
  type DayLog,
  type Flag,
  type Grade,
  type PageRec,
  type Settings,
  type Theme,
  type WordRec,
} from './model';
import { isPage } from './quran';

// Every stored or imported value is coerced to its type here. Data from a backup file is untrusted:
// nothing in it reaches the screen without passing through this module.

export const STORAGE_KEY = 'hifz.v2';
export const LEGACY_KEY = 'hifz.v1';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v: unknown, lo: number, hi: number, d: number): number => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d;
};
const grade = (v: unknown): Grade => num(v, 0, 2, 0) as Grade;
const text = (v: unknown, max = 2000): string => (typeof v === 'string' ? v.slice(0, max) : '');
const day = (v: unknown): string | null => (isDayKey(v) ? v : null);

function cleanRec(v: unknown): PageRec | null {
  if (!isObj(v)) return null;
  return { l: day(v.l), r: day(v.r), n: num(v.n, 0, 99, 0), q: grade(v.q), t: text(v.t), k: num(v.k ?? 0, 0, 999, 0), f: num(v.f ?? 0, 0, 4, 0) as Flag, b: day(v.b), s: v.s === true };
}

/** Root|part of speech|form, optionally |2: the shape Lemma.key has. */
const WORD_KEY = /^[^|\s]{1,8}\|[A-Z]{1,6}\|[^|]{1,40}(\|2)?$/;

function cleanWord(v: unknown): WordRec | null {
  if (!isObj(v)) return null;
  const [a, r] = [day(v.a), day(v.r)];
  const x = v.x === true;
  // A word is in review only when both days are there; anything else falls back to "saved".
  return a && r ? { a, r, n: num(v.n, 0, 99, 0), q: grade(v.q), x } : { a: null, r: null, n: 0, q: 0, x };
}

function cleanMarks(v: unknown): Record<number, Grade> {
  const out: Record<number, Grade> = {};
  if (!isObj(v)) return out;
  for (const [k, q] of Object.entries(v)) {
    const p = Number(k);
    if (isPage(p)) out[p] = grade(q);
  }
  return out;
}

function cleanDay(v: unknown): DayLog | null {
  if (!isObj(v)) return null;
  const d: DayLog = { sabaq: {}, sabqi: {}, manzil: {}, min: num(v.min, 0, 600, 0), ustoz: v.ustoz === true, note: text(v.note) };
  for (const s of SECTIONS) d[s] = cleanMarks(v[s]);
  return d;
}

function cleanSettings(v: unknown): Settings {
  const s = isObj(v) ? v : {};
  const theme: Theme = s.theme === 'light' || s.theme === 'dark' ? s.theme : 'system';
  return {
    name: text(s.name, 40),
    juz: num(s.juz, 0, 30, DEFAULT_SETTINGS.juz),
    dir: Number(s.dir) < 0 ? -1 : 1,
    daily: num(s.daily, ...LIMITS.daily, DEFAULT_SETTINGS.daily),
    manzil: num(s.manzil, ...LIMITS.manzil, DEFAULT_SETTINGS.manzil),
    sabqi: num(s.sabqi, ...LIMITS.sabqi, DEFAULT_SETTINGS.sabqi),
    goal: num(s.goal, ...LIMITS.goal, DEFAULT_SETTINGS.goal),
    rest: num(s.rest, -1, 6, DEFAULT_SETTINGS.rest),
    theme,
    view: s.view === 'mushaf' ? 'mushaf' : 'text',
    words: num(s.words, ...LIMITS.words, DEFAULT_SETTINGS.words),
    deck: s.deck === 'lesson' || s.deck === 'mine' ? s.deck : 'top',
  };
}

/** Turns anything (v1 notebook, v2 app data, an imported file) into valid v2 data. */
export function sanitize(src: unknown): Data {
  const s = isObj(src) ? src : {};
  const data = emptyData();
  if (isObj(s.pages))
    for (const [k, r] of Object.entries(s.pages)) {
      const p = Number(k);
      const rec = cleanRec(r);
      if (isPage(p) && rec) data.pages[p] = rec;
    }
  if (isObj(s.log))
    for (const [k, d] of Object.entries(s.log)) {
      const clean = isDayKey(k) ? cleanDay(d) : null;
      if (clean) data.log[k] = clean;
    }
  if (isObj(s.words))
    for (const [k, r] of Object.entries(s.words)) {
      const rec = WORD_KEY.test(k) ? cleanWord(r) : null;
      if (rec) data.words[k] = rec;
    }
  data.set = cleanSettings(s.set);
  // A v1 notebook that holds anything has, in effect, been set up already.
  data.onboarded = s.onboarded === true || Object.keys(data.pages).length > 0 || Object.keys(data.log).length > 0;
  data.lastBackup = day(s.lastBackup) ?? day(s.bk);
  return data;
}

export const looksLikeBackup = (v: unknown): boolean => isObj(v) && isObj(v.pages) && isObj(v.log);

/** The data of a backup file, or null when the text is not a backup. Nothing is stored: the caller decides. */
export function parseBackup(raw: string): Data | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  return looksLikeBackup(parsed) ? { ...sanitize(parsed), onboarded: true } : null;
}

interface KeyValueStore {
  getItem(key: string): string | null;
}

/** Reads v2 data, or migrates the v1 notebook (whose key is left untouched as a fallback). */
export function loadData(store: KeyValueStore | null): Data {
  if (!store) return emptyData();
  for (const key of [STORAGE_KEY, LEGACY_KEY]) {
    try {
      const raw = store.getItem(key);
      if (raw) return sanitize(JSON.parse(raw));
    } catch {
      // unreadable entry: try the next one
    }
  }
  return emptyData();
}
