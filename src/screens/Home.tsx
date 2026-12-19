import { Icon, type IconName } from '../components/Icon';
import { Header } from '../components/ui';
import { go, useToday } from '../hooks';
import { addDays, daysBetween, parseDay, weekday } from '../lib/dates';
import {
  buildPlan,
  currentJuz,
  dayActive,
  fullJuzCount,
  isLeech,
  memorizedCount,
  pace,
  pageState,
  streak,
} from '../lib/model';
import { PAGE_COUNT, suraLabel } from '../lib/quran';
import { t } from '../lib/text';
import { dueWords } from '../lib/words';
import { useStore, useUi } from '../store';

export function Home() {
  const today = useToday();
  const data = useStore((s) => s.data);
  const session = useStore((s) => s.session);
  const openSheet = useUi((s) => s.openSheet);
  const plan = buildPlan(data, today);
  const day = data.log[today];
  const done = dayActive(day);
  const mem = memorizedCount(data);
  const ratio = mem / PAGE_COUNT;
  const sk = streak(data, today);
  const pc = pace(data, today);
  // A finish date from a few days of notebook would be noise (one page in week one reads as 40 years).
  const firstDay = Object.keys(data.log).sort()[0];
  const showEta = !!firstDay && daysBetween(firstDay, today) >= 7 && !!pc.daysLeft;
  const weak = Object.keys(data.pages).map(Number).filter((p) => pageState(data, p, today) === 'weak');
  const leeches = Object.keys(data.pages).map(Number).filter((p) => isLeech(data.pages[p]!));
  const words = dueWords(data, today).length;
  const notes = Object.entries(data.pages).filter(([, r]) => r.t).map(([p]) => Number(p));
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const R = 56;
  const C = 2 * Math.PI * R;
  const count = (s: 'sabaq' | 'sabqi' | 'manzil') => (day ? Object.keys(day[s]).length : 0);

  const steps: { icon: IconName; title: string; text: string; time: string; done: boolean }[] = [
    { icon: 'eye', title: 'Tayyorgarlik', text: 'Yangi sahifani maʼnosi bilan oʻqish', time: '5 daq', done: count('sabaq') > 0 },
    {
      icon: 'plus',
      title: 'Sabaq',
      text: count('sabaq') ? `${count('sabaq')} sahifa yodlandi` : plan.sabaq.length ? `${plan.sabaq.map(t.page).join(', ')} · ${suraLabel(plan.sabaq[0]!)}` : `${t.juz(currentJuz(data))} tugadi: yangi pora tanlang`,
      time: '25 daq',
      done: count('sabaq') > 0,
    },
    { icon: 'repeat', title: 'Sabqi', text: count('sabqi') ? `${count('sabqi')} sahifa takrorlandi` : `Oxirgi ${data.set.sabqi} kun · ${t.pages(plan.sabqi.length)}`, time: '15 daq', done: count('sabqi') > 0 },
    {
      icon: 'layers',
      title: 'Manzil',
      text: count('manzil') ? `${count('manzil')} sahifa takrorlandi` : plan.manzil.length ? `${t.pages(plan.manzil.length)} · ${plan.manzil.slice(0, 4).join(', ')}${plan.manzil.length > 4 ? '…' : ''}` : 'Hali eski sahifa yoʻq',
      time: '15 daq',
      done: count('manzil') > 0,
    },
  ];

  return (
    <>
      <Header title={data.set.name ? `Assalomu alaykum, ${data.set.name}` : 'Assalomu alaykum'} sub={t.date(parseDay(today))} />
      <div className="view grid gap-3.5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-start">
        <div className="space-y-3">
          <section aria-label="Umumiy natija" className="card grid grid-cols-[auto_1fr] items-center gap-x-[18px] gap-y-3 border-0 bg-deep text-[#f3efe4]">
            <div className="relative size-28 sm:size-[132px]">
              <svg viewBox="0 0 132 132" className="size-full -rotate-90">
                <circle cx="66" cy="66" r={R} stroke="#ffffff22" strokeWidth="12" fill="none" />
                <circle cx="66" cy="66" r={R} stroke="#e0b75a" strokeWidth="12" fill="none" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - ratio)} />
              </svg>
              <div className="absolute inset-0 grid place-items-center text-center leading-tight">
                <span>
                  <b className="text-[28px] font-extrabold">{mem}</b>
                  <small className="block text-[13px] text-[#c9d6cf]">/ 604 sahifa</small>
                </span>
              </div>
            </div>
            <div>
              <h2 className="m-0 mb-1.5 text-xl font-bold">{t.percent(ratio)} yodlangan</h2>
              <p className="m-0 text-sm text-[#c9d6cf]">
                {fullJuzCount(data)} toʻliq pora · sabaq {t.juz(currentJuz(data))}da
              </p>
            </div>
            <div className="col-span-2 grid grid-cols-3 border-t border-white/12 pt-3 text-[13px] text-[#c9d6cf]">
              <div><b className="block text-xl text-white">{sk}</b>kun ketma-ket</div>
              <div><b className="block text-xl text-white">{pc.recent ? t.decimal(pc.perDay) : '—'}</b>sahifa/kun</div>
              <div><b className="block text-xl text-white">{mem >= PAGE_COUNT ? 'Tamom' : showEta && pc.daysLeft ? t.duration(pc.daysLeft) : '—'}</b>yakungacha</div>
            </div>
          </section>

          <button type="button" className="btn btn-pri btn-big" onClick={() => go('mashq')}>
            <Icon name="play" />
            {session ? 'Mashqni davom ettirish' : done ? 'Yana mashq qilish' : 'Mashqni boshlash'}
            {!session && <span className="text-[15px] font-semibold opacity-75">· 60 daq</span>}
          </button>

          <section className="card">
            <div className="flex items-center justify-between">
              <h2 className="m-0 text-lg font-bold">Bugungi reja</h2>
              <span className={`pill ${done ? 'bg-soft text-teal' : ''}`}>
                {done && <Icon name="check" size={16} />}
                {done ? 'Bajarildi' : 'Hali boshlanmadi'}
              </span>
            </div>
            <ul className="m-0 mt-1.5 list-none p-0">
              {steps.map((s) => (
                <li key={s.title} className="grid grid-cols-[44px_1fr_auto] items-center gap-3 border-t border-line py-3 first:border-t-0">
                  <span className={`grid size-11 place-items-center rounded-[14px] ${s.done ? 'bg-teal text-white' : 'bg-soft text-teal'}`}>
                    <Icon name={s.done ? 'check' : s.icon} />
                  </span>
                  <div>
                    <h3 className="m-0 text-base font-bold">{s.title}</h3>
                    <p className="m-0 text-sm text-mute">{s.text}</p>
                  </div>
                  <span className="text-[13px] font-bold whitespace-nowrap text-gold">{s.time}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className="space-y-3">
          <section className="card">
            <div className="mb-2.5 flex items-center justify-between">
              <h2 className="m-0 text-lg font-bold">Bu hafta</h2>
              <span className="pill">
                <Icon name="flame" size={16} className="text-gold" /> {t.days(sk)}
              </span>
            </div>
            <div className="grid grid-cols-7 gap-1.5 text-center">
              {week.map((k) => {
                const wd = weekday(k);
                const on = dayActive(data.log[k]);
                const rest = !on && wd === data.set.rest;
                return (
                  <div key={k}>
                    <span className="text-xs font-semibold text-mute">{t.weekdaysShort[wd]}</span>
                    <i
                      className={`mx-auto mt-1 grid size-[34px] place-items-center rounded-full text-[13px] font-bold not-italic ${on ? 'bg-teal text-white' : rest ? 'border-[1.5px] border-dashed border-line text-mute' : 'bg-empty text-mute'} ${k === today ? 'outline-2 outline-offset-2 outline-gold' : ''}`}
                    >
                      {parseDay(k).getDate()}
                    </i>
                  </div>
                );
              })}
            </div>
          </section>

          {weak.length > 0 && (
            <button type="button" className="card flex w-full items-center gap-3 text-left" onClick={() => go('mushaf')}>
              <Icon name="alert" className="text-rust" />
              <span className="flex-1">
                <b>{weak.length} ta zaif sahifa</b>
                <br />
                <span className="text-sm text-mute">
                  {weak.slice(0, 6).join(', ')}
                  {weak.length > 6 ? '…' : ''} · manzilda birinchi keladi
                </span>
              </span>
              <Icon name="next" />
            </button>
          )}

          {words > 0 && (
            <button type="button" className="card flex w-full items-center gap-3 text-left" onClick={() => go('lugat', 'yodlash')}>
              <Icon name="search" className="text-teal" />
              <span className="flex-1">
                <b>{t.words(words)} takrori keldi</b>
                <br />
                <span className="text-sm text-mute">Qurʼon soʻzlarini yodlash</span>
              </span>
              <Icon name="next" />
            </button>
          )}

          {leeches.length > 0 && (
            <section className="card">
              <h2 className="m-0 text-lg font-bold">Qiynayotgan sahifalar</h2>
              <p className="m-0 mt-0.5 mb-2.5 text-sm text-mute">Kamida 4 kun “qiyin” deb baholangan. Oddiy takror yetmayapti: boʻlaklab qayta yodlang.</p>
              <div className="flex flex-wrap gap-2">
                {leeches.slice(0, 8).map((p) => (
                  <button key={p} type="button" className="btn min-h-11 px-3.5 py-1.5" onClick={() => openSheet({ kind: 'page', page: p })}>
                    {p}
                  </button>
                ))}
              </div>
            </section>
          )}

          {notes.length > 0 && (
            <section className="card">
              <h2 className="m-0 mb-2 text-lg font-bold">Izohlar</h2>
              <ul className="m-0 list-none space-y-2 p-0">
                {notes.slice(0, 3).map((p) => (
                  <li key={p}>
                    <button type="button" className="w-full text-left" onClick={() => openSheet({ kind: 'page', page: p })}>
                      <span className="text-sm text-mute">
                        {t.page(p)} · {suraLabel(p)}
                      </span>
                      <br />
                      <span className="line-clamp-2">{data.pages[p]?.t}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="card">
            <h2 className="m-0 mb-1 text-lg font-bold">Ustoz</h2>
            <p className="m-0 text-sm text-mute">
              Bu hafta {week.filter((k) => data.log[k]?.ustoz).length} marta eshittirildi. Haftalik hisobotni Telegramga yuborishingiz mumkin.
            </p>
            <button type="button" className="btn mt-2.5" onClick={() => go('hisobot')}>
              <Icon name="share" /> Hisobotni ochish
            </button>
          </section>
        </div>
      </div>
    </>
  );
}
