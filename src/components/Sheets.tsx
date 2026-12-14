import { useEffect, useState } from 'react';
import { useToday } from '../hooks';
import { daysBetween, parseDay } from '../lib/dates';
import { SECTIONS, buildPlan, interval, memorizedIn, pageState, type Grade, type Section } from '../lib/model';
import { juzOf, juzPages, suraLabel } from '../lib/quran';
import { t } from '../lib/text';
import { useStore, useUi } from '../store';
import { Icon } from './Icon';
import type { Loc } from '../lib/lugat';
import { PageView } from './PageView';
import { GradeButtons, STATE_BG, Segmented } from './ui';

/** Bottom sheet on phones, centred dialog on wide screens. */
export function SheetHost() {
  const { sheet, openSheet } = useUi();
  useEffect(() => {
    if (!sheet) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && openSheet(null);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [sheet, openSheet]);
  if (!sheet) return null;
  return (
    <div className="fixed inset-0 z-30">
      <div className="absolute inset-0 bg-black/55" onClick={() => openSheet(null)} />
      <div
        role="dialog"
        aria-modal="true"
        className="sheet-in absolute inset-x-0 bottom-0 mx-auto max-h-[90dvh] max-w-[620px] overflow-auto rounded-t-3xl bg-bg px-5 pt-2.5 pb-[calc(24px+env(safe-area-inset-bottom))] lg:top-1/2 lg:bottom-auto lg:-translate-y-1/2 lg:rounded-3xl"
      >
        <div className="mx-auto mb-3 h-[5px] w-10 rounded-full bg-line lg:hidden" />
        {sheet.kind === 'page' ? <PageSheet key={`${sheet.page}-${sheet.mark?.ayah}-${sheet.mark?.word}`} page={sheet.page} mark={sheet.mark} /> : <JuzSheet key={sheet.juz} juz={sheet.juz} />}
      </div>
    </div>
  );
}

function SheetTitle({ title, sub }: { title: string; sub: string }) {
  const close = useUi((s) => s.openSheet);
  return (
    <div className="flex items-start justify-between gap-3">
      <div>
        <h2 className="m-0 text-2xl font-extrabold">{title}</h2>
        <p className="m-0 mt-0.5 text-mute">{sub}</p>
      </div>
      <button type="button" className="icon-btn" onClick={() => close(null)} aria-label="Yopish">
        <Icon name="x" />
      </button>
    </div>
  );
}

function PageSheet({ page, mark }: { page: number; mark?: Loc }) {
  const today = useToday();
  const data = useStore((s) => s.data);
  const { grade, setNote, setPageMemorized } = useStore();
  const { openSheet, showToast } = useUi();
  const rec = data.pages[page];
  const state = pageState(data, page, today);
  const day = data.log[today];
  const todaySection = SECTIONS.find((s) => day?.[s][page] !== undefined);
  const todayGrade = todaySection ? (day?.[todaySection][page] ?? null) : null;
  const [note, setLocalNote] = useState(rec?.t ?? '');

  const onGrade = (q: Grade) => {
    const section: Section = todaySection ?? (buildPlan(data, today).sabqi.includes(page) ? 'sabqi' : 'manzil');
    const snapshot = useStore.getState().data;
    grade(section, page, q);
    showToast(`${t.page(page)}: ${t.grades[q].toLowerCase()}`, () => useStore.setState({ data: snapshot }));
  };
  const toggleMemorized = () => {
    const snapshot = useStore.getState().data;
    setPageMemorized(page, !rec);
    showToast(rec ? `${t.page(page)} yodlanmagan deb belgilandi` : `${t.page(page)} yodlangan deb belgilandi`, () =>
      useStore.setState({ data: snapshot }),
    );
  };

  return (
    <>
      <SheetTitle title={t.page(page)} sub={`${t.juz(juzOf(page))} · ${suraLabel(page)}`} />
      <p className="mt-3.5 mb-1">
        <span className="pill text-ink">
          <i className={`inline-block size-2.5 rounded-[3px] ${STATE_BG[state]}`} />
          {t.states[state]}
        </span>
      </p>
      {rec && (
        <p className="my-1.5 text-sm text-mute">
          Yodlangan: {rec.l ? t.dateShort(parseDay(rec.l)) : 'oldindan'} · oxirgi takror: {t.ago(rec.r ? daysBetween(rec.r, today) : null)} ·
          keyingi: {interval(rec)} kunda
        </p>
      )}
      <div className="sec">Bugun takrorladim</div>
      <GradeButtons onGrade={onGrade} current={todayGrade} />
      {rec && (
        <label className="sec block">
          Izoh · mutashobih oyat
          <textarea
            rows={3}
            className="field mt-1.5 font-normal text-ink"
            placeholder="Masalan: 36:45 bilan adashtirmaslik"
            value={note}
            onChange={(e) => setLocalNote(e.target.value)}
            onBlur={() => note !== rec.t && setNote(page, note)}
          />
        </label>
      )}
      <div className="mt-3.5 flex flex-wrap gap-2.5">
        <button type="button" className={`btn ${rec ? '' : 'btn-pri'}`} onClick={toggleMemorized}>
          {rec ? 'Yodlanmagan deb belgilash' : 'Oldin yodlangan'}
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => openSheet({ kind: 'juz', juz: juzOf(page) })}>
          {t.juz(juzOf(page))} sozlamalari
        </button>
      </div>
      <div className="sec">Sahifa</div>
      <PageView page={page} hidden={!mark} mark={mark} />
    </>
  );
}

