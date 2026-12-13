import { PAGE_COUNT, isPage } from './quran';
import { PAGE_START } from './pages';

/**
 * Tanzil Uthmani text, shipped verbatim in public/quran/quran-uthmani.txt ("sura|ayah|text" lines).
 * Its licence forbids changing the text, so it is only split into ayahs here, never edited.
 */
export const TEXT_URL = `${import.meta.env.BASE_URL}quran/quran-uthmani.txt`;
export const SOURCE_URL = 'https://tanzil.net';

export interface Ayah {
  sura: number;
  ayah: number;
  text: string;
}

export type QuranText = ReadonlyMap<string, string>;

const key = (sura: number, ayah: number) => `${sura}:${ayah}`;

export function parseQuranText(raw: string): QuranText {
  const map = new Map<string, string>();
  for (const line of raw.split('\n')) {
    const m = /^(\d+)\|(\d+)\|(.+)$/.exec(line.replace(/\r$/, ''));
    if (m) map.set(key(Number(m[1]), Number(m[2])), m[3]!);
  }
  return map;
}

/** Ayahs printed on a Madina mushaf page, from the page's first ayah up to the next page's first ayah. */
export function ayahsOfPage(text: QuranText, page: number): Ayah[] {
  if (!isPage(page)) return [];
  const [sura, ayah] = PAGE_START[page - 1]!;
  const end = page < PAGE_COUNT ? PAGE_START[page]! : null;
  const out: Ayah[] = [];
  let s = sura;
  let a = ayah;
  while (!(end && s === end[0] && a === end[1])) {
    const t = text.get(key(s, a));
    if (t !== undefined) {
      out.push({ sura: s, ayah: a, text: t });
      a++;
    } else if (text.has(key(s + 1, 1))) {
      s++;
      a = 1;
    } else break; // end of the Quran
  }
  return out;
}

/**
 * In the Tanzil file the basmala opens ayah 1 of every sura but al-Fatiha (where it is ayah 1) and at-Tawba.
 * The mushaf prints it as its own line above the sura, so it is split off for display only, using the file's
 * own words: the first four words are the basmala when the last three match al-Fatiha 1 (two suras spell the
 * first word with a shadda). Nothing is typed in here, so no letter can differ from the source.
 */
export function splitBasmala(text: QuranText, { sura, ayah, text: t }: Ayah): { basmala: string | null; body: string } {
  const ref = text.get(key(1, 1))?.split(' ');
  if (ayah !== 1 || sura === 1 || !ref || ref.length !== 4) return { basmala: null, body: t };
  const words = t.split(' ');
  if (words.length <= 4 || words.slice(1, 4).join(' ') !== ref.slice(1).join(' ')) return { basmala: null, body: t };
  return { basmala: words.slice(0, 4).join(' '), body: words.slice(4).join(' ') };
}

const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
export const arabicNumber = (n: number): string => String(n).replace(/\d/g, (d) => ARABIC_DIGITS[Number(d)]!);

let cache: Promise<QuranText> | null = null;

/** Loads the text once per app run; the service worker serves it offline. */
export function loadQuranText(): Promise<QuranText> {
  cache ??= fetch(TEXT_URL)
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.text();
    })
    .then(parseQuranText)
    .catch((e: unknown) => {
      cache = null; // let a later attempt retry
      throw e;
    });
  return cache;
}
