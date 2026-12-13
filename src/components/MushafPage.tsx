import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { MUSHAF_SOURCE_URL, mushafImageUrl } from '../lib/mushaf';
import { Icon } from './Icon';

/**
 * The printed Madina mushaf page (King Fahd Complex, 1441 H), shown as an unedited image.
 * Pages are not precached: the service worker keeps each one after its first view.
 * With `hidden` the page starts covered for reciting from memory; one tap reveals it full screen.
 */
export function MushafPage({ page, hidden = false }: { page: number; hidden?: boolean }) {
  const [revealed, setRevealed] = useState(!hidden);
  const [full, setFull] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const openFull = () => {
    setRevealed(true);
    setFull(true);
  };
  const closeFull = useCallback(() => setFull(false), []);
  const retry = () => {
    setFailed(false);
    setAttempt((n) => n + 1);
  };

  return (
    <section className="card mt-3 px-2 sm:px-4" aria-label={`${page}-sahifa, Madina mushafi`}>
      {!revealed ? (
        <button
          type="button"
          onClick={openFull}
          className="flex aspect-[3/4] w-full flex-col items-center justify-center gap-3 rounded-xl bg-soft text-center text-mute"
        >
          <Icon name="eye" size={28} />
          <span className="px-6 text-sm">Sahifani yodan oʻqing, keyin tekshirish uchun shu yerga bosing.</span>
        </button>
      ) : failed ? (
        <LoadError onRetry={retry} />
      ) : (
        <button type="button" onClick={openFull} className="relative block w-full" aria-label="Sahifani toʻliq ekranda ochish">
          <img
            key={attempt}
            src={mushafImageUrl(page)}
            alt={`Madina mushafi, ${page}-sahifa`}
            className="block min-h-60 w-full rounded-lg bg-white"
            onError={() => setFailed(true)}
          />
          <span className="absolute right-2 bottom-2 rounded-full bg-black/55 px-2.5 py-1 text-xs text-white">
            Kattalashtirish
          </span>
        </button>
      )}
      {revealed && hidden && (
        <button type="button" className="btn btn-ghost mt-1 w-full" onClick={() => setRevealed(false)}>
          <Icon name="eye" size={20} /> Yana yodan oʻqish uchun yopish
        </button>
      )}
      <p className="m-0 mt-2 text-center text-xs text-mute">
        Mushaf:{' '}
        <a href={MUSHAF_SOURCE_URL} target="_blank" rel="noopener noreferrer" className="text-teal underline">
          Qirol Fahd nomidagi Qurʼon chop etish majmuasi
        </a>{' '}
        · Madina mushafi, 1441 h., oʻzgartirishsiz
      </p>
      {full && <FullScreenPage page={page} attempt={attempt} onRetry={retry} onClose={closeFull} />}
    </section>
  );
}

function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="py-6 text-center text-sm text-mute">
      Sahifa rasmini yuklab boʻlmadi. Internetga ulanib qayta urinib koʻring.
      <button type="button" className="btn mt-2 w-full" onClick={onRetry}>
        Qayta urinish
      </button>
    </div>
  );
}

/**
 * The page over the whole screen. The phone's back button and Escape close it,
 * without also closing the sheet or leaving the screen underneath.
 */
function FullScreenPage({
  page,
  attempt,
  onRetry,
  onClose,
}: {
  page: number;
  attempt: number;
  onRetry: () => void;
  onClose: () => void;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    history.pushState({ mushaf: page }, '');
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      history.back();
    };
    window.addEventListener('popstate', onClose);
    window.addEventListener('keydown', onKey, true);
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('popstate', onClose);
      window.removeEventListener('keydown', onKey, true);
      document.body.style.overflow = overflow;
    };
  }, [page, onClose]);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${page}-sahifa, toʻliq ekran`}
      className="fixed inset-0 z-50 flex flex-col bg-white text-neutral-800"
    >
      <div className="flex items-center justify-between px-3 pt-[max(8px,env(safe-area-inset-top))] pb-1">
        <span className="text-sm font-semibold">{page}-sahifa</span>
        <button
          type="button"
          className="grid size-11 place-items-center rounded-full bg-neutral-100"
          onClick={() => history.back()}
          aria-label="Yopish"
        >
          <Icon name="x" />
        </button>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto px-1 pb-[max(8px,env(safe-area-inset-bottom))]">
        {failed ? (
          <LoadError
            onRetry={() => {
              setFailed(false);
              onRetry();
            }}
          />
        ) : (
          <img
            key={attempt}
            src={mushafImageUrl(page)}
            alt={`Madina mushafi, ${page}-sahifa`}
            className="max-h-full max-w-full object-contain"
            onError={() => setFailed(true)}
          />
        )}
      </div>
    </div>,
    document.body,
  );
}
