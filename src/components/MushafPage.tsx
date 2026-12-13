import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MUSHAF_SOURCE_URL, mushafImageUrl } from "../lib/mushaf";
import { PAGE_COUNT as PAGES } from "../lib/quran";
import { Icon } from "./Icon";

/**
 * The printed Madina mushaf page (King Fahd Complex, 1441 H), shown as an unedited image.
 * Pages are not precached: the service worker keeps each one after its first view.
 * With `hidden` the page starts covered for reciting from memory; one tap reveals it full screen.
 */
export function MushafPage({
  page,
  hidden = false,
}: {
  page: number;
  hidden?: boolean;
}) {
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
    <section
      className="card mt-3 px-2 sm:px-4"
      aria-label={`${page}-sahifa, Madina mushafi`}
    >
      {!revealed ? (
        <button
          type="button"
          onClick={openFull}
          className="flex aspect-[3/4] w-full flex-col items-center justify-center gap-3 rounded-xl bg-soft text-center text-mute"
        >
          <Icon name="eye" size={28} />
          <span className="px-6 text-sm">
            Sahifani yodan oʻqing, keyin tekshirish uchun shu yerga bosing.
          </span>
        </button>
      ) : failed ? (
        <LoadError onRetry={retry} />
      ) : (
        <button
          type="button"
          onClick={openFull}
          className="relative block w-full"
          aria-label="Sahifani toʻliq ekranda ochish"
        >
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
        <button
          type="button"
          className="btn btn-ghost mt-1 w-full"
          onClick={() => setRevealed(false)}
        >
          <Icon name="eye" size={20} /> Yana yodan oʻqish uchun yopish
        </button>
      )}
      <p className="m-0 mt-2 text-center text-xs text-mute">
        Mushaf:{" "}
        <a
          href={MUSHAF_SOURCE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="text-teal underline"
        >
          Qirol Fahd nomidagi Qurʼon chop etish majmuasi
        </a>{" "}
        · Madina mushafi, 1441 h., oʻzgartirishsiz
      </p>
      {full && <FullScreenPage page={page} onClose={closeFull} />}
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
 * The mushaf over the whole screen, one page per screen. Swiping moves between pages the way
 * a printed mushaf turns: the next page lies to the left. The phone's back button and Escape
 * close it, without also closing the sheet or leaving the screen underneath.
 */
function FullScreenPage({
  page,
  onClose,
}: {
  page: number;
  onClose: () => void;
}) {
  const [cur, setCur] = useState(page);
  const strip = useRef<HTMLDivElement>(null);

  const goTo = (p: number) => scrollToPage(strip.current, p, true);

  useEffect(() => {
    history.pushState({ mushaf: page }, "");
    scrollToPage(strip.current, page, false);
    window.addEventListener("popstate", onClose);
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("popstate", onClose);
      document.body.style.overflow = overflow;
    };
  }, [page, onClose]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        history.back();
      } else if (e.key === "ArrowLeft" && cur < PAGES)
        scrollToPage(strip.current, cur + 1, true);
      else if (e.key === "ArrowRight" && cur > 1)
        scrollToPage(strip.current, cur - 1, true);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [cur]);

  const onScroll = () => {
    const el = strip.current;
    if (!el) return;
    // In a right-to-left strip scrollLeft runs from 0 down to negative values.
    const p = Math.round(Math.abs(el.scrollLeft) / el.clientWidth) + 1;
    if (p !== cur && p >= 1 && p <= PAGES) setCur(p);
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${cur}-sahifa, toʻliq ekran`}
      className="fixed inset-0 z-50 flex flex-col bg-white text-neutral-800"
    >
      <div className="flex items-center gap-1 px-3 pt-[max(8px,env(safe-area-inset-top))] pb-1">
        <button
          type="button"
          className="grid size-11 place-items-center rounded-full disabled:opacity-30"
          onClick={() => goTo(cur + 1)}
          disabled={cur >= PAGES}
          aria-label="Keyingi sahifa"
        >
          <Icon name="next" className="rotate-180" />
        </button>
        <span className="min-w-20 text-center text-sm font-semibold">
          {cur}-sahifa
        </span>
        <button
          type="button"
          className="grid size-11 place-items-center rounded-full disabled:opacity-30"
          onClick={() => goTo(cur - 1)}
          disabled={cur <= 1}
          aria-label="Oldingi sahifa"
        >
          <Icon name="next" />
        </button>
        <button
          type="button"
          className="ml-auto grid size-11 place-items-center rounded-full bg-neutral-100"
          onClick={() => history.back()}
          aria-label="Yopish"
        >
          <Icon name="x" />
        </button>
      </div>
      <div
        ref={strip}
        dir="rtl"
        onScroll={onScroll}
        className="flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-contain [scrollbar-width:none]"
      >
        {Array.from({ length: PAGES }, (_, i) => (
          <FullPage
            key={i + 1}
            page={i + 1}
            load={Math.abs(i + 1 - cur) <= 1}
          />
        ))}
      </div>
    </div>,
    document.body,
  );
}

function scrollToPage(
  strip: HTMLDivElement | null,
  page: number,
  smooth: boolean,
) {
  const el = strip?.children[page - 1];
  if (el instanceof HTMLElement)
    el.scrollIntoView({
      behavior: smooth ? "smooth" : "instant",
      inline: "start",
      block: "nearest",
    });
}

/** One screen of the strip; only the current page and its neighbours load their image. */
function FullPage({ page, load }: { page: number; load: boolean }) {
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  return (
    <div className="flex h-full w-full shrink-0 snap-start snap-always items-center justify-center px-1 pb-[max(8px,env(safe-area-inset-bottom))]">
      {failed ? (
        <LoadError
          onRetry={() => {
            setFailed(false);
            setAttempt((n) => n + 1);
          }}
        />
      ) : (
        load && (
          <img
            key={attempt}
            src={mushafImageUrl(page)}
            alt={`Madina mushafi, ${page}-sahifa`}
            className="max-h-full max-w-full object-contain"
            onError={() => setFailed(true)}
          />
        )
      )}
    </div>
  );
}
