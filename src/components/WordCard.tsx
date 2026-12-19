import { go } from '../hooks';
import { ALL_PLACES, entryAt, wordTokens, type Loc, type Lugat } from '../lib/lugat';
import type { QuranText } from '../lib/quranText';
import { t } from '../lib/text';
import { useUi } from '../store';
import { Icon } from './Icon';
import { WordActions } from './WordActions';

/** The dictionary entry of one word of the page: its form, its root, and what it means in this very place. */
export function WordCard({ lugat, text, loc }: { lugat: Lugat; text: QuranText; loc: Loc }) {
  const openSheet = useUi((s) => s.openSheet);
  // The page sheet covers the dictionary; close it, or a link opened from the Lugʻat tab changes only the hidden list.
  const open = (...path: string[]) => {
    openSheet(null);
    go('lugat', ...path);
  };
  const entry = entryAt(lugat, loc);
  if (!entry) return null;
  const { root, lemma, sense } = entry;
  const word = wordTokens(lugat, text, loc.sura, loc.ayah).find((tok) => tok.word === loc.word)?.text;
  const draft = sense ? sense.status === 'draft' : root?.glossStatus === 'draft';
  return (
    // Sticks to the bottom of the scrolling sheet, so the entry is in view whichever word of the page is tapped.
    <aside className="sticky bottom-2 z-10 mt-2 rounded-2xl border border-line bg-soft p-3.5 shadow-[0_8px_28px_#0005]" aria-live="polite">
      <div className="flex items-baseline justify-between gap-3">
        <span lang="ar" dir="rtl" className="font-quran text-[28px] leading-normal text-teal">
          {word}
        </span>
        <span className="text-right text-[13px] text-mute">
          {t.pos[lemma.pos] ?? lemma.pos}
          {lemma.verbForm ? ` · ${lemma.verbForm}-bob` : ''}
          <br />
          {loc.sura}:{loc.ayah}
        </span>
      </div>
      <dl className="m-0 mt-2 grid grid-cols-[auto_1fr] items-baseline gap-x-3 gap-y-1.5 text-sm">
        <dt className="text-mute">Shakli</dt>
        <dd className="m-0">
          <span lang="ar" dir="rtl" className="font-arabic text-[20px]">
            {lemma.ar}
          </span>{' '}
          · {t.times(lemma.locs.length)}
        </dd>
        {root && (
          <>
            <dt className="text-mute">Ildizi</dt>
            <dd className="m-0">
              <span lang="ar" dir="rtl" className="font-arabic text-[20px]">
                {[...root.ar].join(' ')}
              </span>{' '}
              · {t.times(root.count)}
              {root.lemmas.length > 1 && (
                <button type="button" className="ml-2 font-bold text-teal" onClick={() => open('r', root.bw, ALL_PLACES)}>
                  hamma shakllari bilan koʻrish
                </button>
              )}
              {root.gloss && (
                <span lang="ar" dir="rtl" className="block font-arabic text-[17px] leading-relaxed">
                  {root.gloss}
                </span>
              )}
              {root.glossUz && (
                <span lang="uz" className="block text-[14px] leading-snug text-mute">
                  {root.glossUz}
                </span>
              )}
            </dd>
          </>
        )}
        {sense && (
          <>
            <dt className="font-bold text-teal">Bu yerda</dt>
            <dd className="m-0">
              <span lang="ar" dir="rtl" className="block font-arabic text-[19px] leading-relaxed">
                {sense.gloss}
              </span>
              {sense.glossUz && (
                <span lang="uz" className="block text-[15px] leading-snug">
                  {sense.glossUz}
                </span>
              )}
              <span className="text-mute">shu maʼnoda {t.places(sense.locs.length)}</span>
            </dd>
          </>
        )}
      </dl>
      {draft && (
        <p className="m-0 mt-2 flex items-center gap-1.5 text-[13px] text-mute">
          <Icon name="alert" size={16} /> Maʼno qoralama: uni hali olim tekshirmagan.
        </p>
      )}
      <WordActions lemma={lemma} className="mt-3" />
      <button
        type="button"
        className="btn btn-ghost mt-1 w-full"
        onClick={() => (root ? open('r', root.bw, lemma.ar) : open('n', lemma.ar))}
      >
        Hamma oʻrinlarini lugʻatda koʻrish <Icon name="next" size={18} />
      </button>
    </aside>
  );
}
