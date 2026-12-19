import { useEffect, type ReactNode } from 'react';
import type { Flag, Grade, PageState } from '../lib/model';
import { t } from '../lib/text';
import { useUi } from '../store';
import { Icon } from './Icon';

export function Header({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  return (
    <header className="flex items-center justify-between gap-3 pt-[calc(14px+env(safe-area-inset-top))] pb-2.5 lg:pt-4">
      <div>
        <h1 className="m-0 text-2xl leading-tight font-extrabold text-balance lg:text-[32px]">{title}</h1>
        {sub && <p className="m-0 mt-0.5 text-sm text-mute">{sub}</p>}
      </div>
      {right}
    </header>
  );
}

export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-empty p-1">
      {options.map(([v, text]) => (
        <button
          key={String(v)}
          type="button"
          aria-pressed={value === v}
          onClick={() => onChange(v)}
          className="min-h-10 rounded-[9px] px-2 font-bold text-mute aria-pressed:bg-card aria-pressed:text-ink aria-pressed:shadow-card"
        >
          {text}
        </button>
      ))}
    </div>
  );
}

export function Stepper({ value, onStep, label }: { value: number; onStep: (d: number) => void; label: string }) {
  const btn = 'size-10 rounded-xl border-[1.5px] border-line bg-card text-xl font-bold';
  return (
    <div className="flex items-center gap-1.5">
      <button type="button" className={btn} onClick={() => onStep(-1)} aria-label={`${label}: kamaytirish`}>
        −
      </button>
      <b className="min-w-[2.2em] text-center tabular-nums" aria-live="polite">
        {value}
      </b>
      <button type="button" className={btn} onClick={() => onStep(1)} aria-label={`${label}: oshirish`}>
        +
      </button>
    </div>
  );
}

const GRADE_STYLE: Record<Grade, string> = { 0: 'bg-teal text-white', 1: 'bg-fade text-[#211a06]', 2: 'bg-rust text-white' };

/** `hint` is the line under each label: when the page comes back after that grade. */
export function GradeButtons({
  onGrade,
  hint,
  labels = t.grades,
  current,
}: {
  onGrade: (q: Grade) => void;
  hint: (q: Grade) => string;
  labels?: Record<Grade, string>;
  current?: Grade | null;
}) {
  return (
    <div className="mt-3.5 grid grid-cols-3 gap-2.5">
      {([0, 1, 2] as const).map((q) => (
        <button
          key={q}
          type="button"
          onClick={() => onGrade(q)}
          aria-pressed={current === q}
          className={`flex min-h-[76px] flex-col items-center justify-center gap-1 rounded-[18px] px-1 text-[15px] font-extrabold aria-pressed:ring-4 aria-pressed:ring-ink/30 ${GRADE_STYLE[q]}`}
        >
          {q === 0 ? <Icon name="check" /> : <span aria-hidden="true">{q === 1 ? '≈' : '!'}</span>}
          {labels[q]}
          <small className="text-xs font-semibold opacity-85">{hint(q)}</small>
        </button>
      ))}
    </div>
  );
}

export const STATE_BG: Record<PageState, string> = {
  none: 'bg-empty',
  fresh: 'bg-fresh',
  strong: 'bg-teal',
  fading: 'bg-fade',
  weak: 'bg-rust',
  paused: 'bg-mute/45',
};

export const FLAG_BG: Record<Flag, string> = { 0: '', 1: 'bg-[#d6402b]', 2: 'bg-[#ec8b1c]', 3: 'bg-[#2e9d58]', 4: 'bg-[#3579d8]' };
export const FLAGS = [1, 2, 3, 4] as const;

/** Four colour marks; tapping the chosen one again clears it. */
export function FlagPicker({ value, onChange }: { value: Flag; onChange: (f: Flag) => void }) {
  return (
    <div role="group" aria-label="Rangli belgi" className="flex gap-1">
      {FLAGS.map((f) => (
        <button key={f} type="button" aria-label={t.flags[f]} aria-pressed={value === f} onClick={() => onChange(value === f ? 0 : f)} className="group grid size-11 place-items-center rounded-full">
          <i className={`size-6 rounded-full ${FLAG_BG[f]} opacity-45 group-aria-pressed:opacity-100 group-aria-pressed:outline-2 group-aria-pressed:outline-offset-2 group-aria-pressed:outline-ink`} />
        </button>
      ))}
    </div>
  );
}

export function Toast() {
  const { toast, hideToast } = useUi();
  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(hideToast, toast.undo ? 5000 : 2600);
    return () => window.clearTimeout(id);
  }, [toast, hideToast]);
  if (!toast) return null;
  return (
    <div
      role="status"
      className="fixed bottom-[calc(92px+env(safe-area-inset-bottom))] left-1/2 z-40 flex max-w-[calc(100vw-32px)] -translate-x-1/2 items-center gap-3 rounded-2xl bg-ink py-2 pr-2 pl-4 font-semibold text-bg shadow-[0_8px_28px_#0005] lg:bottom-6"
    >
      <span className="py-1.5">{toast.text}</span>
      {toast.undo && (
        <button
          type="button"
          className="min-h-10 px-2.5 font-extrabold text-gold"
          onClick={() => {
            toast.undo?.();
            hideToast();
          }}
        >
          Bekor qilish
        </button>
      )}
    </div>
  );
}

export function SheetTitle({ title, sub }: { title: string; sub: string }) {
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

/** Shown on a page that keeps slipping. */
export function LeechTip() {
  return (
    <p className="m-0 mt-3 flex gap-2.5 rounded-xl bg-soft p-2.5 text-left text-sm">
      <Icon name="alert" size={20} className="text-rust" />
      <span>
        <b>Qiynayotgan sahifa.</b> Uni 3–5 qatorli boʻlaklarga boʻlib qayta yodlang, adashtirgan oyatni izohga yozing.
      </span>
    </p>
  );
}
