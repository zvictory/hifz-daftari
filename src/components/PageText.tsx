import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { entryAt, loadLugat, wordTokens, type Loc, type Lugat } from '../lib/lugat';
import { SURA_NAMES_AR } from '../lib/pages';
import { t } from '../lib/text';
import { SOURCE_URL, arabicNumber, ayahsOfPage, loadQuranText, splitBasmala, type Ayah, type QuranText } from '../lib/quranText';
import { pageCoverage, wordState, type WordState } from '../lib/words';
import { useStore } from '../store';
import { Icon } from './Icon';
import { WordCard } from './WordCard';

function useQuranText(): { text: QuranText | null; failed: boolean; retry: () => void } {
  const [text, setText] = useState<QuranText | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    loadQuranText().then(
      (loaded) => live && setText(loaded),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [attempt]);
  return {
    text,
    failed,
    retry: () => {
      setFailed(false);
      setAttempt((n) => n + 1);
    },
  };
}

/** The dictionary, loaded only once the reader asks for word meanings. */
function useLugat(wanted: boolean): { lugat: Lugat | null; failed: boolean } {
  const [lugat, setLugat] = useState<Lugat | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!wanted) return;
    let live = true;
    loadLugat().then(
      (l) => live && setLugat(l),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [wanted]);
  return { lugat, failed };
}

const sameLoc = (a: Loc | null, b: Loc): boolean => !!a && a.sura === b.sura && a.ayah === b.ayah && a.word === b.word;

/**
 * The page's ayahs in the Tanzil Uthmani text. With `hidden` it starts covered for reciting from memory:
 * only the page's first word shows as the cue, then ayahs open one by one or all at once.
 * In word mode a tap on a word shows its dictionary entry instead of opening the page full screen;
 * `mark` starts in word mode with that word picked.
 */
