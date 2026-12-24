import { create } from 'zustand';
import type { Loc } from './lib/lugat';
import { todayKey } from './lib/dates';
import { STORAGE_KEY, loadData, parseBackup } from './lib/migrate';
import {
  applyGrade,
  buildPlan,
  currentJuz,
  isFresh,
  patchPage,
  restoreGrade,
  setJuzCount,
  setMemorized,
  updateDay,
  oldPage,
  type Data,
  type Flag,
  type Grade,
  type NumericSetting,
  type PageRec,
  type Section,
  type Settings,
  type WordRec,
} from './lib/model';
import { JUZ_NUMBERS, juzPages } from './lib/quran';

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
  /** The hard page was put at the end of the phase for a second look. */
  requeued?: boolean;
  /** The page was put off to tomorrow instead of graded. */
  putOff?: boolean;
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
  /** Practice on hand-picked pages: no lesson, no 60-minute schedule. */
  custom?: boolean;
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

const FIRST_SETUP: OnboardingChoice = { name: '', juzDone: [], daily: 1, manzil: 5, rest: -1, startJuz: 30, dir: -1 };

/** What setup starts from: the first-run plan for a new notebook, else what the notebook holds now. */
export function setupChoice(d: Data): OnboardingChoice {
  if (!d.onboarded) return FIRST_SETUP;
  const juzDone = JUZ_NUMBERS.filter((j) => juzPages(j).every((p) => d.pages[p]));
  const free = JUZ_NUMBERS.filter((j) => !juzDone.includes(j));
  const cur = currentJuz(d);
  // The lesson juz is picked among the free ones: a finished juz gives way to the nearest of them.
  const startJuz = free.includes(cur) ? cur : ([...free].sort((a, b) => Math.abs(a - cur) - Math.abs(b - cur))[0] ?? cur);
  return { name: d.set.name, juzDone, daily: d.set.daily, manzil: d.set.manzil, rest: d.set.rest, startJuz, dir: d.set.dir };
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
  setFlag: (page: number, flag: Flag) => void;
  setPaused: (page: number, paused: boolean) => void;
  putOff: (page: number) => void;
  // words
  /** Null takes the word out of the cards. */
  setWord: (key: string, rec: WordRec | null) => void;
  // session
  startSession: () => void;
  startCustom: (pages: number[]) => void;
  sessionGrade: (q: Grade) => void;
  sessionSkip: () => void;
  sessionPutOff: () => void;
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

/** A page met again later in the same phase: the second look after a hard grade. */
export const isRepeat = (s: Session): boolean => {
  const queue = s.queues[PHASES[s.phase]!.key];
  return queue.indexOf(queue[s.idx]!) < s.idx;
};

function nextPhase(s: Session): Session {
  const nextEmpty = !!s.custom && s.queues[PHASES[s.phase + 1]?.key ?? 'manzil'].length === 0;
  if (s.phase >= PHASES.length - 1 || nextEmpty) return { ...s, acc: elapsed(s), running: false, done: true };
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
        // Setup only adds. It can be gone through again, and a page already in the notebook keeps its note and
        // history whether or not its juz is ticked this time; pages are taken out in the Mushaf tab.
        const pages = { ...d.pages };
        for (const j of c.juzDone) for (const p of juzPages(j)) pages[p] ??= oldPage();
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
      update((d) => patchPage(d, page, { t: note.slice(0, 2000) })),
    setFlag: (page, f) => update((d) => patchPage(d, page, { f })),
    setPaused: (page, s) => update((d) => patchPage(d, page, { s })),
    putOff: (page) => update((d) => patchPage(d, page, { b: todayKey() })),

    setWord: (key, rec) =>
      update((d) => {
        const words = { ...d.words };
        if (rec) words[key] = rec;
        else delete words[key];
        return { ...d, words };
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
    startCustom: (pages) => {
      const { data } = get();
      const today = todayKey();
      const fresh = (p: number) => isFresh(data.pages[p]!, today, data.set.sabqi);
      const sabqi = pages.filter(fresh);
      set({
        session: {
          phase: sabqi.length ? 2 : 3,
          idx: 0,
          queues: { prep: [], sabaq: [], sabqi, manzil: pages.filter((p) => !fresh(p)) },
          startedAt: Date.now(),
          acc: 0,
          running: true,
          done: false,
          history: [],
          ustoz: false,
          note: '',
          custom: true,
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
      // The second look is for the reader, not the schedule: the first, honest grade stands.
      if (isRepeat(s)) {
        set({ session: advance({ ...s, history: [...s.history, { ...step, section: null }] }) });
        return;
      }
      let { queues } = s;
      if (section) {
        step.prevMark = data.log[todayKey()]?.[section][page] ?? null;
        commit(applyGrade(data, section, page, q, todayKey()));
        if (q === 2 && section !== 'sabaq') {
          step.requeued = true;
          queues = { ...queues, [section]: [...queues[section], page] };
        }
      }
      set({ session: advance({ ...s, queues, history: [...s.history, step] }) });
    },
    sessionSkip: () => {
      const s = get().session;
      if (s) set({ session: advance(s) });
    },
    sessionPutOff: () => {
      const s = get().session;
      const page = s?.queues[PHASES[s.phase]!.key][s.idx];
      if (!s || page === undefined) return;
      const prevRec = get().data.pages[page] ?? null;
      commit(patchPage(get().data, page, { b: todayKey() }));
      const step: UndoStep = { phase: s.phase, idx: s.idx, section: null, page, prevRec, prevMark: null, putOff: true };
      set({ session: advance({ ...s, history: [...s.history, step] }) });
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
      if (step.putOff) commit(patchPage(get().data, step.page, { b: step.prevRec?.b ?? null }));
      const key = PHASES[step.phase]!.key;
      const queues = step.requeued ? { ...s.queues, [key]: s.queues[key].slice(0, -1) } : s.queues;
      const reopened = s.done ? { ...s, done: false, running: true, startedAt: Date.now() } : s;
      set({ session: { ...reopened, queues, phase: step.phase, idx: step.idx, history: s.history.slice(0, -1) } });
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
      const backup = parseBackup(raw);
      if (!backup) return 'invalid';
      commit(backup);
      return 'ok';
    },
  };
});

// Persist on every change. A failed write (private mode, full disk) is shown to the user, not swallowed.
useStore.subscribe((state, prev) => {
  const dataChanged = state.data !== prev.data;
  const sessionChanged = state.session !== prev.session;
  // canSave changing writes nothing, so it proves nothing: the warning stays until a real write goes through.
  if (!dataChanged && !sessionChanged) return;
  const retry = !state.canSave; // the last write failed: this one carries everything
  try {
    const st = storage();
    if (!st) throw new Error('no storage');
    if (dataChanged || retry) st.setItem(STORAGE_KEY, JSON.stringify(state.data));
    if (sessionChanged || retry) {
      if (state.session) st.setItem(SESSION_KEY, JSON.stringify(state.session));
      else st.removeItem(SESSION_KEY);
    }
    if (retry) useStore.setState({ canSave: true });
  } catch {
    if (!retry) useStore.setState({ canSave: false });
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
export type Sheet = { kind: 'page'; page: number; mark?: Loc } | { kind: 'juz'; juz: number } | { kind: 'custom' } | null;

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
