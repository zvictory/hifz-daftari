import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { entriesOfPage, parseLugat, tokensOf } from './lugat';
import { sanitize } from './migrate';
import { emptyData, oldPage, type Data } from './model';
import { parseQuranText } from './quranText';
import { cardsOf, cardsOnPages, exampleOf, gradeWord, newWord, pageCoverage, wordDue, wordPlan, wordState } from './words';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const lugat = parseLugat(JSON.parse(read('../../public/lugat/lugat.json')));
const text = parseQuranText(read('../../public/quran/quran-uthmani.txt'));
const today = '2026-12-20';
const data = (p: Partial<Data> = {}, set: Partial<Data['set']> = {}): Data => {
  const d = emptyData();
  return { ...d, ...p, set: { ...d.set, ...set } };
};
const keys = [...cardsOf(lugat).keys()];

describe('word keys', () => {
  it('gives every form its own key, so two words never share one saved card', () => {
    const all = lugat.roots.flatMap((r) => r.lemmas.map((l) => l.key));
    expect(new Set(all).size).toBe(all.length);
  });
  it('survives a backup: every key the dictionary makes passes the import check', () => {
    const words = Object.fromEntries(lugat.roots.flatMap((r) => r.lemmas.map((l) => [l.key!, newWord()])));
    expect(Object.keys(sanitize({ pages: {}, log: {}, words }).words)).toHaveLength(Object.keys(words).length);
  });
});

describe('word schedule', () => {
  it('stretches the gap on good answers and brings a forgotten word back tomorrow', () => {
    const one = gradeWord(undefined, 0, today);
    expect([wordDue(one), wordState(one)]).toEqual(['2026-12-23', 'learning']);
    const two = gradeWord(one, 0, '2026-12-23');
    expect([wordDue(two), wordState(two)]).toEqual(['2026-12-30', 'known']);
    const lost = gradeWord(two, 2, '2026-12-30');
    expect([wordDue(lost), wordState(lost)]).toEqual(['2026-12-31', 'learning']);
  });
  it('grows the gap once a day, however often the word is answered', () => {
    expect(gradeWord(gradeWord(undefined, 0, today), 0, today).n).toBe(1);
  });
  it('never asks a word the user marked as known', () => {
    const words = { [keys[0]!]: { ...gradeWord(undefined, 2, '2026-12-01'), x: true } };
    const plan = wordPlan(lugat, data({ words }), [], today);
    expect([...plan.review, ...plan.fresh]).not.toContain(keys[0]);
  });
});

describe('plan of the day', () => {
  it('takes new words by frequency, up to the limit, counting those already started today', () => {
    expect(wordPlan(lugat, data({}, { words: 3 }), [], today).fresh).toEqual(keys.slice(0, 3));
    const words = { [keys[0]!]: gradeWord(undefined, 0, today) };
    expect(wordPlan(lugat, data({ words }, { words: 3 }), [], today).fresh).toEqual(keys.slice(1, 3));
  });
  it('puts words the user saved before the deck', () => {
    const words = { [keys[200]!]: newWord() };
    expect(wordPlan(lugat, data({ words }, { words: 2 }), [], today).fresh).toEqual([keys[200], keys[0]]);
  });
  it('takes lesson words only from the lesson pages', () => {
    const on = new Set(entriesOfPage(lugat, 604).map((e) => e.lemma.key));
    const { fresh } = wordPlan(lugat, data({}, { words: 30, deck: 'lesson' }), [604], today);
    expect(fresh.length).toBeGreaterThan(0);
    expect(fresh.every((k) => on.has(k))).toBe(true);
  });
  it('offers nothing from an empty set of pages', () => {
    expect(cardsOnPages(lugat, [])).toEqual([]);
  });
});

describe('card examples', () => {
  it('marks the word in every card, and shows the meaning it has at that very place', () => {
    for (const card of cardsOf(lugat).values())
      for (const n of [0, 1, 2]) {
        const { loc, sense } = exampleOf(lugat, text, card, data({ words: { [card.key]: { ...newWord(), n } } }));
        expect(tokensOf(lugat, text, loc).some((t) => t.hit), card.key).toBe(true);
        expect(sense.locs).toContain(loc);
      }
  });
  it('asks on a memorized page when the word occurs on one', () => {
    const card = cardsOnPages(lugat, [604])[0]!;
    const { loc } = exampleOf(lugat, text, card, data({ pages: { 604: oldPage() } }));
    expect(loc.sura).toBeGreaterThanOrEqual(112);
  });
});

describe('page coverage', () => {
  it('goes up by every place of a word on the page once it is known', () => {
    const before = pageCoverage(lugat, {}, 604);
    const card = cardsOnPages(lugat, [604])[0]!;
    const places = entriesOfPage(lugat, 604).filter((e) => e.lemma.key === card.key).length;
    expect(before.known).toBe(0);
    expect(pageCoverage(lugat, { [card.key]: { ...newWord(), x: true } }, 604)).toEqual({ ...before, known: places });
  });
});

describe('untrusted word records', () => {
  it('drops malformed keys and coerces values', () => {
    const words = JSON.parse('{"__proto__":{"x":true},"<img onerror=1>":{"x":true},"ktb|N|كتاب":{"a":"<b>","r":"2026-12-01","n":"4","q":9,"x":"yes"}}') as unknown;
    expect(sanitize({ pages: {}, log: {}, words }).words).toEqual({ 'ktb|N|كتاب': { a: null, r: null, n: 0, q: 0, x: false } });
  });
  it('gives data from before word cards an empty set and the defaults', () => {
    const d = sanitize({ pages: {}, log: {}, set: {} });
    expect(d).toMatchObject({ words: {}, set: { words: 5, deck: 'top' } });
  });
});