export function PageText({ page, hidden = false, mark, onOpenFull }: { page: number; hidden?: boolean; mark?: Loc; onOpenFull: () => void }) {
  const { text, failed, retry } = useQuranText();
  const [shown, setShown] = useState<number>(hidden ? 0 : Infinity);
  const [wordMode, setWordMode] = useState(!!mark);
  const [picked, setPicked] = useState<Loc | null>(mark ?? null);
  const { lugat, failed: lugatFailed } = useLugat(wordMode);

  if (failed)
    return (
      <div className="card mt-3 text-center text-sm text-mute">
        Matnni yuklab boʻlmadi. Internetga ulanib qayta urinib koʻring.
        <button type="button" className="btn mt-2 w-full" onClick={retry}>
          Qayta urinish
        </button>
      </div>
    );
  if (!text) return <div className="card mt-3 h-40 animate-pulse" aria-label="Matn yuklanmoqda" />;

  const ayahs = ayahsOfPage(text, page);
  const visible = ayahs.slice(0, shown);
  const allShown = shown >= ayahs.length;
  const cue = ayahs[0] ? splitBasmala(text, ayahs[0]).body.split(' ')[0] : '';

  return (
    <section className="card mt-3 px-3 sm:px-5" aria-label={`${page}-sahifa matni`}>
      {wordMode && lugat && <KnownWords lugat={lugat} page={page} />}
      <div
        lang="ar"
        dir="rtl"
        {...(wordMode
          ? {}
          : {
              role: 'button',
              tabIndex: 0,
              'aria-label': 'Sahifani toʻliq ekranda ochish',
              onClick: onOpenFull,
              onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => (e.key === 'Enter' || e.key === ' ') && onOpenFull(),
            })}
        className={`font-quran text-[25px] leading-[2.3] text-ink sm:text-[29px] ${wordMode ? '' : 'cursor-pointer'}`}
      >
        {visible.length === 0 && (
          <p className="m-0 text-center">
            {cue} <span className="text-mute">…</span>
          </p>
        )}
        <SuraGroups text={text} ayahs={visible} pick={wordMode && lugat ? { lugat, picked, onPick: setPicked } : undefined} />
      </div>
      {wordMode && lugatFailed && <p className="m-0 mt-2 text-center text-sm text-mute">Lugʻatni yuklab boʻlmadi. Internetga ulanib qayta urinib koʻring.</p>}
      {wordMode && lugat && (picked ? <WordCard lugat={lugat} text={text} loc={picked} /> : <p className="m-0 mt-2 text-center text-sm text-mute">Maʼnosini koʻrish uchun tagiga chizilgan soʻzni bosing.</p>)}
      <button
        type="button"
        aria-pressed={wordMode}
        className="btn btn-ghost mt-1 w-full"
        onClick={() => {
          setWordMode(!wordMode);
          setPicked(null);
        }}
      >
        <Icon name="search" size={20} /> {wordMode ? 'Soʻz maʼnolarini yopish' : 'Soʻz maʼnolari'}
      </button>
      {hidden && (
        <div className="mt-2 flex flex-wrap gap-2 border-t border-line pt-3">
          {allShown ? (
            <button type="button" className="btn flex-1" onClick={() => setShown(0)}>
              <Icon name="eye" size={20} /> Yashirish
            </button>
          ) : (
            <>
              <button type="button" className="btn flex-1" onClick={() => setShown((n) => n + 1)}>
                Keyingi oyat
              </button>
              <button type="button" className="btn flex-1" onClick={() => setShown(Infinity)}>
                <Icon name="eye" size={20} /> Hammasini koʻrsatish
              </button>
            </>
          )}
        </div>
      )}
      {!hidden && (
        <button type="button" className="btn btn-ghost mt-1 w-full" onClick={() => setShown(allShown ? 0 : Infinity)}>
          <Icon name="eye" size={20} /> {allShown ? 'Yodan oʻqish uchun yashirish' : 'Matnni koʻrsatish'}
        </button>
      )}
      <p className="m-0 mt-2 text-center text-xs text-mute">
        Matn:{' '}
        <a href={SOURCE_URL} target="_blank" rel="noopener noreferrer" className="text-teal underline">
          Tanzil loyihasi
        </a>{' '}
        · Usmoniy rasm, oʻzgartirishsiz
      </p>
    </section>
  );
}

/** The whole page's text over the full screen, for reading and checking. */
export function FullPageText({ page }: { page: number }) {
  const { text, failed, retry } = useQuranText();
  if (failed)
    return (
      <div dir="ltr" className="px-6 pt-24 text-center text-sm text-mute">
        Matnni yuklab boʻlmadi. Internetga ulanib qayta urinib koʻring.
        <button
          type="button"
          className="btn mt-2 w-full"
          onClick={(e) => {
            e.stopPropagation();
            retry();
          }}
        >
          Qayta urinish
        </button>
      </div>
    );
  if (!text) return null;
  return (
    <div
      lang="ar"
      dir="rtl"
      className="mx-auto max-w-[620px] px-4 pt-[calc(64px+env(safe-area-inset-top))] pb-[calc(88px+env(safe-area-inset-bottom))] font-quran text-[27px] leading-[2.3] text-ink sm:text-[31px]"
    >
      <SuraGroups text={text} ayahs={ayahsOfPage(text, page)} />
    </div>
  );
}

/** How much of the page is familiar, and what the underline colours mean. */
function KnownWords({ lugat, page }: { lugat: Lugat; page: number }) {
  const words = useStore((s) => s.data.words);
  const { total, known, learning } = pageCoverage(lugat, words, page);
  if (!total) return null;
  return (
    <div className="mb-2 rounded-xl bg-soft p-3 text-sm">
      <b>
        {total} ta asosiy soʻzdan {known} tasini bilasiz · {t.percent(known / total)}
      </b>
      <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-empty">
        <i className="bg-teal" style={{ width: `${(known / total) * 100}%` }} />
        <i className="bg-fade" style={{ width: `${(learning / total) * 100}%` }} />
      </div>
      <p className="m-0 mt-2 flex flex-wrap gap-x-3.5 gap-y-1 text-[13px] text-mute">
        {(['known', 'learning', 'new'] as const).map((s) => (
          <span key={s} className={`underline decoration-2 underline-offset-4 ${UNDERLINE[s]}`}>
            {{ known: 'bilasiz', learning: 'yodlanmoqda', new: 'hali notanish' }[s]}
          </span>
        ))}
      </p>
    </div>
  );
}

