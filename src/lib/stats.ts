import type { Question } from './types';

export interface Stats {
  /** Liczba błędów w każdym pytaniu (klucz: id pytania). */
  mistakes: Record<string, number>;
}

export const EMPTY_STATS: Stats = { mistakes: {} };

export function addMistakes(stats: Stats, ids: readonly string[]): Stats {
  if (ids.length === 0) return stats;
  const mistakes = { ...stats.mistakes };
  for (const id of ids) mistakes[id] = (mistakes[id] ?? 0) + 1;
  return { ...stats, mistakes };
}

/** Pytania z błędami, posortowane malejąco według liczby błędów (remisy – kolejność w bazie). */
export function questionsWithMistakes(questions: readonly Question[], stats: Stats): Question[] {
  return questions
    .filter((q) => (stats.mistakes[q.id] ?? 0) > 0)
    .sort((a, b) => (stats.mistakes[b.id] ?? 0) - (stats.mistakes[a.id] ?? 0) || a.number - b.number);
}
