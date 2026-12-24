import { PAGE_START } from './pages';
import { splitBasmala, type QuranText } from './quranText';

/**
 * Quran dictionary: roots, their derived forms and every place each form occurs.
 * The data is public/lugat/lugat.json, exported from the Quranic Arabic Corpus (see NOTICE.md) by the
 * CorpusQuran project's scripts/export-lugat.mjs. It is a build artifact: export it again, never edit it.
 */
export const LUGAT_URL = `${import.meta.env.BASE_URL}lugat/lugat.json`;
export const CORPUS_URL = 'https://corpus.quran.com';

export interface Loc {
  sura: number;
  ayah: number;
  /** 1-based word number in the Quranic Arabic Corpus numbering. */
  word: number;
}

/** One meaning of a form, with every place the form has that meaning. */
export interface Sense {
  gloss: string;
  /** Uzbek (Latin) translation of the Arabic gloss; null in data exported before it existed. */
  glossUz: string | null;
  status: 'draft' | 'reviewed';
  locs: readonly Loc[];
}

export interface Lemma {
  /** Names the form in saved data: root, part of speech and form. Null for a name without a root. */
  key: string | null;
  ar: string;
  pos: string;
  verbForm: string | null;
  locs: readonly Loc[];
  /** Present only for the forms whose places have been sorted by meaning; then it covers every place once. */
  senses: readonly Sense[] | null;
}

export interface Root {
  /** Buckwalter key: plain ASCII, so it is safe in a URL and cannot be reordered by Unicode normalisation. */
  bw: string;
  ar: string;
  gloss: string | null;
  /** Uzbek (Latin) translation of the Arabic gloss. */
  glossUz: string | null;
  /** 'draft' glosses have not been reviewed by a scholar and are shown with a warning. */
  glossStatus: 'draft' | 'reviewed' | null;
  lemmas: readonly Lemma[];
  count: number;
}

export interface Lugat {
  roots: readonly Root[];
  /** Proper nouns and nouns without a root (Musa, Ibrahim, ...). */
  names: readonly Lemma[];
  /** Corpus word count of every ayah, per sura. */
  ayahWords: readonly (readonly number[])[];
}

// Uzbek sits last in each tuple, so data without it still parses.
type RawSense = [string, 'draft' | 'reviewed', number[], (string | null)?];
type RawLemma = [string, string, string | null, number[], RawSense[] | null];
type RawRoot = [string, string, string | null, 'draft' | 'reviewed' | null, RawLemma[], (string | null)?];
interface RawLugat {
  v: number;
  roots: RawRoot[];
  names: RawLemma[];
  ayahWords: number[][];
}

/**
 * Roots whose draft gloss describes the meaning as a creature has it: hearing "with the ear", sight "with the eye",
 * mercy and anger as a stirring of the soul. That line stood as the only meaning under Allah's names and acts
 * (as-Sami, al-Basir, ar-Rahman, ar-Rahim, the anger of Allah), so it is not shown until a scholar has worded it
 * (review of 2026-12-23). A gloss the data marks as reviewed is shown again; then take its root out of this list.
 */
export const HELD_ROOT_GLOSSES: ReadonlySet<string> = new Set(['smE', 'bSr', 'rHm', 'gDb']);

const lemmaOf = ([ar, pos, verbForm, rawLocs, rawSenses]: RawLemma, key: string | null): Lemma => {
  const locs = rawLocs.map((n) => ({ sura: Math.floor(n / 1_000_000), ayah: Math.floor(n / 1000) % 1000, word: n % 1000 }));
  const senses = rawSenses?.map(([gloss, status, at, glossUz]) => ({ gloss, glossUz: glossUz ?? null, status, locs: at.map((i) => locs[i]!) })) ?? null;
  return { key, ar, pos, verbForm, locs, senses };
};

