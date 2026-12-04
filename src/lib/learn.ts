import { randomInt } from './random';
import type { Rng } from './types';

export interface LearnSettings {
  /** Ile poprawnych odpowiedzi potrzeba, żeby opanować pytanie. */
  initialRepetitions: number;
  /** Ile powtórzeń dochodzi po błędnej odpowiedzi. */
  wrongPenalty: number;
  /** Górny limit licznika pytania. */
  maxRepetitions: number;
  /** Po błędzie pytanie wraca po tylu innych pytaniach (0 = wyłączone). */
  quickReturnDistance: number;
  /** Radio/checkbox z dopiskiem dla pytań wielokrotnego wyboru. */
  showMultiHint: boolean;
  shuffleAnswers: boolean;
}

export const DEFAULT_LEARN_SETTINGS: LearnSettings = {
  initialRepetitions: 2,
  wrongPenalty: 1,
  maxRepetitions: 5,
  quickReturnDistance: 3,
  showMultiHint: true,
  shuffleAnswers: true,
};

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

/** Uzupełnia brakujące pola i pilnuje sensownych zakresów. */
export function normalizeLearnSettings(input: Partial<LearnSettings> | undefined): LearnSettings {
  const s = { ...DEFAULT_LEARN_SETTINGS, ...(input ?? {}) };
  const initialRepetitions = clampInt(s.initialRepetitions, 1, 20, DEFAULT_LEARN_SETTINGS.initialRepetitions);
  return {
    initialRepetitions,
    wrongPenalty: clampInt(s.wrongPenalty, 0, 20, DEFAULT_LEARN_SETTINGS.wrongPenalty),
    maxRepetitions: clampInt(s.maxRepetitions, initialRepetitions, 50, Math.max(initialRepetitions, 5)),
    quickReturnDistance: clampInt(s.quickReturnDistance, 0, 50, DEFAULT_LEARN_SETTINGS.quickReturnDistance),
    showMultiHint: typeof s.showMultiHint === 'boolean' ? s.showMultiHint : true,
    shuffleAnswers: typeof s.shuffleAnswers === 'boolean' ? s.shuffleAnswers : true,
  };
}

export interface QueueEntry {
  id: string;
  /** Numer kroku (liczba udzielonych odpowiedzi), od którego pytanie może wrócić. */
  dueStep: number;
}

export interface LearnState {
  settings: LearnSettings;
  /** Wszystkie pytania sesji, w kolejności z bazy. */
  questionIds: string[];
  /** Pozostała liczba powtórzeń – tylko dla pytań jeszcze nieopanowanych. */
  counters: Record<string, number>;
  mastered: string[];
  queue: QueueEntry[];
  /** Liczba udzielonych odpowiedzi w sesji. */
  step: number;
  currentId: string | null;
  lastId: string | null;
  answered: number;
  correct: number;
  wrong: number;
  /** Błędy popełnione w tej sesji. */
  mistakes: Record<string, number>;
}

export function createLearnState(questionIds: readonly string[], settings: LearnSettings, rng: Rng): LearnState {
  const ids = Array.from(new Set(questionIds));
  const counters: Record<string, number> = {};
  for (const id of ids) counters[id] = settings.initialRepetitions;
  const state: LearnState = {
    settings,
    questionIds: ids,
    counters,
    mastered: [],
    queue: [],
    step: 0,
    currentId: null,
    lastId: null,
    answered: 0,
    correct: 0,
    wrong: 0,
    mistakes: {},
  };
  return { ...state, currentId: pickNext(state, rng) };
}

/** Pytania jeszcze nieopanowane, w kolejności z bazy. */
export function activeIds(state: LearnState): string[] {
  return state.questionIds.filter((id) => state.counters[id] !== undefined);
}

export function isFinished(state: LearnState): boolean {
  return activeIds(state).length === 0;
}

export function progress(state: LearnState): { mastered: number; total: number } {
  return { mastered: state.mastered.length, total: state.questionIds.length };
}

export function accuracy(state: Pick<LearnState, 'answered' | 'correct'>): number {
  return state.answered === 0 ? 0 : Math.round((state.correct / state.answered) * 100);
}

/**
 * Wybór kolejnego pytania:
 * 1. pytanie z kolejki szybkiego powrotu, którego termin minął (najwcześniejszy termin),
 * 2. w przeciwnym razie losowe pytanie z puli, które nie czeka w kolejce,
 * 3. jeśli zostały tylko pytania czekające w kolejce – to z najwcześniejszym terminem.
 * Nigdy to samo pytanie dwa razy pod rząd, chyba że jest jedynym w puli.
 */
