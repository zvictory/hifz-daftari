import { describe, expect, it } from 'vitest';
import { addDays } from './dates';
import {
  applyGrade,
  buildPlan,
  customPages,
  daysAfterGrade,
  forecast,
  gradeCounts,
  isLeech,
  oldPage,
  emptyData,
  interval,
  nextLessons,
  pace,
  pageState,
  restoreGrade,
  setJuzCount,
  streak,
  type Data,
  type PageRec,
} from './model';
import { juzOf, juzPages, suraLabel, suraPages, SURA_NAMES, SURA_START } from './quran';

const T = '2026-12-10'; // a Thursday
const rec = (p: Partial<PageRec>): PageRec => ({ l: null, r: null, n: 0, q: 0, t: '', k: 0, f: 0, b: null, s: false, ...p });
const withPages = (pages: Record<number, PageRec>, set: Partial<Data['set']> = {}): Data => {
  const d = emptyData();
  return { ...d, pages, set: { ...d.set, ...set } };
};

describe('mushaf data', () => {
  it('covers all 604 pages in 30 juz without gaps, so every page belongs to exactly one juz', () => {
    const all = Array.from({ length: 30 }, (_, i) => juzPages(i + 1)).flat();
    expect(all).toHaveLength(604);
    expect(new Set(all).size).toBe(604);
    expect(juzPages(1)).toHaveLength(21);
    expect(juzPages(30)).toHaveLength(23);
    expect(juzOf(442)).toBe(23);
    expect(juzOf(441)).toBe(22);
  });
  it('names every sura and labels pages with the sura being read', () => {
    expect(SURA_NAMES).toHaveLength(114);
    expect(SURA_START).toHaveLength(114);
    expect(suraLabel(440)).toBe('Yosin');
    expect(suraLabel(450)).toBe('Soffot');
    expect(suraLabel(604)).toBe('Ixlos · Falaq');
    expect(suraPages(1)).toEqual(Array.from({ length: 48 }, (_, i) => i + 2));
  });
});

describe('review interval', () => {
  it('grows with good reviews so settled pages come back less often', () => {
    expect([0, 1, 2, 3, 4, 9].map((n) => interval(rec({ n })))).toEqual([1, 3, 7, 14, 30, 30]);
  });
  it('brings a hard page back the next day however settled it was', () => {
    expect(interval(rec({ n: 4, q: 2 }))).toBe(1);
  });
  it('halves the gap after a review with slips', () => {
    expect(interval(rec({ n: 3, q: 1 }))).toBe(7);
  });
});

describe('page state', () => {
  it('marks a page learned within the sabqi window as fresh, whatever its grade', () => {
    const d = withPages({ 1: rec({ l: addDays(T, -3), r: addDays(T, -3), q: 2 }) });
    expect(pageState(d, 1, T)).toBe('fresh');
  });
  it('turns a page weak when it is far past its review day', () => {
    const d = withPages({ 1: rec({ n: 1, r: addDays(T, -10) }) }); // interval 3, 10 days ago
    expect(pageState(d, 1, T)).toBe('weak');
    expect(pageState(d, 2, T)).toBe('none');
  });
  it('does not call pages ticked at setup weak before any review: the first map would be all red', () => {
    const d = withPages({ 1: oldPage() });
    expect(pageState(d, 1, T)).toBe('fading');
    // they still come first in manzil, ahead of a page reviewed yesterday
    const plan = buildPlan(withPages({ 1: oldPage(), 2: rec({ n: 4, r: addDays(T, -1) }) }, { manzil: 1 }), T);
    expect(plan.manzil).toEqual([1]);
  });
});

