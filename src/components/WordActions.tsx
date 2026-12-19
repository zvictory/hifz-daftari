import { useToday } from '../hooks';
import { daysBetween } from '../lib/dates';
import type { Lemma } from '../lib/lugat';
import { t } from '../lib/text';
import { newWord, wordDue, wordState } from '../lib/words';
import { useStore, useUi } from '../store';
import { Icon } from './Icon';

/** Puts a form of the dictionary into the word cards, or marks it as already known. */
export function WordActions({ lemma, className = '' }: { lemma: Lemma; className?: string }) {
  const today = useToday();
  const { key } = lemma;
  const rec = useStore((s) => (key ? s.data.words[key] : undefined));
  const setWord = useStore((s) => s.setWord);
  const showToast = useUi((s) => s.showToast);
  if (!key) return null;
  const state = wordState(rec);
  const due = rec ? wordDue(rec) : null;
  const change = (next: typeof rec | null, msg: string) => {
    setWord(key, next ?? null);
    showToast(msg, () => setWord(key, rec ?? null));
  };
  return (
    <div className={className}>
      {rec && (
        <p className="m-0 mb-2 flex items-center gap-1.5 text-sm">
          <Icon name="check" size={18} className="text-teal" />
          {rec.x ? 'Bu soʻzni bilasiz' : due ? `${t.wordStates[state]} · ${t.inDays(Math.max(0, daysBetween(today, due)))}` : t.wordStates[state]}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {!rec && lemma.senses && (
          <button type="button" className="btn btn-pri flex-1" onClick={() => change(newWord(), 'Yodlashga qoʻshildi')}>
            <Icon name="plus" size={20} /> Yodlashga qoʻshish
          </button>
        )}
        {!rec?.x && (
          <button type="button" className="btn flex-1" onClick={() => change({ ...(rec ?? newWord()), x: true }, 'Bilgan soʻzlaringizga qoʻshildi')}>
            <Icon name="check" size={20} /> Bilaman
          </button>
        )}
        {rec && (
          <button type="button" className="btn flex-1" onClick={() => change(null, 'Soʻz roʻyxatdan olindi')}>
            Olib tashlash
          </button>
        )}
      </div>
      {!rec && !lemma.senses && <p className="m-0 mt-1.5 text-[13px] text-mute">Bu shaklning oʻz maʼnosi hali yozilmagan, shuning uchun kartasi yoʻq.</p>}
    </div>
  );
}
