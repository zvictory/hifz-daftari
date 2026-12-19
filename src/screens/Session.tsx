import { useEffect, useRef } from 'react';
import { Icon, type IconName } from '../components/Icon';
import { PageView } from '../components/PageView';
import { FlagPicker, GradeButtons, Header, LeechTip } from '../components/ui';
import { go, useTick, useToday } from '../hooks';
import { daysBetween, mmss } from '../lib/dates';
import { buildPlan, daysAfterGrade, isLeech, memorizedCount, pageState } from '../lib/model';
import { juzOf, suraLabel } from '../lib/quran';
import { t } from '../lib/text';
import { PHASES, elapsed, isRepeat, useStore, useUi } from '../store';

const ICONS: IconName[] = ['eye', 'plus', 'repeat', 'layers'];
const ENDS = PHASES.reduce<number[]>((a, p) => [...a, (a.at(-1) ?? 0) + p.minutes], []); // 5, 30, 45, 60

// Sound and vibration need a user gesture first: the audio context is created on "Boshlash".
let audio: AudioContext | null = null;
function unlockAudio() {
  try {
    audio ??= new AudioContext();
    void audio.resume();
  } catch {
    audio = null;
  }
}
function signal(times: number) {
  try {
    if (audio)
      for (let i = 0; i < times; i++) {
        const o = audio.createOscillator();
        const g = audio.createGain();
        const at = audio.currentTime + i * 0.35;
        o.frequency.value = 660;
        o.connect(g);
        g.connect(audio.destination);
        g.gain.setValueAtTime(0.0001, at);
        g.gain.exponentialRampToValueAtTime(0.3, at + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, at + 0.3);
        o.start(at);
        o.stop(at + 0.32);
      }
  } catch {
    // no sound available
  }
  navigator.vibrate?.([200, 100, 200]);
}

/** Keeps the screen on while the session clock runs. */
function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;
    const take = () =>
      navigator.wakeLock
        .request('screen')
        .then((l) => {
          if (cancelled) void l.release();
          else lock = l;
        })
        .catch(() => undefined);
    void take();
    const again = () => document.visibilityState === 'visible' && void take();
    document.addEventListener('visibilitychange', again);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', again);
      void lock?.release();
    };
  }, [active]);
}