describe('daily plan', () => {
  it('takes the next unmemorized pages of the chosen juz in the study direction', () => {
    const d = withPages({ 442: rec({}), 443: rec({}) }, { juz: 23, daily: 2 });
    expect(nextLessons(d, 2)).toEqual([444, 445]);
    expect(nextLessons({ ...d, set: { ...d.set, dir: -1 } }, 1)).toEqual([461]);
  });
  it('revises pages learned in the last week except today, and puts the most overdue pages in manzil', () => {
    const d = withPages(
      {
        447: rec({ l: addDays(T, -2), r: addDays(T, -2) }),
        448: rec({ l: T, r: T }),
        582: rec({ n: 4, r: addDays(T, -2) }), // fine
        583: rec({ n: 1, r: addDays(T, -20) }), // very overdue
        584: rec({ n: 2, q: 2, r: addDays(T, -2) }), // hard
      },
      { juz: 23, manzil: 2 },
    );
    const plan = buildPlan(d, T);
    expect(plan.sabqi).toEqual([447]);
    expect(plan.manzil).toEqual([583, 584]);
    expect(plan.sabaq).toEqual([442]);
  });
});

describe('grading', () => {
  it('records a new lesson as learned today and logs it', () => {
    const d = applyGrade(emptyData(), 'sabaq', 450, 0, T);
    expect(d.pages[450]).toMatchObject({ l: T, r: T, n: 0 });
    expect(d.log[T]?.sabaq).toEqual({ 450: 0 });
  });
  it('resets the streak of good reviews on a hard grade and keeps the note', () => {
    const d0 = withPages({ 10: rec({ n: 3, t: 'note' }) });
    expect(applyGrade(d0, 'manzil', 10, 0, T).pages[10]).toMatchObject({ n: 4, q: 0, r: T, t: 'note' });
    expect(applyGrade(d0, 'manzil', 10, 2, T).pages[10]).toMatchObject({ n: 0, q: 2 });
  });
  it('moves a page between sections instead of counting it twice in one day', () => {
    const d = applyGrade(applyGrade(emptyData(), 'manzil', 10, 0, T), 'sabqi', 10, 1, T);
    expect(d.log[T]?.manzil).toEqual({});
    expect(d.log[T]?.sabqi).toEqual({ 10: 1 });
  });
  it('undo restores the page and today’s mark exactly', () => {
    const before = withPages({ 10: rec({ n: 3, r: addDays(T, -5) }) });
    const after = applyGrade(before, 'manzil', 10, 2, T);
    const undone = restoreGrade(after, 'manzil', 10, before.pages[10]!, null, T);
    expect(undone.pages[10]).toEqual(before.pages[10]);
    expect(undone.log[T]?.manzil).toEqual({});
    const newOne = restoreGrade(applyGrade(before, 'sabaq', 11, 0, T), 'sabaq', 11, null, null, T);
    expect(newOne.pages[11]).toBeUndefined();
  });
  it('never mutates the data it was given', () => {
    const d = withPages({ 10: rec({}) });
    const copy = structuredClone(d);
    applyGrade(d, 'manzil', 10, 2, T);
    expect(d).toEqual(copy);
  });
});

describe('putting off, pausing, lapses', () => {
  it('keeps a put-off page out of today only, and a paused page out until resumed', () => {
    const late = { n: 1, r: addDays(T, -20) };
    const d = withPages({ 1: rec({ ...late, b: T }), 2: rec({ ...late, s: true }), 3: rec(late) });
    expect(buildPlan(d, T).manzil).toEqual([3]);
    expect(buildPlan(d, addDays(T, 1)).manzil).toEqual([1, 3]);
    expect(pageState(d, 2, T)).toBe('paused');
  });
  it('grows the gap once a day, so repeating a page in one evening does not push it a month away', () => {
    const once = applyGrade(withPages({ 1: rec({ n: 1, r: addDays(T, -3) }) }), 'manzil', 1, 0, T);
    expect(applyGrade(once, 'manzil', 1, 0, T).pages[1]?.n).toBe(2);
  });
  it('calls a page a leech after hard grades on four days, until it holds again', () => {
    let d = withPages({ 1: rec({ n: 2, r: addDays(T, -9) }) });
    d = applyGrade(applyGrade(d, 'manzil', 1, 2, T), 'manzil', 1, 2, T);
    expect(d.pages[1]?.k).toBe(1);
    for (const i of [1, 2, 3]) d = applyGrade(d, 'manzil', 1, 2, addDays(T, i));
    expect(isLeech(d.pages[1]!)).toBe(true);
    for (const i of [4, 5, 6]) d = applyGrade(d, 'manzil', 1, 0, addDays(T, i));
    expect(isLeech(d.pages[1]!)).toBe(false);
  });
});

