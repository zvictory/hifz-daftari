import { addDays, daysBetween } from './dates';
import { entriesOfPage, pageOfAyah, tokensOf, type Lemma, type Loc, type Lugat, type Root, type Sense } from './lugat';
import { buildPlan, type Data, type Grade, type WordRec } from './model';
import type { QuranText } from './quranText';

/**
 * Word cards: spaced repetition for the dictionary. Kept apart from the page schedule and the day log on purpose,
 * so that practising words never counts as a day of hifz.
 */
export type WordState = 'new' | 'saved' | 'learning' | 'known';

export const newWord = (): WordRec => ({ a: null, r: null, n: 0, q: 0, x: false });

// Good answers stretch the gap like they do for pages, then further: a word is lighter than a page.
const STEPS = [1, 3, 7, 14, 30, 60, 120] as const;
/** Good answers on this many days in a row make a word known. */
const KNOWN_AT = 2;

const gap = (r: WordRec): number => {
  if (r.q === 2) return 1;
  const base = STEPS[Math.min(r.n, STEPS.length - 1)]!;
  return Math.max(1, Math.round(base * (r.q === 1 ? 0.5 : 1)));
};

export function wordState(r: WordRec | undefined): WordState {
  if (!r) return 'new';
  if (r.x || r.n >= KNOWN_AT) return 'known';
  return r.a ? 'learning' : 'saved';
}

/** The day the word comes back; null when it is not in review (not met yet, or marked as known). */
export const wordDue = (r: WordRec): string | null => (r.r && !r.x ? addDays(r.r, gap(r)) : null);

/** The gap grows at most once a day: answering again an hour later proves nothing new. */
export function gradeWord(r: WordRec | undefined, q: Grade, today: string): WordRec {
  const prev = r ?? newWord();
  const n = q === 2 ? 0 : q === 0 && prev.r !== today ? prev.n + 1 : prev.n;
  return { ...prev, a: prev.a ?? today, r: today, n, q, x: false };
}

export const daysAfterWordGrade = (r: WordRec | undefined, q: Grade, today: string): number =>
  daysBetween(today, wordDue(gradeWord(r, q, today))!);

// ---------- Decks ----------
export interface Card {
  key: string;
  root: Root;
  lemma: Lemma;
  senses: readonly Sense[];
}

const cardCache = new WeakMap<Lugat, Map<string, Card>>();

/** Every form that has its own meanings, most frequent first. Forms without one cannot be asked, so they are no card. */
export function cardsOf(lugat: Lugat): Map<string, Card> {
  let cards = cardCache.get(lugat);
  if (!cards) {
    const list: Card[] = [];
    for (const root of lugat.roots)
      for (const lemma of root.lemmas) if (lemma.key && lemma.senses?.length) list.push({ key: lemma.key, root, lemma, senses: lemma.senses });
    cards = new Map(list.sort((a, b) => b.lemma.locs.length - a.lemma.locs.length).map((c) => [c.key, c]));
    cardCache.set(lugat, cards);
  }
  return cards;
}

/** Cards that occur on these pages, the ones met there most often first. */
export function cardsOnPages(lugat: Lugat, pages: readonly number[]): Card[] {
  const cards = cardsOf(lugat);
  const seen = new Map<string, number>();
  for (const p of pages) for (const { lemma } of entriesOfPage(lugat, p)) if (lemma.key && cards.has(lemma.key)) seen.set(lemma.key, (seen.get(lemma.key) ?? 0) + 1);
  return [...seen].sort((a, b) => b[1] - a[1]).map(([key]) => cards.get(key)!);
}

/** The pages being learned: today's new lesson and the ones still in the sabqi window. */
export function lessonPages(data: Data, today: string): number[] {
  const plan = buildPlan(data, today);
  const done = Object.keys(data.log[today]?.sabaq ?? {}).map(Number);
  return [...new Set([...plan.sabaq, ...done, ...plan.sabqi])];
}

