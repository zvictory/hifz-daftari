import { useMemo } from 'react';
import { go, useToday } from '../hooks';
import type { Lugat } from '../lib/lugat';
import { LIMITS } from '../lib/model';
import { t } from '../lib/text';
import { cardsOf, deckCards, lessonPages, quranCoverage, wordPlan, wordState } from '../lib/words';
import { useStore } from '../store';
import { Icon } from './Icon';
import { Segmented, Stepper } from './ui';

/** Today's word cards, where new ones come from, and how far the user has got. */
export function WordPanel({ lugat }: { lugat: Lugat }) {
  const today = useToday();
  const data = useStore((s) => s.data);
  const { setSetting, stepSetting } = useStore();
  const { plan, deck, left, known, share } = useMemo(() => {
    const lessons = lessonPages(data, today);
    const cards = deckCards(lugat, data, lessons);
    return {
      plan: wordPlan(lugat, data, lessons, today),
      deck: cards.length,
      left: cards.filter((c) => !data.words[c.key]).length,
      known: Object.values(data.words).filter((r) => wordState(r) === 'known').length,
      share: quranCoverage(lugat, data.words),
    };
  }, [lugat, data, today]);
  const count = plan.review.length + plan.fresh.length;
  const [lo, hi] = LIMITS.words;

  return (
    <section className="card mt-3">
      <h2 className="m-0 text-lg font-bold">Soʻz yodlash</h2>
      <p className="m-0 mt-0.5 text-sm text-mute">
        {count ? `Bugun: ${plan.review.length} takror · ${plan.fresh.length} yangi` : 'Bugungi soʻzlar tugadi.'}
      </p>
      <button type="button" className="btn btn-pri btn-big mt-3 disabled:opacity-50" disabled={count === 0} onClick={() => go('lugat', 'yodlash')}>
        <Icon name="play" /> Boshlash{count > 0 && ` · ${t.words(count)}`}
      </button>
      <div className="mt-4 mb-1.5 text-[13px] font-bold text-mute">Yangi soʻzlar qayerdan olinadi</div>
      <Segmented
        label="Yangi soʻzlar qayerdan olinadi"
        value={data.set.deck}
        onChange={(v) => setSetting('deck', v)}
        options={[
          ['top', 'Eng koʻp'],
          ['lesson', 'Sabaqim'],
          ['mine', 'Yodlaganim'],
        ]}
      />
      <p className="m-0 mt-1.5 text-[13px] text-mute">
        {t.decks[data.set.deck]} · {t.words(deck)}, hali boshlanmagani {left} ta
      </p>
      <div className="mt-3 flex items-center justify-between gap-3">
        <b>Kunlik yangi soʻz</b>
        <Stepper label="Kunlik yangi soʻz" value={data.set.words} onStep={(d) => stepSetting('words', d, lo, hi)} />
      </div>
      <p className="m-0 mt-3 border-t border-line pt-3 text-sm">
        <b>{t.words(known)}</b> bilasiz: Qurʼondagi asosiy soʻzlarning <b>{t.percent(share)}</b>.
        <span className="block text-[13px] text-mute">
          Yuklama, olmosh va atoqli otlar hisobga kirmaydi. Hozircha {cardsOf(lugat).size} ta soʻzning oʻz maʼnosi yozilgan: kartalar shulardan.
        </span>
      </p>
    </section>
  );
}