describe('what comes next', () => {
  it('tells the real gap each grade gives, and tomorrow for pages still in sabqi', () => {
    const d = withPages({ 1: rec({ n: 2, r: addDays(T, -7) }), 2: rec({ l: addDays(T, -2), r: addDays(T, -1), n: 3 }) });
    expect(([0, 1, 2] as const).map((q) => daysAfterGrade(d, 'manzil', 1, q, T))).toEqual([14, 4, 1]);
    expect(daysAfterGrade(d, 'sabqi', 2, 0, T)).toBe(1);
  });
  it('forecasts due pages with late ones today and paused ones nowhere', () => {
    const d = withPages({ 1: rec({ n: 1, r: addDays(T, -30) }), 2: rec({ n: 1, r: addDays(T, -1) }), 3: rec({ n: 1, s: true }), 4: rec({ n: 4, r: T }), 5: rec({ n: 0, r: T, b: addDays(T, 2) }) });
    expect(forecast(d, T, 5)).toEqual([1, 0, 1, 1, 0]);
  });
  it('picks custom practice pages by filter, most overdue first', () => {
    const d = withPages({ 1: rec({ n: 1, r: addDays(T, -4), f: 2 }), 2: rec({ n: 1, r: addDays(T, -9), f: 2 }), 30: rec({ n: 1, r: addDays(T, -1), q: 2 }), 3: rec({ f: 2, s: true }) });
    expect(customPages(d, { by: 'flag', flag: 2 }, T)).toEqual([2, 1]);
    expect(customPages(d, { by: 'juz', juz: 2 }, T)).toEqual([30]);
    expect(customPages(d, { by: 'hard' }, T)).toEqual([30]);
  });
  it('counts review grades only, not new lessons', () => {
    let d = withPages({ 1: rec({ r: addDays(T, -9) }), 2: rec({ r: addDays(T, -9) }) });
    d = applyGrade(applyGrade(applyGrade(d, 'manzil', 1, 0, T), 'manzil', 2, 2, T), 'sabaq', 9, 0, T);
    expect(gradeCounts(d, T, 7)).toEqual([1, 0, 1]);
  });
});

describe('juz setup', () => {
  it('marks the first pages in the study direction and keeps pages learned in the notebook', () => {
    const learned = withPages({ 600: rec({ l: addDays(T, -1) }) }, { dir: -1 });
    const d = setJuzCount(learned, 30, 3);
    expect(Object.keys(d.pages).map(Number).sort((a, b) => a - b)).toEqual([600, 602, 603, 604]);
  });
});

describe('streak and pace', () => {
  const log = (keys: string[]) =>
    Object.fromEntries(keys.map((k) => [k, { sabaq: {}, sabqi: {}, manzil: { 1: 0 as const }, min: 0, ustoz: false, note: '' }]));
  it('counts days in a row, not broken by today being unfinished or by the rest day', () => {
    // Thu T not done, Wed done, Tue done, Mon rest (no log), Sun done, Sat missing
    const d = { ...emptyData(), log: log([addDays(T, -1), addDays(T, -2), addDays(T, -4)]) };
    expect(streak(d, T)).toBe(2);
    expect(streak({ ...d, set: { ...d.set, rest: 1 } }, T)).toBe(3);
  });
  it('estimates the finish only from pages learned in the notebook', () => {
    expect(pace(withPages({ 1: rec({}) }), T).daysLeft).toBeNull();
    const p = pace(withPages({ 1: rec({ l: addDays(T, -1) }), 2: rec({ l: addDays(T, -40) }) }), T);
    expect(p.recent).toBe(1);
    expect(p.daysLeft).toBe(Math.ceil(602 / (1 / 28)));
  });
});
