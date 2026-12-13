import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PAGE_COUNT, SURA_START } from './quran';
import { arabicNumber, ayahsOfPage, parseQuranText, splitBasmala } from './quranText';

const file = readFileSync(new URL('../../public/quran/quran-uthmani.txt', import.meta.url));
const text = parseQuranText(file.toString('utf8'));
const pages = Array.from({ length: PAGE_COUNT }, (_, i) => ayahsOfPage(text, i + 1));

describe('Tanzil text file', () => {
  it('is the verbatim Tanzil Uthmani 1.1 download: its licence forbids any change', () => {
    // Recorded in NOTICE.md. If this fails the file was edited: restore it from tanzil.net instead.
    expect(createHash('sha256').update(file).digest('hex')).toBe('7f30c647331a61100ebf24a80507dc0fcdd9f2df97f1312b5b2dfcb982a7f326');
    expect(file.toString('utf8')).toContain('Tanzil Quran Text (Uthmani, Version 1.1)');
  });
  it('holds all 6236 ayahs', () => {
    expect(text.size).toBe(6236);
  });
});

describe('mushaf pages', () => {
  it('shows every ayah exactly once, in order, across the 604 pages', () => {
    const all = pages.flat().map((a) => `${a.sura}:${a.ayah}`);
    expect(all).toHaveLength(6236);
    expect(new Set(all).size).toBe(6236);
    expect(pages.every((p) => p.length > 0)).toBe(true);
  });
  it('agrees with the sura start pages the notebook already uses', () => {
    SURA_START.forEach((page, i) => {
      expect(pages[page - 1]!.some((a) => a.sura === i + 1 && a.ayah === 1)).toBe(true);
    });
  });
  it('puts al-Fatiha alone on page 1 and the last three suras on page 604', () => {
    expect(pages[0]!.map((a) => a.ayah)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(pages[0]!.every((a) => a.sura === 1)).toBe(true);
    expect(new Set(pages[603]!.map((a) => a.sura))).toEqual(new Set([112, 113, 114]));
    expect(ayahsOfPage(text, 605)).toEqual([]);
  });
});

describe('basmala line', () => {
  it('is shown above every sura but al-Fatiha and at-Tawba without losing or changing a letter', () => {
    const firsts = pages.flat().filter((a) => a.ayah === 1);
    const split = firsts.map((a) => ({ a, ...splitBasmala(text, a) }));
    expect(split.filter((x) => x.basmala).map((x) => x.a.sura)).toEqual(
      Array.from({ length: 114 }, (_, i) => i + 1).filter((s) => s !== 1 && s !== 9),
    );
    for (const { a, basmala, body } of split) if (basmala) expect(`${basmala} ${body}`).toBe(a.text);
  });
  it('leaves al-Fatiha 1 as an ayah of its own', () => {
    expect(splitBasmala(text, pages[0]![0]!).basmala).toBeNull();
  });
});

it('writes ayah numbers in Arabic digits as the mushaf does', () => {
  expect(arabicNumber(286)).toBe('٢٨٦');
});
