import { create } from 'zustand';
import type { Loc } from './lib/lugat';
import { todayKey } from './lib/dates';
import { STORAGE_KEY, loadData, looksLikeBackup, sanitize } from './lib/migrate';
import {
  applyGrade,
  buildPlan,
  restoreGrade,
  setJuzCount,
  setMemorized,
  updateDay,
  oldPage,
  type Data,
  type Grade,
  type NumericSetting,
  type PageRec,
  type Section,
  type Settings,
} from './lib/model';
import { juzPages } from './lib/quran';

export const PHASES = [
  { key: 'prep', minutes: 5 },
  { key: 'sabaq', minutes: 25 },
  { key: 'sabqi', minutes: 15 },
  { key: 'manzil', minutes: 15 },
] as const;
export type PhaseKey = (typeof PHASES)[number]['key'];

interface UndoStep {
  phase: number;
  idx: number;
  section: Section | null; // null: the preparation step, nothing was graded
  page: number;
  prevRec: PageRec | null;
  prevMark: Grade | null;
}

export interface Session {
  phase: number;
  idx: number;
  queues: Record<PhaseKey, number[]>;
  startedAt: number; // when the clock last started running
  acc: number; // ms counted before that
  running: boolean;
  done: boolean;
  history: UndoStep[];
  ustoz: boolean;
  note: string;
}

export interface OnboardingChoice {
  name: string;
  juzDone: number[];
  daily: number;
  manzil: number;
  rest: number;
  startJuz: number;
  dir: 1 | -1;
}

interface State {
  data: Data;
  session: Session | null;
  canSave: boolean;
  // settings and setup
  completeOnboarding: (c: OnboardingChoice) => void;
  setSetting: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
  stepSetting: (key: NumericSetting, delta: number, lo: number, hi: number) => void;
  // pages
  grade: (section: Section, page: number, q: Grade) => void;
  setPageMemorized: (page: number, memorized: boolean) => void;
  setJuz: (juz: number, mode: 'all' | 'clear' | number) => void;
  setNote: (page: number, note: string) => void;
  // session
  startSession: () => void;
  sessionGrade: (q: Grade) => void;
  sessionSkip: () => void;
  sessionNextPhase: () => void;
  sessionUndo: () => void;
  sessionToggle: () => void;
  sessionPatch: (p: Partial<Pick<Session, 'ustoz' | 'note'>>) => void;
  sessionSave: () => number;
  sessionAbort: () => void;
  // backup
  exportJson: () => string;
  importJson: (raw: string) => 'ok' | 'invalid';
}

