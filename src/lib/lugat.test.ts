import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { HELD_ROOT_GLOSSES, bare, entryAt, pageOfAyah, parseLugat, rootPlaces, rootWords, search, skeletonOfArabic, skeletonOfLatin, snippet, tokensOf, type Lugat } from './lugat';
import { parseQuranText, splitBasmala } from './quranText';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const lugat: Lugat = parseLugat(JSON.parse(read('../../public/lugat/lugat.json')));
const text = parseQuranText(read('../../public/quran/quran-uthmani.txt'));
const root = (bw: string) => lugat.roots.find((r) => r.bw === bw)!;

describe('dictionary data', () => {
  it('matches the figures corpus.quran.com publishes for the root k-t-b', () => {
    // An independent reference: if the export loses or double-counts occurrences this fails.
    const ktb = root('ktb');
    expect(ktb.count).toBe(319);
    expect(ktb.lemmas).toHaveLength(7);
    expect(ktb.lemmas.find((l) => l.verbForm === 'VIII')?.locs).toHaveLength(1);
  });
  it('lists the cow of sura al-Baqara under its three forms', () => {
    const forms = root('bqr').lemmas.map((l) => l.locs.length);
    expect(forms).toEqual([4, 3, 2]);
    expect(root('bqr').lemmas[0]!.locs.map((l) => `${l.sura}:${l.ayah}`)).toEqual(['2:67', '2:68', '2:69', '2:71']);
  });
  it('keeps every location inside the Quran', () => {
    for (const l of [...lugat.roots.flatMap((r) => r.lemmas), ...lugat.names])
      for (const { sura, ayah, word } of l.locs) expect(word).toBeLessThanOrEqual(lugat.ayahWords[sura - 1]![ayah - 1]!);
  });
});

describe('search', () => {
  const first = (q: string) => search(lugat, q)[0]?.root?.bw;
  it('finds a word typed in Latin letters, the way an Uzbek learner writes it', () => {
    expect(first('baqara')).toBe('bqr');
    expect(first('kitob')).toBe('ktb');
    expect(first('sabr')).toBe('Sbr');
  });
  it('finds Arabic with or without harakat and with the article', () => {
    expect(first('بقرة')).toBe('bqr');
    expect(first('بَقَرَة')).toBe('bqr');
    expect(first('الكتاب')).toBe('ktb');
    expect(first('كتب')).toBe('ktb');
  });
  it('finds names that have no root', () => {
    expect(search(lugat, 'موسى')[0]?.lemma?.locs.length).toBe(136);
  });
  it('gives nothing for a query too short to mean anything', () => {
    expect(search(lugat, 'a')).toEqual([]);
    expect(search(lugat, ' ')).toEqual([]);
  });
  it('keeps the final h of a word but not a ta marbuta', () => {
    expect(skeletonOfArabic('ٱللَّه')).toBe(skeletonOfLatin('Allah'));
    expect(skeletonOfArabic('بَقَرَة')).toBe('bqr');
  });
});

describe('marking the word in the text', () => {
  it('marks exactly the word the corpus points at', () => {
    for (const lemma of root('bqr').lemmas)
      for (const loc of lemma.locs) {
        const hits = tokensOf(lugat, text, loc).filter((t) => t.hit);
        expect(hits).toHaveLength(1);
        expect(bare(hits[0]!.text)).toContain('بقر');
      }
  });
  it('skips the basmala, which the corpus does not count in ayah 1', () => {
    // 96:1 word 1 is "iqra", not "bismi".
    expect(bare(tokensOf(lugat, text, { sura: 96, ayah: 1, word: 1 }).find((t) => t.hit)!.text)).toBe('اقرا');
  });
  it('marks nothing in the few ayahs the two editions split differently', () => {
    // A wrong highlight teaches a wrong word. These are the only ayahs where the counts differ;
    // if a new Tanzil or corpus version changes the list, look at each new ayah before accepting it.
    const differing: string[] = [];
    lugat.ayahWords.forEach((ayahs, s) =>
      ayahs.forEach((n, a) => {
        const body = splitBasmala(text, { sura: s + 1, ayah: a + 1, text: text.get(`${s + 1}:${a + 1}`)! }).body;
        const all = tokensOf(lugat, text, { sura: s + 1, ayah: a + 1, word: 1 });
        if (all.some((t) => t.hit)) return;
        differing.push(`${s + 1}:${a + 1}`);
        expect(body.split(' ').length).not.toBe(n);
      }),
    );
    expect(differing).toEqual(['2:181', '8:6', '13:37', '37:130']);
  });
  it('cuts a long ayah around the word and says so', () => {
    const s = snippet(tokensOf(lugat, text, { sura: 2, ayah: 282, word: 13 }));
    expect(s.tokens.length).toBe(15);
    expect(s.before && s.after).toBe(true);
    expect(s.tokens.filter((t) => t.hit)).toHaveLength(1);
  });
});

