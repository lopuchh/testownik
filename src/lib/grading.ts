import type { Question } from './types';

/** Indeksy poprawnych odpowiedzi (w oryginalnej kolejności z pliku). */
export function correctIndices(question: Question): number[] {
  return question.answers.flatMap((a, i) => (a.correct ? [i] : []));
}

/** Odpowiedź jest poprawna tylko wtedy, gdy zaznaczony zbiór dokładnie zgadza się z poprawnym. */
export function isAnswerCorrect(question: Question, selected: readonly number[]): boolean {
  const chosen = new Set(selected);
  if (chosen.size !== selected.length) return false;
  const correct = correctIndices(question);
  return chosen.size === correct.length && correct.every((i) => chosen.has(i));
}

/**
 * Przełącza odpowiedź. Dla pytań w trybie „radio” (jednokrotny wybór z widoczną wskazówką)
 * zaznaczenie zastępuje poprzednie.
 */
export function toggleSelection(selected: readonly number[], index: number, radio: boolean): number[] {
  if (radio) return [index];
  return selected.includes(index) ? selected.filter((i) => i !== index) : [...selected, index];
}
