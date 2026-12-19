import { useState } from 'react';
import { go, useToday } from '../hooks';
import { customPages, memorizedIn, type CustomFilter } from '../lib/model';
import { JUZ_NUMBERS } from '../lib/quran';
import { t } from '../lib/text';
import { useStore, useUi } from '../store';
import { Icon } from './Icon';
import { FLAGS, FLAG_BG, SheetTitle, Stepper } from './ui';

const key = (f: CustomFilter): string => `${f.by}${f.by === 'flag' ? f.flag : ''}`;

/** Practice outside the daily plan: pick which memorized pages to go over, and how many. */
export function CustomSheet() {
  const today = useToday();
  const data = useStore((s) => s.data);
  const startCustom = useStore((s) => s.startCustom);
  const openSheet = useUi((s) => s.openSheet);
  const juzs = JUZ_NUMBERS.filter((j) => memorizedIn(data, j) > 0);
  const [juz, setJuz] = useState(juzs[0] ?? 30);
  const [limit, setLimit] = useState(10);
  const [picked, setPicked] = useState('');

  const rows: { filter: CustomFilter; title: string; hint: string }[] = [
    { filter: { by: 'weak' }, title: 'Zaif sahifalar', hint: 'Muddati oʻtgan va qiynayotgan' },
    { filter: { by: 'hard' }, title: 'Oxirgi marta qiyin boʻlgan', hint: '“Qiyin” deb baholangan' },
    { filter: { by: 'ahead' }, title: 'Oldindan takrorlash', hint: 'Keyingi 3 kunda vaqti keladi' },
    { filter: { by: 'juz', juz }, title: 'Bitta pora', hint: 'Poradagi yodlangan sahifalar' },
    ...FLAGS.map((flag) => ({ filter: { by: 'flag', flag } as const, title: `${t.flags[flag]} belgi`, hint: 'Siz belgilagan sahifalar' })),
  ];
  const options = rows
    .map((r) => ({ ...r, pages: customPages(data, r.filter, today) }))
    // Unused colours would only be four empty rows.
    .filter((r) => r.filter.by !== 'flag' || r.pages.length > 0);
  const chosen = options.find((o) => key(o.filter) === picked)?.pages.slice(0, limit) ?? [];

  return (
    <>
      <SheetTitle title="Maxsus mashq" sub="Kunlik rejadan tashqari takror" />
      <div className="mt-3.5 space-y-2" role="group" aria-label="Qaysi sahifalar">
        {options.map(({ filter, title, hint, pages }) => (
          <button
            key={key(filter)}
            type="button"
            disabled={pages.length === 0 && filter.by !== 'juz'}
            aria-pressed={picked === key(filter)}
            onClick={() => setPicked(key(filter))}
            className="card flex w-full items-center gap-3 py-3 text-left disabled:opacity-50 aria-pressed:border-teal aria-pressed:bg-soft"
          >
            {filter.by === 'flag' && <i className={`size-4 flex-none rounded-full ${FLAG_BG[filter.flag]}`} />}
            <span className="flex-1">
              <b>{title}</b>
              <small className="block text-[13px] text-mute">{hint}</small>
            </span>
            <b className="tabular-nums">{pages.length}</b>
          </button>
        ))}
      </div>
      {picked === 'juz' && (
        <label className="mt-3.5 flex items-center justify-between gap-3">
          <b>Pora</b>
          <select className="min-h-11 rounded-[10px] border-[1.5px] border-line bg-card px-2.5" value={juz} onChange={(e) => setJuz(Number(e.target.value))}>
            {juzs.map((j) => (
              <option key={j} value={j}>
                {t.juz(j)}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="mt-3.5 flex items-center justify-between gap-3">
        <b>Koʻpi bilan sahifa</b>
        <Stepper label="Koʻpi bilan sahifa" value={limit} onStep={(d) => setLimit((n) => Math.min(40, Math.max(1, n + d)))} />
      </div>
      <button
        type="button"
        className="btn btn-pri btn-big mt-3.5 disabled:opacity-50"
        disabled={chosen.length === 0}
        onClick={() => {
          startCustom(chosen);
          openSheet(null);
          go('mashq');
        }}
      >
        <Icon name="play" /> Boshlash{chosen.length > 0 && ` · ${t.pages(chosen.length)}`}
      </button>
    </>
  );
}
