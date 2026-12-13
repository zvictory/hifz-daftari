/** King Fahd Complex page that offers the vector Madina mushaf and states its free-use permission. */
export const MUSHAF_SOURCE_URL = 'https://fonts.qurancomplex.gov.sa/mushaf-printing';

/** Page image made from that mushaf by scripts/mushaf/convert.py. */
export const mushafImageUrl = (page: number): string =>
  `${import.meta.env.BASE_URL}mushaf/${String(page).padStart(3, '0')}.webp`;