/** The cards new words are taken from, by the chosen deck. `lessons` are the pages of the current lesson. */
export function deckCards(lugat: Lugat, data: Data, lessons: readonly number[]): Card[] {
  if (data.set.deck === 'lesson') return cardsOnPages(lugat, lessons);
  if (data.set.deck === 'mine') return cardsOnPages(lugat, Object.keys(data.pages).map(Number));
  return [...cardsOf(lugat).values()];
}

/** Words in review whose day has come, longest overdue first. Needs no dictionary. */
export const dueWords = (data: Data, today: string): string[] =>
  Object.entries(data.words)
    .flatMap(([key, r]) => {
      const due = wordDue(r);
      return due && due <= today ? [{ key, due }] : [];
    })
    .sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0))
    .map(({ key }) => key);

export interface WordPlan {
  review: string[];
  fresh: string[];
}

/** Today's cards: every due review, then new words up to the daily limit. Words the user saved come before the deck's. */
export function wordPlan(lugat: Lugat, data: Data, lessons: readonly number[], today: string): WordPlan {
  const cards = cardsOf(lugat);
  const recs = Object.entries(data.words);
  const left = Math.max(0, data.set.words - recs.filter(([, r]) => r.a === today).length);
  const saved = recs.filter(([key, r]) => wordState(r) === 'saved' && cards.has(key)).map(([key]) => key);
  const deck = deckCards(lugat, data, lessons).map((c) => c.key).filter((key) => !data.words[key]);
  // A re-exported dictionary may drop a form; its record is kept but it cannot be asked.
  return { review: dueWords(data, today).filter((key) => cards.has(key)), fresh: [...saved, ...deck].slice(0, left) };
}

export interface Example {
  loc: Loc;
  sense: Sense;
}

/**
 * The place a card is asked at: the word is always asked inside an ayah, with the meaning it has there.
 * Each good answer moves on to the next meaning. Places on memorized pages come first. Places where the two
 * text editions split words differently are passed over, because the word could not be marked there.
 */
export function exampleOf(lugat: Lugat, text: QuranText, card: Card, data: Data): Example {
  const n = data.words[card.key]?.n ?? 0;
  const senses = [...card.senses].sort((a, b) => b.locs.length - a.locs.length);
  const marked = (loc: Loc) => tokensOf(lugat, text, loc).some((tok) => tok.hit);
  for (let i = 0; i < senses.length; i++) {
    const sense = senses[(n + i) % senses.length]!;
    const mine = sense.locs.filter((l) => data.pages[pageOfAyah(l.sura, l.ayah)]);
    const loc = mine.find(marked) ?? sense.locs.find(marked);
    if (loc) return { loc, sense };
  }
  return { loc: senses[0]!.locs[0]!, sense: senses[0]! };
}

// ---------- Coverage ----------
export interface Coverage {
  total: number;
  known: number;
  learning: number;
}

/** How many of the page's words are known. Counts words that have a root: no particles, pronouns or names. */
export function pageCoverage(lugat: Lugat, words: Data['words'], page: number): Coverage {
  const out: Coverage = { total: 0, known: 0, learning: 0 };
  for (const { lemma } of entriesOfPage(lugat, page)) {
    if (!lemma.key) continue;
    out.total++;
    const state = wordState(words[lemma.key]);
    if (state === 'known') out.known++;
    else if (state === 'learning') out.learning++;
  }
  return out;
}

/** The share of all rooted words of the Quran that belong to known forms. */
export function quranCoverage(lugat: Lugat, words: Data['words']): number {
  let total = 0;
  let known = 0;
  for (const root of lugat.roots)
    for (const lemma of root.lemmas) {
      total += lemma.locs.length;
      if (lemma.key && wordState(words[lemma.key]) === 'known') known += lemma.locs.length;
    }
  return total ? known / total : 0;
}