export function Session() {
  const today = useToday();
  const data = useStore((s) => s.data);
  const s = useStore((st) => st.session);
  const store = useStore();
  const { showToast, openSheet } = useUi();
  useTick(!!s?.running);
  useWakeLock(!!s?.running);

  const ms = s ? elapsed(s) : 0;
  const minutes = ms / 60000;
  const timePhase = ENDS.findIndex((end) => minutes < end); // -1 after 60 minutes
  const lastSignal = useRef<number | null>(null);
  useEffect(() => {
    // Custom practice has no phase times, so nothing to signal.
    if (!s?.running || s.custom) {
      lastSignal.current = null;
      return;
    }
    const key = timePhase === -1 ? 4 : timePhase;
    if (lastSignal.current !== null && key !== lastSignal.current) signal(key === 4 ? 3 : 2);
    lastSignal.current = key;
  }, [timePhase, s?.running, s?.custom]);

  if (!s) {
    const plan = buildPlan(data, today);
    const counts = [plan.sabaq.length, plan.sabaq.length, plan.sabqi.length, plan.manzil.length];
    return (
      <>
        <Header title="Mashq" sub="Yoʻl-yoʻriqli bir soat" />
        <div className="view mx-auto max-w-[620px] space-y-3">
          <section className="card">
            <ul className="m-0 list-none p-0">
              {PHASES.map((p, i) => (
                <li key={p.key} className="grid grid-cols-[44px_1fr_auto] items-center gap-3 border-t border-line py-3 first:border-t-0">
                  <span className="grid size-11 place-items-center rounded-[14px] bg-soft text-teal">
                    <Icon name={ICONS[i]!} />
                  </span>
                  <div>
                    <h3 className="m-0 text-base font-bold">{t.phases[i]}</h3>
                    <p className="m-0 text-sm text-mute">{i === 0 ? 'Maʼnosi bilan 1 marta oʻqish' : t.pages(counts[i] ?? 0)}</p>
                  </div>
                  <span className="text-[13px] font-bold text-gold">{t.minutes(p.minutes)}</span>
                </li>
              ))}
            </ul>
          </section>
          <section className="card">
            <b>Qanday ishlaydi</b>
            <ul className="m-0 mt-2 list-none space-y-2 p-0">
              {[
                'Har bosqich oxirida signal beriladi, ekran oʻchmaydi.',
                'Har sahifani oʻqib, bitta katta tugma bilan baholaysiz. Xato bosilsa, “Orqaga” bilan qaytarasiz.',
                'Har tugmada sahifa qachon qaytishi yozilgan. Qiyin sahifa shu mashq oxirida va ertaga yana keladi.',
              ].map((x) => (
                <li key={x} className="flex gap-2.5">
                  <Icon name="check" className="mt-0.5 text-teal" />
                  <span>{x}</span>
                </li>
              ))}
            </ul>
          </section>
          <button
            type="button"
            className="btn btn-pri btn-big"
            onClick={() => {
              unlockAudio();
              store.startSession();
            }}
          >
            <Icon name="play" /> Boshlash
          </button>
          {memorizedCount(data) > 0 && (
            <button type="button" className="btn btn-big" onClick={() => openSheet({ kind: 'custom' })}>
              <Icon name="target" /> Maxsus mashq
            </button>
          )}
        </div>
      </>
    );
  }

  if (s.done) {
    const day = data.log[today];
    const graded = (k: 'sabaq' | 'sabqi' | 'manzil') => s.history.filter((h) => h.section === k).length;
    const hard = s.history.filter((h) => h.section && h.section !== 'sabaq' && day?.[h.section][h.page] === 2).map((h) => h.page);
    return (
      <>
        <Header title="Barakalla!" sub={`${mmss(ms)} mashq qildingiz`} />
        <div className="view mx-auto max-w-[620px] space-y-3">
          <div className="grid grid-cols-3 gap-2.5 text-center">
            {([['sabaq', 'yangi sahifa'], ['sabqi', 'sabqi'], ['manzil', 'manzil']] as const).map(([k, label]) => (
              <div key={k} className="rounded-2xl bg-soft px-1.5 py-3">
                <b className="block text-[26px] font-extrabold">{graded(k)}</b>
                <span className="text-[13px] text-mute">{label}</span>
              </div>
            ))}
          </div>
          {hard.length > 0 && (
            <section className="card flex items-center gap-3">
              <Icon name="alert" className="text-rust" />
              <span>
                <b>Qiyin sahifalar: {hard.join(', ')}</b>
                <br />
                <span className="text-sm text-mute">Ertaga yana takrorlanadi</span>
              </span>
            </section>
          )}
          <section className="card">
            <label className="flex min-h-12 items-center justify-between gap-3">
              <b>Ustozga yoki qoriga eshittirdim</b>
              <input type="checkbox" className="size-6 accent-teal" checked={s.ustoz} onChange={(e) => store.sessionPatch({ ustoz: e.target.checked })} />
            </label>
            <label className="mt-2 block text-sm text-mute">
              Izoh (qiyin joylar, mutashobih oyatlar)
              <textarea rows={3} className="field mt-1.5 text-ink" value={s.note} onChange={(e) => store.sessionPatch({ note: e.target.value })} />
            </label>
          </section>
          <button
            type="button"
            className="btn btn-pri btn-big"
            onClick={() => {
              const min = store.sessionSave();
              go('bosh');
              showToast(`Saqlandi: ${t.minutes(min)}. Alloh qabul qilsin!`);
            }}
          >
            <Icon name="save" /> Saqlash
          </button>
          {s.history.length > 0 && (
            <button type="button" className="btn btn-ghost btn-big" onClick={store.sessionUndo}>
              <Icon name="undo" /> Oxirgi bahoni qaytarish
            </button>
          )}
        </div>
      </>
    );
  }

  const phase = PHASES[s.phase]!;
  const queue = s.queues[phase.key];
  const page = queue[s.idx];
  const rec = page !== undefined ? data.pages[page] : undefined;
  const phaseTitle = t.phases[s.phase] ?? '';
  const repeat = page !== undefined && isRepeat(s);
  const section = phase.key === 'prep' ? null : phase.key;

  return (
    <div className="view mx-auto max-w-[620px] pb-6">
      <header className="flex items-center justify-between gap-3 pt-[calc(14px+env(safe-area-inset-top))] pb-2.5 lg:pt-4">
        <button
          type="button"
          className="icon-btn"
          aria-label="Mashqni toʻxtatish"
          onClick={() => {
            const snapshot = useStore.getState().session;
            store.sessionAbort();
            showToast('Mashq toʻxtatildi. Baholar saqlangan.', () => useStore.setState({ session: snapshot }));
          }}
        >
          <Icon name="x" />
        </button>
        <div className="text-center">
          <b>{phaseTitle}</b>
          <br />
          <span className="text-sm text-mute">{s.custom ? 'Maxsus mashq' : `${s.phase + 1} / 4 bosqich`}</span>
        </div>
        <button type="button" className="icon-btn" aria-label={s.running ? 'Pauza' : 'Davom etish'} onClick={store.sessionToggle}>
          <Icon name={s.running ? 'pause' : 'play'} />
        </button>
      </header>

      {!s.custom && (
        <>
          <div className="grid grid-cols-[5fr_25fr_15fr_15fr] gap-1">
            {PHASES.map((p, i) => {
              const start = ENDS[i - 1] ?? 0;
              return (
                <i key={p.key} className="block h-1.5 overflow-hidden rounded-full bg-empty">
                  <b className="block h-full bg-teal" style={{ width: `${Math.min(100, Math.max(0, ((minutes - start) / p.minutes) * 100))}%` }} />
                </i>
              );
            })}
          </div>
          <div className="mt-1 grid grid-cols-[5fr_25fr_15fr_15fr] gap-1 text-xs text-mute">
            {t.phases.map((name, i) => (
              <span key={name} className={`truncate ${i === s.phase ? 'font-bold text-ink' : ''}`}>
                {name}
              </span>
            ))}
          </div>
        </>
      )}
      <div className="my-3.5 flex items-baseline justify-between">
        <b className="text-[40px] leading-none font-extrabold tabular-nums">{mmss(ms)}</b>
        <span className="text-sm text-mute">
          {!s.running ? 'Pauza' : s.custom ? '' : timePhase === -1 ? '60 daqiqa tugadi' : `${t.phases[timePhase]}: ${mmss((ENDS[timePhase] ?? 0) * 60000 - ms)} qoldi`}
        </span>
      </div>

      {page === undefined ? (
        <>
          <section className="card rounded-3xl px-4 py-7 text-center">
            <div className="text-[13px] font-bold text-gold">{phaseTitle}</div>
            <p className="my-3.5 text-lg font-bold">Bu bosqichda sahifa yoʻq</p>
          </section>
          <button type="button" className="btn btn-pri btn-big mt-3.5" onClick={store.sessionNextPhase}>
            Keyingi bosqich <Icon name="next" />
          </button>
        </>
      ) : (
        <>
          <section className="card rounded-3xl px-4 py-7 text-center">
            <div className="text-[13px] font-bold text-gold">
              {phaseTitle} · {s.idx + 1} / {queue.length}
            </div>
            <div className="my-2 text-[72px] leading-none font-extrabold tabular-nums">{page}</div>
            <div className="text-lg font-bold">{suraLabel(page)}</div>
            <div className="text-sm text-mute">{t.juz(juzOf(page))}</div>
            {rec && phase.key !== 'prep' && (
              <span className="mt-2.5 inline-block text-[13px] font-bold text-mute">
                {t.states[pageState(data, page, today)]} · oxirgi takror {t.ago(rec.r ? daysBetween(rec.r, today) : null)}
              </span>
            )}
            {rec && isLeech(rec) && <LeechTip />}
            {rec?.t && <p className="m-0 mt-3 rounded-xl bg-soft p-2.5 text-left text-sm">{rec.t}</p>}
            {rec && phase.key !== 'prep' && (
              <div className="mt-2 -mb-3 flex justify-center">
                <FlagPicker value={rec.f} onChange={(f) => store.setFlag(page, f)} />
              </div>
            )}
          </section>
          {/* New pages are read and memorized from the text; revision pages start covered, to recite from memory. */}
          <PageView key={`${phase.key}-${page}`} page={page} hidden={phase.key === 'sabqi' || phase.key === 'manzil'} />
          {section === null ? (
            <>
              <ul className="my-3.5 list-none space-y-2 p-0">
                {['Sahifani mushafdan ochib, tartil bilan oʻqing.', 'Tarjimasini oʻqing, maʼnosini tushuning.', 'Oʻxshash oyatlarni belgilab qoʻying.'].map((x) => (
                  <li key={x} className="flex gap-2.5">
                    <Icon name="check" className="mt-0.5 text-teal" />
                    <span>{x}</span>
                  </li>
                ))}
              </ul>
              <button type="button" className="btn btn-pri btn-big" onClick={() => store.sessionGrade(0)}>
                Oʻqib chiqdim <Icon name="next" />
              </button>
            </>
          ) : (
            <>
              {phase.key === 'sabaq' && <p className="m-0 mt-3 text-center text-sm text-mute">Yodlab boʻlgach, oʻzingizni tekshiring va baholang.</p>}
              {repeat ? (
                <>
                  <p className="m-0 mt-3.5 text-center text-sm text-mute">Bu sahifa boya qiyin boʻldi. Yana bir bor oʻqing; baho oʻzgarmaydi, ertaga yana keladi.</p>
                  <button type="button" className="btn btn-pri btn-big mt-2.5" onClick={() => store.sessionGrade(0)}>
                    Takrorladim <Icon name="next" />
                  </button>
                </>
              ) : (
                <>
                  <GradeButtons onGrade={store.sessionGrade} hint={(q) => t.inDays(daysAfterGrade(data, section, page, q, today))} labels={section === 'sabaq' ? t.lessonGrades : t.grades} />
                  <button type="button" className="btn btn-ghost btn-big" onClick={section === 'sabaq' ? store.sessionSkip : store.sessionPutOff}>
                    {section === 'sabaq' ? 'Ertaga davom etaman' : 'Ertaga qoldirish'}
                  </button>
                </>
              )}
            </>
          )}
          <div className="mt-1 flex justify-between">
            <button type="button" className="btn btn-ghost" disabled={!s.history.length} onClick={store.sessionUndo}>
              <Icon name="undo" /> Orqaga
            </button>
            <button type="button" className="btn btn-ghost" onClick={store.sessionNextPhase}>
              {s.custom ? 'Yakunlash' : 'Bosqichni yakunlash'} <Icon name="next" />
            </button>
          </div>
        </>
      )}
    </div>
  );
}
