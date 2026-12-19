import { beforeEach, describe, expect, it } from 'vitest';
import { addDays, todayKey } from './lib/dates';
import { emptyData, oldPage } from './lib/model';
import { useStore } from './store';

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