function JuzSheet({ juz }: { juz: number }) {
  const data = useStore((s) => s.data);
  const { setSetting, setJuz } = useStore();
  const { openSheet, showToast } = useUi();
  const pages = juzPages(juz);
  const first = pages[0] ?? 1;
  const last = pages.at(-1) ?? first;
  const done = memorizedIn(data, juz);
  const [count, setCount] = useState(done);
  const isCurrent = data.set.juz === juz;

  const withUndo = (fn: () => void, msg: string) => {
    const snapshot = useStore.getState().data;
    fn();
    showToast(msg, () => useStore.setState({ data: snapshot }));
  };

  return (
    <>
      <SheetTitle title={t.juz(juz)} sub={`Mushaf ${first}–${last} · ${suraLabel(first)}`} />
      <div className="mt-3.5 grid grid-cols-2 gap-2.5 text-center">
        <div className="rounded-2xl bg-soft px-1.5 py-3">
          <b className="block text-[26px] font-extrabold">{done}</b>
          <span className="text-[13px] text-mute">yodlangan</span>
        </div>
        <div className="rounded-2xl bg-soft px-1.5 py-3">
          <b className="block text-[26px] font-extrabold">{pages.length - done}</b>
          <span className="text-[13px] text-mute">qolgan</span>
        </div>
      </div>
      <div className="sec">Sabaq</div>
      <button
        type="button"
        className={`btn btn-big ${isCurrent ? '' : 'btn-pri'}`}
        onClick={() => {
          setSetting('juz', juz);
          openSheet(null);
          showToast(`Sabaq endi ${t.juz(juz)}dan`);
        }}
      >
        {isCurrent ? <><Icon name="check" /> Sabaq shu poradan</> : 'Sabaqni shu poradan olish'}
      </button>
      <div className="sec">Yodlash yoʻnalishi (barcha poralar uchun)</div>
      <Segmented
        label="Yodlash yoʻnalishi"
        value={data.set.dir}
        onChange={(v) => setSetting('dir', v)}
        options={[
          [1, `Boshidan (${first}→)`],
          [-1, `Oxiridan (←${last})`],
        ]}
      />
      <div className="sec">Boshlangʻich holat: {data.set.dir > 0 ? 'boshidan' : 'oxiridan'} nechta sahifa yodlangan?</div>
      <div className="flex flex-wrap items-center gap-2.5">
        <input
          type="number"
          inputMode="numeric"
          min={0}
          max={pages.length}
          value={count}
          onChange={(e) => setCount(Math.min(pages.length, Math.max(0, Math.round(Number(e.target.value) || 0))))}
          className="field w-28"
          aria-label="Yodlangan sahifalar soni"
        />
        <button type="button" className="btn" onClick={() => withUndo(() => setJuz(juz, count), `${t.juz(juz)}: ${t.pages(count)}`)}>
          Saqlash
        </button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2.5">
        <button type="button" className="btn" onClick={() => withUndo(() => setJuz(juz, 'all'), `${t.juz(juz)} toʻliq yodlangan`)}>
          Hammasi yodlangan
        </button>
        <button type="button" className="btn" onClick={() => withUndo(() => setJuz(juz, 'clear'), `${t.juz(juz)} tozalandi`)}>
          Tozalash
        </button>
      </div>
    </>
  );
}
