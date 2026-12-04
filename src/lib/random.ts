import type { Rng } from './types';

export const defaultRng: Rng = Math.random;

/** Deterministyczny generator (mulberry32) – do testów. */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomInt(maxExclusive: number, rng: Rng): number {
  return Math.min(maxExclusive - 1, Math.floor(rng() * maxExclusive));
}

/** Tasowanie Fishera–Yatesa; zwraca nową tablicę. */
export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const result = items.slice();
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(i + 1, rng);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** Kolejność wyświetlania odpowiedzi (indeksy oryginalnych odpowiedzi). */
export function answerOrder(count: number, shuffleAnswers: boolean, rng: Rng): number[] {
  const order = Array.from({ length: count }, (_, i) => i);
  return shuffleAnswers ? shuffle(order, rng) : order;
}
