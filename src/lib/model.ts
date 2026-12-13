import { addDays, daysBetween, weekday } from './dates';
import { JUZ_NUMBERS, PAGE_COUNT, juzPages } from './quran';

export type Grade = 0 | 1 | 2; // 0 good, 1 one or two slips, 2 hard
export type Section = 'sabaq' | 'sabqi' | 'manzil';
export type PageState = 'none' | 'fresh' | 'strong' | 'fading' | 'weak';
export type Theme = 'system' | 'light' | 'dark';
/** How a page is shown: the Tanzil text, or the printed Madina mushaf page image. */
export type PageViewMode = 'text' | 'mushaf';

export interface PageRec {
  /** Day it was learned as a new lesson; null when it was memorized before the notebook started. */
  l: string | null;
  /** Day of the last review. */
  r: string | null;
  /** Good reviews in a row; sets the review interval. */
  n: number;
  /** Grade of the last review. */
  q: Grade;
  /** Note: hard spots, similar verses. */
  t: string;
}

export interface DayLog {
  sabaq: Record<number, Grade>;
  sabqi: Record<number, Grade>;
  manzil: Record<number, Grade>;
  min: number;
  ustoz: boolean;
  note: string;
}

export interface Settings {
  name: string;
  juz: number; // 0 = pick the juz in progress
  dir: 1 | -1;
  daily: number;
  manzil: number;
  sabqi: number;
  rest: number; // weekday 0-6, -1 none
  goal: number;
  theme: Theme;
  view: PageViewMode;
}

export interface Data {
  v: 2;
  pages: Record<number, PageRec>;
  log: Record<string, DayLog>;
  set: Settings;
  onboarded: boolean;
  lastBackup: string | null;
}

export interface Plan {
  sabaq: number[];
  sabqi: number[];
  manzil: number[];
}

export const SECTIONS: readonly Section[] = ['sabaq', 'sabqi', 'manzil'];

export const LIMITS = { daily: [1, 5], manzil: [1, 40], sabqi: [3, 30], goal: [1, 50] } as const;
export type NumericSetting = keyof typeof LIMITS;

export const DEFAULT_SETTINGS: Settings = {
  name: '',
  juz: 0,
  dir: 1,
  daily: 1,
  manzil: 5,
  sabqi: 7,
  rest: -1,
  goal: 5,
  theme: 'system',
  view: 'text',
};

export const emptyData = (): Data => ({
  v: 2,
  pages: {},
  log: {},
  set: { ...DEFAULT_SETTINGS },
  onboarded: false,
  lastBackup: null,
});

export const emptyDay = (): DayLog => ({ sabaq: {}, sabqi: {}, manzil: {}, min: 0, ustoz: false, note: '' });

/** A page memorized before the notebook: no dates, treated as settled but due for review. */
export const oldPage = (): PageRec => ({ l: null, r: null, n: 2, q: 0, t: '' });

// ---------- Spaced repetition ----------
// Good reviews stretch the gap 1 → 3 → 7 → 14 → 30 days; "1-2 slips" halves it; "hard" brings it back tomorrow.
const STEPS = [1, 3, 7, 14, 30] as const;

export function interval(r: PageRec): number {
  if (r.q === 2) return 1;
  const base = STEPS[Math.min(r.n, STEPS.length - 1)] ?? 30;
  return Math.max(1, Math.round(base * (r.q === 1 ? 0.5 : 1)));
}

/** Days since the page was last seen. Pages with no dates count as a month old so they enter the queue. */
export function sinceSeen(r: PageRec, today: string): number {
  const last = r.r ?? r.l;
  return last ? daysBetween(last, today) : 30;
}

export const isFresh = (r: PageRec, today: string, sabqiDays: number): boolean =>
  r.l !== null && daysBetween(r.l, today) <= sabqiDays;

const overdue = (r: PageRec, today: string): number => sinceSeen(r, today) / interval(r);

export function pageState(data: Data, page: number, today: string): PageState {
  const r = data.pages[page];
  if (!r) return 'none';
  if (isFresh(r, today, data.set.sabqi)) return 'fresh';
  if (r.q === 2) return 'weak';
  // No review on record yet (ticked during setup): unknown, not proven weak. It still queues first via overdue().
  if (r.r === null && r.l === null) return 'fading';
  const x = overdue(r, today);
  if (x <= 1) return 'strong';
  return x <= 2.5 ? 'fading' : 'weak';
}

// ---------- Counts ----------
export const memorizedCount = (data: Data): number => Object.keys(data.pages).length;
export const memorizedIn = (data: Data, juz: number): number => juzPages(juz).filter((p) => data.pages[p]).length;
export const fullJuzCount = (data: Data): number =>
  JUZ_NUMBERS.filter((j) => memorizedIn(data, j) === juzPages(j).length).length;

/** The juz new lessons come from: the chosen one, else the one most in progress, else the 30th. */
export function currentJuz(data: Data): number {
  if (data.set.juz) return data.set.juz;
  let best = 0;
  let pick = 30;
  for (const j of JUZ_NUMBERS) {
    const m = memorizedIn(data, j);
    if (m > 0 && m < juzPages(j).length && m > best) {
      best = m;
      pick = j;
    }
  }
  return pick;
}

export function nextLessons(data: Data, count: number, skip: ReadonlySet<number> = new Set()): number[] {
  const pages = juzPages(currentJuz(data));
  if (data.set.dir < 0) pages.reverse();
  return pages.filter((p) => !data.pages[p] && !skip.has(p)).slice(0, count);
}