const UNDERLINE: Record<WordState, string> = {
  known: 'decoration-teal',
  learning: 'decoration-fade',
  saved: 'decoration-mute decoration-dotted',
  new: 'decoration-mute decoration-dotted',
};

interface Pick {
  lugat: Lugat;
  picked: Loc | null;
  onPick: (loc: Loc) => void;
}

/** The ayah body word by word: words the dictionary knows are underlined and can be picked. The text itself is not changed. */
function Words({ text, ayah, pick }: { text: QuranText; ayah: Ayah; pick: Pick }) {
  const words = useStore((s) => s.data.words);
  const pickedRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    // Only for the word the page was opened on (it may sit below the fold), not for every later tap.
    pickedRef.current?.scrollIntoView({ block: 'center' });
  }, []);
  return (
    <>
      {wordTokens(pick.lugat, text, ayah.sura, ayah.ayah).map((tok, i) => {
        const loc = tok.word === null ? null : { sura: ayah.sura, ayah: ayah.ayah, word: tok.word };
        const entry = loc && entryAt(pick.lugat, loc);
        if (!loc || !entry) return <span key={i}>{tok.text} </span>;
        // A name has no card, so it carries no colour of its own.
        const line = entry.lemma.key ? UNDERLINE[wordState(words[entry.lemma.key])] : 'decoration-line decoration-dotted';
        const on = sameLoc(pick.picked, loc);
        return (
          <span key={i}>
            <span
              ref={on ? pickedRef : undefined}
              role="button"
              tabIndex={0}
              aria-pressed={on}
              onClick={() => pick.onPick(loc)}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && pick.onPick(loc)}
              className={`cursor-pointer rounded-md underline decoration-2 underline-offset-[10px] ${line} ${on ? 'bg-soft text-teal' : ''}`}
            >
              {tok.text}
            </span>{' '}
          </span>
        );
      })}
    </>
  );
}

function SuraGroups({ text, ayahs, pick }: { text: QuranText; ayahs: Ayah[]; pick?: Pick }) {
  return (
    <>
      {groupBySura(ayahs).map((group) => (
        <div key={`${group.sura}`}>
          {group.ayahs[0]?.ayah === 1 && (
            <div className="my-2 rounded-xl border border-gold/50 bg-soft py-1 text-center text-[22px] text-gold sm:text-[25px]">
              سورة {SURA_NAMES_AR[group.sura - 1]}
            </div>
          )}
          <p className="m-0 text-justify">
            {group.ayahs.map((a) => {
              const { basmala, body } = splitBasmala(text, a);
              return (
                <span key={a.ayah}>
                  {basmala && <span className="block text-center">{basmala}</span>}
                  {pick ? <Words text={text} ayah={a} pick={pick} /> : body}
                  <span className="whitespace-nowrap text-gold"> ﴿{arabicNumber(a.ayah)}﴾ </span>
                </span>
              );
            })}
          </p>
        </div>
      ))}
    </>
  );
}

function groupBySura<T extends { sura: number }>(items: T[]): { sura: number; ayahs: T[] }[] {
  const groups: { sura: number; ayahs: T[] }[] = [];
  for (const it of items) {
    const last = groups.at(-1);
    if (last?.sura === it.sura) last.ayahs.push(it);
    else groups.push({ sura: it.sura, ayahs: [it] });
  }
  return groups;
}
