import { useState } from 'react';
import { Icon } from '../components/Icon';
import { GradeButtons, Header } from '../components/ui';
import { go, useToday } from '../hooks';
import { snippet, tokensOf, type Lugat } from '../lib/lugat';
import type { Grade, WordRec } from '../lib/model';
import { SURA_NAMES } from '../lib/quran';
import type { QuranText } from '../lib/quranText';
import { t } from '../lib/text';
import { cardsOf, daysAfterWordGrade, exampleOf, gradeWord, lessonPages, newWord, wordPlan } from '../lib/words';
import { useStore } from '../store';

interface Step {
  key: string;
  prev: WordRec | null;
  requeued: boolean;
}

/** The day's word cards: the word inside an ayah, then its meaning there. A forgotten word returns until it is known. */
export function Words({ lugat, text }: { lugat: Lugat; text: QuranText }) {
  const today = useToday();
  const data = useStore((s) => s.data);
  const setWord = useStore((s) => s.setWord);
  // The queue is fixed when the screen opens: every answer is saved at once, so leaving half way loses nothing.
  const [queue, setQueue] = useState(() => {
    const plan = wordPlan(lugat, data, lessonPages(data, today), today);
    return [...plan.review, ...plan.fresh];
  });
  const [history, setHistory] = useState<Step[]>([]);
  const [open, setOpen] = useState(false);

  const idx = history.length;
  const key = queue[idx];
  const card = key === undefined ? undefined : cardsOf(lugat).get(key);
  const undo = () => {
    const step = history.at(-1);
    if (!step) return;
    setWord(step.key, step.prev);
    if (step.requeued) setQueue(queue.slice(0, -1));
    setHistory(history.slice(0, -1));
    setOpen(true);
  };
  const back = (
    <button type="button" className="icon-btn" onClick={() => go('lugat')} aria-label="Lugʻatga qaytish">
      <Icon name="x" />
    </button>
  );
  const undoButton = history.length > 0 && (
    <button type="button" className="btn btn-ghost mt-2 w-full" onClick={undo}>
      <Icon name="undo" size={20} /> Orqaga
    </button>
  );

  if (!card || key === undefined)
    return (
      <>
        <Header title="Soʻz yodlash" right={back} />
        <section className="card view mt-3 text-center">
          <Icon name="check" size={40} className="mx-auto text-teal" />
          <h2 className="m-0 mt-2 text-xl font-bold">Bugungi soʻzlar tugadi</h2>
          <p className="m-0 mt-1 text-mute">{history.length ? `${t.words(new Set(history.map((h) => h.key)).size)} koʻrildi.` : 'Ertaga yana keling.'}</p>
          <button type="button" className="btn btn-pri mt-4 w-full" onClick={() => go('lugat')}>
            Lugʻatga qaytish
          </button>
          {undoButton}
        </section>
      </>
    );

  const rec = data.words[key];
  // A second look within the sitting is for the reader: the first, honest answer stands.
  const repeat = queue.indexOf(key) < idx;
  const answer = (q: Grade) => {
    if (!repeat) setWord(key, gradeWord(rec, q, today));
    if (q === 2) setQueue([...queue, key]);
    setHistory([...history, { key, prev: rec ?? null, requeued: q === 2 }]);
    setOpen(false);
  };
  const know = () => {
    setWord(key, { ...(rec ?? newWord()), x: true });
    setHistory([...history, { key, prev: rec ?? null, requeued: false }]);
    setOpen(false);
  };
  const { loc, sense } = exampleOf(lugat, text, card, data);
  const { tokens, before, after } = snippet(tokensOf(lugat, text, loc));
  const { root, lemma } = card;

  return (
    <>
      <Header title="Soʻz yodlash" sub={`${idx + 1} / ${queue.length}${repeat ? ' · yana bir bor' : rec?.a ? '' : ' · yangi soʻz'}`} right={back} />
      <div className="view mx-auto max-w-[620px]" key={idx}>
        <section className="card">
          <p className="m-0 text-center text-[13px] text-mute">
            {SURA_NAMES[loc.sura - 1]} {loc.sura}:{loc.ayah}
          </p>
          <p lang="ar" dir="rtl" className="m-0 mt-1 text-center font-quran text-[27px] leading-[2.2]">
            {before && <span className="text-mute">… </span>}
            {tokens.map((tok, i) => (
              <span key={i}>
                <span className={tok.hit ? 'rounded-md bg-soft px-1 text-teal' : undefined}>{tok.text}</span>{' '}
              </span>
            ))}
            {after && <span className="text-mute">…</span>}
          </p>
          {open && (
            <div className="mt-3 border-t border-line pt-3 text-center" aria-live="polite">
              {sense.glossUz && (
                <p lang="uz" className="m-0 text-[21px] leading-snug font-bold">
                  {sense.glossUz}
                </p>
              )}
              <p lang="ar" dir="rtl" className="m-0 mt-1 font-arabic text-[19px] leading-relaxed text-mute">
                {sense.gloss}
              </p>
              <p className="m-0 mt-2 text-sm text-mute">
                Shakli{' '}
                <span lang="ar" dir="rtl" className="font-arabic text-[20px] text-ink">
                  {lemma.ar}
                </span>{' '}
                · ildizi{' '}
                <span lang="ar" dir="rtl" className="font-arabic text-[20px] text-ink">
                  {[...root.ar].join(' ')}
                </span>{' '}
                · {t.pos[lemma.pos] ?? lemma.pos} · {t.times(lemma.locs.length)}
              </p>
              {card.senses.length > 1 && <p className="m-0 mt-1 text-[13px] text-mute">Bu soʻzning {card.senses.length} xil maʼnosi bor. Bu yerdagisi shu.</p>}
              {sense.status === 'draft' && (
                <p className="m-0 mt-2 flex items-center justify-center gap-1.5 text-[13px] text-mute">
                  <Icon name="alert" size={16} /> Maʼno qoralama: uni hali olim tekshirmagan.
                </p>
              )}
            </div>
          )}
        </section>
        {open ? (
          <GradeButtons
            onGrade={answer}
            labels={t.wordGrades}
            hint={(q) => (q === 2 ? 'hozir yana' : repeat ? 'keyingi soʻz' : t.inDays(daysAfterWordGrade(rec, q, today)))}
          />
        ) : (
          <button type="button" className="btn btn-pri btn-big mt-3.5" onClick={() => setOpen(true)}>
            <Icon name="eye" /> Maʼnosini koʻrsatish
          </button>
        )}
        {!repeat && (
          <button type="button" className="btn btn-ghost mt-2 w-full" onClick={know}>
            Bu soʻzni bilaman, boshqa soʻralmasin
          </button>
        )}
        {undoButton}
      </div>
    </>
  );
}