export function parseLugat(raw: RawLugat): Lugat {
  if (raw.v !== 1) throw new Error(`lugat.json version ${raw.v} is not supported`);
  return {
    roots: raw.roots.map(([bw, ar, gloss, glossStatus, lemmas, glossUz]) => {
      const taken = new Set<string>();
      const ls = lemmas.map((l) => {
        // Two roots hold two different words with the same letters and part of speech: the second gets a number.
        const base = `${bw}|${l[1]}|${l[0]}`;
        const key = taken.has(base) ? `${base}|2` : base;
        taken.add(key);
        return lemmaOf(l, key);
      });
      const count = ls.reduce((a, l) => a + l.locs.length, 0);
      if (glossStatus === 'draft' && HELD_ROOT_GLOSSES.has(bw)) return { bw, ar, gloss: null, glossUz: null, glossStatus: null, lemmas: ls, count };
      return { bw, ar, gloss, glossUz: glossUz ?? null, glossStatus, lemmas: ls, count };
    }),
    names: raw.names.map((l) => lemmaOf(l, null)),
    ayahWords: raw.ayahWords,
  };
}

let cache: Promise<Lugat> | null = null;

/** Loads the dictionary once per app run; the service worker serves it offline. */
export function loadLugat(): Promise<Lugat> {
  cache ??= fetch(LUGAT_URL)
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json() as Promise<RawLugat>;
    })
    .then(parseLugat)
    .catch((e: unknown) => {
      cache = null; // let a later attempt retry
      throw e;
    });
  return cache;
}

// ---------------------------------------------------------------- search

/**
 * Bare letters, for matching only: harakat and Quranic marks are dropped and alif, ta marbuta and
 * alif maqsura variants are folded. The result is never shown and never stored.
 * The dagger alif becomes a plain alif instead of being dropped: the corpus writes كِتَٰب for كتاب.
 */
export const bare = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/\u0670/g, '\u0627')
    .replace(/[\u0610-\u061A\u064B-\u065F\u06D6-\u06ED\u0640]/g, '')
    .replace(/[\u0622\u0623\u0625\u0671]/g, '\u0627')
    .replace(/\u0629/g, '\u0647')
    .replace(/\u0649/g, '\u064A');

// Consonant classes shared by Arabic letters and Latin typing. Vowels, weak letters, hamza and ayn are
// dropped on both sides, so "kitob", "kitab" and كتاب all become "ktb". Coarse on purpose: it finds
// candidates for a learner who types Latin letters, it does not transliterate.
const AR_CLASS: Record<string, string> = {
  ب: 'b', ت: 't', ث: 's', ج: 'j', ح: 'h', خ: 'x', د: 'd', ذ: 'z', ر: 'r', ز: 'z', س: 's', ش: 'c', ص: 's',
  ض: 'd', ط: 't', ظ: 'z', غ: 'g', ف: 'f', ق: 'q', ك: 'k', ل: 'l', م: 'm', ن: 'n', ه: 'h',
};

const collapse = (s: string): string => s.replace(/(.)\1+/g, '$1');

/** Ta marbuta is dropped: it is written "a", "at" or "ah" in Latin. */
export const skeletonOfArabic = (s: string): string =>
  collapse(
    [...bare(s.replace(/\u0629/g, ''))]
      .map((c) => AR_CLASS[c] ?? '')
      .join(''),
  );

