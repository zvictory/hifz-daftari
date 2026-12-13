import { useEffect, useState } from 'react';
import { SURA_NAMES_AR } from '../lib/pages';
import { SOURCE_URL, arabicNumber, ayahsOfPage, loadQuranText, splitBasmala, type Ayah, type QuranText } from '../lib/quranText';
import { Icon } from './Icon';

function useQuranText(): { text: QuranText | null; failed: boolean; retry: () => void } {
  const [text, setText] = useState<QuranText | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    loadQuranText().then(
      (t) => live && setText(t),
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

/**
 * The page's ayahs in the Tanzil Uthmani text. With `hidden` it starts covered for reciting from memory:
 * only the page's first word shows as the cue, then ayahs open one by one or all at once.
 */
export function PageText({ page, hidden = false, onOpenFull }: { page: number; hidden?: boolean; onOpenFull: () => void }) {
  const { text, failed, retry } = useQuranText();
  const [shown, setShown] = useState<number>(hidden ? 0 : Infinity);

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
      <div
        lang="ar"
        dir="rtl"
        role="button"
        tabIndex={0}
        aria-label="Sahifani toʻliq ekranda ochish"
        onClick={onOpenFull}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onOpenFull()}
        className="cursor-pointer font-quran text-[25px] leading-[2.3] text-ink sm:text-[29px]"
      >
        {visible.length === 0 && (
          <p className="m-0 text-center">
            {cue} <span className="text-mute">…</span>
          </p>
        )}
        <SuraGroups text={text} ayahs={visible} />
      </div>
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

function SuraGroups({ text, ayahs }: { text: QuranText; ayahs: Ayah[] }) {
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
                  {body}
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
