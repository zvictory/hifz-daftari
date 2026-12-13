import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { mushafImageUrl } from './mushaf';

const root = new URL('../../', import.meta.url);

describe('mushaf page images', () => {
  it('has one image for each of the 604 pages, under the name the app asks for', () => {
    const files = readdirSync(new URL('public/mushaf/', root)).filter((f) => f.endsWith('.webp'));
    expect(files).toHaveLength(604);
    for (const page of [1, 99, 604]) expect(files).toContain(mushafImageUrl(page).split('/').pop());
  });

  it('shows every ayah of the Quran exactly once across the pages (ayah-end rings counted by convert.py)', () => {
    const { summary } = JSON.parse(readFileSync(new URL('scripts/mushaf/check.json', root), 'utf8')) as {
      summary: { pages: number; rings: number; mismatched: unknown[] };
    };
    expect(summary).toMatchObject({ pages: 604, rings: 6236, mismatched: [] });
  });
});