describe('meanings by place', () => {
  const lemma = (bw: string, ar: string) => root(bw).lemmas.find((l) => l.ar === ar)!;
  it('puts every place of a sorted form under exactly one meaning', () => {
    // A place left out would look as if the word did not occur there.
    const sorted = lugat.roots.flatMap((r) => r.lemmas).filter((l) => l.senses);
    expect(sorted.length).toBeGreaterThan(0);
    for (const l of sorted) {
      const places = l.senses!.flatMap((s) => s.locs.map((x) => `${x.sura}:${x.ayah}:${x.word}`));
      expect(places.sort(), l.ar).toEqual(l.locs.map((x) => `${x.sura}:${x.ayah}:${x.word}`).sort());
    }
  });
  it('tells the rope from the covenant', () => {
    const habl = lemma('Hbl', 'حَبْل');
    expect(habl.senses).toHaveLength(3);
    expect(entryAt(lugat, { sura: 3, ayah: 103, word: 2 })?.sense).toBe(habl.senses![1]);
    expect(entryAt(lugat, { sura: 111, ayah: 5, word: 3 })?.sense).toBe(habl.senses![0]);
  });
  it('finds the entry of a word tapped on a page, and nothing for a particle', () => {
    const cow = entryAt(lugat, { sura: 2, ayah: 67, word: 10 });
    expect(cow?.root?.bw).toBe('bqr');
    expect(cow?.sense?.locs).toHaveLength(4);
    expect(entryAt(lugat, { sura: 2, ayah: 67, word: 1 })).toBeNull(); // "wa-idh"
    expect(entryAt(lugat, { sura: 1, ayah: 2, word: 1 })?.root?.bw).toBe('Hmd');
  });
  // The Uzbek line must belong to the meaning at this place, not to another sense of the same word:
  // in 3:103 habl is the covenant, in 111:5 the rope.
  it('gives the Uzbek meaning of the very place tapped', () => {
    expect(entryAt(lugat, { sura: 3, ayah: 103, word: 2 })?.sense?.glossUz).toMatch(/ahd/);
    expect(entryAt(lugat, { sura: 111, ayah: 5, word: 3 })?.sense?.glossUz).toMatch(/arqon/);
    expect(lugat.roots.filter((r) => r.gloss && !r.glossUz)).toEqual([]);
  });
  // A learner who taps one form of a root must be able to see the root everywhere, in every form, once each.
  it('lists every place of a root across its forms, in Quran order', () => {
    const root = lugat.roots.find((r) => r.bw === 'Ax*')!;
    const places = rootPlaces(root);
    expect(places).toHaveLength(root.count);
    expect(new Set(places.map((p) => p.lemma.ar)).size).toBe(root.lemmas.length);
    const keys = places.map(({ loc }) => loc.sura * 1e6 + loc.ayah * 1e3 + loc.word);
    expect(keys).toEqual([...keys].sort((a, b) => a - b));
    expect(new Set(keys).size).toBe(keys.length);
  });
  // Shown as chips before any ayah: every place must sit under exactly one written word.
  it('groups the places of a root under the words as written', () => {
    const root = lugat.roots.find((r) => r.bw === 'Ax*')!;
    const words = rootWords(lugat, text, root);
    expect(words.reduce((n, w) => n + w.places.length, 0)).toBe(root.count);
    expect(new Set(words.map((w) => w.word)).size).toBe(words.length);
    const at251 = words.find((w) => w.places.some(({ loc }) => loc.sura === 2 && loc.ayah === 51))!;
    expect(at251.word).toContain('تُمُ');
  });
  it('still reads data exported before the Uzbek column existed', () => {
    const old = parseLugat({ v: 1, roots: [['ktb', 'كتب', 'g', 'draft', [['كِتَٰب', 'N', null, [2002002], [['g', 'draft', [0]]]]]]], names: [], ayahWords: [] });
    expect(old.roots[0]!.glossUz).toBeNull();
    expect(old.roots[0]!.lemmas[0]!.senses![0]!.glossUz).toBeNull();
  });
});

describe('page of an ayah', () => {
  it('opens the mushaf page the ayah is printed on', () => {
    expect(pageOfAyah(1, 1)).toBe(1);
    expect(pageOfAyah(2, 282)).toBe(48);
    expect(pageOfAyah(2, 283)).toBe(49);
    expect(pageOfAyah(114, 6)).toBe(604);
  });
});

// The draft glosses of these roots describe hearing, sight, mercy and anger as a creature has them: with the ear,
// with the eye, as a stirring of the soul. The same line stood as the only meaning under Allah's names.
// Until a scholar has worded them, the app shows no meaning for these roots.
describe('root meanings held back for a scholar', () => {
  const raw = JSON.parse(read('../../public/lugat/lugat.json')) as { roots: [string, string, string | null, string | null][] };
  it('shows no root meaning under as-Sami, al-Basir, ar-Rahman, ar-Rahim or the anger of Allah', () => {
    const names = [['smE', 'سميع'], ['bSr', 'بصير'], ['rHm', 'رحمان'], ['rHm', 'رحيم'], ['gDb', 'غضب']] as const;
    for (const [bw, plain] of names) {
      const lemma = root(bw).lemmas.find((l) => l.pos !== 'V' && bare(l.ar) === plain)!;
      const entry = entryAt(lugat, lemma.locs[0]!)!; // what the word card of that place shows
      expect(entry.lemma, plain).toBe(lemma);
      expect([entry.root!.gloss, entry.root!.glossUz, entry.root!.glossStatus], plain).toEqual([null, null, null]);
    }
  });
  it('holds back draft glosses that are in the data, and no other', () => {
    // A mistyped root would hold back nothing and look fine.
    for (const bw of HELD_ROOT_GLOSSES) expect(raw.roots.find((r) => r[0] === bw)?.slice(2, 4), bw).toEqual([expect.any(String), 'draft']);
    expect(lugat.roots.filter((r) => r.gloss).length).toBe(raw.roots.filter((r) => r[2]).length - HELD_ROOT_GLOSSES.size);
  });
  it('shows the gloss again once the data marks it as reviewed', () => {
    const reviewed = parseLugat({ v: 1, roots: [['smE', 'سمع', 'g', 'reviewed', [], 'uz']], names: [], ayahWords: [] });
    expect(reviewed.roots[0]).toMatchObject({ gloss: 'g', glossUz: 'uz', glossStatus: 'reviewed' });
  });
});
