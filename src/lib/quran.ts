// Madina mushaf: 604 pages. Juz and sura start pages follow the standard 15-line print.

export const PAGE_COUNT = 604;

export const JUZ_START = [
  1, 22, 42, 62, 82, 102, 121, 142, 162, 182, 201, 222, 242, 262, 282, 302, 322, 342, 362, 382, 402, 422, 442,
  462, 482, 502, 522, 542, 562, 582,
] as const;

export const SURA_START = [
  1, 2, 50, 77, 106, 128, 151, 177, 187, 208, 221, 235, 249, 255, 262, 267, 282, 293, 305, 312, 322, 332, 342, 350,
  359, 367, 377, 385, 396, 404, 411, 415, 418, 428, 434, 440, 446, 453, 458, 467, 477, 483, 489, 496, 499, 502, 507,
  511, 515, 518, 520, 523, 526, 528, 531, 534, 537, 542, 545, 549, 551, 553, 554, 556, 558, 560, 562, 564, 566, 568,
  570, 572, 574, 575, 577, 578, 580, 582, 583, 585, 586, 587, 587, 589, 590, 591, 591, 592, 593, 594, 595, 595, 596,
  596, 597, 597, 598, 598, 599, 599, 600, 600, 601, 601, 601, 602, 602, 602, 603, 603, 603, 604, 604, 604,
] as const;

export const SURA_NAMES = [
  'Fotiha', 'Baqara', 'Oli Imron', 'Niso', 'Moida', 'Anʼom', 'Aʼrof', 'Anfol', 'Tavba', 'Yunus', 'Hud', 'Yusuf',
  'Raʼd', 'Ibrohim', 'Hijr', 'Nahl', 'Isro', 'Kahf', 'Maryam', 'Toho', 'Anbiyo', 'Haj', 'Muʼminun', 'Nur', 'Furqon',
  'Shuaro', 'Naml', 'Qasas', 'Ankabut', 'Rum', 'Luqmon', 'Sajda', 'Ahzob', 'Saba', 'Fotir', 'Yosin', 'Soffot', 'Sod',
  'Zumar', 'Gʻofir', 'Fussilat', 'Shuro', 'Zuxruf', 'Duxon', 'Josiya', 'Ahqof', 'Muhammad', 'Fath', 'Hujurot', 'Qof',
  'Zoriyot', 'Tur', 'Najm', 'Qamar', 'Rahmon', 'Voqea', 'Hadid', 'Mujodala', 'Hashr', 'Mumtahana', 'Sof', 'Juma',
  'Munofiqun', 'Tagʻobun', 'Taloq', 'Tahrim', 'Mulk', 'Qalam', 'Hoqqa', 'Maorij', 'Nuh', 'Jin', 'Muzzammil',
  'Muddassir', 'Qiyomat', 'Inson', 'Mursalot', 'Naba', 'Noziot', 'Abasa', 'Takvir', 'Infitor', 'Mutoffifin',
  'Inshiqoq', 'Buruj', 'Toriq', 'Aʼlo', 'Gʻoshiya', 'Fajr', 'Balad', 'Shams', 'Layl', 'Zuho', 'Sharh', 'Tin', 'Alaq',
  'Qadr', 'Bayyina', 'Zalzala', 'Odiyot', 'Qoria', 'Takosur', 'Asr', 'Humaza', 'Fil', 'Quraysh', 'Moun', 'Kavsar',
  'Kofirun', 'Nasr', 'Masad', 'Ixlos', 'Falaq', 'Nos',
] as const;

export const JUZ_NUMBERS = Array.from({ length: 30 }, (_, i) => i + 1);

const range = (a: number, b: number): number[] => Array.from({ length: b - a + 1 }, (_, i) => a + i);

export const isPage = (p: number): boolean => Number.isInteger(p) && p >= 1 && p <= PAGE_COUNT;

export function juzOf(page: number): number {
  let j = 0;
  while (j < 29 && (JUZ_START[j + 1] ?? Infinity) <= page) j++;
  return j + 1;
}

export function juzPages(juz: number): number[] {
  const start = JUZ_START[juz - 1] ?? 1;
  const next = JUZ_START[juz] ?? PAGE_COUNT + 1;
  return range(start, next - 1);
}

/** Pages a sura covers; a sura that ends on the page where the next one starts still gets that page. */
export function suraPages(index: number): number[] {
  const start = SURA_START[index] ?? 1;
  const next = SURA_START[index + 1];
  const end = next === undefined ? PAGE_COUNT : Math.max(next - 1, start);
  return range(start, end);
}

/** Sura names shown for a page: the suras starting on it, otherwise the one running through it. */
export function suraLabel(page: number): string {
  const starting = SURA_NAMES.filter((_, i) => SURA_START[i] === page);
  if (starting.length) return starting.slice(0, 2).join(' · ');
  const i = SURA_START.findLastIndex((s) => s < page);
  return SURA_NAMES[i] ?? '';
}
