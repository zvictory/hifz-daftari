import { useState } from 'react';
import { Icon } from '../components/Icon';
import { Header, Segmented } from '../components/ui';
import { useToday } from '../hooks';
import { dayKey, parseDay, weekday } from '../lib/dates';
import { daySummaries, memorizedCount, type Data } from '../lib/model';
import { PAGE_COUNT } from '../lib/quran';
import { t } from '../lib/text';
import { useStore, useUi } from '../store';

function weekReport(data: Data, today: string): string {
  const w = daySummaries(data, today, 7);
  const sum = (f: 'newPages' | 'sabqi' | 'manzil' | 'min') => w.reduce((a, d) => a + d[f], 0);
  const mem = memorizedCount(data);
  return [
    `Hifz hisoboti · ${t.dateShort(parseDay(w[0]!.key))} – ${t.dateShort(parseDay(today))}`,
    `Yangi yodlandi: ${sum('newPages')} sahifa (maqsad ${data.set.goal})`,
    `Sabqi: ${sum('sabqi')} · Manzil: ${sum('manzil')} sahifa`,
    `Mashq: ${sum('min')} daqiqa, ${w.filter((d) => d.newPages + d.sabqi + d.manzil > 0).length} kun`,
    `Ustozga eshittirildi: ${w.filter((d) => d.ustoz).length} kun`,
    `Jami yodlangan: ${mem} / ${PAGE_COUNT} (${t.percent(mem / PAGE_COUNT)})`,
  ].join('\n');
}

/** Share sheet where the phone has one (Telegram is one tap away), clipboard otherwise. */
async function share(text: string): Promise<'shared' | 'copied' | 'failed'> {
  try {
    if (navigator.share) {
      await navigator.share({ text });
      return 'shared';
    }
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') return 'shared';
  }
  try {
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch {
    return 'failed';
  }
}

export function Report() {
  const today = useToday();
  const data = useStore((s) => s.data);
  const showToast = useUi((s) => s.showToast);
  const [days, setDays] = useState<7 | 30>(7);
  const [fallback, setFallback] = useState<string | null>(null);
  const period = daySummaries(data, today, days);
  const sum = (f: 'newPages' | 'sabqi' | 'manzil' | 'min') => period.reduce((a, d) => a + d[f], 0);
  const active = period.filter((d) => d.newPages + d.sabqi + d.manzil > 0).length;
  const week = daySummaries(data, today, 7);
  const max = Math.max(4, ...week.map((d) => d.newPages + d.sabqi + d.manzil));

  const now = parseDay(today);
  const lead = (new Date(now.getFullYear(), now.getMonth(), 1).getDay() + 6) % 7;
  const monthDays = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();

  const onShare = async () => {
    const text = weekReport(data, today);
    const r = await share(text);
    if (r === 'copied') showToast('Hisobot nusxalandi');
    if (r === 'failed') setFallback(text);
  };

  const kpis: [string, string][] = [
    [String(sum('newPages')), 'yangi sahifa'],
    [String(sum('sabqi') + sum('manzil')), 'takrorlangan sahifa'],
    [sum('min') >= 60 ? `${t.decimal(sum('min') / 60)} soat` : `${sum('min')} daq`, 'mashq vaqti'],
    [String(period.filter((d) => d.ustoz).length), 'ustozga eshittirildi'],
  ];

  return (
    <>
      <Header
        title="Hisobot"
        sub="Natijalar va odatlar"
        right={
          <button type="button" className="icon-btn" aria-label="Hisobotni ulashish" onClick={() => void onShare()}>
            <Icon name="share" />
          </button>
        }
      />
      <div className="view space-y-3">
        <Segmented label="Davr" value={days} onChange={setDays} options={[[7, 'Hafta'], [30, '30 kun']]} />
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {kpis.map(([v, label]) => (
            <div key={label} className="card">
              <b className="block text-[28px] leading-tight font-extrabold">{v}</b>
              <span className="text-[13px] text-mute">{label}</span>
            </div>
          ))}
        </div>
        <p className="m-0 px-1 text-sm text-mute">
          {active} / {days} faol kun · haftalik maqsad: {week.reduce((a, d) => a + d.newPages, 0)} / {data.set.goal} yangi sahifa
        </p>

        <section className="card">
          <h2 className="m-0 text-lg font-bold">Oxirgi 7 kun</h2>
          <div className="mt-2 grid h-[150px] grid-cols-7 items-end gap-2" role="img" aria-label="Oxirgi 7 kunda oʻqilgan sahifalar">
            {week.map((d) => {
              const v = d.newPages + d.sabqi + d.manzil;
              return (
                <div key={d.key} className="flex h-full flex-col items-center justify-end gap-1">
                  <b className="text-[13px]">{v || ''}</b>
                  <i className={`block min-h-[3px] w-full max-w-[38px] rounded-t-lg rounded-b-sm bg-teal ${d.newPages ? '' : 'opacity-55'}`} style={{ height: `${(v / max) * 100}%` }} />
                  <span className={`text-xs ${d.key === today ? 'font-extrabold text-ink' : 'text-mute'}`}>{t.weekdaysShort[weekday(d.key)]}</span>
                </div>
              );
            })}
          </div>
          <p className="m-0 mt-2 text-sm text-mute">Ustun: bir kunda oʻqilgan barcha sahifalar. Toʻq rang: yangi sahifa yodlangan kun.</p>
        </section>

        <section className="card">
          <h2 className="m-0 mb-2.5 text-lg font-bold capitalize">
            {t.months[now.getMonth()]} {now.getFullYear()}
          </h2>
          <div className="grid grid-cols-7 gap-[5px] text-center">
            {t.calendarHead.map((x) => (
              <span key={x} className="text-xs font-semibold text-mute">
                {x}
              </span>
            ))}
            {Array.from({ length: lead }, (_, i) => (
              <i key={`x${i}`} />
            ))}
            {Array.from({ length: monthDays }, (_, i) => {
              const k = dayKey(new Date(now.getFullYear(), now.getMonth(), i + 1));
              const d = data.log[k];
              const v = d ? Object.keys(d.sabaq).length * 3 + Object.keys(d.sabqi).length + Object.keys(d.manzil).length : 0;
              const tone = v > 10 ? 'bg-teal text-white' : v > 6 ? 'bg-teal/60 text-white' : v > 0 ? 'bg-teal/25 text-ink' : 'bg-empty text-mute';
              return (
                <i key={k} title={t.date(parseDay(k))} className={`grid aspect-square place-items-center rounded-lg text-xs font-semibold not-italic ${tone} ${k === today ? 'outline-2 outline-gold' : ''}`}>
                  {i + 1}
                </i>
              );
            })}
          </div>
        </section>

        <button type="button" className="btn btn-big" onClick={() => void onShare()}>
          <Icon name="share" /> Haftalik hisobotni ulashish
        </button>
        {fallback && (
          <label className="block text-sm text-mute">
            Matnni belgilab nusxalang:
            <textarea readOnly rows={7} className="field mt-1.5 text-ink" value={fallback} onFocus={(e) => e.target.select()} />
          </label>
        )}
      </div>
    </>
  );
}
