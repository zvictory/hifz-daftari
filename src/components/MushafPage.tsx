import { useState } from 'react';
import { MUSHAF_SOURCE_URL, mushafImageUrl } from '../lib/mushaf';
import { Icon } from './Icon';

/**
 * The printed Madina mushaf page (King Fahd Complex, 1441 H), shown as an unedited image.
 * Pages are not precached: the service worker keeps each one after its first view.
 * With `hidden` the page starts covered for reciting from memory; one tap reveals it full screen.
 */
export function MushafPage({ page, hidden = false, onOpenFull }: { page: number; hidden?: boolean; onOpenFull: () => void }) {
  const [revealed, setRevealed] = useState(!hidden);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const openFull = () => {
    setRevealed(true);
    onOpenFull();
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
        <div className="py-6 text-center text-sm text-mute">
          Sahifa rasmini yuklab boʻlmadi. Internetga ulanib qayta urinib koʻring.
          <button
            type="button"
            className="btn mt-2 w-full"
            onClick={() => {
              setFailed(false);
              setAttempt((n) => n + 1);
            }}
          >
            Qayta urinish
          </button>
        </div>
      ) : (
        <button type="button" onClick={openFull} className="relative block w-full" aria-label="Sahifani toʻliq ekranda ochish">
          <img
            key={attempt}
            src={mushafImageUrl(page)}
            alt={`Madina mushafi, ${page}-sahifa`}
            className="block min-h-60 w-full rounded-lg bg-white"
            onError={() => setFailed(true)}
          />
          <span className="absolute right-2 bottom-2 rounded-full bg-black/55 px-2.5 py-1 text-xs text-white">Kattalashtirish</span>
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
    </section>
  );
}
