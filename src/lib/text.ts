import type { Flag, Grade, PageState, WordDeck } from './model';
import type { WordState } from './words';

// All interface text in one place (Uzbek Latin). A second language becomes a second object of this shape.

const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
const WEEKDAYS = ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'];

export const t = {
  app: 'Hifz daftari',
  arabic: 'حفظ القرآن',
  months: MONTHS,
  weekdays: WEEKDAYS,
  weekdaysShort: ['Ya', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh'],
  calendarHead: ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'],
  grades: ['Yaxshi', '1–2 xato', 'Qiyin'] as Record<Grade, string>,
  flags: ['Belgisiz', 'Qizil', 'Toʻq sariq', 'Yashil', 'Koʻk'] as Record<Flag, string>,
  inDays: (n: number) => (n <= 0 ? 'bugun' : n === 1 ? 'ertaga' : `${n} kundan keyin`),
  lessonGrades: ['Yodladim', 'Biroz xato', 'Qiynaldim'] as Record<Grade, string>,
  states: {
    none: 'Yodlanmagan',
    fresh: 'Yangi · sabqida',
    strong: 'Mustahkam',
    fading: 'Takror vaqti keldi',
    weak: 'Zaif · koʻproq takror',
    paused: 'Toʻxtatib turilgan',
  } as Record<PageState, string>,
  legend: { none: 'Yodlanmagan', fresh: 'Yangi', strong: 'Mustahkam', fading: 'Takror vaqti', weak: 'Zaif', paused: 'Toʻxtatilgan' } as Record<PageState, string>,
  pos: { N: 'ism', PN: 'atoqli ot', ADJ: 'sifat', V: 'feʼl', T: 'zamon ravishi', LOC: 'oʻrin ravishi' } as Record<string, string>,
  times: (n: number) => `${n} marta`,
  words: (n: number) => `${n} ta soʻz`,
  wordGrades: ['Bildim', 'Qiynaldim', 'Bilmadim'] as Record<Grade, string>,
  wordStates: { new: 'Yangi', saved: 'Yodlash navbatida', learning: 'Yodlanmoqda', known: 'Bilasiz' } as Record<WordState, string>,
  decks: { top: 'Qurʼonda koʻp kelganidan boshlab', lesson: 'Bugungi sabaq va sabqi sahifalaridan', mine: 'Yodlangan sahifalaringizdan' } as Record<WordDeck, string>,
  places: (n: number) => `${n} oʻrinda`,
  phases: ['Tayyorgarlik', 'Sabaq', 'Sabqi', 'Manzil'],
  nav: { home: 'Bosh sahifa', mushaf: 'Mushaf', lugat: 'Lugʻat', session: 'Mashq', report: 'Hisobot', settings: 'Sozlamalar' },
  page: (p: number) => `${p}-sahifa`,
  juz: (j: number) => `${j}-pora`,
  pages: (n: number) => `${n} sahifa`,
  days: (n: number) => `${n} kun`,
  minutes: (n: number) => `${n} daq`,
  date: (d: Date) => `${d.getDate()}-${MONTHS[d.getMonth()]}, ${WEEKDAYS[d.getDay()]}`,
  dateShort: (d: Date) => `${d.getDate()}-${MONTHS[d.getMonth()]}`,
  ago: (n: number | null) => (n === null ? 'nomaʼlum' : n === 0 ? 'bugun' : n === 1 ? 'kecha' : `${n} kun oldin`),
  percent: (x: number) => `${(x * 100).toFixed(1).replace('.', ',')}%`,
  decimal: (x: number, digits = 1) => x.toFixed(digits).replace('.', ','),
  duration: (days: number) =>
    days < 60 ? `${days} kun` : days < 730 ? `~${Math.round(days / 30)} oy` : `~${(days / 365).toFixed(1).replace('.', ',')} yil`,
} as const;
