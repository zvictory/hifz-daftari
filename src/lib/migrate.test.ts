import { describe, expect, it } from 'vitest';
import { LEGACY_KEY, STORAGE_KEY, loadData, parseBackup, sanitize } from './migrate';

const store = (entries: Record<string, string>) => ({ getItem: (k: string) => entries[k] ?? null });

describe('loading saved data', () => {
  it('migrates the v1 notebook so existing users keep their pages, history and settings', () => {
    const v1 = {
      v: 1,
      pages: { 450: { l: '2026-12-09', r: '2026-12-09', n: 0, q: 0, t: 'qiyin joy' } },
      log: { '2026-12-09': { sabaq: { 450: 0 }, sabqi: {}, manzil: {}, min: 60, ustoz: true, note: 'x', plan: { sabaq: [450] }, prev: { 450: null } } },
      set: { juz: 23, dir: 1, daily: 1, manzil: 5, sabqi: 7, rest: 5, goal: 5 },
      timer: null,
      bk: '2026-12-08',
    };
    const d = loadData(store({ [LEGACY_KEY]: JSON.stringify(v1) }));
    expect(d.v).toBe(2);
    expect(d.pages[450]?.t).toBe('qiyin joy');
    expect(d.log['2026-12-09']).toEqual({ sabaq: { 450: 0 }, sabqi: {}, manzil: {}, min: 60, ustoz: true, note: 'x' });
    expect(d.set).toMatchObject({ juz: 23, rest: 5, theme: 'system' });
    expect(d.onboarded).toBe(true);
    expect(d.lastBackup).toBe('2026-12-08');
  });
  it('prefers v2 data over the old notebook', () => {
    const d = loadData(store({ [STORAGE_KEY]: JSON.stringify({ set: { name: 'A' } }), [LEGACY_KEY]: '{"pages":{"1":{}}}' }));
    expect(d.set.name).toBe('A');
    expect(d.pages).toEqual({});
  });
  it('starts empty and asks for setup when nothing readable is stored', () => {
    expect(loadData(store({ [STORAGE_KEY]: '{bad' })).onboarded).toBe(false);
    expect(loadData(null).pages).toEqual({});
  });
});

describe('page marks', () => {
  it('keeps flag, pause, put-off day and lapses through a backup, and drops bad ones', () => {
    const page = (x: object) => sanitize({ pages: { 10: { n: 1, ...x } }, log: {} }).pages[10];
    expect(page({ k: 3, f: 2, b: '2026-12-10', s: true })).toMatchObject({ k: 3, f: 2, b: '2026-12-10', s: true });
    expect(page({ k: '<i>', f: 99, b: '<b>', s: 'yes' })).toMatchObject({ k: 0, f: 4, b: null, s: false });
  });
});

describe('untrusted backups', () => {
  it('drops keys and values that are not what the app writes, so a crafted file cannot inject markup', () => {
    const evil = {
      pages: { 10: { l: '<img onerror=1>', r: '2026-12-01', n: '5', q: 9, t: 'ok' }, '<b>': { l: null }, 999: {} },
      log: { '<x>': { sabaq: {} }, '2026-12-01': { sabaq: { 10: 0, '<y>': 1, 700: 0 }, min: '<i>', ustoz: 'yes', note: 3 } },
      set: { goal: '"><img>', juz: 99, dir: 'up', theme: '<script>', name: { a: 1 } },
    };
    const d = sanitize(evil);
    expect(d.pages).toEqual({ 10: { l: null, r: '2026-12-01', n: 5, q: 2, t: 'ok', k: 0, f: 0, b: null, s: false } });
    expect(Object.keys(d.log)).toEqual(['2026-12-01']);
    expect(d.log['2026-12-01']).toEqual({ sabaq: { 10: 0 }, sabqi: {}, manzil: {}, min: 0, ustoz: false, note: '' });
    expect(d.set).toMatchObject({ goal: 5, juz: 30, dir: 1, theme: 'system', name: '' });
    // An unknown page view falls back to the text, which always works offline.
    expect(sanitize({ pages: {}, log: {}, set: { view: 'pdf' } }).set.view).toBe('text');
    expect(sanitize({ pages: {}, log: {}, set: { view: 'mushaf' } }).set.view).toBe('mushaf');
  });
});

// Restoring replaces the whole notebook, so the file is read first and the user is shown what it holds.
describe('reading a backup before restoring it', () => {
  it('gives what the file holds, ready to replace the notebook', () => {
    const backup = parseBackup(JSON.stringify({ pages: { 10: { n: 1 }, 11: { n: 2 } }, log: { '2026-12-01': { min: 60 } } }));
    expect(Object.keys(backup!.pages)).toEqual(['10', '11']);
    expect(Object.keys(backup!.log)).toEqual(['2026-12-01']);
  });
  it('never sends the user back to setup, even from an empty backup', () => {
    expect(parseBackup('{"pages":{},"log":{}}')?.onboarded).toBe(true);
  });
  it('gives nothing for a file that is not a backup', () => {
    for (const raw of ['not json', '{"pages":[]}', '[1,2]', 'null']) expect(parseBackup(raw), raw).toBeNull();
  });
});
