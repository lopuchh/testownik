import { describe, expect, it } from 'vitest';
import {
  DEFAULT_LEARN_SETTINGS,
  accuracy,
  activeIds,
  answerCurrent,
  createLearnState,
  isFinished,
  normalizeLearnSettings,
  pickNext,
  progress,
  reconcileLearnState,
  type LearnSettings,
  type LearnState,
} from '../learn';
import { seededRng } from '../random';
import type { Rng } from '../types';

const ids = (n: number) => Array.from({ length: n }, (_, i) => `q${i + 1}`);
const first: Rng = () => 0;
const settings = (over: Partial<LearnSettings> = {}): LearnSettings => ({ ...DEFAULT_LEARN_SETTINGS, ...over });

/** Odpowiada według funkcji i zbiera kolejność wyświetlonych pytań. */
function run(state: LearnState, decide: (id: string, s: LearnState) => boolean, rng: Rng, limit = 10_000) {
  const shown: string[] = [];
  let s = state;
  while (!isFinished(s) && shown.length < limit) {
    const id = s.currentId!;
    shown.push(id);
    s = answerCurrent(s, decide(id, s), rng);
  }
  return { state: s, shown };
}

describe('normalizeLearnSettings', () => {
  it('uzupełnia domyślne wartości', () => {
    expect(normalizeLearnSettings(undefined)).toEqual(DEFAULT_LEARN_SETTINGS);
  });
  it('pilnuje zakresów i maxRepetitions >= initialRepetitions', () => {
    const s = normalizeLearnSettings({ initialRepetitions: 4, maxRepetitions: 2, wrongPenalty: -3, quickReturnDistance: 2.6 });
    expect(s.initialRepetitions).toBe(4);
    expect(s.maxRepetitions).toBe(4);
    expect(s.wrongPenalty).toBe(0);
    expect(s.quickReturnDistance).toBe(3);
  });
});

describe('createLearnState', () => {
  it('ustawia liczniki na initialRepetitions i wybiera pierwsze pytanie', () => {
    const s = createLearnState(ids(3), settings({ initialRepetitions: 3 }), first);
    expect(s.counters).toEqual({ q1: 3, q2: 3, q3: 3 });
    expect(s.currentId).toBe('q1');
    expect(progress(s)).toEqual({ mastered: 0, total: 3 });
  });
  it('pusta lista daje od razu zakończoną sesję', () => {
    const s = createLearnState([], settings(), first);
    expect(s.currentId).toBeNull();
    expect(isFinished(s)).toBe(true);
  });
});