export function pickNext(state: LearnState, rng: Rng): string | null {
  const active = activeIds(state);
  if (active.length === 0) return null;
  if (active.length === 1) return active[0];

  const notLast = (id: string) => id !== state.lastId;
  const queued = state.queue
    .filter((e) => state.counters[e.id] !== undefined && notLast(e.id))
    .sort((a, b) => a.dueStep - b.dueStep);

  const due = queued.find((e) => e.dueStep <= state.step);
  if (due) return due.id;

  const queuedIds = new Set(state.queue.map((e) => e.id));
  const free = active.filter((id) => notLast(id) && !queuedIds.has(id));
  if (free.length > 0) return free[randomInt(free.length, rng)];

  if (queued.length > 0) return queued[0].id;
  return active.find(notLast) ?? active[0];
}

/** Zapisuje odpowiedź na bieżące pytanie i wybiera kolejne. Funkcja czysta. */
export function answerCurrent(state: LearnState, wasCorrect: boolean, rng: Rng): LearnState {
  const id = state.currentId;
  if (id === null || state.counters[id] === undefined) return state;

  const { settings } = state;
  const counters = { ...state.counters };
  const mastered = state.mastered.slice();
  const mistakes = { ...state.mistakes };
  const queue = state.queue.filter((e) => e.id !== id);
  const step = state.step + 1;

  if (wasCorrect) {
    const next = counters[id] - 1;
    if (next <= 0) {
      delete counters[id];
      mastered.push(id);
    } else {
      counters[id] = next;
    }
  } else {
    counters[id] = Math.max(1, Math.min(counters[id] + settings.wrongPenalty, settings.maxRepetitions));
    mistakes[id] = (mistakes[id] ?? 0) + 1;
    const activeCount = state.questionIds.filter((q) => counters[q] !== undefined).length;
    if (settings.quickReturnDistance > 0 && activeCount > 1) {
      const distance = Math.min(settings.quickReturnDistance, activeCount - 1);
      queue.push({ id, dueStep: step + distance });
    }
  }

  const nextState: LearnState = {
    ...state,
    counters,
    mastered,
    mistakes,
    queue,
    step,
    lastId: id,
    answered: state.answered + 1,
    correct: state.correct + (wasCorrect ? 1 : 0),
    wrong: state.wrong + (wasCorrect ? 0 : 1),
    currentId: null,
  };
  return { ...nextState, currentId: pickNext(nextState, rng) };
}

/**
 * Uzgadnia zapisaną sesję z aktualną zawartością bazy (po edycji pliku):
 * pytania, których już nie ma (albo się zmieniły), wypadają; nowe – dochodzą
 * z początkowym licznikiem (tylko gdy includeNew, czyli w zwykłej nauce).
 */
export function reconcileLearnState(
  state: LearnState,
  bankIds: readonly string[],
  includeNew: boolean,
  rng: Rng,
): LearnState {
  const valid = new Set(bankIds);
  const known = new Set(state.questionIds);
  const questionIds = state.questionIds.filter((id) => valid.has(id));
  const counters: Record<string, number> = {};
  for (const id of questionIds) {
    if (state.counters[id] !== undefined) counters[id] = state.counters[id];
  }
  if (includeNew) {
    for (const id of bankIds) {
      if (!known.has(id)) {
        questionIds.push(id);
        counters[id] = state.settings.initialRepetitions;
      }
    }
  }
  const order = new Map(bankIds.map((id, i) => [id, i]));
  questionIds.sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));

  const mistakes: Record<string, number> = {};
  for (const [id, n] of Object.entries(state.mistakes)) if (valid.has(id)) mistakes[id] = n;

  const next: LearnState = {
    ...state,
    questionIds,
    counters,
    mastered: state.mastered.filter((id) => valid.has(id)),
    queue: state.queue.filter((e) => counters[e.id] !== undefined),
    mistakes,
    lastId: state.lastId !== null && valid.has(state.lastId) ? state.lastId : null,
    currentId: state.currentId !== null && counters[state.currentId] !== undefined ? state.currentId : null,
  };
  return next.currentId === null ? { ...next, currentId: pickNext(next, rng) } : next;
}
