import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { mushafImageUrl } from '../lib/mushaf';
import { PAGE_COUNT as PAGES } from '../lib/quran';
import { useStore } from '../store';
import { Icon } from './Icon';
import { FullPageText } from './PageText';
import { Segmented } from './ui';

/**
 * Pages over the whole screen, as text or as the printed mushaf, one page per screen.
 * Swiping turns pages the way a printed mushaf does: the next page lies to the left.
 * A tap shows or hides the menus. The phone's back button and Escape close it,
 * without also closing the sheet or leaving the screen underneath.
 */
export function FullScreenReader({ page, onClose }: { page: number; onClose: () => void }) {
  const view = useStore((s) => s.data.set.view);
  const setSetting = useStore((s) => s.setSetting);
  const [cur, setCur] = useState(page);
  const [menus, setMenus] = useState(true);
  const strip = useRef<HTMLDivElement>(null);

  useEffect(() => {
    history.pushState({ reader: page }, '');
    scrollToPage(strip.current, page, false);
    window.addEventListener('popstate', onClose);
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    // The menus show first so the way out is visible, then step aside for reading.
    const timer = window.setTimeout(() => setMenus(false), 2500);
    return () => {
      window.removeEventListener('popstate', onClose);
      document.body.style.overflow = overflow;
      window.clearTimeout(timer);
    };
  }, [page, onClose]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        history.back();
      } else if (e.key === 'ArrowLeft' && cur < PAGES) scrollToPage(strip.current, cur + 1, true);
      else if (e.key === 'ArrowRight' && cur > 1) scrollToPage(strip.current, cur - 1, true);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [cur]);

  const onScroll = () => {
    const el = strip.current;
    if (!el) return;
    // In a right-to-left strip scrollLeft runs from 0 down to negative values.
    const p = Math.round(Math.abs(el.scrollLeft) / el.clientWidth) + 1;
    if (p !== cur && p >= 1 && p <= PAGES) setCur(p);
  };

  const menuFade = `transition-opacity duration-200 ${menus ? 'opacity-100' : 'pointer-events-none opacity-0'}`;

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={`${cur}-sahifa, toʻliq ekran`} className="fixed inset-0 z-50 bg-bg text-ink">
      <div
        ref={strip}
        dir="rtl"
        onScroll={onScroll}
        onClick={() => setMenus((m) => !m)}
        className="flex h-full snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-contain [scrollbar-width:none]"
      >
        {Array.from({ length: PAGES }, (_, i) => (
          <ReaderPage key={i + 1} page={i + 1} view={view} load={Math.abs(i + 1 - cur) <= 1} />
        ))}
      </div>

      <div className={`absolute inset-x-0 top-0 bg-card/95 shadow-card ${menuFade}`}>
        <div className="mx-auto flex max-w-[620px] items-center gap-1 px-3 pt-[max(8px,env(safe-area-inset-top))] pb-2">
          <button
            type="button"
            className="grid size-11 place-items-center rounded-full disabled:opacity-30"
            onClick={() => scrollToPage(strip.current, cur + 1, true)}
            disabled={cur >= PAGES}
            aria-label="Keyingi sahifa"
          >
            <Icon name="next" className="rotate-180" />
          </button>
          <span className="min-w-20 text-center text-sm font-semibold">{cur}-sahifa</span>
          <button
            type="button"
            className="grid size-11 place-items-center rounded-full disabled:opacity-30"
            onClick={() => scrollToPage(strip.current, cur - 1, true)}
            disabled={cur <= 1}
            aria-label="Oldingi sahifa"
          >
            <Icon name="next" />
          </button>
          <button type="button" className="icon-btn ml-auto" onClick={() => history.back()} aria-label="Yopish">
            <Icon name="x" />
          </button>
        </div>
      </div>

      <div className={`absolute inset-x-0 bottom-0 bg-card/95 shadow-card ${menuFade}`}>
        <div className="mx-auto max-w-[620px] px-3 pt-2 pb-[max(10px,env(safe-area-inset-bottom))]">
          <Segmented
            label="Sahifa koʻrinishi"
            value={view}
            onChange={(v) => setSetting('view', v)}
            options={[
              ['text', 'Matn'],
              ['mushaf', 'Mushaf sahifasi'],
            ]}
          />
        </div>
      </div>
    </div>,
    document.body,
  );
}

function scrollToPage(strip: HTMLDivElement | null, page: number, smooth: boolean) {
  const el = strip?.children[page - 1];
  if (el instanceof HTMLElement) el.scrollIntoView({ behavior: smooth ? 'smooth' : 'instant', inline: 'start', block: 'nearest' });
}

/** One screen of the strip; only the current page and its neighbours load. */
function ReaderPage({ page, view, load }: { page: number; view: 'text' | 'mushaf'; load: boolean }) {
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const box = 'h-full w-full shrink-0 snap-start snap-always';

  if (view === 'text')
    return (
      <div className={`${box} overflow-y-auto overscroll-contain`}>
        {load && <FullPageText page={page} />}
      </div>
    );

  return (
    <div className={`${box} flex items-center justify-center px-1 pt-[env(safe-area-inset-top)] pb-[max(8px,env(safe-area-inset-bottom))]`}>
      {failed ? (
        <div dir="ltr" className="px-6 text-center text-sm text-mute">
          Sahifa rasmini yuklab boʻlmadi. Internetga ulanib qayta urinib koʻring.
          <button
            type="button"
            className="btn mt-2 w-full"
            onClick={(e) => {
              e.stopPropagation();
              setFailed(false);
              setAttempt((n) => n + 1);
            }}
          >
            Qayta urinish
          </button>
        </div>
      ) : (
        load && (
          <img
            key={attempt}
            src={mushafImageUrl(page)}
            alt={`Madina mushafi, ${page}-sahifa`}
            className="max-h-full max-w-full bg-white object-contain"
            onError={() => setFailed(true)}
          />
        )
      )}
    </div>
  );
}