describe('answerCurrent', () => {
  it('poprawna odpowiedź zmniejsza licznik, przy 0 pytanie jest opanowane', () => {
    let s = createLearnState(ids(2), settings({ initialRepetitions: 2 }), first);
    s = answerCurrent(s, true, first); // q1: 1
    expect(s.counters.q1).toBe(1);
    expect(s.currentId).toBe('q2'); // nie to samo pod rząd
    s = answerCurrent(s, true, first); // q2: 1
    s = answerCurrent(s, true, first); // q1: 0 → opanowane
    expect(s.counters.q1).toBeUndefined();
    expect(s.mastered).toEqual(['q1']);
    expect(s.currentId).toBe('q2');
    s = answerCurrent(s, true, first);
    expect(isFinished(s)).toBe(true);
    expect(s.currentId).toBeNull();
    expect(s.answered).toBe(4);
    expect(accuracy(s)).toBe(100);
  });

  it('błędna odpowiedź zwiększa licznik o wrongPenalty, ale nie ponad maxRepetitions', () => {
    let s = createLearnState(ids(3), settings({ initialRepetitions: 2, wrongPenalty: 2, maxRepetitions: 5, quickReturnDistance: 0 }), first);
    s = answerCurrent(s, false, first);
    expect(s.counters.q1).toBe(4);
    expect(s.mistakes.q1).toBe(1);
    expect(s.wrong).toBe(1);
    s = { ...s, currentId: 'q1', lastId: null };
    s = answerCurrent(s, false, first);
    expect(s.counters.q1).toBe(5); // limit
    expect(s.mistakes.q1).toBe(2);
  });

  it('wrongPenalty = 0 zostawia licznik bez zmian', () => {
    let s = createLearnState(ids(2), settings({ wrongPenalty: 0 }), first);
    s = answerCurrent(s, false, first);
    expect(s.counters.q1).toBe(2);
  });

  it('po błędzie pytanie wraca dokładnie po quickReturnDistance innych pytaniach', () => {
    const s0 = createLearnState(ids(8), settings({ initialRepetitions: 3, quickReturnDistance: 3 }), seededRng(7));
    const wrongId = s0.currentId!;
    let s = answerCurrent(s0, false, seededRng(1));
    const between: string[] = [];
    while (s.currentId !== wrongId) {
      between.push(s.currentId!);
      s = answerCurrent(s, true, seededRng(between.length + 10));
    }
    expect(between).toHaveLength(3);
    expect(between).not.toContain(wrongId);
  });

  it('przy wyłączonym szybkim powrocie (0) pytanie nie trafia do kolejki', () => {
    let s = createLearnState(ids(5), settings({ quickReturnDistance: 0 }), first);
    s = answerCurrent(s, false, first);
    expect(s.queue).toEqual([]);
  });

  it('wraca wcześniej, gdy w puli zostało mniej pytań niż odległość', () => {
    let s = createLearnState(ids(2), settings({ quickReturnDistance: 5 }), first);
    s = answerCurrent(s, false, first); // q1 źle → wraca po 1 innym
    expect(s.currentId).toBe('q2');
    s = answerCurrent(s, true, first);
    expect(s.currentId).toBe('q1');
  });

  it('jedyne pytanie w puli może pojawić się dwa razy pod rząd', () => {
    let s = createLearnState(['solo'], settings(), first);
    s = answerCurrent(s, false, first);
    expect(s.currentId).toBe('solo');
    expect(s.queue).toEqual([]);
  });

  it('pytania z kolejki mają pierwszeństwo przed losowymi', () => {
    let s = createLearnState(ids(6), settings({ quickReturnDistance: 1 }), first);
    s = answerCurrent(s, false, first); // q1 do kolejki, due po 1 pytaniu
    expect(s.currentId).toBe('q2');
    s = answerCurrent(s, true, first);
    expect(s.currentId).toBe('q1');
  });

  it('losowe pytanie nie jest wybierane spośród czekających w kolejce', () => {
    let s = createLearnState(ids(3), settings({ quickReturnDistance: 2 }), first);
    s = answerCurrent(s, false, first); // q1 w kolejce (wraca za 2)
    // wolne: q2, q3 (bez q1, bo czeka) → rng=0 wybiera q2
    expect(s.currentId).toBe('q2');
    s = answerCurrent(s, true, first);
    expect(s.currentId).toBe('q3');
    s = answerCurrent(s, true, first);
    expect(s.currentId).toBe('q1');
  });

  it('nigdy to samo pytanie dwa razy pod rząd (symulacja z losowymi odpowiedziami)', () => {
    const rng = seededRng(2024);
    const answerRng = seededRng(99);
    for (const distance of [0, 1, 3, 10]) {
      const s0 = createLearnState(ids(12), settings({ quickReturnDistance: distance, initialRepetitions: 2, maxRepetitions: 4 }), rng);
      const { state, shown } = run(s0, () => answerRng() < 0.7, rng);
      expect(isFinished(state)).toBe(true);
      for (let i = 1; i < shown.length; i++) {
        const activeBefore = shown[i] === shown[i - 1];
        if (activeBefore) {
          // dozwolone tylko, gdy w puli zostało jedno pytanie
          const remaining = new Set(shown.slice(i));
          expect(remaining.size).toBe(1);
        }
      }
    }
  });

  it('przy samych poprawnych odpowiedziach sesja trwa n × initialRepetitions kroków', () => {
    const s0 = createLearnState(ids(10), settings({ initialRepetitions: 3 }), seededRng(5));
    const { state, shown } = run(s0, () => true, seededRng(6));
    expect(shown).toHaveLength(30);
    expect(state.mastered).toHaveLength(10);
    expect(state.wrong).toBe(0);
  });

  it('jest deterministyczny dla tego samego ziarna', () => {
    const a = run(createLearnState(ids(8), settings(), seededRng(3)), (id) => id !== 'q4', seededRng(4), 200);
    const b = run(createLearnState(ids(8), settings(), seededRng(3)), (id) => id !== 'q4', seededRng(4), 200);
    expect(a.shown).toEqual(b.shown);
  });

  it('nie zmienia stanu wejściowego (czysta funkcja)', () => {
    const s = createLearnState(ids(3), settings(), first);
    const snapshot = JSON.stringify(s);
    answerCurrent(s, false, first);
    expect(JSON.stringify(s)).toBe(snapshot);
  });
});

describe('pickNext', () => {
  it('gdy zostały tylko pytania w kolejce (jeszcze przed terminem), bierze najwcześniejsze', () => {
    const base = createLearnState(ids(3), settings(), first);
    const s: LearnState = {
      ...base,
      counters: { q1: 1, q2: 1, q3: 1 },
      queue: [
        { id: 'q3', dueStep: 20 },
        { id: 'q2', dueStep: 15 },
      ],
      step: 5,
      lastId: 'q1',
    };
    expect(pickNext(s, first)).toBe('q2');
  });
});

describe('reconcileLearnState', () => {
  it('usuwa pytania, których już nie ma, i dodaje nowe z początkowym licznikiem', () => {
    let s = createLearnState(['a', 'b', 'c'], settings({ initialRepetitions: 2 }), first);
    s = answerCurrent(s, true, first); // a: 1
    s = { ...s, currentId: 'b' };
    const r = reconcileLearnState(s, ['a', 'c', 'd'], true, first);
    expect(r.questionIds).toEqual(['a', 'c', 'd']);
    expect(r.counters).toEqual({ a: 1, c: 2, d: 2 });
    expect(r.currentId).not.toBe('b');
    expect(activeIds(r)).toEqual(['a', 'c', 'd']);
  });

  it('nie dodaje opanowanych ponownie ani nowych pytań, gdy includeNew = false', () => {
    let s = createLearnState(['a', 'b'], settings({ initialRepetitions: 1 }), first);
    s = answerCurrent(s, true, first); // a opanowane
    const r = reconcileLearnState(s, ['a', 'b', 'x'], false, first);
    expect(r.questionIds).toEqual(['a', 'b']);
    expect(r.mastered).toEqual(['a']);
    expect(r.counters).toEqual({ b: 1 });
    expect(r.currentId).toBe('b');
  });
});
