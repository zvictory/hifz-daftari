import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addDays, todayKey } from './lib/dates';
import { STORAGE_KEY } from './lib/migrate';
import { emptyData, oldPage, type Data } from './lib/model';
import { juzPages } from './lib/quran';
import { setupChoice, useStore } from './store';

const st = () => useStore.getState();
const today = todayKey();

describe('practice on hand-picked pages', () => {
  beforeEach(() => {
    const seen = { ...oldPage(), r: addDays(today, -20) };
    useStore.setState({ data: { ...emptyData(), pages: { 1: seen, 2: seen } }, session: null });
    st().startCustom([1, 2]);
  });

  it('brings a hard page back once before the end, and the second look leaves its grade alone', () => {
    st().sessionGrade(2);
    expect(st().session?.queues.manzil).toEqual([1, 2, 1]);
    st().sessionGrade(0);
    st().sessionGrade(0); // page 1 again
    expect(st().data.pages[1]).toMatchObject({ q: 2, n: 0, k: 1 });
    expect(st().session?.done).toBe(true);
  });
  it('undo takes the extra look back out with the grade', () => {
    st().sessionGrade(2);
    st().sessionUndo();
    expect(st().session).toMatchObject({ idx: 0, queues: { manzil: [1, 2] } });
    expect(st().data.pages[1]).toMatchObject({ n: 2, k: 0 });
  });
  it('puts a page off without grading it, and undo brings it back', () => {
    st().sessionPutOff();
    expect(st().data.pages[1]).toMatchObject({ b: today, r: addDays(today, -20) });
    expect(st().session?.idx).toBe(1);
    st().sessionUndo();
    expect(st().data.pages[1]?.b).toBeNull();
  });
});

// Setup can be opened again from Settings. It used to start empty and keep only the juz ticked that time:
// every other page memorized before the notebook went, with its note and its review history.
describe('going through setup again', () => {
  const kept = { ...oldPage(), r: addDays(today, -3), n: 4, k: 1, t: 'mutashobih: 2:58', f: 2 as const };
  const learned = { ...oldPage(), l: addDays(today, -40), r: addDays(today, -2), n: 3 };
  const before = (): Data => ({
    ...emptyData(),
    onboarded: true,
    pages: { 5: kept, 300: learned, ...Object.fromEntries(juzPages(30).map((p) => [p, oldPage()])) },
    set: { ...emptyData().set, name: 'Ali', daily: 3, manzil: 10, rest: 5, juz: 15, dir: 1 },
  });
  beforeEach(() => useStore.setState({ data: before(), session: null }));

  it('starts from what the notebook holds, so pressing through changes nothing', () => {
    const choice = setupChoice(st().data);
    expect(choice).toEqual({ name: 'Ali', juzDone: [30], daily: 3, manzil: 10, rest: 5, startJuz: 15, dir: 1 });
    st().completeOnboarding(choice);
    expect(st().data).toEqual(before());
  });
  it('keeps every page with its note and history, also in a juz that is not ticked', () => {
    st().completeOnboarding({ name: 'Ali', juzDone: [29], daily: 3, manzil: 10, rest: 5, startJuz: 15, dir: 1 });
    expect(st().data.pages[5]).toEqual(kept);
    expect(st().data.pages[300]).toEqual(learned);
    for (const p of juzPages(30)) expect(st().data.pages[p], `page ${p}`).toEqual(oldPage()); // not ticked this time
    for (const p of juzPages(29)) expect(st().data.pages[p], `page ${p}`).toEqual(oldPage()); // newly ticked
  });
  it('moves the lesson juz off a juz that is finished, to the nearest free one', () => {
    useStore.setState({ data: { ...before(), set: { ...before().set, juz: 30 } } });
    expect(setupChoice(st().data).startJuz).toBe(29);
  });
  it('offers the first-run plan to a new notebook', () => {
    expect(setupChoice(emptyData())).toEqual({ name: '', juzDone: [], daily: 1, manzil: 5, rest: -1, startJuz: 30, dir: -1 });
  });
});

// localStorage can refuse a write (private mode, full disk). The warning has to stay until a write goes through:
// it used to take itself down at once, so the entries of that day were lost without the user seeing why.
describe('when the browser refuses to save', () => {
  const disk = new Map<string, string>();
  let full = false;
  const saved = () => JSON.parse(disk.get(STORAGE_KEY) ?? 'null') as Data | null;
  beforeEach(() => {
    disk.clear();
    full = false;
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k: string) => disk.get(k) ?? null,
        setItem: (k: string, v: string) => {
          if (full) throw new Error('QuotaExceededError');
          disk.set(k, v);
        },
        removeItem: (k: string) => void disk.delete(k),
      },
    });
    useStore.setState({ data: { ...emptyData(), pages: { 1: oldPage() } }, session: null });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('keeps the warning up until a write succeeds', () => {
    expect(st().canSave).toBe(true);
    full = true;
    st().setNote(1, 'birinchi');
    expect(st().canSave).toBe(false);
    full = false;
    st().setNote(1, 'ikkinchi');
    expect(st().canSave).toBe(true);
    expect(saved()?.pages[1]?.t).toBe('ikkinchi');
  });
  it('writes what the failed write held as soon as any write works again', () => {
    full = true;
    st().setNote(1, 'saqlansin');
    full = false;
    st().startCustom([1]); // only the session changes
    expect(st().canSave).toBe(true);
    expect(saved()?.pages[1]?.t).toBe('saqlansin');
  });
});