const SESSION_KEY = 'hifz.session';

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function loadSession(): Session | null {
  try {
    const raw = storage()?.getItem(SESSION_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as Session;
    // A session left open overnight belongs to another day: drop it.
    return typeof s.startedAt === 'number' && new Date(s.startedAt).toDateString() === new Date().toDateString() ? s : null;
  } catch {
    return null;
  }
}

export const elapsed = (s: Session): number => s.acc + (s.running ? Date.now() - s.startedAt : 0);

const sectionOf = (phase: number): Section | null => (phase === 0 ? null : (PHASES[phase]?.key as Section));

function advance(s: Session): Session {
  const queue = s.queues[PHASES[s.phase]!.key];
  if (s.idx + 1 < queue.length) return { ...s, idx: s.idx + 1 };
  return nextPhase(s);
}

function nextPhase(s: Session): Session {
  if (s.phase >= PHASES.length - 1) return { ...s, acc: elapsed(s), running: false, done: true };
  return { ...s, phase: s.phase + 1, idx: 0 };
}

export const useStore = create<State>((set, get) => {
  const commit = (data: Data) => set({ data });
  const update = (fn: (d: Data) => Data) => commit(fn(get().data));

  return {
    data: loadData(storage()),
    session: loadSession(),
    canSave: true,

    completeOnboarding: (c) =>
      update((d) => {
        const pages: Data['pages'] = {};
        for (const j of c.juzDone) for (const p of juzPages(j)) pages[p] = d.pages[p] ?? oldPage();
        // pages learned in the notebook stay even if their juz was not ticked
        for (const [k, r] of Object.entries(d.pages)) if (r.l) pages[Number(k)] = r;
        return {
          ...d,
          pages,
          onboarded: true,
          set: { ...d.set, name: c.name.trim().slice(0, 40), daily: c.daily, manzil: c.manzil, rest: c.rest, juz: c.startJuz, dir: c.dir },
        };
      }),
    setSetting: (key, value) => update((d) => ({ ...d, set: { ...d.set, [key]: value } })),
    stepSetting: (key, delta, lo, hi) =>
      update((d) => ({ ...d, set: { ...d.set, [key]: Math.min(hi, Math.max(lo, d.set[key] + delta)) } })),

    grade: (section, page, q) => update((d) => applyGrade(d, section, page, q, todayKey())),
    setPageMemorized: (page, memorized) => update((d) => setMemorized(d, [page], memorized)),
    setJuz: (juz, mode) =>
      update((d) =>
        mode === 'all' ? setMemorized(d, juzPages(juz), true) : mode === 'clear' ? setMemorized(d, juzPages(juz), false) : setJuzCount(d, juz, mode),
      ),
    setNote: (page, note) =>
      update((d) => {
        const r = d.pages[page];
        return r ? { ...d, pages: { ...d.pages, [page]: { ...r, t: note.slice(0, 2000) } } } : d;
      }),

    startSession: () => {
      const plan = buildPlan(get().data, todayKey());
      set({
        session: {
          phase: 0,
          idx: 0,
          queues: { prep: plan.sabaq, sabaq: plan.sabaq, sabqi: plan.sabqi, manzil: plan.manzil },
          startedAt: Date.now(),
          acc: 0,
          running: true,
          done: false,
          history: [],
          ustoz: false,
          note: '',
        },
      });
    },
    sessionGrade: (q) => {
      const s = get().session;
      if (!s) return;
      const section = sectionOf(s.phase);
      const page = s.queues[PHASES[s.phase]!.key][s.idx];
      if (page === undefined) return;
      const { data } = get();
      const step: UndoStep = { phase: s.phase, idx: s.idx, section, page, prevRec: data.pages[page] ?? null, prevMark: null };
      if (section) {
        step.prevMark = data.log[todayKey()]?.[section][page] ?? null;
        commit(applyGrade(data, section, page, q, todayKey()));
      }
      set({ session: advance({ ...s, history: [...s.history, step] }) });
    },
    sessionSkip: () => {
      const s = get().session;
      if (s) set({ session: advance(s) });
    },
    sessionNextPhase: () => {
      const s = get().session;
      if (s) set({ session: nextPhase(s) });
    },
    sessionUndo: () => {
      const s = get().session;
      const step = s?.history.at(-1);
      if (!s || !step) return;
      if (step.section) commit(restoreGrade(get().data, step.section, step.page, step.prevRec, step.prevMark, todayKey()));
      const reopened = s.done ? { ...s, done: false, running: true, startedAt: Date.now() } : s;
      set({ session: { ...reopened, phase: step.phase, idx: step.idx, history: s.history.slice(0, -1) } });
    },
    sessionToggle: () => {
      const s = get().session;
      if (!s) return;
      set({ session: s.running ? { ...s, acc: elapsed(s), running: false } : { ...s, startedAt: Date.now(), running: true } });
    },
    sessionPatch: (p) => {
      const s = get().session;
      if (s) set({ session: { ...s, ...p } });
    },
    sessionSave: () => {
      const s = get().session;
      if (!s) return 0;
      const today = todayKey();
      const minutes = Math.round(elapsed(s) / 60000);
      update((d) => {
        const day = d.log[today];
        return updateDay(d, today, {
          min: (day?.min ?? 0) + minutes,
          ustoz: (day?.ustoz ?? false) || s.ustoz,
          note: [day?.note, s.note.trim()].filter(Boolean).join('\n'),
        });
      });
      set({ session: null });
      return minutes;
    },
    sessionAbort: () => set({ session: null }),

    exportJson: () => {
      const today = todayKey();
      update((d) => ({ ...d, lastBackup: today }));
      return JSON.stringify(get().data);
    },
    importJson: (raw) => {
      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        return 'invalid';
      }
      if (!looksLikeBackup(parsed)) return 'invalid';
      commit({ ...sanitize(parsed), onboarded: true });
      return 'ok';
    },
  };
});

// Persist on every change. A failed write (private mode, full disk) is shown to the user, not swallowed.
useStore.subscribe((state, prev) => {
  const st = storage();
  if (!st) {
    if (state.canSave) useStore.setState({ canSave: false });
    return;
  }
  try {
    if (state.data !== prev.data) st.setItem(STORAGE_KEY, JSON.stringify(state.data));
    if (state.session !== prev.session) {
      if (state.session) st.setItem(SESSION_KEY, JSON.stringify(state.session));
      else st.removeItem(SESSION_KEY);
    }
    if (!state.canSave) useStore.setState({ canSave: true });
  } catch {
    if (state.canSave) useStore.setState({ canSave: false });
  }
});

// Data migrated from v1 lives only in memory until the first change: write it once so v2 exists on disk.
try {
  const st = storage();
  const { data } = useStore.getState();
  if (st && data.onboarded && !st.getItem(STORAGE_KEY)) st.setItem(STORAGE_KEY, JSON.stringify(data));
} catch {
  useStore.setState({ canSave: false });
}

// ---------- UI-only state ----------
/** `mark` opens the page as readable text with that word picked: the dictionary uses it to show a word in its place. */
export type Sheet = { kind: 'page'; page: number; mark?: Loc } | { kind: 'juz'; juz: number } | null;

interface UiState {
  sheet: Sheet;
  toast: { id: number; text: string; undo?: () => void } | null;
  openSheet: (s: Sheet) => void;
  showToast: (text: string, undo?: () => void) => void;
  hideToast: () => void;
}

export const useUi = create<UiState>((set) => ({
  sheet: null,
  toast: null,
  openSheet: (sheet) => set({ sheet }),
  showToast: (text, undo) => set({ toast: { id: Date.now(), text, undo } }),
  hideToast: () => set({ toast: null }),
}));
