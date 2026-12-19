import { useState, type FormEvent } from 'react';
import { Icon } from '../components/Icon';
import { FLAG_BG, Header, STATE_BG, Segmented } from '../components/ui';
import { useToday } from '../hooks';
import { buildPlan, currentJuz, memorizedCount, memorizedIn, pageState, type Data, type PageState } from '../lib/model';
import { JUZ_NUMBERS, SURA_NAMES, isPage, juzPages, suraLabel, suraPages } from '../lib/quran';
import { t } from '../lib/text';
import { useStore, useUi } from '../store';

const LEGEND: PageState[] = ['none', 'fresh', 'strong', 'fading', 'weak', 'paused'];

function Cells({ juz, data, today, planned }: { juz: number; data: Data; today: string; planned: ReadonlySet<number> }) {
  const openSheet = useUi((s) => s.openSheet);
  return (
    <div className="grid grid-cols-10 gap-1">
      {juzPages(juz).map((p) => {
        const st = pageState(data, p, today);
        const flag = data.pages[p]?.f ?? 0;
        return (
          <button
            key={p}
            type="button"
            onClick={() => openSheet({ kind: 'page', page: p })}
            aria-label={`${t.page(p)}, ${t.states[st]}${flag ? `, ${t.flags[flag]} belgi` : ''}`}
            title={`${p} · ${suraLabel(p)}`}
            className={`grid aspect-square place-items-center rounded-[5px] ${STATE_BG[st]} ${planned.has(p) ? 'outline-2 outline-offset-1 outline-ink' : ''}`}
          >
            {flag > 0 && <i className={`size-[45%] rounded-full border-2 border-white ${FLAG_BG[flag]}`} />}
          </button>
        );
      })}
    </div>
  );
}

export function Mushaf() {
  const today = useToday();
  const data = useStore((s) => s.data);
  const { openSheet, showToast } = useUi();
  const [mode, setMode] = useState<'pora' | 'sura'>('pora');
  const plan = buildPlan(data, today);
  const planned = new Set([...plan.sabaq, ...plan.sabqi, ...plan.manzil]);
  const cur = currentJuz(data);
  const mine = JUZ_NUMBERS.filter((j) => memorizedIn(data, j) > 0 || j === cur);
  const rest = JUZ_NUMBERS.filter((j) => !mine.includes(j));

  const find = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const p = Number(new FormData(e.currentTarget).get('p'));
    if (isPage(p)) openSheet({ kind: 'page', page: p });
    else showToast('1 dan 604 gacha raqam kiriting');
  };

  const head = (j: number) => (
    <>
      <b>{t.juz(j)}</b>
      <span className="flex-1 truncate text-[13px] text-mute">
        {suraLabel(juzPages(j)[0] ?? 1)}
        {j === cur ? ' · sabaq shu yerda' : ''}
      </span>
      <em className="font-bold not-italic tabular-nums">
        {memorizedIn(data, j)}/{juzPages(j).length}
      </em>
    </>
  );

  return (
    <>
      <Header title="Mushaf" sub={`${memorizedCount(data)} / 604 sahifa yodlangan`} />
      <div className="view">
        <form className="flex gap-2" onSubmit={find} role="search">
          <input name="p" type="number" inputMode="numeric" min={1} max={604} placeholder="Sahifa raqami, masalan 442" aria-label="Sahifa raqami" className="field min-h-12 flex-1" />
          <button className="btn btn-pri" aria-label="Topish">
            <Icon name="search" />
          </button>
        </form>
        <div className="mt-3">
          <Segmented label="Koʻrinish" value={mode} onChange={setMode} options={[['pora', 'Poralar'], ['sura', 'Suralar']]} />
        </div>
        <div className="mx-0.5 my-3 flex flex-wrap gap-x-3.5 gap-y-1.5 text-[13px] text-mute">
          {LEGEND.map((s) => (
            <span key={s} className="inline-flex items-center gap-1.5">
              <i className={`size-3 rounded-[3px] ${STATE_BG[s]}`} />
              {t.legend[s]}
            </span>
          ))}
          <span className="inline-flex items-center gap-1.5">
            <i className="size-3 rounded-[3px] outline-2 outline-ink" />
            Bugungi reja
          </span>
        </div>

        {mode === 'pora' ? (
          <>
            <div className="sec mt-1">Mening poralarim · {mine.length}</div>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-2.5">
              {mine.map((j) => (
                <section key={j} className={`card px-3 pt-2.5 pb-3 ${j === cur ? 'border-gold' : ''}`}>
                  <button type="button" className="flex w-full items-baseline gap-2 pb-2.5 text-left" onClick={() => openSheet({ kind: 'juz', juz: j })}>
                    {head(j)}
                  </button>
                  <Cells juz={j} data={data} today={today} planned={planned} />
                </section>
              ))}
            </div>
            {rest.length > 0 && (
              <>
                <div className="sec">Qolgan poralar · bosib oching</div>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-2.5">
                  {rest.map((j) => (
                    <details key={j} className="card group px-3 pt-2.5 pb-3">
                      <summary className="flex cursor-pointer list-none items-baseline gap-2 pb-1 group-open:pb-2.5 [&::-webkit-details-marker]:hidden">{head(j)}</summary>
                      <Cells juz={j} data={data} today={today} planned={planned} />
                      <button type="button" className="btn btn-ghost mt-1.5" onClick={() => openSheet({ kind: 'juz', juz: j })}>
                        Pora sozlamalari
                      </button>
                    </details>
                  ))}
                </div>
              </>
            )}
          </>
        ) : (
          <section className="card px-3.5 py-1">
            {SURA_NAMES.map((name, i) => {
              const pages = suraPages(i);
              const m = pages.filter((p) => data.pages[p]).length;
              const first = pages[0] ?? 1;
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => openSheet({ kind: 'page', page: first })}
                  className="grid w-full grid-cols-[2.2em_1fr_auto] items-center gap-2.5 border-t border-line px-1 py-3 text-left first:border-t-0"
                >
                  <span className="text-right text-mute tabular-nums">{i + 1}</span>
                  <span>
                    <b>{name}</b>{' '}
                    <span className="text-sm text-mute">
                      · {first}
                      {pages.length > 1 ? `–${pages.at(-1)}` : ''}-sahifa
                    </span>
                    <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-empty">
                      <i className="block h-full bg-teal" style={{ width: `${(m / pages.length) * 100}%` }} />
                    </span>
                  </span>
                  <em className="text-[13px] text-mute not-italic tabular-nums">
                    {m}/{pages.length}
                  </em>
                </button>
              );
            })}
          </section>
        )}
      </div>
    </>
  );
}
