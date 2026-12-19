import { addDays, daysBetween, weekday } from './dates';
import { JUZ_NUMBERS, PAGE_COUNT, juzOf, juzPages } from './quran';

export type Grade = 0 | 1 | 2; // 0 good, 1 one or two slips, 2 hard
export type Section = 'sabaq' | 'sabqi' | 'manzil';
export type PageState = 'none' | 'fresh' | 'strong' | 'fading' | 'weak' | 'paused';
/** Colour mark the user gives a page; 0 is none. The colours carry no fixed meaning. */
export type Flag = 0 | 1 | 2 | 3 | 4;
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
  /** Lapses: days on which a review was graded hard. */
  k: number;
  f: Flag;
  /** Put off: hidden from the plan up to and including this day. */
  b: string | null;
  /** Paused: out of every plan until resumed. Still counts as memorized. */
  s: boolean;
}

/** Where new word cards come from: the most frequent words, the current lesson, or the memorized pages. */
export type WordDeck = 'top' | 'lesson' | 'mine';

/** One word of the dictionary in the user's review; the key is Lemma.key. */
export interface WordRec {
  /** Day it was first studied; null while it is only saved for later. */
  a: string | null;
  /** Day of the last answer. */
  r: string | null;
  /** Good answers in a row, counted once a day. */
  n: number;
  q: Grade;
  /** Marked as known by the user: never asked. */
  x: boolean;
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
  /** New word cards a day. */
  words: number;
  deck: WordDeck;
}

export interface Data {
  v: 2;
  pages: Record<number, PageRec>;
  log: Record<string, DayLog>;
  words: Record<string, WordRec>;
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

export const LIMITS = { daily: [1, 5], manzil: [1, 40], sabqi: [3, 30], goal: [1, 50], words: [0, 30] } as const;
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
  words: 5,
  deck: 'top',
};

export const emptyData = (): Data => ({
  v: 2,
  pages: {},
  log: {},
  words: {},
  set: { ...DEFAULT_SETTINGS },
  onboarded: false,
  lastBackup: null,
});

export const emptyDay = (): DayLog => ({ sabaq: {}, sabqi: {}, manzil: {}, min: 0, ustoz: false, note: '' });

/** A page memorized before the notebook: no dates, treated as settled but due for review. */
export const oldPage = (): PageRec => ({ l: null, r: null, n: 2, q: 0, t: '', k: 0, f: 0, b: null, s: false });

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
  if (r.s) return 'paused';
  if (isFresh(r, today, data.set.sabqi)) return 'fresh';
  if (r.q === 2) return 'weak';
  // No review on record yet (ticked during setup): unknown, not proven weak. It still queues first via overdue().
  if (r.r === null && r.l === null) return 'fading';
  const x = overdue(r, today);
  if (x <= 1) return 'strong';
  return x <= 2.5 ? 'fading' : 'weak';
}

/** The day the page is next due; today when it is already late. */
export function nextDue(r: PageRec, today: string, sabqiDays: number): string {
  const last = r.r ?? r.l;
  let due = last ? addDays(last, interval(r)) : today;
  // Inside the sabqi window a page is read every day, whatever its interval.
  if (last && r.l !== null && daysBetween(r.l, addDays(last, 1)) <= sabqiDays) due = addDays(last, 1);
  if (r.b !== null && r.b >= due) due = addDays(r.b, 1);
  return due > today ? due : today;
}

/** Days until the page comes back if it is graded `q` now: shown on the grade buttons. */
export function daysAfterGrade(data: Data, section: Section, page: number, q: Grade, today: string): number {
  const rec = applyGrade(data, section, page, q, today).pages[page]!;
  return daysBetween(today, nextDue(rec, today, data.set.sabqi));
}

const LEECH_AT = 4;
/** A page that keeps slipping: four hard days, and not yet three good reviews in a row since. */
export const isLeech = (r: PageRec): boolean => r.k >= LEECH_AT && r.n < 3;

/** How many pages fall due on each of the next `days` days; late ones count today. */
export function forecast(data: Data, today: string, days: number): number[] {
  const out = Array.from({ length: days }, () => 0);
  for (const r of Object.values(data.pages)) {
    if (r.s) continue;
    const i = daysBetween(today, nextDue(r, today, data.set.sabqi));
    if (i < days) out[i]!++;
  }
  return out;
}

// ---------- Custom practice ----------
export type CustomFilter = { by: 'weak' } | { by: 'hard' } | { by: 'ahead' } | { by: 'flag'; flag: Flag } | { by: 'juz'; juz: number };

/** Memorized pages that fit the filter, most overdue first. Paused and put-off pages stay out. */
export function customPages(data: Data, filter: CustomFilter, today: string): number[] {
  const fits = (p: number, r: PageRec): boolean => {
    switch (filter.by) {
      case 'weak':
        return pageState(data, p, today) === 'weak' || isLeech(r);
      case 'hard':
        return r.q === 2;
      case 'ahead': {
        const i = daysBetween(today, nextDue(r, today, data.set.sabqi));
        return i >= 1 && i <= 3;
      }
      case 'flag':
        return r.f === filter.flag;
      case 'juz':
        return juzOf(p) === filter.juz;
    }
  };
  return pageNumbers(data)
    .filter((p) => isActive(data.pages[p]!, today) && fits(p, data.pages[p]!))
    .sort((a, b) => overdue(data.pages[b]!, today) - overdue(data.pages[a]!, today) || a - b);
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

/** Neither paused nor put off to another day. */
export const isActive = (r: PageRec, today: string): boolean => !r.s && !(r.b !== null && r.b >= today);

export function buildPlan(data: Data, today: string): Plan {
  const all = pageNumbers(data).filter((p) => isActive(data.pages[p]!, today));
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
  let rec: PageRec;
  if (section === 'sabaq' || !prev) rec = { ...(prev ?? oldPage()), l: section === 'sabaq' ? today : null, r: today, n: 0, q };
  else {
    // A second look on the same day proves nothing new: the gap grows, and a lapse counts, once a day.
    const again = prev.r === today;
    const n = q === 2 ? 0 : q === 0 && !again ? prev.n + 1 : prev.n;
    const k = q === 2 && !(again && prev.q === 2) ? prev.k + 1 : prev.k;
    rec = { ...prev, r: today, q, n, k };
  }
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
  if (prevRec) pages[page] = { ...prevRec, t: data.pages[page]?.t ?? prevRec.t, f: data.pages[page]?.f ?? prevRec.f };
  else delete pages[page];
  const day = data.log[today];
  if (!day) return { ...data, pages };
  const marks = { ...day[section] };
  if (prevMark === null) delete marks[page];
  else marks[page] = prevMark;
  return { ...data, pages, log: { ...data.log, [today]: { ...day, [section]: marks } } };
}

export function patchPage(data: Data, page: number, patch: Partial<Pick<PageRec, 't' | 'f' | 'b' | 's'>>): Data {
  const r = data.pages[page];
  return r ? { ...data, pages: { ...data.pages, [page]: { ...r, ...patch } } } : data;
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

/** Review grades (sabqi and manzil) over the last `days` days: [good, slips, hard]. */
export function gradeCounts(data: Data, today: string, days: number): [number, number, number] {
  const out: [number, number, number] = [0, 0, 0];
  for (let i = 0; i < days; i++) {
    const d = data.log[addDays(today, -i)];
    if (d) for (const q of [...Object.values(d.sabqi), ...Object.values(d.manzil)]) out[q]++;
  }
  return out;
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
