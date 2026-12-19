import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '../components/Icon';
import { Header, Segmented } from '../components/ui';
import { WordActions } from '../components/WordActions';
import { WordPanel } from '../components/WordPanel';
import { go, useRoutePath } from '../hooks';
import { ALL_PLACES, CORPUS_URL, loadLugat, pageOfAyah, rootWords, search, snippet, tokensOf, type Lemma, type Loc, type Lugat as LugatData, type Root } from '../lib/lugat';
import { SURA_NAMES } from '../lib/quran';
import { SOURCE_URL, loadQuranText, type QuranText } from '../lib/quranText';
import { t } from '../lib/text';
import { useUi } from '../store';
import { Words as WordReview } from './Words';

const POS = t.pos;

/** Occurrences shown per form before "show more": the most frequent root has 2,851. */
const STEP = 20;
const TOP_ROOTS = 36;

interface Loaded {
  lugat: LugatData;
  text: QuranText;
}

function useData(): { data: Loaded | null; failed: boolean; retry: () => void } {
  const [data, setData] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    Promise.all([loadLugat(), loadQuranText()]).then(
      ([lugat, text]) => live && setData({ lugat, text }),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [attempt]);
  return {
    data,
    failed,
    retry: () => {
      setFailed(false);
      setAttempt((n) => n + 1);
    },
  };
}

const spaced = (root: string): string => [...root].join(' ');
const times = t.times;

function Ar({ children, className = '' }: { children: string; className?: string }) {
  return (
    <span lang="ar" dir="rtl" className={`font-arabic ${className}`}>
      {children}
    </span>
  );
}

function Occurrence({ data, loc }: { data: Loaded; loc: Loc }) {
  const openSheet = useUi((s) => s.openSheet);
  const page = pageOfAyah(loc.sura, loc.ayah);
  const { tokens, before, after } = snippet(tokensOf(data.lugat, data.text, loc));
  return (
    <button
      type="button"
      onClick={() => openSheet({ kind: 'page', page, mark: loc })}
      className="block w-full border-t border-line px-1 py-3 text-left first:border-t-0"
      aria-label={`${SURA_NAMES[loc.sura - 1]} ${loc.ayah}-oyat, ${t.page(page)}ni ochish`}
    >
      <span className="flex items-baseline justify-between gap-2 text-[13px] text-mute">
        <b className="text-ink">
          {SURA_NAMES[loc.sura - 1]} {loc.sura}:{loc.ayah}
        </b>
        <span className="tabular-nums">{t.page(page)}</span>
      </span>
      <span lang="ar" dir="rtl" className="mt-1 block font-quran text-[22px] leading-[2.1] text-ink">
        {before && <span className="text-mute">… </span>}
        {tokens.map((tok, i) => (
          <span key={i} className={tok.hit ? 'rounded-md bg-soft px-1 text-teal' : undefined}>
            {tok.text}{' '}
          </span>
        ))}
        {after && <span className="text-mute">…</span>}
      </span>
    </button>
  );
}

/** A list of places, opened a step at a time. */
function Places({ data, locs }: { data: Loaded; locs: readonly Loc[] }) {
  const [shown, setShown] = useState(STEP);
  const rest = locs.length - shown;
  return (
    <>
      {locs.slice(0, shown).map((loc, i) => (
        <Occurrence key={i} data={data} loc={loc} />
      ))}
      {rest > 0 && (
        <button type="button" className="btn btn-ghost mb-1.5 w-full" onClick={() => setShown((n) => n + STEP)}>
          Yana {Math.min(rest, STEP)} ta koʻrsatish · {rest} ta qoldi
        </button>
      )}
    </>
  );
}

function Form({ data, lemma, open }: { data: Loaded; lemma: Lemma; open: boolean }) {
  return (
    <details className="card group mt-2.5 px-3.5 py-1" open={open}>
      <summary className="flex cursor-pointer list-none items-center gap-3 py-2.5 [&::-webkit-details-marker]:hidden">
        <Ar className="text-[26px] leading-normal">{lemma.ar}</Ar>
        <span className="flex-1 text-sm text-mute">
          {POS[lemma.pos] ?? lemma.pos}
          {lemma.verbForm ? ` · ${lemma.verbForm}-bob` : ''}
        </span>
        <b className="tabular-nums">{times(lemma.locs.length)}</b>
        <Icon name="next" size={18} className="text-mute transition-transform group-open:rotate-90" />
      </summary>
      <WordActions lemma={lemma} className="border-t border-line py-3" />
      {lemma.senses ? (
        // The places sorted by meaning: every place is under exactly one of them.
        lemma.senses.map((sense, i) => (
          <section key={i} className="border-t border-line pt-2.5 pb-1">
            <div className="flex items-baseline gap-2.5 rounded-xl bg-soft px-3 py-2">
              <b className="grid size-6 flex-none place-items-center rounded-full bg-teal text-[13px] text-white">{i + 1}</b>
              <span className="flex-1">
                <Ar className="block text-[19px] leading-relaxed">{sense.gloss}</Ar>
                {sense.glossUz && (
                  <span lang="uz" className="block text-[14px] leading-snug text-mute">
                    {sense.glossUz}
                  </span>
                )}
              </span>
              <em className="text-[13px] text-mute not-italic tabular-nums">{t.places(sense.locs.length)}</em>
            </div>
            <Places data={data} locs={sense.locs} />
          </section>
        ))
      ) : (
        <Places data={data} locs={lemma.locs} />
      )}
      {lemma.senses?.some((s) => s.status === 'draft') && (
        <p className="m-0 flex items-center gap-1.5 border-t border-line py-2.5 text-[13px] text-mute">
          <Icon name="alert" size={16} /> Maʼnolarga ajratish qoralama: uni hali olim tekshirmagan.
        </p>
      )}
    </details>
  );
}