const pageNumbers = (data: Data): number[] => Object.keys(data.pages).map(Number);

export function buildPlan(data: Data, today: string): Plan {
  const all = pageNumbers(data);
  const sabqi = all
    .filter((p) => {
      const r = data.pages[p];
      return !!r && isFresh(r, today, data.set.sabqi) && r.l !== today;
    })
    .sort((a, b) => a - b);
  const manzil = all
    .filter((p) => {
      const r = data.pages[p];
      return !!r && !isFresh(r, today, data.set.sabqi);
    })
    .sort((a, b) => overdue(data.pages[b]!, today) - overdue(data.pages[a]!, today) || a - b)
    .slice(0, data.set.manzil)
    .sort((a, b) => a - b);
  return { sabaq: nextLessons(data, data.set.daily), sabqi, manzil };
}

// ---------- Updates (each returns a new Data) ----------
export function applyGrade(data: Data, section: Section, page: number, q: Grade, today: string): Data {
  const prev = data.pages[page];
  const note = prev?.t ?? '';
  let rec: PageRec;
  if (section === 'sabaq' || !prev) rec = { l: section === 'sabaq' ? today : null, r: today, n: 0, q, t: note };
  else rec = { ...prev, r: today, q, n: q === 0 ? prev.n + 1 : q === 1 ? prev.n : 0 };
  const day = data.log[today] ?? emptyDay();
  const nextDay: DayLog = { ...day };
  for (const s of SECTIONS) {
    const marks = { ...day[s] };
    delete marks[page];
    nextDay[s] = marks;
  }
  nextDay[section] = { ...nextDay[section], [page]: q };
  return { ...data, pages: { ...data.pages, [page]: rec }, log: { ...data.log, [today]: nextDay } };
}

/** Puts a page and today's mark back the way they were before a grade (undo). */
export function restoreGrade(
  data: Data,
  section: Section,
  page: number,
  prevRec: PageRec | null,
  prevMark: Grade | null,
  today: string,
): Data {
  const pages = { ...data.pages };
  if (prevRec) pages[page] = { ...prevRec, t: data.pages[page]?.t ?? prevRec.t };
  else delete pages[page];
  const day = data.log[today];
  if (!day) return { ...data, pages };
  const marks = { ...day[section] };
  if (prevMark === null) delete marks[page];
  else marks[page] = prevMark;
  return { ...data, pages, log: { ...data.log, [today]: { ...day, [section]: marks } } };
}

export function updateDay(data: Data, today: string, patch: Partial<Pick<DayLog, 'min' | 'ustoz' | 'note'>>): Data {
  const day = data.log[today] ?? emptyDay();
  return { ...data, log: { ...data.log, [today]: { ...day, ...patch } } };
}

export function setMemorized(data: Data, pagesToSet: number[], memorized: boolean): Data {
  const pages = { ...data.pages };
  for (const p of pagesToSet) {
    if (memorized) pages[p] ??= oldPage();
    else delete pages[p];
  }
  return { ...data, pages };
}

/** Initial state of a juz: the first `count` pages in the study direction are memorized. */
export function setJuzCount(data: Data, juz: number, count: number): Data {
  const order = juzPages(juz);
  if (data.set.dir < 0) order.reverse();
  const pages = { ...data.pages };
  order.forEach((p, i) => {
    if (i < count) pages[p] ??= oldPage();
    else if (pages[p]?.l === null) delete pages[p]; // keep pages learned in the notebook
  });
  return { ...data, pages };
}

// ---------- Stats ----------
export const dayActive = (d: DayLog | undefined): boolean =>
  !!d && (d.ustoz || SECTIONS.some((s) => Object.keys(d[s]).length > 0));

/** Days in a row with practice. Today not done yet and the weekly rest day do not break it. */
export function streak(data: Data, today: string): number {
  let n = 0;
  for (let i = 0; i < 3650; i++) {
    const k = addDays(today, -i);
    if (dayActive(data.log[k])) n++;
    else if (i === 0 || weekday(k) === data.set.rest) continue;
    else break;
  }
  return n;
}

export interface Pace {
  perDay: number;
  recent: number;
  daysLeft: number | null;
}

/** New pages per day over the last 28 days, and days to finish at that pace. */
export function pace(data: Data, today: string): Pace {
  const from = addDays(today, -27);
  let recent = 0;
  for (const r of Object.values(data.pages)) if (r.l && r.l >= from && r.l <= today) recent++;
  const perDay = recent / 28;
  const left = PAGE_COUNT - memorizedCount(data);
  return { perDay, recent, daysLeft: perDay > 0 ? Math.ceil(left / perDay) : null };
}

export interface DaySummary {
  key: string;
  newPages: number;
  sabqi: number;
  manzil: number;
  min: number;
  ustoz: boolean;
}

export function daySummaries(data: Data, today: string, days: number): DaySummary[] {
  return Array.from({ length: days }, (_, i) => {
    const key = addDays(today, i - days + 1);
    const d = data.log[key];
    return {
      key,
      newPages: d ? Object.keys(d.sabaq).length : 0,
      sabqi: d ? Object.keys(d.sabqi).length : 0,
      manzil: d ? Object.keys(d.manzil).length : 0,
      min: d?.min ?? 0,
      ustoz: !!d?.ustoz,
    };
  });
}