export const skeletonOfLatin = (s: string): string =>
  collapse(
    s
      .toLowerCase()
      .replace(/[\u02BB\u02BC'`\u2019\u2018]/g, "'")
      .replace(/sh/g, 'c')
      .replace(/kh/g, 'x')
      .replace(/g[h']/g, 'g')
      .replace(/th/g, 's')
      .replace(/dh/g, 'z')
      .replace(/[^bcdfghjklmnqrstxz]/g, ''),
  );

const hasArabic = (s: string): boolean => /[\u0621-\u064A]/.test(s);

export interface Hit {
  root: Root | null;
  /** The form that matched, when the match was on a form and not on the root letters. */
  lemma: Lemma | null;
  count: number;
}

const MAX_HITS = 40;

/** Finds roots and names by Arabic letters (with or without harakat) or by Latin typing. */
export function search(lugat: Lugat, query: string): Hit[] {
  const q = query.trim();
  if (!q) return [];
  const arabic = hasArabic(q);
  const needle = arabic ? bare(q).replace(/\s+/g, '') : skeletonOfLatin(q);
  if (needle.length < 2) return [];
  const key = arabic ? bare : skeletonOfArabic;
  // "الكتاب" should find كتاب.
  const needles = arabic && needle.startsWith('ال') && needle.length > 3 ? [needle, needle.slice(2)] : [needle];
  const rank = (s: string): number => (needles.includes(s) ? 2 : needles.some((n) => s.startsWith(n)) ? 1 : 0);

  const scored: (Hit & { score: number })[] = [];
  for (const root of lugat.roots) {
    const onRoot = rank(key(root.ar)) === 2 ? 3 : 0;
    let best: Lemma | null = null;
    let bestRank = 0;
    for (const l of root.lemmas) {
      const r = rank(key(l.ar));
      if (r > bestRank) [best, bestRank] = [l, r];
    }
    const score = Math.max(onRoot, bestRank);
    if (score > 0) scored.push({ root, lemma: onRoot >= bestRank ? null : best, count: root.count, score });
  }
  for (const lemma of lugat.names) {
    const score = rank(key(lemma.ar));
    if (score > 0) scored.push({ root: null, lemma, count: lemma.locs.length, score });
  }
  return scored
    .sort((a, b) => b.score - a.score || b.count - a.count)
    .slice(0, MAX_HITS)
    .map(({ root, lemma, count }) => ({ root, lemma, count }));
}

// ---------------------------------------------------------------- from a word in the text to its entry

export interface Entry {
  /** Null for a name that has no root. */
  root: Root | null;
  lemma: Lemma;
  /** The meaning at this very place, when the form's places have been sorted by meaning. */
  sense: Sense | null;
}

const locKey = ({ sura, ayah, word }: Loc): number => sura * 1_000_000 + ayah * 1000 + word;
const indexes = new WeakMap<Lugat, Map<number, Entry>>();

function indexOf(lugat: Lugat): Map<number, Entry> {
  let index = indexes.get(lugat);
  if (index) return index;
  index = new Map();
  const add = (root: Root | null, lemma: Lemma) => {
    const senseAt = new Map(lemma.senses?.flatMap((s) => s.locs.map((l) => [locKey(l), s] as const)));
    // A word that holds two stems keeps the first; there are few, and the entry shown is still a true one.
    for (const l of lemma.locs) if (!index.has(locKey(l))) index.set(locKey(l), { root, lemma, sense: senseAt.get(locKey(l)) ?? null });
  };
  for (const root of lugat.roots) for (const lemma of root.lemmas) add(root, lemma);
  for (const lemma of lugat.names) add(null, lemma);
  indexes.set(lugat, index);
  return index;
}

/** Route word after a root: list all its places together instead of by form. Forms are Arabic, so it cannot clash with one. */
export const ALL_PLACES = 'all';

/** Every place a root occurs, in any of its forms, in Quran order; each place keeps the form it has there. */
export const rootPlaces = (root: Root): { loc: Loc; lemma: Lemma }[] =>
  root.lemmas
    .flatMap((lemma) => lemma.locs.map((loc) => ({ loc, lemma })))
    .sort((a, b) => locKey(a.loc) - locKey(b.loc));

export interface RootWord {
  /** The word as written in the text, with its prefixes and suffixes: ٱتَّخَذْتُمُ, not the form ٱتَّخَذَ. */
  word: string;
  places: { loc: Loc; lemma: Lemma }[];
}

/**
 * The distinct words of a root as they stand in the Quran, most frequent first, each with its places.
 * In the few ayahs where the two editions split words differently the word cannot be found; there the form stands in.
 */
export function rootWords(lugat: Lugat, text: QuranText, root: Root): RootWord[] {
  const byWord = new Map<string, RootWord>();
  for (const place of rootPlaces(root)) {
    const { sura, ayah, word: n } = place.loc;
    const word = wordTokens(lugat, text, sura, ayah).find((t) => t.word === n)?.text ?? place.lemma.ar;
    const entry = byWord.get(word) ?? { word, places: [] };
    entry.places.push(place);
    byWord.set(word, entry);
  }
  return [...byWord.values()].sort((a, b) => b.places.length - a.places.length);
}

/** The dictionary entry of the word at a place; null for particles and pronouns, which the dictionary leaves out. */
export const entryAt = (lugat: Lugat, loc: Loc): Entry | null => indexOf(lugat).get(locKey(loc)) ?? null;

// ---------------------------------------------------------------- showing an occurrence in the text

/** Pause marks, sajdah and rub el hizb signs stand alone between words and are not counted as words. */
const MARK_ONLY = /^[\u06D6-\u06ED\u0615-\u061A]+$/;

export interface Token {
  text: string;
  hit: boolean;
}

export interface WordToken {
  text: string;
  /** Corpus word number; null for a pause mark, and for every token of an ayah the two editions split differently. */
  word: number | null;
}

/**
 * The ayah body (without the basmala line) as tokens of the app's own Tanzil text, each numbered the way the
 * corpus numbers words. The corpus was annotated on an older Tanzil edition, and in a handful of ayahs the two
 * split words differently. There no token gets a number: a wrong word would be worse than none.
 */
export function wordTokens(lugat: Lugat, text: QuranText, sura: number, ayah: number): WordToken[] {
  const raw = text.get(`${sura}:${ayah}`);
  if (raw === undefined) return [];
  const tokens = splitBasmala(text, { sura, ayah, text: raw }).body.split(' ');
  const isWord = tokens.map((t) => !MARK_ONLY.test(t));
  const aligned = isWord.filter(Boolean).length === lugat.ayahWords[sura - 1]?.[ayah - 1];
  let n = 0;
  return tokens.map((t, i) => ({ text: t, word: isWord[i]! && aligned ? ++n : null }));
}

/** The ayah as tokens with the corpus word marked; nothing is marked where the editions differ. */
export const tokensOf = (lugat: Lugat, text: QuranText, { sura, ayah, word }: Loc): Token[] =>
  wordTokens(lugat, text, sura, ayah).map((t) => ({ text: t.text, hit: t.word === word }));

/** A window of the ayah around the marked word; the whole ayah when it is short or nothing is marked. */
export function snippet(tokens: readonly Token[], around = 7): { tokens: readonly Token[]; before: boolean; after: boolean } {
  const at = tokens.findIndex((t) => t.hit);
  if (at < 0 || tokens.length <= around * 2 + 3) return { tokens, before: false, after: false };
  const from = Math.max(0, at - around);
  const to = Math.min(tokens.length, at + around + 1);
  return { tokens: tokens.slice(from, to), before: from > 0, after: to < tokens.length };
}

/** The Madina mushaf page an ayah is printed on. */
export function pageOfAyah(sura: number, ayah: number): number {
  let lo = 0;
  let hi = PAGE_START.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    const [s, a] = PAGE_START[mid]!;
    if (s < sura || (s === sura && a <= ayah)) lo = mid;
    else hi = mid - 1;
  }
  return lo + 1;
}

const pageIndexes = new WeakMap<Lugat, Map<number, Entry[]>>();

/** The dictionary entries of a page's words, one per word that has one. */
export function entriesOfPage(lugat: Lugat, page: number): readonly Entry[] {
  let pages = pageIndexes.get(lugat);
  if (!pages) {
    pages = new Map();
    for (const [key, entry] of indexOf(lugat)) {
      const p = pageOfAyah(Math.floor(key / 1_000_000), Math.floor(key / 1000) % 1000);
      const list = pages.get(p);
      if (list) list.push(entry);
      else pages.set(p, [entry]);
    }
    pageIndexes.set(lugat, pages);
  }
  return pages.get(page) ?? [];
}