function Back() {
  return (
    <button type="button" className="icon-btn" onClick={() => go('lugat')} aria-label="Lugʻatga qaytish">
      <Icon name="undo" size={20} />
    </button>
  );
}

/** The root's words as they stand in the text, most frequent first; a word opens its ayahs. */
function Words({ data, root }: { data: Loaded; root: Root }) {
  const words = useMemo(() => rootWords(data.lugat, data.text, root), [data, root]);
  const [picked, setPicked] = useState<string | null>(null);
  const shown = words.find((w) => w.word === picked);
  const list = useRef<HTMLElement>(null);
  // A root can have well over a hundred words; bring the ayahs of the tapped one into view.
  useEffect(() => {
    if (picked) list.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [picked]);
  return (
    <>
      <section className="card mt-2.5 flex flex-wrap gap-2 p-3" dir="rtl">
        {words.map(({ word, places }) => (
          <button
            key={word}
            type="button"
            aria-pressed={word === picked}
            onClick={() => setPicked(word === picked ? null : word)}
            className="flex items-baseline gap-1.5 rounded-xl border border-line bg-soft px-2.5 py-1 aria-pressed:border-teal aria-pressed:bg-teal/25"
          >
            <Ar className="font-quran text-[22px] leading-normal">{word}</Ar>
            <span className="text-[13px] text-mute tabular-nums">{places.length}</span>
          </button>
        ))}
      </section>
      <p className="mx-1 mt-2 text-[13px] text-mute">
        {words.length} xil soʻz · oyatlarini koʻrish uchun soʻzni bosing
      </p>
      {shown && (
        <section ref={list} className="card mt-2.5 scroll-mt-24 px-3.5 py-1">
          <Places key={shown.word} data={data} locs={shown.places.map((p) => p.loc)} />
        </section>
      )}
    </>
  );
}

function RootView({ data, root, focus }: { data: Loaded; root: Root; focus: string | undefined }) {
  const all = focus === ALL_PLACES && root.lemmas.length > 1;
  return (
    <>
      <Header title={t.nav.lugat} sub={`${times(root.count)} · ${root.lemmas.length} xil shaklda`} right={<Back />} />
      <div className="view">
        <section className="card text-center">
          <Ar className="block text-[44px] leading-snug text-teal">{spaced(root.ar)}</Ar>
          {root.gloss ? (
            <>
              <Ar className="mt-1 block text-[21px] leading-loose">{root.gloss}</Ar>
              {root.glossUz && (
                <p lang="uz" className="m-0 mt-1 text-[15px] leading-snug">
                  {root.glossUz}
                </p>
              )}
              {root.glossStatus === 'draft' && (
                <p className="m-0 mt-2 flex items-center justify-center gap-1.5 text-[13px] text-mute">
                  <Icon name="alert" size={16} /> Maʼno qoralama: uni hali olim tekshirmagan.
                </p>
              )}
            </>
          ) : (
            <p className="m-0 mt-2 text-sm text-mute">Bu ildizning maʼnosi hali yozilmagan.</p>
          )}
        </section>
        <div className="sec">Shakllari va kelgan oʻrinlari</div>
        {root.lemmas.length > 1 && (
          <Segmented
            label="Oʻrinlarni koʻrsatish"
            value={all ? 'all' : 'forms'}
            onChange={(v) => (v === 'all' ? go('lugat', 'r', root.bw, ALL_PLACES) : go('lugat', 'r', root.bw))}
            options={[
              ['forms', 'Shakllar boʻyicha'],
              ['all', `Hammasi · ${root.count}`],
            ]}
          />
        )}
        {all ? (
          <Words data={data} root={root} />
        ) : (
          root.lemmas.map((l) => <Form key={l.ar} data={data} lemma={l} open={focus ? l.ar === focus : root.lemmas.length === 1} />)
        )}
        <Sources />
      </div>
    </>
  );
}

function NameView({ data, lemma }: { data: Loaded; lemma: Lemma }) {
  return (
    <>
      <Header title={t.nav.lugat} sub={`${POS[lemma.pos] ?? lemma.pos} · ${times(lemma.locs.length)}`} right={<Back />} />
      <div className="view">
        <Form data={data} lemma={lemma} open />
        <Sources />
      </div>
    </>
  );
}

function Sources() {
  return (
    <p className="mx-1 mt-5 text-[13px] leading-relaxed text-mute">
      Soʻz tahlili:{' '}
      <a href={CORPUS_URL} target="_blank" rel="noreferrer" className="text-teal">
        Quranic Arabic Corpus
      </a>{' '}
      (0.4, © Kais Dukes). Qurʼon matni:{' '}
      <a href={SOURCE_URL} target="_blank" rel="noreferrer" className="text-teal">
        Tanzil
      </a>
      .
    </p>
  );
}

function Index({ data }: { data: Loaded }) {
  const [query, setQuery] = useState('');
  const hits = search(data.lugat, query);
  const typed = query.trim().length > 0;
  return (
    <>
      <Header title={t.nav.lugat} sub={`${data.lugat.roots.length} ildiz · Qurʼondagi har bir oʻrni bilan`} />
      <div className="view">
        <label className="relative block">
          <span className="sr-only">Soʻz yoki ildiz</span>
          <Icon name="search" size={20} className="absolute top-1/2 left-3.5 -translate-y-1/2 text-mute" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Soʻz yozing: baqara, kitob, صبر"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            className="field min-h-12 pl-11"
          />
        </label>

        {typed && hits.length === 0 && (
          <p className="card mt-3 text-center text-sm text-mute">
            Hech narsa topilmadi. Soʻzni arabcha harflar bilan yoki qisqaroq yozib koʻring.
          </p>
        )}

        {hits.length > 0 && (
          <section className="card mt-3 px-3.5 py-1">
            {hits.map(({ root, lemma, count }) => (
              <button
                key={root ? `r${root.bw}` : `n${lemma!.ar}`}
                type="button"
                onClick={() => (root ? go('lugat', 'r', root.bw, ...(lemma ? [lemma.ar] : [])) : go('lugat', 'n', lemma!.ar))}
                className="grid w-full grid-cols-[1fr_auto] items-center gap-x-3 border-t border-line px-1 py-3 text-left first:border-t-0"
              >
                <span>
                  <Ar className="text-[24px] leading-normal">{lemma ? lemma.ar : spaced(root!.ar)}</Ar>
                  {root && lemma && <Ar className="mr-2 text-[15px] text-mute">{` ${spaced(root.ar)}`}</Ar>}
                  {root?.gloss && <Ar className="block text-[16px] leading-relaxed text-mute">{root.gloss}</Ar>}
                  {root?.glossUz && (
                    <span lang="uz" className="block text-[13px] leading-snug text-mute">
                      {root.glossUz}
                    </span>
                  )}
                </span>
                <em className="text-[13px] text-mute not-italic tabular-nums">{times(count)}</em>
              </button>
            ))}
          </section>
        )}

        {!typed && (
          <>
            <WordPanel lugat={data.lugat} />
            <div className="sec">Eng koʻp kelgan ildizlar</div>
            <div className="flex flex-wrap gap-2" dir="rtl">
              {data.lugat.roots.slice(0, TOP_ROOTS).map((r) => (
                <button key={r.bw} type="button" className="pill min-h-11 px-3.5 text-ink" onClick={() => go('lugat', 'r', r.bw)}>
                  <Ar className="text-[19px]">{spaced(r.ar)}</Ar>
                  <span className="tabular-nums" dir="ltr">
                    {r.count}
                  </span>
                </button>
              ))}
            </div>
          </>
        )}
        <Sources />
      </div>
    </>
  );
}

export function Lugat() {
  const { data, failed, retry } = useData();
  const [kind, id, focus] = useRoutePath();

  if (failed)
    return (
      <>
        <Header title={t.nav.lugat} />
        <div className="card mt-3 text-center text-sm text-mute">
          Lugʻatni yuklab boʻlmadi. Internetga ulanib qayta urinib koʻring.
          <button type="button" className="btn mt-2 w-full" onClick={retry}>
            Qayta urinish
          </button>
        </div>
      </>
    );
  if (!data)
    return (
      <>
        <Header title={t.nav.lugat} />
        <div className="card mt-3 h-40 animate-pulse" aria-label="Lugʻat yuklanmoqda" />
      </>
    );

  if (kind === 'yodlash') return <WordReview lugat={data.lugat} text={data.text} />;
  const root = kind === 'r' ? data.lugat.roots.find((r) => r.bw === id) : undefined;
  if (root) return <RootView key={root.bw} data={data} root={root} focus={focus} />;
  const name = kind === 'n' ? data.lugat.names.find((l) => l.ar === id) : undefined;
  if (name) return <NameView key={name.ar} data={data} lemma={name} />;
  return <Index data={data} />;
}
