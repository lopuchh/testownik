import { isAnswerCorrect } from './grading';
import { answerOrder, shuffle } from './random';
import type { Question, Rng } from './types';

export interface ExamSettings {
  questionCount: number;
  /** 0 = bez limitu czasu. */
  timeLimitMinutes: number;
  shuffleAnswers: boolean;
  showMultiHint: boolean;
}

export const DEFAULT_EXAM_SETTINGS: ExamSettings = {
  questionCount: 30,
  timeLimitMinutes: 0,
  shuffleAnswers: true,
  showMultiHint: true,
};

export function normalizeExamSettings(input: Partial<ExamSettings> | undefined, bankSize: number): ExamSettings {
  const s = { ...DEFAULT_EXAM_SETTINGS, ...(input ?? {}) };
  const max = Math.max(1, bankSize);
  const count = Number.isFinite(s.questionCount) ? Math.round(s.questionCount) : Math.min(30, max);
  const minutes = Number.isFinite(s.timeLimitMinutes) ? Math.round(s.timeLimitMinutes) : 0;
  return {
    questionCount: Math.min(max, Math.max(1, count)),
    timeLimitMinutes: Math.min(600, Math.max(0, minutes)),
    shuffleAnswers: typeof s.shuffleAnswers === 'boolean' ? s.shuffleAnswers : true,
    showMultiHint: typeof s.showMultiHint === 'boolean' ? s.showMultiHint : true,
  };
}

export interface ExamState {
  settings: ExamSettings;
  questionIds: string[];
  /** Kolejność wyświetlania odpowiedzi dla każdego pytania. */
  orders: Record<string, number[]>;
  /** Zaznaczone odpowiedzi (indeksy oryginalne). */
  selections: Record<string, number[]>;
  index: number;
  startedAt: number;
  /** Moment końca czasu (ms) albo null, gdy bez limitu. */
  deadline: number | null;
  finishedAt: number | null;
}

/** Losuje pytania bez powtórzeń. */
export function createExam(questions: readonly Question[], settings: ExamSettings, rng: Rng, now: number): ExamState {
  const picked = shuffle(questions, rng).slice(0, Math.min(settings.questionCount, questions.length));
  const orders: Record<string, number[]> = {};
  for (const q of picked) orders[q.id] = answerOrder(q.answers.length, settings.shuffleAnswers, rng);
  return {
    settings,
    questionIds: picked.map((q) => q.id),
    orders,
    selections: {},
    index: 0,
    startedAt: now,
    deadline: settings.timeLimitMinutes > 0 ? now + settings.timeLimitMinutes * 60_000 : null,
    finishedAt: null,
  };
}

export interface ExamQuestionResult {
  id: string;
  selected: number[];
  correct: boolean;
  answered: boolean;
}

export interface ExamResult {
  correct: number;
  total: number;
  percent: number;
  durationMs: number;
  items: ExamQuestionResult[];
}

export function gradeExam(exam: ExamState, byId: ReadonlyMap<string, Question>): ExamResult {
  const items: ExamQuestionResult[] = exam.questionIds.flatMap((id) => {
    const question = byId.get(id);
    if (!question) return [];
    const selected = exam.selections[id] ?? [];
    return [{ id, selected, correct: isAnswerCorrect(question, selected), answered: selected.length > 0 }];
  });
  const correct = items.filter((i) => i.correct).length;
  const total = items.length;
  const end = exam.finishedAt ?? exam.startedAt;
  return {
    correct,
    total,
    percent: total === 0 ? 0 : Math.round((correct / total) * 100),
    durationMs: Math.max(0, end - exam.startedAt),
    items,
  };
}

export function finishExam(exam: ExamState, now: number): ExamState {
  if (exam.finishedAt !== null) return exam;
  const end = exam.deadline !== null ? Math.min(now, exam.deadline) : now;
  return { ...exam, finishedAt: end };
}
