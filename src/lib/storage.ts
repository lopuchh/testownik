import { DEFAULT_EXAM_SETTINGS, normalizeExamSettings, type ExamSettings } from './exam';
import {
  isFinished,
  normalizeLearnSettings,
  reconcileLearnState,
  type LearnSettings,
  type LearnState,
} from './learn';
import { answerOrder, defaultRng } from './random';
import { EMPTY_STATS, type Stats } from './stats';
import type { QuestionBank, Rng } from './types';

const PREFIX = 'testownik:v1:';

// ---------------------------------------------------------------- bezpieczny dostęp

export function readJson<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    return raw === null ? null : (JSON.parse(raw) as T);
  } catch {
    return null;
  }
}

export function writeJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // brak dostępu do localStorage albo brak miejsca – aplikacja działa dalej bez zapisu
  }
}

export function removeKey(key: string): void {
  try {
    window.localStorage.removeItem(PREFIX + key);
  } catch {
    // ignorujemy
  }
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

// ---------------------------------------------------------------- motyw

export type ThemeChoice = 'system' | 'light' | 'dark';

export function loadTheme(): ThemeChoice {
  const value = readJson<string>('theme');
  return value === 'light' || value === 'dark' ? value : 'system';
}

export function saveTheme(theme: ThemeChoice): void {
  if (theme === 'system') removeKey('theme');
  else writeJson('theme', theme);
}

// ---------------------------------------------------------------- ustawienia bazy

export type ReviewTop = number | 'all';

export interface Settings {
  learn: LearnSettings;
  exam: ExamSettings;
  reviewTop: ReviewTop;
}

export function loadSettings(bank: QuestionBank): Settings {
  const raw = readJson<Partial<Settings>>(`${bank.id}:settings`);
  const saved = isObject(raw) ? raw : {};
  const examInput = isObject(saved.exam)
    ? (saved.exam as Partial<ExamSettings>)
    : { ...DEFAULT_EXAM_SETTINGS, questionCount: Math.min(30, bank.questions.length) };
  const reviewTop = saved.reviewTop === 'all' || typeof saved.reviewTop === 'number' ? saved.reviewTop : 10;
  return {
    learn: normalizeLearnSettings(isObject(saved.learn) ? (saved.learn as Partial<LearnSettings>) : undefined),
    exam: normalizeExamSettings(examInput, bank.questions.length),
    reviewTop,
  };
}

export function saveSettings(bankId: string, settings: Settings): void {
  writeJson(`${bankId}:settings`, settings);
}

// ---------------------------------------------------------------- statystyki błędów

export function loadStats(bankId: string): Stats {
  const raw = readJson<Stats>(`${bankId}:stats`);
  if (!isObject(raw) || !isObject(raw.mistakes)) return EMPTY_STATS;
  const mistakes: Record<string, number> = {};
  for (const [id, n] of Object.entries(raw.mistakes)) {
    if (typeof n === 'number' && n > 0) mistakes[id] = n;
  }
  return { mistakes };
}

export function saveStats(bankId: string, stats: Stats): void {
  writeJson(`${bankId}:stats`, stats);
}

export function clearStats(bankId: string): void {
  removeKey(`${bankId}:stats`);
}

// ---------------------------------------------------------------- sesja nauki

export type LearnKind = 'learn' | 'review';

export interface LearnSession {
  version: 1;
  kind: LearnKind;
  state: LearnState;
  /** Kolejność odpowiedzi bieżącego pytania. */
  order: number[];
  /** Łączny czas sesji (bez przerw między wejściami). */
  elapsedMs: number;
  savedAt: number;
}

export function saveLearnSession(bankId: string, session: LearnSession): void {
  writeJson(`${bankId}:session`, { ...session, savedAt: Date.now() });
}

export function clearLearnSession(bankId: string): void {
  removeKey(`${bankId}:session`);
}

function looksLikeSession(v: unknown): v is LearnSession {
  if (!isObject(v) || v.version !== 1 || (v.kind !== 'learn' && v.kind !== 'review')) return false;
  const s = v.state;
  return (
    isObject(s) &&
    Array.isArray(s.questionIds) &&
    isObject(s.counters) &&
    Array.isArray(s.mastered) &&
    Array.isArray(s.queue) &&
    typeof s.step === 'number' &&
    isObject(s.mistakes)
  );
}

/**
 * Wczytuje niezakończoną sesję i uzgadnia ją z aktualną bazą.
 * Zwraca null, gdy sesji nie ma, jest uszkodzona albo po uzgodnieniu nie ma już czego się uczyć.
 */
export function loadLearnSession(bank: QuestionBank, rng: Rng = defaultRng): LearnSession | null {
  const raw = readJson<unknown>(`${bank.id}:session`);
  if (!looksLikeSession(raw)) return null;

  const settings = normalizeLearnSettings(raw.state.settings);
  const state = reconcileLearnState(
    {
      ...raw.state,
      settings,
      answered: Number(raw.state.answered) || 0,
      correct: Number(raw.state.correct) || 0,
      wrong: Number(raw.state.wrong) || 0,
    },
    bank.questions.map((q) => q.id),
    raw.kind === 'learn',
    rng,
  );
  if (isFinished(state) || state.currentId === null) return null;

  const question = bank.questions.find((q) => q.id === state.currentId);
  if (!question) return null;
  const orderValid =
    state.currentId === raw.state.currentId &&
    Array.isArray(raw.order) &&
    raw.order.length === question.answers.length &&
    [...raw.order].sort((a, b) => a - b).every((v, i) => v === i);

  return {
    version: 1,
    kind: raw.kind,
    state,
    order: orderValid ? raw.order : answerOrder(question.answers.length, settings.shuffleAnswers, rng),
    elapsedMs: Number(raw.elapsedMs) || 0,
    savedAt: Number(raw.savedAt) || 0,
  };
}
